#!/usr/bin/env python3
"""세로(폰)/가로 화면에서 하단 UI(모션 칩·머리 줄·독·조이스틱) 배치 검증 + 스크린샷.

  python3 tools/mobile_layout.py [--live] [--tag fix_mobile]
  - 로컬: tools/mobile_layout.py
  - 라이브: tools/mobile_layout.py --live   (https://nook-nkhy.onrender.com/3d/index.html)

검증(뷰포트 390×844 · 360×640 · 844×390):
  - 모션 칩 7개·머리 8칸·독 버튼 3개가 모두 뷰포트 안(왼쪽 ≥0, 오른쪽 ≤ viewport width)
  - 칩/트레이가 조이스틱(#joy)과 겹치지 않음(겹친 넓이 0), 독 버튼도 조이스틱과 겹치지 않음
  - 트레이가 화면을 가로로 넘치지 않음(오른쪽 끝 ≤ viewport width)
  - 콘솔 에러 0
스크린샷: /workspace/downloads/nook-3d-final/live_v7/{tag}_{w}x{h}_{motion|hair}.png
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
TAG = 'fix_mobile'
if '--tag' in sys.argv:
    TAG = sys.argv[sys.argv.index('--tag') + 1]
PORT = 8937
VIEWS = [(390, 844, 3), (360, 640, 2), (844, 390, 2)]
R = {'checks': [], 'views': {}}
FAILS = 0


def ok(name, cond, detail=''):
    global FAILS
    cond = bool(cond)
    R['checks'].append({'name': name, 'pass': cond, 'detail': str(detail)[:400]})
    if not cond:
        FAILS += 1
    print(('PASS ' if cond else 'FAIL ') + name + ('  ' + str(detail)[:200] if detail != '' else ''))


JS_RECT = """
() => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const rc = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return {l:+r.left.toFixed(1), t:+r.top.toFixed(1), r:+r.right.toFixed(1), b:+r.bottom.toFixed(1), w:+r.width.toFixed(1), h:+r.height.toFixed(1)}; };
  const tray = document.querySelector('#motionTray');
  const hair = document.querySelector('#hairTray');
  const dock = document.querySelector('#dock');
  const joy = document.querySelector('#joy');
  const chips = Array.from(document.querySelectorAll('#motionTray .mchip')).map(e => ({text: e.textContent, ...rc(e)}));
  const wh = Array.from(document.querySelectorAll('#hairTray .wh-btn')).map(e => rc(e));
  const dockBtns = Array.from(document.querySelectorAll('#dock .dock-btn')).map(e => rc(e));
  return {vw, vh, dpr: window.devicePixelRatio, tray: rc(tray), hair: rc(hair), dock: rc(dock), joy: rc(joy),
          chips, wh, dockBtns,
          motionOff: tray.classList.contains('off'), hairOff: hair.classList.contains('off')};
}
"""


def inter(a, b):
    if not a or not b:
        return 0.0
    w = min(a['r'], b['r']) - max(a['l'], b['l'])
    h = min(a['b'], b['b']) - max(a['t'], b['t'])
    return round(max(0.0, w) * max(0.0, h), 1) if w > 0 and h > 0 else 0.0


def inside(rect, vw, vh, tol=0.5):
    return rect['l'] >= -tol and rect['t'] >= -tol and rect['r'] <= vw + tol and rect['b'] <= vh + tol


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
            V = {'vw': W, 'vh': H}
            ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DPR, has_touch=True, is_mobile=True)
            pg = ctx.new_page()
            cons, errs, bad = [], [], []
            pg.on('console', lambda m: cons.append(m.text[:200]) if m.type == 'error' else None)
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            pg.on('response', lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
            t0 = time.time()
            pg.goto(base, wait_until='load', timeout=120000)
            pg.wait_for_function('window.__nook && window.__nook.ready === true', timeout=180000)
            load_s = round(time.time() - t0, 1)
            pg.wait_for_timeout(300)
            pg.evaluate('window.__nook.hideLoader(); window.__nook.hideHint(); window.__nook.setCapture(true);')
            V['load_s'] = load_s

            def snap(mode, name):
                pg.evaluate('window.__nook.advance(1/60, true)')
                pg.wait_for_timeout(250)
                path = f'{OUT}/{TAG}_{tag}_{name}.png'
                pg.screenshot(path=path)
                V.setdefault('shots', {})[name] = path
                return path

            # 기본(트레이 닫힘): 독·조이스틱
            pg.evaluate('window.__nook.toggleTray("motion", false); window.__nook.toggleTray("hair", false);')
            pg.wait_for_timeout(120)
            snap('base', 'base')
            d = pg.evaluate(JS_RECT)
            V['base'] = {'joy': d['joy'], 'dock': d['dock'], 'dockBtns': d['dockBtns']}
            ok(f'{tag} 독 버튼 3개 뷰포트 안', all(inside(x, d['vw'], d['vh']) for x in d['dockBtns']) and len(d['dockBtns']) == 3, [x['l'] for x in d['dockBtns']] + [x['r'] for x in d['dockBtns']])
            ok(f'{tag} 조이스틱 뷰포트 안', inside(d['joy'], d['vw'], d['vh']), d['joy'])
            dov = [inter(x, d['joy']) for x in d['dockBtns']]
            ok(f'{tag} 기본: 독 버튼이 조이스틱과 겹치지 않음', sum(dov) == 0, f'overlap={dov}')

            # 모션 칩 줄 열기(버튼 클릭)
            pg.evaluate('document.querySelector("#btnMotion").click()')
            pg.wait_for_timeout(120)
            snap('motion', 'motion')
            d = pg.evaluate(JS_RECT)
            V['motion'] = {'tray': d['tray'], 'chips': d['chips'], 'joy': d['joy'], 'dock': d['dock'], 'dockBtns': d['dockBtns']}
            ok(f'{tag} 모션 트레이 열림·칩 7개', (not d['motionOff']) and len(d['chips']) == 7, [c['text'] for c in d['chips']])
            ok(f'{tag} 모션 칩 7개 모두 뷰포트 안', all(inside(c, d['vw'], d['vh']) for c in d['chips']),
               'maxRight=%s vw=%s minLeft=%s' % (max(c['r'] for c in d['chips']), d['vw'], min(c['l'] for c in d['chips'])))
            ok(f'{tag} 모션 트레이 뷰포트 안', inside(d['tray'], d['vw'], d['vh']), d['tray'])
            cov = [inter(c, d['joy']) for c in d['chips']]
            ok(f'{tag} 모션 칩이 조이스틱에 가리지 않음', sum(cov) == 0, f'overlap={cov}')
            tov = inter(d['tray'], d['joy'])
            ok(f'{tag} 모션 트레이와 조이스틱 겹침 0', tov == 0, f'overlap={tov}')
            dtov = [inter(x, d['tray']) for x in d['dockBtns']]
            ok(f'{tag} 모션 트레이가 독 버튼을 덮지 않음', sum(dtov) == 0, f'overlap={dtov}')

            # 머리 줄 열기(버튼 클릭)
            pg.evaluate('document.querySelector("#btnHair").click()')
            pg.wait_for_timeout(120)
            snap('hair', 'hair')
            d = pg.evaluate(JS_RECT)
            V['hair'] = {'tray': d['hair'], 'wh': d['wh'], 'joy': d['joy']}
            ok(f'{tag} 머리 트레이 열림·8칸', (not d['hairOff']) and len(d['wh']) == 8, len(d['wh']))
            ok(f'{tag} 머리 8칸 모두 뷰포트 안', all(inside(c, d['vw'], d['vh']) for c in d['wh']),
               'maxRight=%s vw=%s minLeft=%s' % (max(c['r'] for c in d['wh']), d['vw'], min(c['l'] for c in d['wh'])))
            hov = [inter(c, d['joy']) for c in d['wh']]
            ok(f'{tag} 머리 칸이 조이스틱에 가리지 않음', sum(hov) == 0, f'overlap={hov}')
            ok(f'{tag} 머리 트레이 뷰포트 안', inside(d['hair'], d['vw'], d['vh']), d['hair'])

            pg.evaluate('document.querySelector("#btnHair").click()')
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
