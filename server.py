#!/usr/bin/env python3
"""Nook — 오행의 계절 · realtime presence web service server.

Standard-library only (no pip installs, no API keys).
  * Serves the static front-end from ./public
  * Server-Sent Events (/api/room/<el>/events) for live room presence
  * Anonymous no-chat actions: lantern / ripple / breath / status
  * /api/health , /api/rooms
  * SKY5: public markers only (hair 0-7, name, uid) + relay events for compat / friends / motions

Run:  PORT=8787 python3 server.py
"""
import json
import math
import os
import queue
import re
import select
import socket
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(ROOT, "public")
PORT = int(os.environ.get("PORT", "8787"))
HOST = os.environ.get("HOST", "0.0.0.0")

ROOMS = ("hub", "water", "wood", "fire", "earth", "metal")
# Media files get HTTP Range (206) support: iOS Safari will not play <video> without it
MEDIA_EXT = (".mp4", ".m4v", ".webm", ".mov")
ANCHORS = 8  # anchor slots per room (front-end maps slot -> scene position)

# Short one-line status presets only (no free text -> no spam / abuse).
STATUS_PRESETS = (
    "집중 중",
    "멍 때리는 중",
    "육퇴 후 쉼",
    "책 읽는 중",
    "커피 한 모금",
    "그냥 쉬는 중",
    "공부 중",
    "일하는 중",
    "잠 못 드는 밤",
    "생각 정리 중",
)
MAX_STATUS_LEN = 16
SID_RE = re.compile(r"^[A-Za-z0-9_-]{8,64}$")

# ---- 근접 한 줄 대화 / 등불 맞대기 / 합주 ---------------------------------- #
MAX_CHAT_LEN = 40
CHAT_COOLDOWN = 1.5
TOUCH_COOLDOWN = 2.5
TOUCH_RANGE = 6.0
INSTR_COOLDOWN = 0.12
CHAT_BANNED = ("기운", "쉬어 가", "비어 있는", "공기", "축", "http", "www.", ".com", ".net", ".kr",
               "카톡", "오픈채팅", "텔레그램", "대출", "광고", "판매", "구매", "링크", "@")
CHAT_AD_RE = re.compile(r"(\d[\d\-\s]{5,}\d)")
POSES = ("", "sit", "lie", "tea", "draw", "stargaze")
# ---- SKY5: 헤어 8종 · 이름 · 동시 궁합 · 친구 요청 · 모션 (공개 표식만 중계) ----
HAIR_N = 8
MOTIONS = ("greet", "dance", "cry", "laugh", "hug")
COMPAT_RELS = ("lover", "friend", "partner", "family")
NAME_MAX = 10
UID_RE = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
COMPAT_COOLDOWN = 1.2
FRIEND_COOLDOWN = 1.2
MOTION_COOLDOWN = 0.7


def clean_name(text):
    """One-line display name: no control chars, no markup, <= NAME_MAX characters."""
    if not isinstance(text, str):
        return ""
    t = " ".join(text.replace("\n", " ").replace("\r", " ").replace("\t", " ").split())
    t = "".join(ch for ch in t if ch >= " " and ch != "\x7f" and ch not in "<>\"'`")
    t = t.strip()
    if len(t) > NAME_MAX:
        t = t[:NAME_MAX].strip()
    return t


def clean_rel(v, default="lover"):
    return v if v in COMPAT_RELS else default


def clean_chat(text):
    """Return a trimmed one-line message (<= MAX_CHAT_LEN) or None when it is not allowed."""
    if not isinstance(text, str):
        return None
    t = " ".join(text.replace("\n", " ").replace("\r", " ").replace("\t", " ").split())
    t = "".join(ch for ch in t if ch >= " " and ch != "\x7f")
    if not t or len(t) > MAX_CHAT_LEN:
        return None
    low = t.lower()
    for b in CHAT_BANNED:
        if b in low:
            return None
    if CHAT_AD_RE.search(t):
        return None
    return t

STARTED = time.time()
LOCK = threading.RLock()
# rooms[el] = {sid: {sid, slot, status, breath, queue, gen, last_seen}}
ROOMS_STATE = {el: {} for el in ROOMS}


