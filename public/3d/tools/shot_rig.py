#!/usr/bin/env python3
"""빠른 확인용 스크린샷 v8 (nook_char_moves.glb: Idle · Walk · Greet) — python3 tools/shot_rig.py [tag] [set]"""
import os, sys, time, threading, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw-browsers')
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/.pw-libs/usr/lib/x86_64-linux-gnu')
from http.server import ThreadingHTTPServer
import server as srvmod
from playwright.sync_api import sync_playwright

OUT = os.path.join(ROOT, 'work', 'shots_rig'); os.makedirs(OUT, exist_ok=True)
TAG = sys.argv[1] if len(sys.argv) > 1 else 'now'
SET = sys.argv[2] if len(sys.argv) > 2 else 'all'
PORT = 8937
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
PI = 3.14159265


def main():
    srv = ThreadingHTTPServer(('127.0.0.1', PORT), srvmod.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        ctx = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2, has_touch=True, is_mobile=True)
        pg = ctx.new_page()
        logs = []
        pg.on('console', lambda m: logs.append(m.type + ':' + m.text) if m.type in ('error', 'warning') and 'GL Driver' not in m.text else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR:' + str(e)))
        t0 = time.time()
        pg.goto(f'http://127.0.0.1:{PORT}/index.html', wait_until='load')
        pg.wait_for_function('window.__nook && window.__nook.ready === true', timeout=120000)
        print('loaded in %.1fs' % (time.time() - t0))
        pg.wait_for_timeout(400)
        pg.evaluate('window.__nook.hideLoader(); window.__nook.hideHint(); window.__nook.setCapture(true)')
        st = pg.evaluate('window.__nook.state()')
        print('rig:', json.dumps(st['model'].get('rig', {}), ensure_ascii=False)[:1200])
        print('decal:', json.dumps(st['model'].get('faceDecal', {}), ensure_ascii=False)[:300])

        def adv(sec, render=False):
            n = max(1, int(round(sec / (1 / 60))))
            return pg.evaluate("""(a) => { let s = null; for (let i = 0; i < a[0]; i++) s = window.__nook.advance(1/60, false); if (a[1]) s = window.__nook.advance(1/60, true); return s; }""", [n, render])

        def shot(name, wait=250):
            pg.evaluate('window.__nook.advance(1/60, true)')
            pg.wait_for_timeout(wait)
            pg.screenshot(path=f'{OUT}/{TAG}_{name}.png')

        def setview(yaw, pitch=0.09, dist=8.2):
            pg.evaluate(f'window.__nook.setView({{yaw: {yaw}, pitch: {pitch}, dist: {dist}}})')

        def probe(tag):
            q = pg.evaluate('window.__nook.decalProbe(96)')
            print('probe', tag, json.dumps(q))

        # idle (default back view wide)
        shot('idle_wide')
        probe('idle_wide')

        if SET in ('all', 'idle'):
            pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
            setview(PI + 0.06, 0.10, 4.2)
            adv(0.3, True); shot('idle_a'); probe('idle_a')
            s0 = pg.evaluate('window.__nook.state()')['char']
            adv(0.9, True); shot('idle_b')
            s1 = pg.evaluate('window.__nook.state()')['char']
            print('idle a', json.dumps(s0['rig']['deg']), 'idleT', s0['rig']['idleTime'])
            print('idle b', json.dumps(s1['rig']['deg']), 'idleT', s1['rig']['idleTime'])

        if SET in ('all', 'walk'):
            # 걷기 — 카메라 쪽으로 걸어오게 (정면)
            pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
            setview(PI + 0.06, 0.12, 4.6)
            adv(0.2)
            pg.evaluate('window.__nook.setJoy(0, -1)')
            for k in range(5):
                adv(0.12, True)
                s = pg.evaluate('window.__nook.state()')['char']
                print('walkF', k, 'walk', s['walk'], 't', s['rig']['time'], 'w', s['rig']['weight'], 'ts', s['rig']['timeScale'], 'deg', json.dumps(s['rig']['deg']), 'fwd', json.dumps(s['rig']['footFwd']))
                shot(f'walk_front_{k}', 200)
                if k == 2:
                    probe('walk_front')
            pg.evaluate('window.__nook.setJoy(0, 0)')
            adv(0.8, True)
            print('after stop', json.dumps(pg.evaluate('window.__nook.state()')['char']['rig'])[:900])
            shot('stopped_front')
            # 기본 뒤모습으로 걷기
            pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
            setview(0.05, 0.09, 8.2)
            pg.evaluate('window.__nook.setJoy(0, 1)')
            adv(0.7, True); shot('walk_back')
            pg.evaluate('window.__nook.setJoy(0, 0)')
            adv(0.7)
            pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')

        if SET in ('all', 'greet'):
            pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
            setview(PI + 0.06, 0.10, 4.2)
            adv(0.2)
            print('greet start:', pg.evaluate('window.__nook.play("wave")'))
            for k in range(9):
                adv(0.26, True)
                s = pg.evaluate('window.__nook.state()')['char']
                print('greet', k, 'active', s['rig']['greetActive'], 'gw', s['rig']['greetWeight'], 'gt', s['rig']['greetT'], 'deg', json.dumps(s['rig']['deg']))
                shot(f'greet_{k}', 200)
                if k == 3:
                    setview(PI + 0.06, 0.10, 2.0)
                    adv(0.02, True); shot('greet_closeup', 250); probe('greet')
                    setview(PI + 0.06, 0.10, 4.2)
            s = pg.evaluate('window.__nook.state()')['char']
            print('greet end:', s['rig']['greetActive'], s['rig']['greetWeight'], 'idleT', s['rig']['idleTime'])
            shot('greet_after')
            # 오른쪽 옆에서도 확인
            pg.evaluate('window.__nook.play("wave")')
            adv(0.55)
            setview(PI + 1.45, 0.10, 2.6)
            shot('greet_side')
            adv(3.0)
            setview(0.05, 0.09, 8.2)
            pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')

        if SET in ('all', 'face'):
            pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
            setview(PI + 0.06, 0.05, 0.8)
            adv(0.3, True); shot('face_idle', 350); probe('face_idle')
            pg.evaluate('window.__nook.setJoy(0, -1)')
            adv(0.35, True); shot('face_walk', 350); probe('face_walk')
            s = pg.evaluate('window.__nook.state()')['char']
            print('face_walk walk', s['walk'], 'w', s['rig']['weight'], 'deg', json.dumps(s['rig']['deg']))
            pg.evaluate('window.__nook.setJoy(0, 0)')
            adv(0.8)
            pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
            setview(PI + 0.06, 0.05, 0.8)
            pg.evaluate('window.__nook.play("wave")')
            adv(0.6, True); shot('face_greet', 350); probe('face_greet')
            adv(2.4)
            pg.evaluate('window.__nook.setView({yaw:0.05,pitch:0.09,dist:8.2})')

        if SET in ('all', 'room'):
            pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
            setview(0.05, 0.09, 8.2)
            pg.evaluate('window.__nook.enterGate("water")')
            adv(1.0, True); shot('room_water', 350)
            pg.evaluate('window.__nook.exitRoom()'); adv(1.0)
        print('logs:', logs[:10])
        b.close()
    srv.shutdown()


if __name__ == '__main__':
    main()
