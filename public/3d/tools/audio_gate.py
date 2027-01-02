#!/usr/bin/env python3
"""Nook 3D · 오디오 게이트 검증 — 첫 사용자 제스처 전에는 AudioContext를 만들지 않는다 (자동재생 차단 경고 0)
   python3 tools/audio_gate.py
   - 로컬 서버(8935)에서 모바일(393×852)·데스크톱(1280×720) 새 세션으로 확인
   - 헤드리스 Chromium은 자동재생 정책을 강제하지 않으므로(그리고 navigator.userActivation 이 로드 직후부터 true),
     페이지 스크립트보다 먼저 주입한 래퍼가 실제 사용자 제스처(pointerdown·touchstart·keydown·click)를 직접 세어
     첫 제스처 전에 AudioContext 생성·resume()을 하면 라이브에서 봤던 것과 같은 경고를 console.warn으로 찍고 위반으로 센다.
   - 확인: 로딩 직후 생성 0·경고 0 / 첫 제스처(터치·키보드·버튼) 뒤 생성 1·경고 0·ctxState running·amb 재생
           / 방 진입 시 장면 전환 · UI 차임 · 발소리 / 콘솔 에러 0 · 외부 요청 0
   보고서: tools/audio_gate_report.json
"""
import os, sys, json, time, threading
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw-browsers')
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/.pw-libs/usr/lib/x86_64-linux-gnu')

from http.server import ThreadingHTTPServer
import server as srvmod
from playwright.sync_api import sync_playwright

PORT = 8935
REPORT = os.path.join(ROOT, 'tools', 'audio_gate_report.json')
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']

INIT = r"""
(() => {
  const Native = window.AudioContext || window.webkitAudioContext;
  const WARN = 'The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page.';
  const stats = window.__acStats = { created: 0, resumes: 0, violations: 0, warnings: [] };
  // 헤드리스 Chromium 은 navigator.userActivation 이 로드 직후부터 true 라서, 실제 제스처를 capture 리스너로 직접 센다
  let gestureSeen = false;
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((ev) => window.addEventListener(ev, () => { gestureSeen = true; }, { capture: true, passive: true }));
  const active = () => gestureSeen;
  function Gated() {
    const ctx = new Native(...arguments);
    stats.created++;
    if (!active()) { stats.violations++; stats.warnings.push('create'); console.warn(WARN); }
    const nativeResume = ctx.resume.bind(ctx);
    ctx.resume = function () {
      stats.resumes++;
      if (!active()) { stats.violations++; stats.warnings.push('resume'); console.warn(WARN); }
      return nativeResume();
    };
    return ctx;
  }
  Gated.prototype = Native.prototype;
  window.AudioContext = Gated;
  if (window.webkitAudioContext) window.webkitAudioContext = Gated;
})();
"""

R = {'checks': [], 'data': {}}
FAILS = 0


def ok(name, cond, detail=''):
    global FAILS
    cond = bool(cond)
    R['checks'].append({'name': name, 'pass': cond, 'detail': str(detail)[:400]})
    if not cond:
        FAILS += 1
    print(('PASS ' if cond else 'FAIL ') + name + (('  ' + str(detail)[:200]) if detail != '' else ''))


def watch(pg):
    b = {'errors': [], 'acwarn': [], 'reqs': [], 'failed': []}
    pg.on('console', lambda m: (b['errors'].append(m.text[:240]) if m.type == 'error' else None,
                                b['acwarn'].append(m.text[:240]) if 'AudioContext' in m.text else None))
    pg.on('pageerror', lambda e: b['errors'].append('PAGEERROR:' + str(e)[:240]))
    pg.on('request', lambda r: b['reqs'].append(r.url))
    pg.on('response', lambda r: b['failed'].append((r.status, r.url)) if r.status >= 400 else None)
    pg.add_init_script(INIT)
    return b


def audio(pg):
    return pg.evaluate('window.__nook.state().audio')


def stats(pg):
    return pg.evaluate('window.__acStats')