# --------------------------------------------------------------------------- #
# presence helpers
# --------------------------------------------------------------------------- #
def snapshot(el):
    occ = ROOMS_STATE[el]
    occupants = sorted(occ.values(), key=lambda o: o["slot"])
    return {
        "type": "state",
        "room": el,
        "count": len(occupants),
        "breathCount": sum(1 for o in occupants if o["breath"]),
        "occupants": [
            {
                "id": o["sid"],
                "slot": o["slot"],
                "status": o["status"],
                "breath": o["breath"],
                # 3D world (public/world) free-walk position; 2D room ignores these
                "x": o.get("x", 0.0),
                "z": o.get("z", 0.0),
                "dir": o.get("dir", 0.0),
                # 공개 표식: 일주(일간 0~9 · 일지 0~11)와 성별 (생년월일 원본은 서버로 보내지 않는다)
                "ds": o.get("ds", -1),
                "db": o.get("db", -1),
                "g": o.get("g", ""),
                "pose": o.get("pose", ""),
                # SKY5 공개 표식: 헤어 0~7 · 이름 · 기기 uid (생년월일 원본은 여전히 받지 않는다)
                "hair": o.get("hair", 0),
                "name": o.get("name", ""),
                "uid": o.get("uid", ""),
            }
            for o in occupants
        ],
        "presets": list(STATUS_PRESETS),
        "ts": time.time(),
    }


def _offer(o, ev):
    q = o.get("queue")
    if q is None:
        return
    try:
        q.put_nowait(ev)
    except Exception:
        pass


def broadcast_state(el):
    snap = snapshot(el)
    for o in list(ROOMS_STATE[el].values()):
        _offer(o, snap)


def broadcast_event(el, ev):
    for o in list(ROOMS_STATE[el].values()):
        _offer(o, ev)


def register(el, sid):
    """Add (or reconnect) an occupant. Returns (occupant, new_queue, gen)."""
    occ = ROOMS_STATE[el]
    q = queue.Queue()
    if sid in occ:
        o = occ[sid]
        o["gen"] += 1
        o["queue"] = q
        o["last_seen"] = time.time()
        return o, q, o["gen"]
    used = {o["slot"] for o in occ.values()}
    slot = next((i for i in range(ANCHORS) if i not in used), len(occ) % ANCHORS)
    o = {
        "sid": sid,
        "slot": slot,
        "status": "",
        "breath": False,
        "x": 0.0,
        "z": 0.0,
        "dir": 0.0,
        "ds": -1,
        "db": -1,
        "g": "",
        "pose": "",
        "hair": 0,
        "name": "",
        "uid": "",
        "last_chat": 0.0,
        "last_touch": 0.0,
        "last_instr": 0.0,
        "last_compat": 0.0,
        "last_friend": 0.0,
        "last_motion": 0.0,
        "queue": q,
        "gen": 1,
        "last_seen": time.time(),
    }
    occ[sid] = o
    return o, q, o["gen"]


def unregister(el, sid, gen):
    """Remove the occupant only if this stream is still the current one."""
    with LOCK:
        occ = ROOMS_STATE[el]
        o = occ.get(sid)
        if o and o["gen"] == gen:
            del occ[sid]
            return True
        return False


def room_counts():
    return {el: len(ROOMS_STATE[el]) for el in ROOMS}


