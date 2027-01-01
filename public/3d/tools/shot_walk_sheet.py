#!/usr/bin/env python3
"""걷기 사이클 측면 연속 시트 + 광장 걷기 2컷(측면·뒤) — python3 tools/shot_walk_sheet.py [tag]
   work/shots_rig/{tag}_side_00..07.png → {tag}_walk_side_sheet.png (8프레임 가로 시트)
   work/shots_rig/{tag}_world_walk_side.png · {tag}_world_walk_back.png
"""
import os, sys, json, threading
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw-browsers')
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/.pw-libs/usr/lib/x86_64-linux-gnu')
from http.server import ThreadingHTTPServer
import server as srvmod
from playwright.sync_api import sync_playwright
from PIL import Image

OUT = os.path.join(ROOT, 'work', 'shots_rig'); os.makedirs(OUT, exist_ok=True)
TAG = sys.argv[1] if len(sys.argv) > 1 else 'walk'
PORT = 8938
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
PI = 3.14159265


def main():
    srv = ThreadingHTTPServer(('127.0.0.1', PORT), srvmod.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        ctx = b.new_context(viewport={'width': 520, 'height': 520}, device_scale_factor=1)
        pg = ctx.new_page()
        logs = []
        pg.on('console', lambda m: logs.append(m.type + ':' + m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR:' + str(e)))
        pg.goto(f'http://127.0.0.1:{PORT}/index.html', wait_until='load')
        pg.wait_for_function('window.__nook && window.__nook.ready === true', timeout=120000)
        pg.wait_for_timeout(400)
        pg.evaluate('window.__nook.hideLoader(); window.__nook.hideHint(); window.__nook.setCapture(true)')
        st = pg.evaluate('window.__nook.state()')
        print('rig clips:', json.dumps(st['model']['rig']['clip'], ensure_ascii=False)[:400])

        def adv(n, render=True):
            pg.evaluate("(a) => { for (let i = 0; i < a[0]; i++) window.__nook.advance(1/60, false); if (a[1]) window.__nook.advance(1/60, true); }", [n, render])

        def shot(name, wait=180):
            pg.evaluate('window.__nook.advance(1/60, true)')
            pg.wait_for_timeout(wait)
            pg.screenshot(path=f'{OUT}/{TAG}_{name}.png')

        # ── 측면 8프레임 (Walk 클립을 1/24 간격으로 고정) ──
        pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
        # 캐릭터 정면 = -Z (heading π). 측면(+X)에서 본다: yaw = π/2
        pg.evaluate('window.__nook.setView({yaw: 1.5708, pitch: 0.04, dist: 2.45})')
        adv(4)
        frames = []
        for k in range(8):
            t = 1 / 24 + k / 24
            pg.evaluate(f'window.__nook.holdWalk({t:.5f})')
            adv(2)
            nm = f'side_{k:02d}'
            shot(nm, 160)
            frames.append(os.path.join(OUT, f'{TAG}_{nm}.png'))
            s = pg.evaluate('window.__nook.state()')['char']['rig']
            print(f'side {k} t={t:.3f} deg', json.dumps({k: s['deg'][k] for k in ['UpperLeg.L', 'LowerLeg.L', 'Foot.L', 'UpperLeg.R', 'LowerLeg.R', 'Foot.R']}))
        pg.evaluate('window.__nook.holdWalk(null)')
        # 시트 합치기 (가로 8장)
        ims = [Image.open(f).convert('RGB') for f in frames]
        w, h = ims[0].size
        sheet = Image.new('RGB', (w * len(ims), h))
        for i, im in enumerate(ims):
            sheet.paste(im, (i * w, 0))
        sheet = sheet.resize((sheet.width // 2, sheet.height // 2), Image.LANCZOS)
        sheet.save(os.path.join(OUT, f'{TAG}_walk_side_sheet.png'))
        print('sheet:', os.path.join(OUT, f'{TAG}_walk_side_sheet.png'), sheet.size)

        # ── 광장 실제 걷기 2컷: 측면 · 뒤 ──
        pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
        pg.evaluate('window.__nook.setView({yaw: 0.05, pitch: 0.09, dist: 8.2})')
        adv(4)
        pg.evaluate('window.__nook.setJoy(0, 1)')          # 북쪽(-Z)으로 걸음
        adv(42)
        pg.evaluate('window.__nook.setView({yaw: 0.05, pitch: 0.09, dist: 6.6})')   # 뒤(기본)
        shot('world_walk_back', 220)
        pg.evaluate('window.__nook.setView({yaw: 1.68, pitch: 0.07, dist: 3.4})')    # 측면
        shot('world_walk_side', 220)
        s = pg.evaluate('window.__nook.state()')['char']['rig']
        print('world walk: walk', pg.evaluate('window.__nook.state()')['char']['walk'], 'deg', json.dumps(s['deg']), 'footFwd', json.dumps(s['footFwd']))
        shot('world_walk_side2', 200)
        pg.evaluate('window.__nook.setJoy(0, 0)')
        print('logs:', logs[:8])
        b.close()
    srv.shutdown()


if __name__ == '__main__':
    main()
