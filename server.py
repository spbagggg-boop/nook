#!/usr/bin/env python3
"""Nook — 오행의 계절 · realtime presence web service server.

Standard-library only (no pip installs, no API keys).
  * Serves the static front-end from ./public
  * Server-Sent Events (/api/room/<el>/events) for live room presence
  * Anonymous no-chat actions: lantern / ripple / breath / status
  * /api/health , /api/rooms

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
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(ROOT, "public")
PORT = int(os.environ.get("PORT", "8787"))
HOST = os.environ.get("HOST", "0.0.0.0")

ROOMS = ("water", "wood", "fire", "earth", "metal")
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
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    # ---- GET ----
    def do_GET(self):
        u = urlparse(self.path)
        path = u.path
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
        return super().do_GET()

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

        m = re.match(r"^/api/room/([a-z]+)/(lantern|ripple|campfire|breath|status|leave|move)$", path)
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
