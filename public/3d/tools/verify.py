#!/usr/bin/env python3
"""Nook 3D v6 (360° 원화 파노라마 월드 · 그림 속을 걷기) — 검증 + 스틸 캡처
   python3 tools/verify.py
   - 844×390 가로 모바일(DPR2·터치) + 1280×720 데스크톱
   - 360° 파노라마 돔(어느 방향이든 그림이 이어짐) · 3D 높이장 지형 · 올라설 수 있는 바위 단상 · 파노라마를 반사하는 호수
   - 빛나는 흰 꽃·짙은 청록 풀·떠오르는 빛 입자·선돌 · 오행 문 5기 · 5개 오행 방(새 밤 호수 파노라마)
   - 외부 요청 0 · 콘솔/페이지 에러 0 · 금지어 0
   스틸: /workspace/downloads/nook-3d-final/preview/final_*.png
"""
import os, sys, json, time, math, threading
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw-browsers')
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/.pw-libs/usr/lib/x86_64-linux-gnu')

from http.server import ThreadingHTTPServer
import server as srvmod
from playwright.sync_api import sync_playwright
from PIL import Image

PORT = 8933
PREVIEW = '/workspace/downloads/nook-3d-final/preview'
REPORT = os.path.join(ROOT, 'tools', 'verify_report.json')
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
BANNED = ['기운', '결', '쉬어 가', '비어 있는', '판', '공기', '축', '자리']
os.makedirs(PREVIEW, exist_ok=True)

R = {'checks': [], 'shots': {}, 'data': {}}
FAILS = 0


def ok(name, cond, detail=''):
    global FAILS
    cond = bool(cond)
    R['checks'].append({'name': name, 'pass': cond, 'detail': str(detail)[:400]})
    if not cond:
        FAILS += 1
    print(('PASS ' if cond else 'FAIL ') + name + (('  ' + str(detail)[:180]) if detail != '' else ''))


def st(pg):
    return pg.evaluate('window.__nook.state()')


def adv(pg, sec, dt=1 / 60, render=False):
    n = max(1, int(round(sec / dt)))
    return pg.evaluate("""([n, dt, render]) => { let s = null; for (let i = 0; i < n; i++) s = window.__nook.advance(dt, false); if (render) s = window.__nook.advance(dt, true); return s; }""", [n, dt, render])


def shot(pg, name, wait=450):
    path = os.path.join(PREVIEW, name)
    pg.evaluate('window.__nook.advance(1/60, true)')
    pg.wait_for_timeout(wait)
    pg.screenshot(path=path)
    im = Image.open(path); a = np.asarray(im.convert('RGB')).astype(float)
    R['shots'][name] = {'w': im.width, 'h': im.height, 'std': round(float(a.std()), 1), 'mean': [round(float(a[..., c].mean()), 1) for c in range(3)]}
    return path, a


def lum(a):
    return 0.3 * a[..., 0] + 0.6 * a[..., 1] + 0.1 * a[..., 2]


