#!/usr/bin/env python3
"""폰 터치 검증 — ① 옷걸이·사람·✦ 버튼 '탭'으로 열림 ② 모션 칩 탭 ③ 조이스틱 드래그 ④ 두 손가락 핀치(축소·확대).

  python3 tools/mobile_touch.py [--live] [--tag fix_touch]
  검증 뷰포트: 390×844(DPR3) · 360×640(DPR2) · 844×390(DPR2), has_touch=True, is_mobile=True
  스크린샷: /workspace/downloads/nook-3d-final/live_v7/{tag}_{w}x{h}_{name}.png
  리포트:    /workspace/downloads/nook-3d-final/live_v7/{tag}_report.json
"""
import os, sys, json, time, threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw-browsers')
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/.pw-libs/usr/lib/x86_64-linux-gnu')
from playwright.sync_api import sync_playwright

ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
OUT = '/workspace/downloads/nook-3d-final/live_v7'
LIVE = '--live' in sys.argv
TAG = 'fix_touch'
if '--tag' in sys.argv:
    TAG = sys.argv[sys.argv.index('--tag') + 1]
PORT = 8938
VIEWS = [(390, 844, 3), (360, 640, 2), (844, 390, 2)]
R = {'checks': [], 'views': {}}
FAILS = 0


def ok(name, cond, detail=''):
    global FAILS
    cond = bool(cond)
    R['checks'].append({'name': name, 'pass': cond, 'detail': str(detail)[:400]})
    if not cond:
        FAILS += 1
    print(('PASS ' if cond else 'FAIL ') + name + ('  ' + str(detail)[:240] if detail != '' else ''))


CENTER_JS = """
(sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return {x: r.left + r.width/2, y: r.top + r.height/2, l: r.left, t: r.top, r: r.right, b: r.bottom}; }
"""
HIT_JS = """
([x, y]) => { const el = document.elementFromPoint(x, y); if (!el) return null;
  const cls = typeof el.className === 'string' ? el.className : ((el.className && el.className.baseVal) || '');
  return el.id || cls || el.tagName.toLowerCase(); }
"""