def open_page(b, vp, touch=False):
    kw = dict(viewport=vp, device_scale_factor=2 if touch else 1)
    if touch:
        kw.update(has_touch=True, is_mobile=True)
    ctx = b.new_context(**kw)
    pg = ctx.new_page()
    w = watch(pg)
    pg.goto(f'http://127.0.0.1:{PORT}/index.html', wait_until='load', timeout=90000)
    pg.wait_for_function('window.__nook && window.__nook.ready === true', timeout=120000)
    pg.wait_for_timeout(1200)
    return ctx, pg, w


def main():
    srv = ThreadingHTTPServer(('127.0.0.1', PORT), srvmod.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=ARGS)

            # ── 1) 모바일: 로딩 직후(제스처 전) — AudioContext 생성 0 · 경고 0 ──
            ctx, pg, w = open_page(b, {'width': 393, 'height': 852}, touch=True)
            pg.evaluate('window.__nook.advance(1/60, true)')
            pg.wait_for_timeout(1800)
            pg.evaluate("(() => { for (let i = 0; i < 90; i++) window.__nook.advance(1/60, false); })()")  # 1.5초치 프레임 진행 = 재시도 없음 확인
            a0, s0 = audio(pg), stats(pg)
            R['data']['before_gesture'] = {'audio': a0, 'stats': s0}
            ok('M1 loading: no AudioContext created before any gesture (0)', s0['created'] == 0 and a0['started'] is False and a0['ctxState'] == 'none', s0)
            ok('M2 loading: zero autoplay warnings / violations', s0['violations'] == 0 and s0['warnings'] == [] and len(w['acwarn']) == 0, (s0, w['acwarn'][:2]))
            ok('M3 loading: scene wanted but not started (want=scene=meadow, playing False)', a0['want'] == 'meadow' and a0['scene'] == 'meadow' and a0['label'] == '푸른 초원' and a0['unlocked'] is False and a0['playing'] is False, a0)

            # ── 2) 첫 제스처 = 화면 터치 → 오디오 활성화 · 경고 0 ──
            pg.touchscreen.tap(230, 300)
            pg.wait_for_timeout(1200)
            a1, s1 = audio(pg), stats(pg)
            R['data']['after_touch'] = {'audio': a1, 'stats': s1}
            ok('M4 first touch unlocks audio: ctx created once, running, amb playing', s1['created'] == 1 and a1['unlocked'] is True and a1['started'] is True and a1['ctxState'] == 'running' and a1['playing'] is True, (s1, a1))
            ok('M5 first touch: zero autoplay warnings (created inside the gesture)', s1['violations'] == 0 and len(w['acwarn']) == 0, (s1, w['acwarn'][:2]))
            ok('M6 meadow ambience is the scene that was queued at boot', a1['scene'] == 'meadow' and a1['label'] == '푸른 초원' and a1['want'] == 'meadow', a1)

            # UI 차임 — 모션 칩 탭
            pg.click('#btnMotion'); pg.wait_for_timeout(250)
            pg.click('#motionTray .mchip'); pg.wait_for_timeout(250)
            a2 = audio(pg)
            ok('M7 UI chime plays after unlock (motion chip tap → chimes +1)', a2['chimes'] >= 1, a2)

            # 발소리 — 조이스틱으로 걷기 (실제 터치 드래그)
            box = pg.locator('#joy').bounding_box()
            cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
            pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx + 30, cy - 30, steps=3)
            pg.evaluate("(() => { for (let i = 0; i < 120; i++) window.__nook.advance(1/60, false); })()")
            pg.mouse.up(); pg.wait_for_timeout(200)
            a3 = audio(pg)
            st3 = pg.evaluate('window.__nook.state()')
            ok('M8 joystick walk still moves the character and plays footsteps (steps +1)', a3['steps'] >= 1 and st3['char']['x'] != 0 or st3['char']['z'] != 0, (a3['steps'], st3['char']['x'], st3['char']['z']))

            # 방 진입 → 장면 전환 (제스처 밖 sim 스텝에서도 크래시·경고 없음)
            pg.evaluate("window.__nook.enterGate('water')")
            pg.evaluate("(() => { for (let i = 0; i < 80; i++) window.__nook.advance(1/60, false); })()")
            pg.wait_for_timeout(300)
            a4, s4 = audio(pg), stats(pg)
            ok('M9 room entry switches ambience to 수 · 빗소리 (same ctx, still playing)', a4['scene'] == 'water' and a4['label'] == '수 · 빗소리' and a4['playing'] is True and s4['created'] == 1 and a4['ctxState'] == 'running', (a4, s4))
            pg.evaluate('window.__nook.exitRoom()')
            pg.evaluate("(() => { for (let i = 0; i < 80; i++) window.__nook.advance(1/60, false); })()")
            pg.wait_for_timeout(300)
            a5 = audio(pg)
            ok('M10 returning to meadow restores meadow ambience', a5['scene'] == 'meadow' and a5['label'] == '푸른 초원' and a5['playing'] is True, a5)

            # 음소거 토글
            pg.click('#btnMute'); pg.wait_for_timeout(200); m_on = audio(pg)['muted']
            pg.click('#btnMute'); pg.wait_for_timeout(200); m_off = audio(pg)['muted']
            ok('M11 mute toggle still works (on → off)', m_on is True and m_off is False, (m_on, m_off))

            ext = [u for u in w['reqs'] if not (u.startswith(f'http://127.0.0.1:{PORT}') or u.startswith('data:') or u.startswith('blob:'))]
            ok('M12 zero console/page errors · zero failed responses · zero external requests · zero AC warnings (whole session)', len(w['errors']) == 0 and len(w['failed']) == 0 and len(ext) == 0 and len(w['acwarn']) == 0, (w['errors'][:2], w['failed'][:2], ext[:2], w['acwarn'][:2]))
            R['data']['mobile_end'] = {'audio': audio(pg), 'stats': stats(pg), 'acwarn': w['acwarn']}
            ctx.close()

            # ── 3) 데스크톱: 첫 제스처가 키보드(W) ──
            ctx, pg, w = open_page(b, {'width': 1280, 'height': 720})
            s0 = stats(pg); a0 = audio(pg)
            ok('D1 desktop loading: no AudioContext before gesture', s0['created'] == 0 and a0['ctxState'] == 'none' and len(w['acwarn']) == 0, s0)
            pg.keyboard.down('w'); pg.wait_for_timeout(700); pg.keyboard.up('w')
            pg.wait_for_timeout(600)
            a1, s1 = audio(pg), stats(pg)
            ok('D2 keyboard first gesture unlocks audio (created once, running, amb playing, warnings 0)', s1['created'] == 1 and a1['ctxState'] == 'running' and a1['playing'] is True and s1['violations'] == 0 and len(w['acwarn']) == 0, (s1, a1))
            st = pg.evaluate('window.__nook.state()')
            ok('D3 keyboard W still walks after audio gate change', st['char']['z'] < -5.5, st['char']['z'])
            ext_d = [u for u in w['reqs'] if not (u.startswith(f'http://127.0.0.1:{PORT}') or u.startswith('data:') or u.startswith('blob:'))]
            ok('D4 desktop session: zero errors/warnings/external', len(w['errors']) == 0 and len(w['failed']) == 0 and len(w['acwarn']) == 0 and len(ext_d) == 0, (w['errors'][:2], w['acwarn'][:2], w['failed'][:2], ext_d[:3]))
            ctx.close()

            # ── 4) 모바일: 첫 제스처가 버튼 탭(#btnMute) ──
            ctx, pg, w = open_page(b, {'width': 393, 'height': 852}, touch=True)
            pg.click('#btnMute'); pg.wait_for_timeout(700)
            a1, s1 = audio(pg), stats(pg)
            ok('B1 button-tap first gesture unlocks audio (created once, running, warnings 0)', s1['created'] == 1 and a1['ctxState'] == 'running' and a1['playing'] is True and s1['violations'] == 0 and len(w['acwarn']) == 0, (s1, a1))
            pg.click('#btnMute'); pg.wait_for_timeout(300)
            ok('B2 button session: mute off again and zero errors', audio(pg)['muted'] is False and len(w['errors']) == 0 and len(w['acwarn']) == 0, w['errors'][:2])
            ctx.close()
            b.close()
    finally:
        srv.shutdown()
    R['summary'] = {'total': len(R['checks']), 'pass': len(R['checks']) - FAILS, 'fail': FAILS}
    json.dump(R, open(REPORT, 'w'), ensure_ascii=False, indent=1)
    print(f"\n=== {R['summary']['pass']}/{R['summary']['total']} PASS ===")
    return 0 if FAILS == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