# --------------------------------------------------------------------------- #
# HTTP handler
# --------------------------------------------------------------------------- #
class Handler(SimpleHTTPRequestHandler):
    server_version = "OhaengShelter/1.0"
    # Explicit MIME map so the static front-end is served correctly even on
    # Python builds whose mimetypes table has no .woff2 entry.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".woff2": "font/woff2",
        ".glb": "model/gltf-binary",
        ".mjs": "text/javascript; charset=utf-8",
        ".mp4": "video/mp4",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=PUBLIC, **kwargs)

    # ---- utilities ----
    def log_message(self, fmt, *args):  # quieter logs
        if "/api/" in (self.path or ""):
            return
        super().log_message(fmt, *args)

    def _json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(body)
        except Exception:
            pass

    def _read_body(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            n = 0
        if n <= 0 or n > 8192:
            return {}
        try:
            raw = self.rfile.read(n)
            data = json.loads(raw.decode("utf-8"))
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}

    def end_headers(self):
        path = urlparse(self.path).path
        if path.endswith((".html", ".js", ".css")) or path == "/":
            self.send_header("Cache-Control", "no-cache")
        if path.lower().endswith(MEDIA_EXT):
            self.send_header("Accept-Ranges", "bytes")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    # ---- static media Range (206 Partial Content) for iOS Safari <video> ----
    def _send_media_range(self, path):
        """Answer a single-range request with 206; return False to fall back to the plain 200 path."""
        rel = unquote(path).lstrip("/")
        fp = os.path.normpath(os.path.join(PUBLIC, rel))
        if not fp.startswith(PUBLIC + os.sep) or not os.path.isfile(fp):
            return False
        try:
            size = os.path.getsize(fp)
        except OSError:
            return False
        m = re.match(r"^bytes=(\d*)-(\d*)$", (self.headers.get("Range") or "").strip())
        if not m or (m.group(1) == "" and m.group(2) == ""):
            return False
        if m.group(1) == "":                       # bytes=-N : last N bytes
            start = max(0, size - int(m.group(2)))
            end = size - 1
        else:
            start = int(m.group(1))
            end = int(m.group(2)) if m.group(2) else size - 1
        if start >= size or end < start:
            self.send_response(416)
            self.send_header("Content-Range", "bytes */%d" % size)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return True
        end = min(end, size - 1)
        length = end - start + 1
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(fp))
        self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.send_header("Content-Length", str(length))
        self.send_header("Last-Modified", self.date_time_string(os.path.getmtime(fp)))
        self.end_headers()
        if self.command == "HEAD":
            return True
        try:
            with open(fp, "rb") as f:
                f.seek(start)
                left = length
                while left > 0:
                    chunk = f.read(min(65536, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        return True

    # ---- GET ----
    def do_GET(self):
        u = urlparse(self.path)
        path = u.path
        if path.startswith("/3dapi/"):
            return self._handle_3d_get(u)
        if path == "/api/health":
            counts = room_counts()
            return self._json(
                200,
                {
                    "ok": True,
                    "service": "ohaeng-shelter",
                    "rooms": counts,
                    "total": sum(counts.values()),
                    "uptimeSec": round(time.time() - STARTED, 1),
                    "presets": list(STATUS_PRESETS),
                    "ts": time.time(),
                },
            )
        if path == "/api/rooms":
            counts = room_counts()
            return self._json(200, {"ok": True, "counts": counts, "ts": time.time()})

        m = re.match(r"^/api/room/([a-z]+)/events$", path)
        if m and m.group(1) in ROOMS:
            qs = parse_qs(u.query)
            sid = (qs.get("sid") or [""])[0]
            if not SID_RE.match(sid or ""):
                return self._json(400, {"ok": False, "error": "bad sid"})
            return self._stream_room(m.group(1), sid)

        # static files
        if path == "/":
            self.path = "/index.html"
        if self.headers.get("Range") and path.lower().endswith(MEDIA_EXT) and self._send_media_range(path):
            return
        return super().do_GET()

    # ---- 3D world (/3d/) live presence (와 /api/* 는 완전히 분리) ----
    def _handle_3d_get(self, u):
        if u.path == "/3dapi/health":
            with LOCK3:
                return self._json(200, {"ok": True, "players": len(P3D["players"]), "subs": len(P3D["subs"])})
        if u.path != "/3dapi/stream":
            return self._json(404, {"ok": False, "error": "not found"})
        qs = parse_qs(u.query)

        def _f(k, dflt):
            try:
                return float((qs.get(k) or [str(dflt)])[0])
            except Exception:
                return dflt

        pid = (qs.get("id") or [""])[0][:40]
        if not pid:
            return self._json(400, {"ok": False, "error": "id"})
        p = {"id": pid, "name": (qs.get("name") or ["기미"])[0][:2], "hair": int(_f("hair", 0)) % 8,
             "x": round(_f("x", 0), 2), "z": round(_f("z", 10), 2), "rot": round(_f("rot", 3.14), 2),
             "moving": 0, "pose": 0, "t": time.time()}
        q = queue.Queue()
        with LOCK3:
            old = P3D["players"].get(pid)
            if old and old.get("name") == p["name"] and old.get("hair") == p["hair"]:
                p = old
            P3D["players"][pid] = p
            P3D["subs"][pid] = q
            others = [v for k, v in P3D["players"].items() if k != pid]
        self.close_connection = True
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache, no-store, no-transform")
        self.send_header("Connection", "close")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()

        def send(ev, data):
            self.wfile.write(("event: %s\ndata: %s\n\n" % (ev, json.dumps(data, ensure_ascii=False))).encode("utf-8"))
            self.wfile.flush()

        try:
            send("init", {"you": pid, "players": others})
            _p3d_broadcast("p", p, exclude=pid)
            last_ping = time.time()
            while True:
                try:
                    ev, data = q.get(timeout=0.5)
                except queue.Empty:
                    ev = None
                try:
                    r, _, _ = select.select([self.connection], [], [], 0)
                    if r:
                        peek = self.connection.recv(1, socket.MSG_PEEK)
                        if peek == b"":
                            break
                except Exception:
                    break
                if ev is not None:
                    send(ev, data)
                    last_ping = time.time()
                elif time.time() - last_ping >= 8.0:
                    self.wfile.write(b": ping\n\n")
                    self.wfile.flush()
                    last_ping = time.time()
        except Exception:
            pass
        finally:
            with LOCK3:
                if P3D["subs"].get(pid) is q:
                    P3D["subs"].pop(pid, None)
                P3D["players"].pop(pid, None)
            _p3d_broadcast("leave", {"id": pid}, exclude=pid)
            try:
                self.close_connection = True
            except Exception:
                pass

    def _handle_3d_post(self, u):
        body = self._read_body()
        path = u.path
        if path == "/3dapi/state":
            pid = str(body.get("id") or "")[:40]
            if not pid:
                return self._json(400, {"ok": False, "error": "id"})
            try:
                p = {"id": pid, "name": str(body.get("name") or "기미")[:2], "hair": int(body.get("hair") or 0) % 8,
                     "x": round(float(body.get("x") or 0), 2), "z": round(float(body.get("z") or 0), 2),
                     "rot": round(float(body.get("rot") or 0), 2), "moving": 1 if body.get("moving") else 0,
                     "pose": 1 if body.get("pose") else 0, "t": time.time()}
            except Exception:
                return self._json(400, {"ok": False, "error": "bad body"})
            with LOCK3:
                P3D["players"][pid] = p
            _p3d_broadcast("p", p, exclude=pid)
            return self._json(200, {"ok": True})
        if path == "/3dapi/act":
            if not body.get("from"):
                return self._json(400, {"ok": False, "error": "from"})
            body["t"] = time.time()
            to = body.get("to")
            if to:
                with LOCK3:
                    q = P3D["subs"].get(str(to))
                if q is not None:
                    try:
                        q.put_nowait(("act", body))
                    except Exception:
                        pass
            else:
                _p3d_broadcast("act", body, exclude=body.get("from"))
            return self._json(200, {"ok": True})
        if path == "/3dapi/leave":
            pid = str(body.get("id") or "")
            with LOCK3:
                P3D["players"].pop(pid, None)
            _p3d_broadcast("leave", {"id": pid}, exclude=pid)
            return self._json(200, {"ok": True})
        return self._json(404, {"ok": False, "error": "not found"})

    # ---- SSE stream ----
    def _stream_room(self, el, sid):
        with LOCK:
            o, q, gen = register(el, sid)
        # everyone learns about the new arrival (including this client)
        broadcast_state(el)

        self.close_connection = True
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache, no-store, no-transform")
        self.send_header("Connection", "close")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()

        def write_event(ev):
            data = "event: %s\ndata: %s\n\n" % (
                ev["type"],
                json.dumps(ev, ensure_ascii=False),
            )
            self.wfile.write(data.encode("utf-8"))
            self.wfile.flush()

        try:
            last_ping = time.time()
            while True:
                try:
                    ev = q.get(timeout=0.5)
                except queue.Empty:
                    ev = None
                with LOCK:
                    cur = ROOMS_STATE[el].get(sid)
                    alive = bool(cur and cur["gen"] == gen)
                if not alive:
                    break
                # client closed the tab / connection -> detect immediately (EOF)
                try:
                    r, _, _ = select.select([self.connection], [], [], 0)
                    if r:
                        peek = self.connection.recv(1, socket.MSG_PEEK)
                        if peek == b"":
                            break
                except Exception:
                    break
                if ev is not None:
                    write_event(ev)
                    last_ping = time.time()
                elif time.time() - last_ping >= 5.0:
                    self.wfile.write(b": ping\n\n")
                    self.wfile.flush()
                    last_ping = time.time()
                    with LOCK:
                        cur = ROOMS_STATE[el].get(sid)
                        if cur and cur["gen"] == gen:
                            cur["last_seen"] = time.time()
        except Exception:
            pass
        finally:
            with LOCK:
                removed = unregister(el, sid, gen)
            if removed:
                broadcast_state(el)
            try:
                self.close_connection = True
            except Exception:
                pass

    # ---- POST ----
    def do_POST(self):
        u = urlparse(self.path)
        path = u.path
        if path.startswith("/3dapi/"):
            return self._handle_3d_post(u)
        if path == "/api/heartbeat":
            body = self._read_body()
            sid = str(body.get("sid") or "")
            for el in ROOMS:
                o = ROOMS_STATE[el].get(sid)
                if o:
                    with LOCK:
                        o["last_seen"] = time.time()
                    return self._json(200, {"ok": True})
            return self._json(200, {"ok": True, "known": False})

        m = re.match(r"^/api/room/([a-z]+)/(lantern|ripple|campfire|breath|status|leave|move|profile|chat|touch|instr|pose|hair|compat_req|compat_ok|compat_no|friend_req|friend_ok|friend_no|motion)$", path)
        if not m or m.group(1) not in ROOMS:
            return self._json(404, {"ok": False, "error": "not found"})
        el, action = m.group(1), m.group(2)
        body = self._read_body()
        sid = str(body.get("sid") or "")
        if not SID_RE.match(sid):
            return self._json(400, {"ok": False, "error": "bad sid"})

        with LOCK:
            occ = ROOMS_STATE[el]
            o = occ.get(sid)

            if action == "leave":
                if o:
                    del occ[sid]
                    removed = True
                else:
                    removed = False
            else:
                if not o:
                    return self._json(404, {"ok": False, "error": "not in room"})
                o["last_seen"] = time.time()
                if action == "breath":
                    o["breath"] = bool(body.get("on"))
                elif action == "status":
                    st = body.get("status")
                    st = st if isinstance(st, str) else ""
                    st = st.strip()
                    if st and st not in STATUS_PRESETS:
                        return self._json(400, {"ok": False, "error": "preset only"})
                    if len(st) > MAX_STATUS_LEN:
                        return self._json(400, {"ok": False, "error": "too long"})
                    o["status"] = st
                elif action == "move":
                    # 3D free-walk position update (world.html). Bounded, no history.
                    try:
                        x = float(body.get("x"))
                        z = float(body.get("z"))
                        d_ = float(body.get("dir", 0.0))
                    except (TypeError, ValueError):
                        return self._json(400, {"ok": False, "error": "bad move"})
                    if not (math.isfinite(x) and math.isfinite(z) and math.isfinite(d_)):
                        return self._json(400, {"ok": False, "error": "bad move"})
                    o["x"] = round(max(-40.0, min(40.0, x)), 2)
                    o["z"] = round(max(-40.0, min(40.0, z)), 2)
                    o["dir"] = round(max(-7.0, min(7.0, d_)), 3)
                    ev = {
                        "type": "move",
                        "room": el,
                        "id": sid,
                        "x": o["x"],
                        "z": o["z"],
                        "dir": o["dir"],
                        "ts": time.time(),
                    }
                    # only other occupants need it; sender already knows its own position
                    for other in list(occ.values()):
                        if other["sid"] != sid:
                            _offer(other, ev)
                    return self._json(200, {"ok": True})
                elif action == "profile":
                    # 공개 표식만: 일주(일간·일지 인덱스)와 성별. 생년월일 원본은 절대 받지 않는다.
                    try:
                        ds = int(body.get("ds", -1))
                        db = int(body.get("db", -1))
                    except (TypeError, ValueError):
                        return self._json(400, {"ok": False, "error": "bad profile"})
                    g_ = body.get("g") if body.get("g") in ("m", "f") else ""
                    if not (0 <= ds <= 9 and 0 <= db <= 11):
                        return self._json(400, {"ok": False, "error": "bad profile"})
                    o["ds"] = ds
                    o["db"] = db
                    o["g"] = g_
                    # SKY5 공개 표식 (선택): 헤어 0~7 · 이름 · 기기 uid
                    h_ = body.get("hair")
                    if isinstance(h_, (int, float)) and not isinstance(h_, bool) and 0 <= int(h_) < HAIR_N:
                        o["hair"] = int(h_)
                    if "name" in body:
                        o["name"] = clean_name(body.get("name"))
                    u_ = body.get("uid")
                    if isinstance(u_, str) and UID_RE.match(u_):
                        o["uid"] = u_
                elif action == "hair":
                    h_ = body.get("hair")
                    if isinstance(h_, bool) or not isinstance(h_, (int, float)) or not (0 <= int(h_) < HAIR_N):
                        return self._json(400, {"ok": False, "error": "bad hair"})
                    o["hair"] = int(h_)
                elif action in ("compat_req", "compat_ok", "compat_no"):
                    to = str(body.get("to") or "")
                    tgt = occ.get(to)
                    if not tgt or to == sid:
                        return self._json(404, {"ok": False, "error": "not near"})
                    rel = clean_rel(body.get("rel"))
                    if action != "compat_no":
                        now_ = time.time()
                        if now_ - o.get("last_compat", 0.0) < COMPAT_COOLDOWN:
                            return self._json(429, {"ok": False, "error": "slow down"})
                        o["last_compat"] = now_
                    ev = {
                        "type": action, "room": el, "from": sid, "to": to, "rel": rel,
                        "name": o.get("name", ""), "uid": o.get("uid", ""),
                        "ds": o.get("ds", -1), "db": o.get("db", -1), "hair": o.get("hair", 0),
                        "ts": time.time(),
                    }
                    broadcast_event(el, ev)
                    return self._json(200, {"ok": True})
                elif action in ("friend_req", "friend_ok", "friend_no"):
                    to = str(body.get("to") or "")
                    tgt = occ.get(to)
                    if not tgt or to == sid:
                        return self._json(404, {"ok": False, "error": "not near"})
                    if action != "friend_no":
                        now_ = time.time()
                        if now_ - o.get("last_friend", 0.0) < FRIEND_COOLDOWN:
                            return self._json(429, {"ok": False, "error": "slow down"})
                        o["last_friend"] = now_
                    ev = {
                        "type": action, "room": el, "from": sid, "to": to,
                        "name": o.get("name", ""), "uid": o.get("uid", ""),
                        "ds": o.get("ds", -1), "db": o.get("db", -1), "hair": o.get("hair", 0),
                        "invite": bool(body.get("invite")),
                        "ts": time.time(),
                    }
                    broadcast_event(el, ev)
                    return self._json(200, {"ok": True})
                elif action == "motion":
                    mv = body.get("motion")
                    if mv not in MOTIONS:
                        return self._json(400, {"ok": False, "error": "bad motion"})
                    now_ = time.time()
                    if now_ - o.get("last_motion", 0.0) < MOTION_COOLDOWN:
                        return self._json(429, {"ok": False, "error": "slow down"})
                    o["last_motion"] = now_
                    to = str(body.get("to") or "")
                    if to and (to == sid or to not in occ):
                        to = ""
                    ev = {
                        "type": "motion", "room": el, "from": sid, "motion": mv, "to": to,
                        "ts": now_,
                    }
                    broadcast_event(el, ev)
                    return self._json(200, {"ok": True})
                elif action == "pose":
                    pose = body.get("pose") if body.get("pose") in POSES else ""
                    o["pose"] = pose
                elif action == "chat":
                    txt = clean_chat(body.get("text"))
                    if not txt:
                        return self._json(400, {"ok": False, "error": "not allowed"})
                    now_ = time.time()
                    if now_ - o.get("last_chat", 0.0) < CHAT_COOLDOWN:
                        return self._json(429, {"ok": False, "error": "slow down"})
                    if o.get("status") == txt:
                        return self._json(400, {"ok": False, "error": "repeat"})
                    o["last_chat"] = now_
                    ev = {
                        "type": "chat",
                        "room": el,
                        "from": sid,
                        "text": txt,
                        "x": o.get("x", 0.0),
                        "z": o.get("z", 0.0),
                        "ts": now_,
                    }
                    broadcast_event(el, ev)
                    return self._json(200, {"ok": True, "text": txt})
                elif action == "touch":
                    # 등불 맞대기: 근처(6m)에 있는 같은 방 상대에게만. 점수·한 줄은 미리 계산해 실어 보낸다.
                    to = str(body.get("to") or "")
                    tgt = occ.get(to)
                    if not tgt or to == sid:
                        return self._json(404, {"ok": False, "error": "not near"})
                    dx_ = float(o.get("x", 0.0)) - float(tgt.get("x", 0.0))
                    dz_ = float(o.get("z", 0.0)) - float(tgt.get("z", 0.0))
                    if math.hypot(dx_, dz_) > TOUCH_RANGE:
                        return self._json(409, {"ok": False, "error": "too far"})
                    now_ = time.time()
                    if now_ - o.get("last_touch", 0.0) < TOUCH_COOLDOWN:
                        return self._json(429, {"ok": False, "error": "slow down"})
                    o["last_touch"] = now_
                    try:
                        score = int(body.get("score"))
                    except (TypeError, ValueError):
                        score = 0
                    score = max(0, min(100, score))
                    line = body.get("line") if isinstance(body.get("line"), str) else ""
                    line = " ".join(line.split())[:80]
                    tag = body.get("tag") if isinstance(body.get("tag"), str) else ""
                    tag = " ".join(tag.split())[:40]
                    ev = {
                        "type": "lantern_touch",
                        "room": el,
                        "from": sid,
                        "to": to,
                        "score": score,
                        "line": line,
                        "tag": tag,
                        "ts": now_,
                    }
                    broadcast_event(el, ev)
                    return self._json(200, {"ok": True})
                elif action == "instr":
                    try:
                        note = int(body.get("note", 0))
                    except (TypeError, ValueError):
                        note = 0
                    note = max(0, min(6, note))
                    now_ = time.time()
                    if now_ - o.get("last_instr", 0.0) < INSTR_COOLDOWN:
                        return self._json(429, {"ok": False, "error": "slow down"})
                    o["last_instr"] = now_
                    ev = {
                        "type": "instr",
                        "room": el,
                        "from": sid,
                        "note": note,
                        "x": o.get("x", 0.0),
                        "z": o.get("z", 0.0),
                        "ts": now_,
                    }
                    broadcast_event(el, ev)
                    return self._json(200, {"ok": True})
                elif action in ("lantern", "ripple", "campfire"):
                    ev = {
                        "type": action,
                        "room": el,
                        "from": sid,
                        "slot": o["slot"],
                        "x": o.get("x", 0.0),
                        "z": o.get("z", 0.0),
                        "ts": time.time(),
                    }
                    broadcast_event(el, ev)
                    return self._json(200, {"ok": True})

        if action == "leave":
            if removed:
                broadcast_state(el)
            return self._json(200, {"ok": True})
        broadcast_state(el)
        return self._json(200, {"ok": True})


# ---- 3D world (/3d/) presence store ----
P3D = {"players": {}, "subs": {}}
LOCK3 = threading.Lock()


def _p3d_broadcast(ev, data, exclude=None):
    msg = (ev, data)
    with LOCK3:
        for pid, q in list(P3D["subs"].items()):
            if pid == exclude:
                continue
            try:
                q.put_nowait(msg)
            except Exception:
                pass


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    srv = Server((HOST, PORT), partial(Handler))
    print("Nook server listening on http://%s:%d  (public: %s)" % (HOST, PORT, PUBLIC))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