def main():
    srv = None
    base = 'https://nook-nkhy.onrender.com/3d/index.html'
    if not LIVE:
        from http.server import ThreadingHTTPServer
        import server as srvmod
        srv = ThreadingHTTPServer(('127.0.0.1', PORT), srvmod.Handler)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{PORT}/index.html'
    os.makedirs(OUT, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        for (W, H, DPR) in VIEWS:
            tag = f'{W}x{H}'
            V = {}
            ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DPR, has_touch=True, is_mobile=True)
            pg = ctx.new_page()
            cdp = ctx.new_cdp_session(pg)
            cons, errs, bad = [], [], []
            pg.on('console', lambda m: cons.append(m.text[:200]) if m.type == 'error' else None)
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            pg.on('response', lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
            t0 = time.time()
            pg.goto(base, wait_until='load', timeout=120000)
            pg.wait_for_function('window.__nook && window.__nook.ready === true', timeout=180000)
            V['load_s'] = round(time.time() - t0, 1)
            pg.wait_for_timeout(300)
            pg.evaluate('window.__nook.hideLoader(); window.__nook.hideHint(); window.__nook.setCapture(true);')

            def snap(name):
                pg.evaluate('window.__nook.advance(1/60, true)')
                pg.wait_for_timeout(200)
                path = f'{OUT}/{TAG}_{tag}_{name}.png'
                pg.screenshot(path=path)
                V.setdefault('shots', {})[name] = path
                return path

            def st():
                return pg.evaluate('window.__nook.state()')

            def center(sel):
                c = pg.evaluate(CENTER_JS, sel)
                assert c, sel
                return c

            def hit(x, y):
                return pg.evaluate(HIT_JS, [x, y])

            def tap_sel(sel, wait=450):
                c = center(sel)
                pg.touchscreen.tap(c['x'], c['y'])
                pg.wait_for_timeout(wait)
                return c

            # ── 1) 실제 탭: 옷걸이(옷장) ──
            sel_list = ['#btnCloset', '#btnHair', '#btnMotion']
            V['hits_closed'] = {}
            for s in sel_list:
                c = center(s)
                V['hits_closed'][s] = hit(c['x'], c['y'])
            ok(f'{tag} 옷걸이 버튼 중심의 최상위 요소가 버튼(가려지지 않음)', V['hits_closed']['#btnCloset'] in ('btnCloset', 'svg', 'path'),
               f"{V['hits_closed']['#btnCloset']} @ {center('#btnCloset')}")
            ok(f'{tag} 사람 버튼 중심이 가려지지 않음', V['hits_closed']['#btnHair'] in ('btnHair', 'svg', 'path'), V['hits_closed']['#btnHair'])
            ok(f'{tag} ✦ 버튼 중심이 가려지지 않음', V['hits_closed']['#btnMotion'] in ('btnMotion', 'svg', 'path'), V['hits_closed']['#btnMotion'])
            tap_sel('#btnCloset', 650)
            s1 = st()
            snap('closet_open')
            ok(f'{tag} 옷걸이 탭 → 옷장 열림 (closet.open)', s1['closet'].get('open') is True, s1['closet'])
            tap_sel('#btnClosetClose', 650)
            s2 = st()
            ok(f'{tag} 옷장 닫기 버튼 탭 → 닫힘', s2['closet'].get('open') is False, s2['closet'])
            # 다시 한 번 열고 화면(초원)을 탭하면 닫히는지(기존 동작)
            tap_sel('#btnCloset', 550)
            s3 = st()
            ok(f'{tag} 옷걸이 두 번째 탭 → 다시 열림', s3['closet'].get('open') is True, s3['closet'])
            pg.touchscreen.tap(W * 0.5, H * 0.12)  # 옷장 시트 위(초원) — 가로 844×390에서도 시트(y≥90) 밖
            pg.wait_for_timeout(650)
            s4 = st()
            ok(f'{tag} 옷장 열린 채 초원 탭 → 닫힘', s4['closet'].get('open') is False, s4['closet'])

            # ── 2) 사람(머리 줄) 탭 ──
            tap_sel('#btnHair', 450)
            s5 = st()
            snap('hair_open')
            ok(f'{tag} 사람 버튼 탭 → 머리 줄 열림', s5['ui']['hairTray'] is True, s5['ui'])
            # 머리 3번째 칸 탭 → 헤어 변경
            c = center('#hairTray .wh-btn:nth-child(3)')
            V['hit_wh'] = hit(c['x'], c['y'])
            pg.touchscreen.tap(c['x'], c['y'])
            pg.wait_for_timeout(350)
            s6 = st()
            toasted = pg.evaluate("document.querySelector('#toast').classList.contains('show') ? document.querySelector('#toast').textContent : ''")
            ok(f'{tag} 머리 3번째 칸 탭 → 머리 변경·토스트', ('3' in toasted) and (s6['char'].get('hair') in (2, 3, '2', '3') or toasted.startswith('머리 3')), f"toast={toasted!r} hair={s6['char'].get('hair')}")
            tap_sel('#btnHair', 450)
            s7 = st()
            ok(f'{tag} 사람 버튼 다시 탭 → 머리 줄 닫힘', s7['ui']['hairTray'] is False, s7['ui'])

            # ── 3) ✦ 모션 칩 탭 ──
            tap_sel('#btnMotion', 450)
            s8 = st()
            ok(f'{tag} ✦ 버튼 탭 → 모션 칩 줄 열림', s8['ui']['motionTray'] is True, s8['ui'])
            chips = pg.evaluate("Array.from(document.querySelectorAll('#motionTray .mchip')).map(e => { const r = e.getBoundingClientRect(); return {t: e.textContent, x: r.left + r.width/2, y: r.top + r.height/2}; })")
            V['chips'] = chips
            V['chip_hits'] = []
            for c in chips:
                tap_sel_xy = (c['x'], c['y'])
                h = hit(c['x'], c['y'])
                V['chip_hits'].append(h)
                pg.touchscreen.tap(c['x'], c['y'])
                pg.wait_for_timeout(260)
                toast = pg.evaluate("document.querySelector('#toast').classList.contains('show') ? document.querySelector('#toast').textContent : ''")
                ok(f'{tag} 모션 칩 "{c["t"]}" 탭 → 토스트 "{c["t"]}"', toast == c['t'] and h == 'mchip', f'hit={h} toast={toast!r}')
            snap('motion_after_tap')
            tap_sel('#btnMotion', 350)

            # ── 4) 조이스틱 드래그(마우스 포인터로 같은 경로) ──
            pg.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI}); window.__nook.setView({yaw:0.05,pitch:0.09,dist:8.2})')
            jc = center('#joy')
            V['joy_hit'] = hit(jc['x'], jc['y'])
            ok(f'{tag} 조이스틱 중심 최상위 요소 = 조이스틱(#joy)', V['joy_hit'] in ('joy', 'joyKnob'), V['joy_hit'])
            z0 = st()['char']['z']
            pg.mouse.move(jc['x'], jc['y'])
            pg.mouse.down()
            pg.mouse.move(jc['x'], jc['y'] - 28, steps=4)
            pg.evaluate('(() => { for (let i=0;i<60;i++) window.__nook.advance(1/60, false); })()')
            z1 = st()['char']['z']
            pg.mouse.up()
            ok(f'{tag} 조이스틱 위로 끌기 → 앞으로 걸음', z1 < z0 - 0.8, f'z {z0} → {z1}')

            # ── 5) 두 손가락 핀치 (CDP 터치) ──
            pg.evaluate('window.__nook.setView({yaw:0.05, pitch:0.09, dist:6.0}); window.__nook.setChar({x:0,z:-5,heading:Math.PI})')

            def advance(sec):
                n = int(round(sec * 60))
                pg.evaluate("(n) => { for (let i=0;i<n;i++) window.__nook.advance(1/60, false); }", n)

            def pinch(x1a, x2a, x1b, x2b, y, steps=8, hold=0.0):
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x1a, 'y': y, 'id': 1}, {'x': x2a, 'y': y, 'id': 2}]})
                pg.wait_for_timeout(40)
                for i in range(1, steps + 1):
                    t = i / steps
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x1a + (x1b - x1a) * t, 'y': y, 'id': 1}, {'x': x2a + (x2b - x2a) * t, 'y': y, 'id': 2}]})
                    pg.wait_for_timeout(25)
                if hold:
                    pg.wait_for_timeout(int(hold * 1000))
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                pg.wait_for_timeout(80)

            cx, cy = W * 0.5, H * 0.42
            # 줌인(핀치 아웃: 손가락 벌리기) → 카메라 가까워짐
            a0 = st()['cam']
            pinch(cx - 30, cx + 30, cx - 95, cx + 95, cy)
            a1 = st()['cam']
            advance(0.6)
            a2 = st()['cam']
            snap('pinch_out')
            ok(f'{tag} 핀치 아웃(벌리기) → distTarget 감소(확대)', a1['distTarget'] < a0['distTarget'] * 0.9, f"{a0['distTarget']} → {a1['distTarget']}")
            ok(f'{tag} 핀치 아웃 후 카메라 실제 거리(dist)가 따라 줄어듦', a2['dist'] < a0['dist'] * 0.93, f"{a0['dist']} → {a2['dist']}")
            ok(f'{tag} 핀치 중 궤도(yaw)는 거의 안 돌아감', abs(a1['yaw'] - a0['yaw']) < 0.05, f"yaw {a0['yaw']} → {a1['yaw']}")
            # 줌아웃(핀치 인: 손가락 모으기) → 카메라 멀어짐
            b0 = st()['cam']
            pinch(cx - 95, cx + 95, cx - 30, cx + 30, cy)
            b1 = st()['cam']
            advance(0.6)
            b2 = st()['cam']
            ok(f'{tag} 핀치 인(모으기) → distTarget 증가(축소)', b1['distTarget'] > b0['distTarget'] * 1.1, f"{b0['distTarget']} → {b1['distTarget']}")
            ok(f'{tag} 핀치 인 후 카메라 실제 거리(dist)가 따라 늘어남', b2['dist'] > b0['dist'] * 1.07, f"{b0['dist']} → {b2['dist']}")
            # 연속 핀치: 8회 반복 아웃 → 최소 거리까지 줄고 0.8 아래로는 안 내려감
            for _ in range(8):
                pinch(cx - 20, cx + 20, cx - 110, cx + 110, cy, steps=5)
            c1 = st()['cam']
            ok(f'{tag} 핀치 아웃 반복 → 최소 거리 0.8 하한 유지', 0.8 <= c1['distTarget'] <= 0.85, c1['distTarget'])
            # 반대로 쭉 벌리기(인) → 12.5 상한
            for _ in range(10):
                pinch(cx - 110, cx + 110, cx - 20, cx + 20, cy, steps=5)
            d1 = st()['cam']
            ok(f'{tag} 핀치 인 반복 → 최대 거리 12.5 상한 유지', 12.45 <= d1['distTarget'] <= 12.5, d1['distTarget'])
            # 아래쪽(예전에 투명 조이스틱 판이 덮던 영역, 세로 화면)에서 시작한 핀치도 동작
            if H > W:
                pg.evaluate('window.__nook.setView({yaw:0.05, pitch:0.09, dist:6.0})')
                e0 = st()['cam']
                pinch(150, 230, 145, 250, H - 170, steps=6)
                e1 = st()['cam']
                ok(f'{tag} 화면 아래(옛 조이스틱 판 자리) 핀치도 동작', abs(e1['distTarget'] - e0['distTarget']) > 0.3, f"{e0['distTarget']} → {e1['distTarget']}")

            ok(f'{tag} 콘솔 에러 0', len(cons) == 0, cons[:2])
            ok(f'{tag} 페이지 에러 0', len(errs) == 0, errs[:2])
            ok(f'{tag} 실패 응답 0', len(bad) == 0, bad[:2])
            V['console_errors'] = cons
            V['page_errors'] = errs
            R['views'][tag] = V
            ctx.close()
        b.close()
    if srv:
        srv.shutdown()
    R['summary'] = {'total': len(R['checks']), 'pass': len(R['checks']) - FAILS, 'fail': FAILS}
    json.dump(R, open(f'{OUT}/{TAG}_report.json', 'w'), ensure_ascii=False, indent=1)
    print(f"\n=== {R['summary']['pass']}/{R['summary']['total']} PASS ===")
    return 0 if FAILS == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