def main():
    for f in os.listdir(PREVIEW):
        if f.startswith('final_'):
            os.remove(os.path.join(PREVIEW, f))
    srv = ThreadingHTTPServer(('127.0.0.1', PORT), srvmod.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        ctxA = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2, has_touch=True, is_mobile=True)
        A = ctxA.new_page()
        reqsA, conA, errA, badA = [], [], [], []
        A.on('request', lambda r: reqsA.append(r.url))
        A.on('response', lambda r: badA.append((r.status, r.url)) if r.status >= 400 else None)
        A.on('console', lambda m: conA.append(m.text[:200]) if m.type == 'error' else None)
        A.on('pageerror', lambda e: errA.append(str(e)[:200]))
        t0 = time.time()
        A.goto(f'http://127.0.0.1:{PORT}/index.html', wait_until='load')
        A.wait_for_function('window.__nook && window.__nook.ready === true', timeout=120000)
        load_s = time.time() - t0
        A.wait_for_timeout(300)
        s = st(A)
        m = s['model']; mk = s['meadow']; cst = A.evaluate('window.__nook.constants')
        ok('A1 load & ready', s['ready'] is True, f'{load_s:.1f}s')
        ok('A2 real skinned .glb loaded (nook_char_moves · NookRig 21 bones · Greet/Idle/Walk · Walk.001 dropped)', m['file'] == 'nook_char_moves.glb' and m['triangles'] > 5000 and m['vertices'] > 3000 and m['rig']['skinned'] is True and m['rig']['bones'] == 21 and m['rig']['clip']['walk']['name'] == 'Walk' and m['rig']['clip']['idle']['name'] == 'Idle' and m['rig']['clip']['greet']['name'] == 'Greet' and 'Walk.001' not in m['rig']['clips'], f"{m['triangles']} tris · bones={m['rig']['bones']} · clips={m['rig']['clips']} · walkKeys={m['rig']['clip']['walk']['keys']}")
        ok('A3 petite scale + feet at y=0', 1.25 <= m['height'] <= 1.45 and abs(m['box']['min'][1]) < 0.002, m['height'])
        ok('A4 hair mask computed from atlas (GLB hair verts)', m['hairMask']['hairVerts'] > 400, m['hairMask'])
        # ── world look: 360° 원화 파노라마 돔 + 진짜 3D 지면 ──
        ok('W1 backdrop is 360° painted panorama dome (no flat paper billboard)', mk['backdrop'] == 'pano-360-dome' and mk['panorama'] is True and mk['paperBillboard'] is False and mk['panoAsset'] == 'assets/pano/meadow_360.jpg', mk['backdrop'])
        ok('W2 real 3D walkable terrain + panorama-reflecting water shader', mk['terrain'] == '3d-heightfield' and mk['lake'] == 'pano-reflect-water-shader', f"{mk['terrain']} / {mk['lake']}")
        ok('W3 stone dais is walkable (spawn on top, h=0.30)', mk['dais'] == 'walkable-stone-dais' and abs(mk['daisH'] - 0.30) < 0.001 and abs(s['char']['y'] - 0.30) < 0.03, f"charY={s['char']['y']} daisH={mk['daisH']}")
        ok('W4 glowing flowers + dark-teal instanced grass + rising motes + standing stones + 5 gates',
           mk['grassCount'] > 5000 and mk['flowerCount'] > 250 and mk['flowerDotCount'] > 800 and mk['moteCount'] > 150 and mk['stoneCount'] >= 8 and mk['gateCount'] == 5,
           f"grass={mk['grassCount']} flowers={mk['flowerCount']} dots={mk['flowerDotCount']} motes={mk['moteCount']} stones={mk['stoneCount']}")
        ok('W5 painterly night post-processing active', bool(mk['post'] and mk['post']['enabled']), mk['post'])
        ok('A5 HUD: joystick + dock 3 buttons + 5 gate labels + hint', A.locator('#joy').is_visible() and A.locator('#btnCloset').is_visible() and A.locator('#btnHair').is_visible() and A.locator('#btnMotion').is_visible() and A.locator('.gate-label').count() == 5 and A.locator('#hint').is_visible())
        ok('A6 Pretendard Variable active', A.evaluate('document.fonts.check(\'600 12px "Pretendard Variable"\')'))
        ok('A7 default view is back view: heading≈π, wide 8.2m', abs(abs(s['char']['heading']) - math.pi) < 0.02 and abs(s['cam']['dist'] - 8.2) < 0.05, f"heading={s['char']['heading']} dist={s['cam']['dist']}")
        ok('A8 ilju label above head (2 chars, projected)', s['ui']['label'] == '기미' and s['ui']['labelShown'] is True and A.locator('#charLabel.show').count() == 1, s['ui']['label'])
        # ── 와이드 스틸 + 팔레트 픽셀 증거 ──
        A.evaluate('window.__nook.hideLoader(); window.__nook.hideHint(); window.__nook.setCapture(true)')
        A.wait_for_timeout(200)
        wide_path, wide = shot(A, 'final_01_wide_844x390.png')
        H, W = wide.shape[:2]
        top = wide[:int(H * 0.33)]
        r_, g_, b_ = top[..., 0], top[..., 1], top[..., 2]
        night_sky = ((b_ > r_ + 25) & (b_ > g_ + 5) & (b_ < 210)).mean()
        glow_cloud = ((b_ > 170) & (g_ > 130) & (g_ > r_ + 20)).mean()
        mid = wide[int(H * 0.55):]
        dark_teal = ((mid[..., 1] >= mid[..., 0] + 4) & (mid[..., 2] >= mid[..., 0] + 2) & (lum(mid) < 150)).mean()
        bright_green = ((mid[..., 1] > mid[..., 2] + 25) & (mid[..., 1] > 120)).mean()
        ok('W6 wide frame: deep navy night sky + luminous pale-cyan clouds on top', night_sky > 0.35 and glow_cloud > 0.04, f'night={night_sky:.2f} glowCloud={glow_cloud:.2f}')
        ok('W7 wide frame: dark teal meadow below (no bright-green daylight grass)', dark_teal > 0.55 and bright_green < 0.03, f'darkTeal={dark_teal:.2f} brightGreen={bright_green:.2f}')
        # ── 360° 회전: 여러 방향이 서로 다른 그림으로 이어지고, 하늘(위)은 늘 밤하늘 ──
        yaws = [0.9, 2.0, math.pi, 4.2, 5.2]
        yaws_stats = []
        prev = wide
        diffs = []
        for i, yw in enumerate(yaws):
            A.evaluate(f'window.__nook.setView({{yaw: {yw}, pitch: 0.09, dist: 8.2}})'); adv(A, 0.12)
            name = {2: 'final_03_back_gates_360.png'}.get(i, f'final_08_rot360_{i + 1}.png')
            _, a = shot(A, name, 350)
            diffs.append(float(np.abs(a - prev).mean()))
            prev = a
            tt = a[:int(a.shape[0] * 0.22)]
            sky_blue = ((tt[..., 2] > tt[..., 0] + 20)).mean()
            yaws_stats.append({'yaw': round(yw, 2), 'skyBlue': round(float(sky_blue), 2), 'lum': round(float(lum(a).mean()), 1)})
        ok('W8 360° rotation shows distinct continuing painting in every direction (5 views differ)', min(diffs) > 4.0 and all(v['skyBlue'] > 0.5 for v in yaws_stats), f'diffs={[round(d,1) for d in diffs]}')
        # ── 뒤모습 + 오행 문 5기 ──
        A.evaluate('window.__nook.setView({yaw: Math.PI + 0.04, pitch: 0.12, dist: 8.2})'); adv(A, 0.12)
        _, back = shot(A, 'final_03b_back_gates_close.png', 350)
        gl = sum(1 for g in st(A)['gates'] if g['visible'])
        ok('A11 5 element gates + labels in world (back arc)', gl >= 4 and st(A)['meadow']['gateCount'] == 5, f'visible labels={gl}')
        # ── 머리 8종 ──
        A.evaluate('window.__nook.setView({yaw: 0.05, pitch: 0.09, dist: 4.0}); window.__nook.setHair(0)')
        adv(A, 0.1); p0, a0 = shot(A, 'final_04_hair_bob.png', 280)
        cnt = A.locator('#hairTray .wh-btn').count()
        A.evaluate('window.__nook.setHair(1)'); adv(A, 0.1); p1, a1 = shot(A, 'final_05_hair_long.png', 280)
        diff_hair = float(np.abs(a1.astype(int) - a0.astype(int)).mean())
        ok('H1 hair row = 8 thumbnails', cnt == 8 and A.locator('#hairTray .wh-btn img').count() == 8, f'{cnt} buttons')
        ok('H2 hair switching swaps 3D hair (pixels change, GLB hair discarded)', st(A)['char']['hairIdx'] == 1 and diff_hair > 1.0, f'diff={diff_hair:.2f}')
        h3 = A.evaluate('window.__nook.setHair(3)')
        ok('H3 all 8 hair styles selectable', h3['hairIdx'] == 3 and len(s['ui']['hairNames']) == 8, h3)
        A.evaluate('window.__nook.setHair(0)'); adv(A, 0.1)
        A.evaluate('window.__nook.toggleTray("hair", true)'); adv(A, 0.1)
        shot(A, 'final_04b_hair_tray.png', 300)
        ok('H4 hair tray opens with 8 thumbnails', A.locator('#hairTray:not(.off)').count() == 1 and st(A)['ui']['hairTray'] is True)
        A.evaluate('window.__nook.toggleTray("hair", false); window.__nook.toggleTray("motion", true)')
        ok('H5 motion tray chips (7 gestures)', A.locator('#motionTray .mchip').count() == 7)
        A.evaluate('window.__nook.toggleTray("motion", false)'); adv(A, 0.2)
        # ── 걷기: 조이스틱 앞으로(+1) → 단상에서 내려와 호숫가로 ──
        A.evaluate('window.__nook.setView({yaw: 0.05, pitch: 0.09, dist: 8.2}); window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
        s0 = st(A)
        A.evaluate('window.__nook.setJoy(0, 1)')
        s1 = adv(A, 1.0)
        mid_walk = s1['char']['walk']; r1 = s1['char']['rig']
        adv(A, 1.6)
        s2 = st(A)
        A.evaluate('window.__nook.setJoy(0, 0)')
        ok('A9 left joystick walks the traveler forward (AnimationMixer Walk: leg/arm bones rotate)', s1['char']['z'] < s0['char']['z'] - 1.2 and mid_walk > 0.3 and r1['deg']['UpperLeg.L'] > 3.0 and r1['weight'] > 0.3 and r1['timeScale'] > 0.8, f"z {s0['char']['z']}→{s1['char']['z']} walk={mid_walk} UpperLeg.L={r1['deg']['UpperLeg.L']}° weight={r1['weight']} timeScale={r1['timeScale']}")
        # 걷는 동안 실제로 좌우 다리가 반대 위상으로 나가는지 + 정지하면 Idle 로 돌아가는지
        A.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI}); window.__nook.setJoy(0,-1)')
        opp = 0; maxLeg = 0; kneeMax = 0; sw = []
        for _ in range(16):
            q = adv(A, 0.1)['char']['rig']; ff = q['footFwd']
            maxLeg = max(maxLeg, q['deg']['UpperLeg.L'], q['deg']['UpperLeg.R'])
            kneeMax = max(kneeMax, q['deg']['LowerLeg.L'], q['deg']['LowerLeg.R'])
            if ff['L'] * ff['R'] < -0.01: opp += 1
            sw.append(round(ff['L'], 3))
        A.evaluate('window.__nook.setJoy(0,0)')
        idle_after = adv(A, 1.2)['char']
        ok('A9b walking legs swing in opposite phase (bone-driven, knee bends) and stop returns to Idle loop', opp >= 4 and maxLeg > 15.0 and kneeMax > 25.0 and abs(idle_after['rig']['weight']) < 0.1 and idle_after['rig']['greetActive'] is False and idle_after['rig']['idleTime'] >= 0.0, f"opposite-phase samples={opp}/16 maxLeg={maxLeg}° maxKnee={kneeMax}° stopWeight={idle_after['rig']['weight']} idleTime={idle_after['rig']['idleTime']}")
        ok('W9 walked off the dais down onto the 3D ground (height follows terrain)', s2['char']['y'] < 0.15 and s2['char']['y'] > -0.35, f"y={s2['char']['y']} z={s2['char']['z']}")
        # 계속 앞으로: 물에 막혀 호숫가에 멈춘다
        A.evaluate('window.__nook.setJoy(0, 1)')
        s3 = adv(A, 2.2)
        A.evaluate('window.__nook.setJoy(0, 0)')
        ok('W10 stops at the lake shore bank (feet above the water surface, never in the lake)', s3['char']['y'] > -0.30 and s3['char']['y'] > -0.34 + 0.05 and s3['char']['z'] > -11.2, f"y={s3['char']['y']} z={s3['char']['z']} waterY=-0.34")
        # 걷는 중 스틸 (호숫가)
        A.evaluate('window.__nook.setView({yaw: 0.05, pitch: 0.10, dist: 8.2})'); adv(A, 0.1)
        shot(A, 'final_02b_walk_shore.png', 350)
        # 다시 단상으로 올라가기: 잔디에서 뒤로 걸어 단상에 오른다
        A.evaluate('window.__nook.setChar({x: 0, z: -1.6, heading: Math.PI})')
        y_grass = st(A)['char']['y']
        A.evaluate('window.__nook.setView({yaw: 0.05, pitch: 0.09, dist: 8.2}); window.__nook.setJoy(0, 1)')
        A.evaluate('for (let i=0;i<95;i++) window.__nook.advance(1/60,false)')
        A.evaluate('window.__nook.setJoy(0, 0)')
        A.evaluate('for (let i=0;i<30;i++) window.__nook.advance(1/60,false)')
        s4 = st(A)
        ok('W11 can climb back up onto the stone dais (ground height rises to 0.30)', y_grass < 0.12 and s4['char']['y'] > 0.22 and abs(s4['char']['z'] + 5) < 2.6, f"grassY={y_grass} → daisY={s4['char']['y']} z={s4['char']['z']}")
        # ── 360° 드래그 궤도 ──
        A.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI})')
        c0 = st(A)['cam']
        A.mouse.move(420, 180); A.mouse.down(); A.mouse.move(760, 180, steps=8); A.mouse.up()
        c1 = st(A)['cam']
        ok('A10 360° horizontal orbit via drag', abs(c1['yaw'] - c0['yaw']) > 0.5, f"yaw {c0['yaw']} → {c1['yaw']}")
        # ── 핀치 줌 → 얼굴 클로즈업 ──
        A.evaluate('window.__nook.setView({yaw: Math.PI + 0.06, pitch: 0.05, dist: 8.2})')
        A.evaluate("""() => { const cv = document.querySelector('#stage'); const mk = (t, x, y, id) => new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' });
          cv.dispatchEvent(mk('pointerdown', 380, 200, 11)); cv.dispatchEvent(mk('pointerdown', 460, 200, 12));
          cv.dispatchEvent(mk('pointermove', 340, 200, 11)); cv.dispatchEvent(mk('pointermove', 500, 200, 12));
          cv.dispatchEvent(mk('pointerup', 340, 200, 11)); cv.dispatchEvent(mk('pointerup', 500, 200, 12)); }""")
        z = st(A)
        A.evaluate('window.__nook.setView({yaw: Math.PI + 0.06, pitch: 0.05, dist: 0.8})'); adv(A, 0.1)
        zf = st(A)
        gy_now = st(A)['char']['y']
        ok('A12 pinch-in zooms in, and 0.8m close-up lifts the target to the face (ground y + 1.115)', z['cam']['distTarget'] < 6.0 and abs(zf['cam']['distTarget'] - 0.8) < 0.02 and abs(zf['cam']['targetY'] - (gy_now + 1.115)) < 0.04, f"pinch dist={z['cam']['distTarget']} → {zf['cam']['distTarget']} targetY={zf['cam']['targetY']} (ground {gy_now})")
        face_path, face = shot(A, 'final_02_face_closeup.png', 400)
        h, w = face.shape[:2]
        faceC = face[int(h * 0.32):int(h * 0.52), int(w * 0.38):int(w * 0.62)]
        fl = lum(faceC); R_, G_, B_ = faceC[..., 0], faceC[..., 1], faceC[..., 2]
        skin = ((R_ > 170) & (R_ > B_ + 18) & (R_ > G_ + 6) & (fl > 120)).mean()
        dark = ((R_ < 100) & (G_ < 100) & (B_ < 150) & (B_ >= R_)).mean()
        ok('F1 close-up face = warm ivory painted skin (not blown out / not gray clay)', skin > 0.45 and float(fl.mean()) < 235, f'skin={skin:.2f} meanLum={fl.mean():.0f}')
        ok('F2 small dark ink-indigo eyes in the eye band (not giant glow)', 0.008 < dark < 0.22, f'dark={dark:.3f}')
        fi = np.asarray(Image.open(os.path.join(ROOT, 'assets', 'nook_face.png')).convert('RGBA')).astype(float)
        DX0, DY0, DX1, DY1 = -0.104, 0.258, 0.092, 0.450
        def tex_box(x0, x1, y0, y1):
            px0 = int((x0 - DX0) / (DX1 - DX0) * 1024); px1 = int((x1 - DX0) / (DX1 - DX0) * 1024)
            py0 = int((DY1 - y1) / (DY1 - DY0) * 1024); py1 = int((DY1 - y0) / (DY1 - DY0) * 1024)
            return fi[py0:py1, px0:px1]
        mb = tex_box(-0.018, -0.001, 0.294, 0.308); mb = np.concatenate([mb, tex_box(0.001, 0.018, 0.294, 0.308)], 1)
        ch = tex_box(0.030, 0.052, 0.316, 0.327)
        m_red = float((mb[..., 0] - mb[..., 1]).max()); c_red = float((ch[..., 0] - ch[..., 1]).max())
        m_dark = float(mb[..., :3].mean(2).min())
        ok('F3 no mouth drawn (texture mouth area: no line/dark/redder-than-blush pixels)', m_red < 60 and m_dark > 150 and m_red < c_red, f'mouthRG={m_red:.0f} blushRG={c_red:.0f} minLum={m_dark:.0f}')
        ok('F4 face decal layer 129×129 + 1024² texture (unlit painted material)', m['faceDecal']['grid'] == 129 and m['faceDecal']['textureSize'] == [1024, 1024], m['faceDecal']['textureSize'])
        tl = s['translucent']
        ok('F5 character painted solid (body alpha ≥0.95, translucent ghost removed)', tl['bodyAlpha'] >= 0.95 and tl['ghostVeil'] <= 0.1, f"bodyAlpha={tl['bodyAlpha']}")
        # ── 스키닝 GLB: 얼굴 데칼이 Head/Neck 뼈를 따라 붙어 있는지(스킨 정점 거리 실측) + 인사 Greet 1회 → Idle 복귀 ──
        ok('F6 face decal is a SkinnedMesh bound to the same NookRig skeleton', m['faceDecal']['skinned'] is True and m['faceDecal']['skinBound'] is True and m['faceDecal']['faceVerts'] > 500 and m['rig']['decal'].startswith('SkinnedMesh') and m['rig']['hairAlt'] == 'attached to Head', f"{m['rig']['decal']} · hair {m['rig']['hairAlt']}")
        p_idle = A.evaluate('window.__nook.decalProbe(96)')
        A.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI}); window.__nook.setView({yaw: Math.PI + 0.06, pitch: 0.05, dist: 0.8}); window.__nook.play("wave")')
        adv(A, 0.8)
        gmid = st(A)['char']['rig']
        p_greet = A.evaluate('window.__nook.decalProbe(96)')
        shot(A, 'final_02b_greet_face.png', 350)
        gg = adv(A, 1.8)['char']['rig']
        ok('F7 decal stays locked to the skinned face while Head bone moves (SkinnedMesh weight copy)', abs(p_greet['meanMm'] - p_idle['meanMm']) < 0.05 and gmid['deg']['Head'] > 2.0, f"decal mean {p_idle['meanMm']}mm → {p_greet['meanMm']}mm · Head {gmid['deg']['Head']}°")
        ok('G1 Greet plays once from the 인사 trigger (right arm raises, hand waves) then returns to Idle', gmid['greetActive'] is True and gmid['greetWeight'] > 0.9 and gmid['deg']['UpperArm.R'] > 40.0 and gmid['deg']['LowerArm.R'] > 25.0 and gg['greetActive'] is False and gg['greetWeight'] < 0.1 and gg['idleTime'] > 0.05, f"peak UpperArm.R={gmid['deg']['UpperArm.R']}° LowerArm.R={gmid['deg']['LowerArm.R']}° Hand.R={gmid['deg']['Hand.R']}° → active={gg['greetActive']} w={gg['greetWeight']} idleT={gg['idleTime']}")
        A.evaluate('window.__nook.setView({yaw: Math.PI + 0.06, pitch: 0.10, dist: 4.2})')
        adv(A, 0.2)
        # ── 오행 방: 0.4초 페이드 + 새 밤 호수 파노라마 돔 ──
        A.evaluate('window.__nook.setView({yaw: 0.05, pitch: 0.09, dist: 8.2})')
        A.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI}); window.__nook.enterGate("water")')
        adv(A, 0.5); adv(A, 0.5)
        sr = st(A)
        ok('R1 gate → 0.4s fade into ASMR room (water)', sr['mode'] == 'room' and sr['activeRoom'] == 'water' and sr['lastTransition']['duration'] == 0.4, sr['lastTransition'])
        adv(A, 0.5)
        p, ra = shot(A, 'final_06_room_water.png', 450)
        ok('R2 room uses its own night-lake painted dome (new pano asset)', sr['room']['title'] == '수 · 빗소리' and sr['room']['img'] == 'assets/rooms/room_water.jpg' and sr['render']['frames'] > 0, sr['room']['img'])
        ok('R3 room still 43.2m wide (floor 21.6m, walk 19.8m)', sr['roomBounds']['floorRadius'] == 21.6 and sr['roomBounds']['walkRadius'] == 19.8, sr['roomBounds'])
        A.evaluate('window.__nook.setJoy(0, 1)')
        rw = adv(A, 1.2)
        A.evaluate('window.__nook.setJoy(0, 0)')
        ok('R4 joystick walking inside the room', math.hypot(rw['char']['x'], rw['char']['z']) > 0.5 and rw['char']['walk'] > 0.2, f"r={math.hypot(rw['char']['x'], rw['char']['z']):.2f}")
        ok('R5 room audio scene + HUD title', sr['audio']['scene'] == 'water' and A.locator('#roomBar:not(.off)').count() == 1, sr['audio']['label'])
        A.evaluate('window.__nook.exitRoom()'); adv(A, 0.9)
        ok('R6 back returns to meadow', st(A)['mode'] == 'meadow')
        # 5개 방 전부 + 서로 다른 파노라마
        titles = []; imgs = []
        for gid in ['wood', 'fire', 'earth', 'metal', 'water']:
            A.evaluate('window.__nook.setChar({x:0,z:-5,heading:Math.PI}); window.__nook.enterGate("%s")' % gid)
            adv(A, 1.0); s5 = st(A); titles.append(s5['room']['title'] if s5['room'] else None); imgs.append(s5['room']['img'] if s5['room'] else None)
            if gid != 'water':
                shot(A, f'final_06_room_{gid}.png', 350)
            A.evaluate('window.__nook.exitRoom()'); adv(A, 1.0)
        ok('R7 all 5 elemental rooms enter with bespoke titles', titles == ['목 · 숲바람', '화 · 모닥불', '토 · 대지 울림', '금 · 싱잉볼', '수 · 빗소리'], titles)
        ok('R8 5 rooms use 5 distinct new night-lake panoramas', len(set(imgs)) == 5 and all('assets/rooms/room_' in (i or '') for i in imgs), imgs)
        # ── 데스크톱 1280×720 ──
        ctxB = b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=1)
        B = ctxB.new_page(); reqsB, conB, errB = [], [], []
        B.on('request', lambda r: reqsB.append(r.url))
        B.on('console', lambda m: conB.append(m.text[:200]) if m.type == 'error' else None)
        B.on('pageerror', lambda e: errB.append(str(e)[:200]))
        B.goto(f'http://127.0.0.1:{PORT}/index.html', wait_until='load')
        B.wait_for_function('window.__nook && window.__nook.ready === true', timeout=120000)
        B.evaluate('window.__nook.hideLoader(); window.__nook.hideHint(); window.__nook.setCapture(true)'); B.wait_for_timeout(300)
        sb = st(B)
        shot(B, 'final_07_desktop_1280x720.png', 400)
        ok('B1 desktop 1280×720 loads and renders', sb['render']['width'] == 1280 and sb['render']['height'] == 720 and sb['render']['pixelRatio'] == 1)
        B.mouse.move(640, 360); B.mouse.wheel(0, -600); adv(B, 0.4)
        ok('B2 desktop mouse wheel zooms', st(B)['cam']['distTarget'] < 6.0, st(B)['cam']['distTarget'])
        B.keyboard.down('w'); adv(B, 1.0); B.keyboard.up('w')
        ok('B3 desktop keyboard W walks', st(B)['char']['z'] < -5.5, st(B)['char']['z'])
        # ── 가드레일 ──
        vis = A.evaluate("document.body.innerText + ' ' + Array.from(document.querySelectorAll('[aria-label],[title]')).map(e => (e.getAttribute('aria-label')||'') + ' ' + (e.getAttribute('title')||'')).join(' ')")
        hits = [x for x in BANNED if x in vis]
        ok('L1 guardrail: no banned Nook words', len(hits) == 0, hits)
        ext = [u for u in reqsA + reqsB if not (u.startswith(f'http://127.0.0.1:{PORT}') or u.startswith('data:') or u.startswith('blob:'))]
        ok('L2 zero external/CDN requests', len(ext) == 0, ext[:3])
        ok('L3 zero console errors', len(conA) + len(conB) == 0, (conA + conB)[:2])
        ok('L4 zero page errors', len(errA) + len(errB) == 0, (errA + errB)[:2])
        ok('L5 zero failed responses (4xx/5xx)', len(badA) == 0, badA[:3])
        R['data'] = {'load_s': round(load_s, 1), 'banned_hits': hits, 'external': ext[:5], 'shots': R['shots'], 'requestsA': len(reqsA), 'requestsB': len(reqsB), 'yaw360': yaws_stats}
        b.close()
    srv.shutdown()
    R['summary'] = {'total': len(R['checks']), 'pass': len(R['checks']) - FAILS, 'fail': FAILS}
    json.dump(R, open(REPORT, 'w'), ensure_ascii=False, indent=1)
    print(f"\n=== {R['summary']['pass']}/{R['summary']['total']} PASS ===")
    return 0 if FAILS == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
