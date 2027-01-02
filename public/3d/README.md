# Nook 3D · 달빛 초원 (`nook-3d-final`)

사용자의 실제 TRELLIS `.glb` 캐릭터(Outfit #10)로 만든 **독립·클린 Nook 3D 가로모드 프로토타입**.
캐릭터는 반투명 정령 질감(3패스 + Fresnel 달빛·호박빛 림)이고, 얼굴은 1024px 데칼 레이어로 스카이풍으로 새로 그렸다.
`/workspace/nook-v9c`, `/workspace/nook-3d-sky`, `/workspace/nook-3d-vrm`, GitHub, Render는 건드리지 않았고, 로컬에서만 실행·검증한다.

## 실행

```bash
cd /workspace/nook-3d-final
python3 server.py 8920          # → http://127.0.0.1:8920/
```

- 표준 라이브러리만 사용하는 단독 서버. `.glb` → `model/gltf-binary`, `.woff2`, `.js`, `.png` MIME 매핑 포함.
- **외부 CDN·폰트·HDR·오디오 파일 요청 0** — three.js r170(로컬 vendored), Pretendard Variable(로컬), GLB(로컬), 나머지 텍스처/환경맵/사운드는 전부 코드로 생성.
- 주 사용 화면: **가로모드 844×390** (DPR2) · 데스크톱 **1280×720**. 세로는 아주 좁은 창(`max-width:700px`)에서만 5열 폴백.

## 검증 · 영상 재생성

```bash
python3 tools/make_face.py      # 얼굴 데칼 그림(assets/nook_face.png) + 하이트그리드(js/face_data.js) + 아틀라스 재도장 — GLB만 있으면 재생성
python3 tools/verify.py         # Playwright 검증 62항목 + final_*.png 캡처 → tools/verify_report.json
python3 tools/video.py          # 10초 데모 영상(1280×720·30fps·h264·yuv420p·faststart)
python3 tools/make_outfits.py   # 옷장 썸네일 20장 재크롭(assets/outfits/*.png)
```

결과물: `/workspace/downloads/nook-3d-final/preview/`

| 파일 | 내용 |
|---|---|
| `final_01_wide_844x390.png` | 844×390 @2x — 스폰 와이드 (달빛 초원·초승달·거울 호수·오행 석문 5기·석등 3기·작은 여행자) |
| `final_02_face_closeup.png` | 얼굴 클로즈업 0.8m — 스카이풍 얼굴(따뜻한 아이보리 피부·반짝이는 둥근 눈·작은 미소·볼 홍조) + 프레넬 달빛 림 |
| `final_03_back_360.png` | 360° 뒤 각도 — 뾰족한 망토·호박 띠·아이보리 보브 |
| `final_04_closet_20.png` | 옷장 시트 20벌 — #10만 실제 3D 착용, 나머지 19벌 `준비 중 (0원 3D 변환 대기)` |
| `final_05_asmr_room.png` | 수(水) · 빗소리 ASMR 충전실 |
| `final_06_desktop_1280x720.png` | 1280×720 데스크톱 와이드 |
| `extra_room_{wood,fire,earth,metal}.png` | 나머지 4개 충전실 보너스 컷 |
| `nook_final_10_demo.mp4` | 10.0초 · 1280×720 · 30fps · h264 High · yuv420p · faststart (무음 데모) |

## 구조

```
index.html            HUD·로더·옷장 시트·문 라벨·페이드 오버레이
css/app.css           가로모드 글래스 UI(Pretendard Variable, 세리프 없음)
js/main.js            렌더러·카메라·이동·0.4초 페이드·문/옷장/사운드 연결, 검증용 window.__nook
js/env.js             치트키 #2: 코드로 계산한 야간 호수 HDR(Float32 512×256) → PMREM, 룬/글로우 텍스처
js/world.js           초원: 하늘 돔·초승달·별 1100·산맥 3겹(캔버스 실루엣)·호수 셰이더·이끼 바닥·풀 8500(InstancedMesh)·반딧불·석등 3기·오행 석문 5기
js/rooms.js           5개 오행 ASMR 충전실(목·화·토·금·수): 전용 조명·입자·소품·사운드 무대
js/character.js       실제 GLB 로드·정렬·용접 부드러운 법선·반투명 3패스(뒷면/깊이 프리패스/앞면) + Fresnel 달빛·호박빛 셰이더·거리 적응 유령 질감·스프링 절차 모션 7종
js/face.js            얼굴 데칼 레이어(65×65 곡면 패치 + 1024² 얼굴 그림, 같은 바람 흔들림)·런타임 튜닝 훅
js/face_data.js       tools/make_face.py가 뽑은 얼굴 앞면 하이트그리드(GLB 로컬 raw 좌표)
assets/nook_face.png  얼굴 데칼 그림 1024² RGBA (아이보리 피부·두 눈·미소·홍조)
assets/nook_outfit10_atlas_fixed.png  GLB 아틀라스에서 얼굴 UV 섬만 다시 칠한 사본(검은 점눈·먹칠 제거)
js/controls.js        왼손 조이스틱·360° 드래그 궤도·휠/핀치 줌·키보드(WASD/방향키)
js/audio.js           WebAudio 절차적 사운드: 호수 앰비언스, 5개 방 ASMR, UI 차임, 발소리, 음소거
js/closet.js          옷장 20벌 카드(썸네일·#10 활성·정직한 준비 중 표기)
vendor/               three.js r170 + GLTFLoader/BufferGeometryUtils (로컬, MIT)
fonts/                PretendardVariable.woff2 (로컬)
assets/               nook_outfit10_trellis.glb (원본 복사), outfits/outfit_01..20.png (크롭 썸네일)
tools/                make_face.py · verify.py · video.py · make_outfits.py · verify_report.json
```

## 적용한 치트키 1~5

1. **실제 `.glb` + 반투명 정령 질감 + 프레넬 달빛·호박빛 림 (치트키 #4 v4)**
   - `assets/nook_outfit10_trellis.glb` (1.34MB, Outfit #10: 먹빛 비대칭 망토 + 호박 띠, 아이보리 보브) — 메시 1, 9,672 트라이앵글, 6,841 버텍스. GLB 원본은 손대지 않는다.
   - GLB에 NORMAL이 없고 UV 이음매마다 정점이 갈라져 있어, 위치를 0.5mm로 용접해 면적가중 부드러운 법선을 계산(`computeWeldedNormals`).
   - **정면은 +Z**: 4면 프로브로 확인. `frontYawFix = 0`, 스폰 시 `heading=0`으로 카메라(+Z)와 마주본다.
   - 바운딩박스 y `[-0.496, 0.500]` → `scale 1.385`, `feetOffset +0.6872` → **키 1.38, 발끝 y=0.000**.
   - **반투명 3패스 + 데칼, renderOrder 1→2→3→4** (정렬 깨짐 방지):
     1) `nook-back-shell`(BackSide, alpha 0.18, depthWrite off) → 안쪽 면을 먼저 은은하게
     2) `nook-depth-prepass`(colorWrite off, depthWrite on, FrontSide) → **앞면 중 가장 가까운 면의 깊이만 먼저 기록**(내부 면 겹침·순서 아티팩트 제거)
     3) 앞면(FrontSide, `depthFunc = EqualDepth`) — 몸통 alpha **0.87**, 실루엣으로 갈수록 프레넬로 alpha→1.0
     4) 얼굴 데칼(renderOrder 4)
   - 셰이더(`onBeforeCompile`): 프레넬 림 = 위쪽 달빛 `#93b8f5`·아래쪽/하체(로컬 y 낮은 곳) 석등 호박빛 `#ffb166` (fres `pow(1-N·V, 3.2)` + soft) + 시간에 따른 미세 일렁임. 옷자락·머리 밤바람 흔들림도 같은 주입부에서.
   - **거리 적응 유령 질감**(`char.setGhost`, main이 `cam.dist`로 매 프레임): 클로즈업(≤1.9m)은 0(얼굴 깔끔), 기본/와이드(≥4.6m)는 1 → 프레넬 더 넓게(fresPow 3.2→2.05)·림 강화(×2.6)·몸통 alpha 0.87→0.77·옅은 달빛 베일(0.19) 덧입혀 **와이드에서도 망토가 검은 덩어리로 죽지 않고 풀밭이 살짝 비치며 테두리가 빛난다**.
   - 모션: 호흡·좌우 살랑임 + 걷기 바운스/기울기 + **wave / bounce / bow / spin / jump / happy / sad** 7종 제스처, 전부 임계 감쇠 스프링(스냅 없음).
1b. **스카이풍 얼굴 데칼 (2차 피드백 반영)**
   - 왜: TRELLIS 아틀라스의 얼굴 UV 섬은 128px뿐이라 0.8m 클로즈업에서 뭉개지고 점눈 2개뿐이라 입이 없어 무섭다.
   - `tools/make_face.py`가 GLB 정면을 직교 z-buffer로 렌더 → 피부 개구부 마스크·앞면 하이트그리드(65×65) 추출 → **1024² RGBA 얼굴 그림**(`assets/nook_face.png`: 평평하고 따뜻한 아이보리 피부, 둥근 밤갈색 눈 + 젖은 하이라이트, 부드러운 미소 곡선, 은은한 볼 홍조, 아주 작은 코 그림자; 검은 눈 테두리·눈 밑 그림자·턱 그림자 없음) → 아틀라스 얼굴 섬만 다시 칠한 사본(`assets/nook_outfit10_atlas_fixed.png`, 원본 점눈 제거·톤 일치).
   - `js/face.js`가 하이트그리드로 **얼굴 앞면을 따라 붙는 곡면 패치**(정점 4,225 · 삼각 8,192, 표면에서 1.4mm 앞, 부드러운 노멀, 가장자리 페더 alpha)를 만들어 `model` 아래에 붙인다(같은 스케일·바람 흔들림). `MeshStandardMaterial` + `emissiveMap`(밤 조명에서도 따뜻하게 보정, emissiveIntensity 0.45). 앞면 패스가 깊이를 쓴 뒤 그 위에 그려져 앞머리가 자연스럽게 가린다.
2. **야간 호수 HDR 환경맵 (치트키 #2)**: 코드로 Float32 512×256 등방원통 야간 호수(달 코어 46+ HDR, 후광·지평선 청록 띠·수면 달 반사 경로)를 계산 → `PMREMGenerator.fromEquirectangular` → `scene.environment`(강도 0.85) + 각 충전실.
3. **밤 초원 & 오행 석문 5기 (치트키 #1)**
   - 코발트 밤하늘 돔, 초승달+후광, 별 1100(트윙클), 미스트 산맥 3겹, 달 반사 경로가 흐르는 거울 호수 셰이더, 캔버스 이끼 바닥, **풀 8500 InstancedMesh**(바람 스웨이), 반딧불 86, **석등 3기**(일렁이는 호박빛), 단상+발밑 그림자·달빛 고리.
   - **석문 5기(목·화·토·금·수)**: 둥근 베벨 석재(ExtrudeGeometry 베벨 박스 + 반원 아치 토러스 + 키스톤 + 메달리온 링)를 `mergeGeometries`로 1메시/문. 글리프 룬(목화토금수)은 멀리서도 또렷하도록 밉맵 없는 캔버스 텍스처, 오행 색 링·후광·빛기둥·바닥 빛 웅덩이·문 안 입자 18개.
   - 문 앞 1.25m 안에 걸어 들어가거나 화면 라벨을 탭하면 0.4초 페이드로 해당 **ASMR 충전실** 입장. 방마다 전용 조명·입자·소품(숲 줄기·모닥불 셰이더 불꽃·입석+퍼지는 고리·매달린 싱잉볼+수정+금가루·빗줄기 LineSegments+수면 고리+부들). 좌상단 `‹ 초원으로` 버튼으로 복귀.
4. **0.4초 페이드 + 사운드 (치트키 #5)**
   - 페이드 오버레이: `0.4s out → 씬 스왑 → 0.4s in`, 시뮬레이션 시계 기반이라 캡처 모드에서도 결정적(0.2s에 정확히 50%).
   - WebAudio 전부 절차적: 호수 앰비언스(바람·물·귀뚜라미·저음 패드), 목(숲바람·나뭇잎·새), 화(장작 크래클·럼블), 토(저역 울림·5.2초 펄스), 금(싱잉볼 배음 맥놀이·종), 수(빗줄기·파도·물방울), UI 차임 6종, 발소리. 우상단 음소거 버튼.
5. **클린 가로 UX**
   - 왼손 조이스틱(카메라 기준 이동·이동 방향으로 부드러운 자동 회전·호수 경계 15.4m 충돌), 캔버스 360° 드래그 궤도(관성), 휠·두 손가락 핀치 줌(**0.8m 얼굴 근접**, 가까워지면 시선 목표가 얼굴 높이 1.115로 상승), 데스크톱 WASD/방향키 보조.
   - 옷장 시트(0.4s 슬라이드): **20벌 전체**가 844×390에서 스크롤 없이 보이고, #10만 `착용 중 · 실제 3D Outfit #10`, 나머지 19벌은 카드마다 `준비 중 (0원 3D 변환 대기)`. 다른 옷을 누르면 가짜로 갈아입히지 않고 같은 문구 토스트만 띄운다.
   - Pretendard Variable 로컬 폰트, 세리프 없음. 사용자 노출 문구 금지어 7종(`기운 · 결 · 쉬어 가 · 비어 있는 · 판 · 공기 · 축 · 자리`) 0건(검증 A30/B7).

## 정직한 한계

- `.glb`는 정적 메시(스킨·본·클립 없음)라 제스처는 전신 스프링 변형(기울기·점프·스핀·스쿼시)으로 만든 절차 모션이다. 팔 흔들기 같은 관절 모션은 없다.
- GLB 원본의 이음매(앞머리 경계·손끝 UV 분할)가 근접 클로즈업에서 얇은 선으로 보인다(메시 자체 특성). 법선 용접으로 음영은 매끄럽게 했지만 지오메트리 이음매 자체는 남아 있다.
- 얼굴 데칼은 GLB의 얼굴 개구부 마스크에 맞춘 **이 GLB 전용** 곡면 패치다(다른 옷/모델 GLB로 바꾸면 `tools/make_face.py`를 다시 돌려 하이트그리드·마스크를 그 GLB 기준으로 생성해야 한다).
- 머리 오른쪽의 TRELLIS 메시 자체의 소용돌이(원형 주름)가 반투명+림 때문에 근접 컷에서 옅은 고리처럼 보인다(원본 지오메트리 특성).
- 반투명은 한 겹 깊이 프리패스 + 블렌딩 방식이라, 투명 파티클(반딧불·빛기둥)은 캐릭터 뒤/앞 깊이 정렬이 아니라 그리기 순서(캐릭터보다 먼저)로 그려진다 — 반딧불이 캐릭터 앞에 와도 캐릭터가 그 위에 겹쳐 보일 수 있다(은은해서 눈에 띄지 않음).
- 와이드(8.2m)에서는 반투명·유령 질감을 읽히도록 거리 기반으로 림/베일/알파를 키운다(클로즈업 얼굴은 깔끔하게 유지). 그래서 와이드 컷의 캐릭터는 실제 옷 색(먹빛)보다 달빛 섞인 푸른 회색으로 보인다.
- 옷 19벌은 2D 참고 시트에서 크롭한 썸네일이며, 3D 변환은 하지 않았다(0원 원칙 — 카드에 그대로 표기).
- 소리는 WebAudio 합성으로 만든 분위기용 사운드이며, 실제 현장 녹음이나 원곡이 아니다. 영상은 무음(시각 데모).
- 헤드리스 SwiftShader(소프트웨어 GL)에서는 ~3.5–4 fps로 측정됐다(실기기 GPU에서는 훨씬 빠름). 그래서 월 클록 페이드 실측은 프레임 입도(246–485ms)로 나오며, 페이드 자체는 0.40s 파라미터·결정적 곡선으로 검증했다.
- Render/GitHub 등 온라인 배포는 하지 않았다(브리프대로 로컬 검증만).


## 3차 업데이트 (2027-01-01 밤) — 몽환 얼굴(입 없음) · 절차적 걷기 · 푸른 초원 광장 · 5개 방 3배 확장

- **얼굴 3차 (더 몽환적으로, 입 없음)** — `tools/make_face.py` 재작성:
  - 점눈 → 부드럽게 빛나는 유령/정령의 눈(위 달빛 남보라 → 아래 호박빛 발광 홍채, 큰 별빛 하이라이트 3개, 옅은 halo, 부드러운 남보라 눈꺼풀·윙, 아주 옅은 눈썹·별가루). 검은 점눈(어두운 픽셀) 0.
  - **입 삭제**(사용자 지시 "입 없애줘") — 턱에 아주 옅은 그늘·호박빛 숨결만.
  - 피부: 따뜻한 아이보리 + 입체 음영(이마·볼 들뜸, 옆·턱 그늘) + 머리카락 접촉 AO + 더 넓은 볼 홍조 + 가장자리 페더.
  - 데칼 마스크를 **UV 섬 기반**으로 바꿔 오른쪽 볼의 옅은 섬까지 포함(세로 이음매 제거), 격자 65→129 + 앞면 envelope(±2px)·브리지(σ10px) 하이트그리드, 노멀은 부드린 하이트에서 계산, 데칼 offset 0.002 raw. 아틀라스 얼굴 UV 섬 전체를 같은 피부 베이스로 재도장.
  - `js/face.js` emissive 0.30(`#ffcf9e`), opacity 0.95.
- **걸음 모션** — 스켈레톤 없는 정적 GLB라 `js/character.js`가 다리 영역 정점 가중치 `aLeg(weight, side)`를 만들고(6841개 중 strong 747/solid 688) 버텍스 셰이더에서 엉덩이 피벗(y=-0.105) 기준으로 좌우 다리를 위상 반대로 회전(최대 ±0.60rad=±34°, 보폭은 walk 0..1 연동, 정지 시 0으로 스프링 복귀). 앞면·깊이 프리패스·뒷면 셰이더 모두 같은 변형(법선도 회전). `char.state()` 에 legSwing/legPhase/legAmp/legDeg 추가. 검증용 `final_07_walk_a.png`(왼발 앞)/`final_07_walk_b.png`(오른발 앞).
- **몽환 캐릭터** — `bodyAlpha 0.80, backAlpha 0.20, rimBoost 1.02, softBoost 0.045, fresPow 2.6, alphaPow 2.4, edgeGain 1.9, ghostRim 2.0, ghostVeil 0.24`, 앞/뒷면 emissive(남보라 `#26365e`/`#2a3c68`)로 망토가 밤하늘 실크처럼 은은히 빛남.
- **푸른 초원 광장(낮)** — `js/world.js`/`js/env.js`/`js/main.js`:
  - 하늘: `top #2a6fd0 · mid #5aa0e6 · horizon #cfeafd`, 해(둥근 빛무리+광선), 절차적 구름 18개(뭉게구름 puff 캔버스 텍스처 4종, 천천히 흐름), 별 숨김.
  - 초원: 밝은 초록 잔디 텍스처+바닥 들꽃 점, 풀 8500 색 `#2f7a52/#4b9c60/#79c274`, 들꽃 Points 900(노랑·흰·분홍), 떠도는 꽃잎(기존 fireflies 색만 변경), 푸른 호수 셰이더, 초록 언덕 2겹+푸른 산 2겹(총 4링), 밝은 회백 석재(`#9aa6b6`), 석문 메달리온에 짙은 남보라 원판(낮 하늘에서도 룬이 또렷).
  - 조명: Hemisphere 1.02 + 해 키 2.35(왼쪽 위 앞) + 하늘 역광 0.85 + 필 0.42 + 뒤 필 0.78, 낮 하늘 PMREM 환경맵(`buildDayEnv`, world.scene 전용), 안개 밝은 하늘색, 광장 노출 1.0(방은 1.03 유지).
  - UI 문구 `달빛 초원` → `푸른 초원`(title·로더·브랜드·aria) / 사운드 라벨 `푸른 초원`.
- **5개 ASMR 방 3배 확장 + 방 안 걷기** — `js/rooms.js`: 각 방의 무대를 `stage` 그룹으로 묶어 가로 3×·높이 1.7× (`ROOM_SCALE=3, ROOM_SCALE_Y=1.7`) → 바닥 반경 7.2→21.6m(지름 43.2m), 줄기·거석·싱잉볼·수정·갈대·빗줄기·구름 없음·입자·조명까지 같은 비율로 재배치, 바닥 셰이더는 `vW/3` 로컬 좌표로 스케일, 안개·포인트 라이트 거리 확대. 방 경계 `ROOM_WALK_RADIUS=19.8m`, 방 입장 카메라 dist 7.4·pitch 0.15, `main.js`의 이동·회전·걷기·발소리를 방 안에서도 활성화(초원·방 각자 경계 충돌). 물 방은 발밑 바위 단상 위(디딤돌·부들·빗줄기) 확장.
- **검증** — `tools/verify.py` 62항목 → **73항목** (D4 얼굴 몽환 픽셀, E1~E4 걸음·푸른 초원 밝기, F1~F4 방 확장·방 안 걷기·경계·복귀) **73/73 PASS**, 콘솔/페이지 에러 0, 외부 요청 0. 라이브 `https://nook-nkhy.onrender.com/3d/` 새 세션 844×390(+1280×720)에서 **15/15 PASS** (`downloads/nook-3d-final/live/live_verify_report.json`).
- **배포** — GitHub `spbagggg-boop/nook` main: `016a826` (js 8) → `c671bbb` (assets 2 PNG) → `3a7af54` (index.html). Render `nook` 수동 배포 `dep-dcrpu9740ujc739us76g` Deploy succeeded/Live(28.7s, 2027-01-01 21:42 KST). 원격 `public/3d` 40파일+`server.py` 스테이징과 해시 일치.

### 3차 한계
- 방 안에서는 바닥 경계(원형 19.8m)만 충돌이고 소품(모닥불·입석·줄기) 개별 충돌은 없다 — 모닥불/입석을 뚫고 지나갈 수 있음.
- 방 무대를 그룹 스케일(가로 3×·높이 1.7×)로 키워 소품 비율은 유지되지만, 물 방 디딤돌·바위 단상 위를 벗어나도 캐릭터 높이는 y=0(수면 위 3cm) — 물 위를 걷는 느낌.
- 절차적 다리 스윙은 엉덩이 피벗 회전만 있어 무릎 굽힘·팔 흔들림은 없다. 다리는 2개 다리(양말·부츠) 가중치 마스크(|x| 0.014~0.102, |z| 컷)로 골랐고, 망토 밑단·손은 움직이지 않는다.
- 헤드리스 SwiftShader에서는 구름·들꽃 추가로 프레임이 더 느려져(라이브 검증은 캡처 모드의 결정적 스텝 사용) 실기기 GPU fps는 미검증.
- 라이브 wide에서 해는 석문/구름 뒤 왼쪽에 걸려 있어 각도에 따라 가려진다.

## 5차 전면 교체 (2027-01-01 22:25 KST · 라이브 `/3d/`) — SKY 그림체 · 실제 3D 공간

- **세계**: 원화 1장 빌보드 제거 → 진짜 3D 지형(높이장 150m·170², 걷는 평지+언덕+먼 능선) · 3D 수면 셰이더 호수(반사·물결·반짝임) · 3D 빛줄기 봉우리 + 빛기둥 빔 · 4겹 뭉게구름 레이어 · 빛줄기 6 · Instanced 풀잎 5200·들꽃 400·빛가루 110 · 부피 소품(은빛 종탑·등대·돌탑 3·선돌·벚꽃나무·둥근 나무 6·바위·램프 3·오행 둥근 석문 5) · 오솔길 리본 · 파스텔 안개. 외부 요청 0.
- **후처리** `js/post.js`: Half-Float RT → 부드러운 bloom + 맑은 채도(1.24) + 남보랏빛 그림자 + S곡선 + 비네트 + 종이 입자 (실패 시 자동 우회).
- **캐릭터**: 클레이/유령 셰이딩 제거 → 물감 셀 셰이딩(두 단 명암·옅은 먹선·붉은 망토 색 보정·채도 보정), bodyAlpha 0.97. 얼굴은 언릿 그림 얼굴(작고 둥근 짙은 남보라 눈 ~10%, 입 없음, 따뜻한 아이보리, 부드러운 터치) + AO 얼룩 제거. 기본 **뒤모습**, 머리 위 일주 라벨 `기미`, 하단 유리 독(옷장·머리·모션), **머리 8종** 줄(SKY5 스프라이트 썸네일 + 절차 3D 헤어 1~7, GLB 머리는 `aHair` discard).
- **5개 오행 방**: 확정 2차 스카이풍 드래프트(`downloads/nook-rooms-style2`)를 360° 파노라마 돔으로, 바닥은 팔레트 물감 텍스처, 방마다 부드러운 회전체 소품(램프·불꽃·선돌·종·물웅덩이)+빛가루+파스텔 조명. 크기(반지름 21.6m·걷기 19.8m)·ASMR·걷기 유지.
- **검증**: `tools/verify.py` **43/43 PASS**, 라이브 새 세션 13/13 PASS (`downloads/nook-3d-final/live/live_verify_report.json`). 스틸 `downloads/nook-3d-final/preview/final_*.png`, 라이브 `downloads/nook-3d-final/live/live_v5_*.png`.
- **배포**: GitHub `spbagggg-boop/nook` main `088af2e` (gh 403 → Chrome GitHub 웹 UI 업로드, 원격 `public/3d` 55파일 스테이징과 md5 100% 일치) · Render `nook` Manual Deploy `dep-dcrqie2vcj2c7386gt2g`.
- **한계**: 풀잎은 크로스쿼드(카메라 가까이에서 각도에 따라 얇게 보임), 방 바닥은 단순 물감 텍스처, 헤어 1~7은 절차 지오메트리라 GLB 머리보다 단순, 헤드리스 SwiftShader ~2fps(실기기 GPU 미검증), 원화 비교 컷은 라이브 스크린샷으로 갈음.

## 6차 전면 교체 (2027-01-01 23:00 KST · 라이브 `/3d/`) — 360° 원화 파노라마 월드 「그림 속을 걷기」

사용자 기준 원화: 밤 호수(`attachments/2027-01-01/IMG_5377-*.jpg`) — 짙은 남색 밤하늘 · 안에서 빛나는 연청 뭉게구름 · 검푸른 호수 · 겹겹 능선 · 둥근 바위 단상 · 빛나는 흰 꽃 · 떠오르는 빛 입자 · 작은 망토 여행자.

- **배경 = 360° 원화 파노라마 돔** (`js/world.js` 완전 재작성 · `assets/pano/meadow_360.jpg` 2816×1408):
  - `images`(무료)로 뽑은 밤 호수 파노라마(`pano_night_360_v2.png`, 1408×704 → Lanczos 2배 업스케일)를 구형 돔(반지름 300m)에 감싼다. `mkSample`/`nkPanoUv` 공용 GLSL.
  - 파노라마 한 장이 가로 120°(`PANO.span`)를 덮고 360/120=3 → 정면은 그림 가운데, ±60°에서 그림 좌우 끝, 그 너머는 거울처럼 접어(미러) 360°를 채운다. 뒤쪽 경계(좌우 끝)는 2.2% 크로스페이드. 위쪽(+22°)은 윗변 블러 → 천정 남색 캡, 아래(-5°)는 밑단색.
  - 세로 매핑: 호수 수평선(v=0.50)이 고도 0°, 위로 22°까지 하늘·구름, 아래로 5°까지 그림 지면 밴드(실제 3D 지면이 가림). `flipY=false`(v=0=하늘).
- **걸을 수 있는 3D 지면**:
  - 높이장 지형 200m(200² 메시) — 완만한 초원 · 호수 쪽으로 뻗은 좌우 두 둑 · 바깥 구릉 능선(r 18~54m, 파노라마 지면 밴드를 가림) · 중앙 만(호숫가 `shoreZ`). 지형 셰이더: 짙은 청록 물감 팔레트(밝은 초록 금지) + fbm 색면 + 스플랫 맵(512²: R=오솔길, G=꽃 군락, B=밝은 풀) + 경사면 결 + 물가 청록 + 밤 안개(FogExp2).
  - **둥근 바위 단상**(`DAIS`, (0,-5), r 2.15, 윗면 0.30m): 2단 계단 높이를 `groundHeight`에 넣어 **걸어 올라설 수 있다**(여행자는 단상 위에서 시작, 내려갔다 다시 오르기 검증). 14장 둘레 판석(Instanced) + 발광 룬 링 + 중심 호박빛 + 은은한 달빛 웅덩이.
  - **호수**: 파노라마 하늘을 그대로 반사하는 수면 셰이더(`panoSample(reflect(-V,N))`) + 잔물결 노멀 + 중앙 빛길 반짝임 + 거리 안개.
  - **선돌 12기**(3D 라테 모놀리스, 기울기·회전 변화, 달빛 림) — 물속·선돌은 `blocked()`로 막고 축별 슬라이드.
  - **풀 6400**(Instanced 크로스쿼드, 짙은 청록) · **빛나는 흰 꽃** Instanced 490 + Points 꽃점 1350 · **떠오르는 빛 입자** 240(가산) · **빛나는 꽃밭**.
  - **오행 문 5기**: 둥근 돌기둥 2 + 아치 + 빛의 포털(셰이더) + 룬 글리프 + 빛 웅덩이 + 문 안 입자. 뒤쪽 반원(r 10.6m)에 유지, 라벨·0.4초 페이드·방 진입 그대로.
- **캐릭터**: 승인된 실제 GLB #10 그대로. 밤 호수 채색용으로 셰이더 빛 방향(위에서 내려오는 푸른 달빛)·남빛 그림자·옅은 먹선·달빛/호박빛 림(rimBoost 0.52) 조정, 절차 헤어 1~7도 밤 조명에서 GLB 머리와 같은 아이보리로 보이게 자체 발광 보정. 얼굴 데칼은 `#f1e7db`로 살짝 낮춰 블룸에 타지 않게(따뜻한 아이보리 유지). 뒤모습 기본·머리 8종·다리 스윙·망토 흔들림·`기미` 라벨·하단 유리 칩 유지.
- **5개 오행 방**: 새 밤 호수 파노라마 5장(`assets/rooms/room_{wood,fire,earth,metal,water}.jpg` 2816×1408 — 목=발광 숲, 화=노을·모닥불 언덕, 토=달빛 언덕 선돌, 금=구름 위 종탑 광장, 수=달빛 호수·빗방울)을 메인과 같은 돔 셰이더(span 120°, elBot −6.5°)로. 바닥은 밤 호수 팔레트 물감 텍스처(꽃점·풀결·판석, 둘레는 그림 밑단 평균색으로 페이드), 소품 1기·빛가루·밤 조명. 반지름 21.6m·걷기 19.8m·ASMR·0.4초 페이드·`‹ 초원으로` 유지. 방 기본 시점은 소품을 바라보는 뒤모습.
  - 파노라마 원본(무료 `images`, 1408×704): 메인 에이전트가 뽑은 6장(`downloads/nook-pano/pano_*_360_v1.png`) 사용. 광장은 같은 구도의 더 쨍한 v2(`pano_night_360_v2.png`)로 교체. 단상 위 흐릿한 사람 잔상(토·수)과 목 파노라마 위쪽 하늘 경계 틈은 `images --edit`로 제거·덧칠 후 수정 영역 밖 diff ≤2.7 확인.
- **후처리** (`js/post.js`): 두 고리 16탭 밝은 빛 번짐(문턱 0.50) · 채도 1.10 · S 곡선 0.26 · 밝은 곳 스스로 빛남 · 비네트 · 옅은 입자. 방은 bloom 0.46·sat 1.08.
- **검증**: `tools/verify.py` **49/49 PASS** (스틸 `downloads/nook-3d-final/preview/final_*.png`), 라이브 새 세션 `tools/live_shot.py` **17/17 PASS** (`downloads/nook-3d-final/live/live_v6_*.png` · `live_verify_report.json`). 콘솔/페이지 에러 0, 실패 응답 0, 외부 요청 0, 루트 `/` 200 유지.
- **배포**: GitHub `spbagggg-boop/nook` main — `bb6006a` (js 7) → `91ca0db` (rooms 5 jpg) → **`7c87131`** (pano) (gh 쓰기 403 → Chrome GitHub 웹 UI 업로드, 원격 `public/3d` 56파일 git blob SHA = 스테이징 100% 일치) · Render `nook` Manual Deploy **`dep-dcrr2j7lot8c7384grhg`** (source `7c87131`, Deploy succeeded/Live, 28.5s, 22:59:40 KST).

### 6차 한계
- 파노라마는 1408×704(무료 `images` 출력)를 2배 업스케일한 것 — 기본 시점(76.5° hFOV)에서 가로로 약 3배 확대되어 구름 가장자리가 부드럽다(원화풍이라 크게 거슬리지 않음). 진짜 360° equirect로 뽑은 것이 아니라 그림 한 장을 가로 120°·세로 22° 밴드로 매핑하고 미러 3장으로 채운 것이라, ±60° 밖은 거울 대칭이고 뒤쪽(180°) 좌우 끝은 크로스페이드(약 8°)다.
- 3D 지면의 먼 능선(r>30m)은 물감 fbm 셰이더만 있고 풀·꽃이 없다; 지형과 파노라마의 경계는 안개로 잇지만 각도에 따라 먼 구릉 실루엣이 파노라마 산줄기와 살짝 다르다.
- 선돌·단상·문은 매끈한 회전체(라테)라 원화의 바위 질감(균열·이끼)까진 아니다; 단상은 원화보다 밝은 연보라색이다.
- 호수 반사는 파노라마를 반사 방향으로 샘플링한 근사(실제 반사·굴절 아님). 호숫가의 물결 띠가 가끔 규칙적이다.
- 머리 1~7(절차 3D 헤어)은 자체 발광으로 아이보리를 맞췄지만 GLB 머리보다 단순하다. 얼굴 클로즈업 왼쪽 볼의 GLB 이음매 회색 조각은 그대로 남아 있다.
- 방 바닥은 평평한 원판(물감 텍스처) · 소품은 최소 1기. 방의 미러 복사로 같은 풍경이 뒤에 한 번 더 나타난다.
- 헤드리스 SwiftShader에서는 프레임이 매우 느려(렌더러 소프트웨어) 라이브 검증은 캡처 모드의 결정적 스텝을 사용했다 — 실기기 GPU fps 미검증. 10초 데모 영상은 만들지 않았다(스틸로 갈음).

## 7차 (2027-01-02 00:00 KST · 로컬만 · **배포 보류 중**) — 사용자 Blender 스키닝 GLB 장착 · AnimationMixer Idle/Walk/Greet · 자연 걷기 v2

- **캐릭터 자산**: `assets/nook_char_moves.glb` (사용자 PC Blender `rig_walk.py`→`more_moves.py` 산출, 메시·가중치·본 21개 `NookRig`는 사용자 원본 그대로). `Walk.001` 중복 제거, 클립 3개: `Greet`(2.04s 1회) · `Idle`(2.04s 루프) · `Walk`(1.0s 루프).
- **`js/character.js`**: 정적 GLB의 절차 다리 셰이더(`aLeg`·`uWalkPhase`) 제거 → `THREE.AnimationMixer`.
  - 정지 = `Idle` 루프(가중치 1) / 이동 = `Walk`(가중치 walk 속도 연동, `timeScale` 0.8~1.6배) / `인사` 칩(`play('wave')`) = `Greet` 1회 재생 후 `Idle` 복귀(LoopOnce·clampWhenFinished, `finished` 이벤트). 걷기 시작하면 인사는 접힘. 나머지 6개 제스처(통통·절·빙글·점프·신남·시무룩)는 기존 절차 스프링 그대로.
  - 앞면·깊이 프리패스·뒷면 3패스를 모두 같은 `skeleton` 에 바인딩한 `SkinnedMesh` 로 생성(반투명·Fresnel 셰이더 유지). Blender가 내보낸 NORMAL 의 UV 이음매 하드엣지는 이전 물감 음영과 같도록 `computeWeldedNormals` 로 다시 계산(리그·가중치는 불변).
  - 얼굴 데칼: 얼굴 앞면 1312개 메시 정점에서 가장 가까운 정점의 `JOINTS_0/WEIGHTS_0` 을 데칼 16,641 정점에 복사해 `SkinnedMesh` 로 같은 스켈레톤에 바인딩 → Head/Neck 가중치를 그대로 따라감(`decalProbe` 실측: Idle 13.8mm → Greet 중 13.8mm, Head 6.4° 회전 중에도 불변). 절차 헤어 1~7 그룹은 `Head` 뼈에 `attach`.
- **자연 걷기 v2** (`tools/rewrite_walk.py` 가 GLB의 `Walk` 채널을 파이썬으로 재작성): 무릎 굽힘 3~53°(스윙 중반 최대·뒤로만), 다리 ±27°, 발목 −8~+18°(뒤로 찰 때 발끝 내려감), 골반 위아래 보빙 ±1.5cm·두 번/주기와 좌우 ±5° 트위스트(어깨 +5° 반대, 머리는 정면 유지), 팔 ±20°·팔꿈치 13~23°, 망토 ±6.5° 지연 흔들림. 25키(24fps 1초, 첫=끝 루프). 기존 Walk는 무릎이 `-abs()` 로 앞으로 꺾이고 있었음.
- **검증**: `tools/verify.py` **53/53 PASS** (스키닝·Idle·Walk 반대위상·무릎각·정지→Idle 복귀·Greet 1회→Idle·데칼 고정·콘솔 0·외부요청 0). 측면 8프레임 시트 `downloads/nook-3d-final/preview/final_rig_walk_side_sheet.png`, 광장 걷기 `final_rig_world_walk_{back,side}.png`, 인사 `final_rig_greet*.png`.
- **배포 보류**: GitHub 커밋·Render Manual Deploy 는 사용자 지시(“배포” 신호 후 일괄) 대기. 라이브는 아직 `7c87131`.
- **한계**: IK 없이 뼈 회전만이라 이중지지(보폭 최대) 순간 발이 지면에서 약 3cm 뜬다(골반 보빙은 요청대로 ±1.5cm 유지). 무릎·고관절은 한 축(X) 회전만 사용. Greet 시 오른팔이 망토를 밀어 올려 안쪽 면이 드러나고 겨드랑이 부근 메시가 접힌다. `Walk` 트랙은 17개(회전 16본+Hips 이동)만 사용.

## 7.1차 (2027-01-02 새벽 KST) — 폰 세로 하단 UI 잘림·옷걸이 안 눌림·핀치 줌 수정

- **세로 화면 칩 줄 잘림** (`css/app.css`): 세로(orientation: portrait)에서 트레이·독이 화면 가운데 정렬(left:50%·translateX(-50%))이라 왼쪽은 조이스틱에 가리고 오른쪽은 화면 밖으로 넘쳤다(390×844에서 `시무룩` 오른쪽 끝 **398.4px > 390px**, 머리 줄 마지막 칸 450.6px, 트레이-조이스틱 겹침 5600px²). 세로에서는 조이스틱 오른쪽 기준 `left:140px; right:10px; transform:none`으로 붙이고 모션 칩·머리 칸을 `flex-wrap: wrap`(모션 4+3 두 줄, 머리 4+4 두 줄), 칩 여백·글자(7px 8px / 12px)·머리 칸(42px)을 살짝 줄였다. 독도 `left:140px; right:10px; justify-content:center` + safe-area. 가로 844×390은 기존 가운데 정렬 그대로. 좁은 가로(≤600px)·(601~700px)만 칩을 작게.
  - 검증 `tools/mobile_layout.py`: 390×844·360×640·844×390에서 칩 7개·머리 8칸·독 3버튼 모두 뷰포트 안, 조이스틱/트레이 겹침 0 → **48/48 PASS** (이전 36/48). 스크린샷 `downloads/nook-3d-final/live_v7/fix_mobile_*.png`.
- **옷걸이(옷장)·사람·✦ 버튼이 안 눌리던 문제** (`css/app.css`): 투명한 조이스틱 판 `#joyZone`(190×196, z-index 12)이 `pointer-events`를 받고 있어 그 안에 들어온 독 버튼(가운데 정렬 시 옷걸이 x 114~156 전부)과 칩 위 탭을 가로채고 조이스틱이 켜졌다. `#joyZone { pointer-events:none }` + `#joy { pointer-events:auto }`(터치 여유 8px는 `#joy::after`), `body.room #joy, body.closet-open #joy { pointer-events:none }`으로 조이스틱 원만 입력을 받는다.
  - 검증 `tools/mobile_touch.py`(has_touch, `touchscreen.tap`): 3개 뷰포트에서 옷걸이 탭→옷장 열림→닫기(버튼·초원 탭), 사람 탭→머리 줄→3번째 칸 탭으로 헤어 변경, ✦ 탭→모션 칩 7개 각각 탭→토스트 일치, 조이스틱 끌기→걸음 → **92/92 PASS**(핀치 포함).
- **핀치 줌(오므리기/벌리기)** (`js/controls.js` + `css/app.css`): ① 옛 joyZone 판이 한 손가락을 잡아 두 번째 손가락이 캔버스에 닿아도 핀치가 성립 안 되던 것 → 위 pointer-events 수정으로 해결. ② 캔버스에서만 받던 pointer 추적을 window로 넓히되(`button, #joy, .tray, #closetSheet, #roomBar, #topBar` 위는 제외) 비네트·빈 라벨·가장자리에서 시작한 손가락도 핀치로 추적. ③ iOS Safari 페이지 확대 방지: `gesturestart/gesturechange/gestureend` preventDefault, 두 손가락 `touchmove` preventDefault, `dblclick` preventDefault. 포인터 핀치가 안 들어오는 경우엔 `gesturechange`의 누적 scale을 증분으로 바꿔 같은 줌 적용(포인터 핀치 중엔 이중 적용 금지).
  - 검증(CDP `Input.dispatchTouchEvent` 두 손가락): distTarget 6.0 → 핀치 아웃(벌리기) 1.895(가까워짐, dist 1.898까지 추종) → 핀치 인(모으기) 6.0(멀어짐, dist 5.997), 반복 시 0.8 / 12.5 상한 유지, 핀치 중 yaw 변화 0.05→0.05, 화면 아래(옛 조이스틱 판 자리) 핀치도 6.0→4.571.
- **회귀**: `tools/verify.py` **53/53 PASS** (콘솔/페이지 에러 0).
- **배포**: GitHub `spbagggg-boop/nook` main 커밋(아래 보고) → Render Manual Deploy.

## 7.2차 (2027-01-02 오전 KST) — AudioContext 자동재생 차단 경고 제거 (첫 제스처 뒤에만 생성)

- **증상**: 로딩 직후 `The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page.` 경고가 반복(실측 14~20회)되고 `ctxState: suspended`였다.
- **원인**: `boot()` 이 끝나자마자 `audio.playScene('meadow')` 가 `new AudioContext()` 를 만들고, `_amb_meadow` 가 소스 15개(루프 3·LFO 6·패드 3 등)를 한꺼번에 `start()` 해서 그 하나하나가 차단 경고를 찍었다.
- **수정** (`js/audio.js` + `js/main.js`, 렌더·그래픽 코드 무수정):
  - `NookAudio` 에 `unlocked`·`want` 추가. `ensure()` 는 `unlocked` 전에는 `null` 을 돌려주고 **AudioContext 를 새로 만들지 않는다**. `playScene(name)` 은 제스처 전이면 `want`·`scene` 만 기억하고 앰비언스를 만들지 않는다.
  - `resume()` 이 `unlocked = true` → `ensure()` → `ctx.resume()` → 쌓여 있던 `want` 장면을 `playScene` 으로 시작한다. `ui()`·`step()` 은 `_touch()`→`ensure()` 가 false 라 제스처 전엔 조용히 무시(프레임마다 재시도 없음).
  - `main.js` `boot()` 에서 `pointerdown`·`touchstart`·`keydown`·`click` 을 window capture 리스너로 한 번만 받아 `audio.resume()` 호출(첫 제스처에서 리스너 해제). 버튼·게이트·휠·핀치 핸들러의 기존 `audio.resume()` 도 그대로 둔다.
  - `getState().audio` 에 `unlocked`·`want`·`playing` 추가(기존 키 유지).
- **검증** `tools/audio_gate.py` → **18/18 PASS** (`tools/audio_gate_report.json`). 헤드리스 Chromium 은 자동재생 정책을 강제하지 않아, 페이지보다 먼저 주입한 래퍼가 `navigator.userActivation` 전의 `AudioContext` 생성·`resume()` 을 라이브와 같은 경고로 기록한다.
  - 로딩 직후(1.5초치 프레임 진행 포함): 생성 0 · 경고 0 · `started=false` · `ctxState='none'` · `want=scene='meadow'`.
  - 첫 제스처 = 화면 터치 / 키보드 W / `#btnMute` 탭 각각: 생성 1 · 경고 0 · `ctxState='running'` · 앰비언스 재생 · 이후 UI 차임·발소리·방 진입(`수 · 빗소리`)·초원 복귀·음소거 토글 정상.
- **회귀**: `tools/verify.py` **53/53**, `tools/mobile_layout.py` **48/48**, `tools/mobile_touch.py` **92/92** PASS.

## 8차 (2027-01-02 오후 KST) — 인형 캐릭터 `nook_doll_moves.glb` 로 교체 (23뼈 날개 4장 · 허니블론드 보브 · 큰 갈색 눈)

- **자산**: `assets/nook_doll_moves.glb` 새로 추가(2,486,584 B, sha256 앞16 `537bb3479578885a`, 사용자 PC 헤드리스 Blender 리깅 산출 `downloads/nook-doll-rig/nook_doll_moves.glb` 그대로). 기존 `assets/nook_char_moves.glb` 는 롤백용으로 그대로 둔다.
  - 23뼈 `NookRig`(… `WingUpper.L/R`·`WingLower.L/R` 4장 추가, `Cape.L/R` 없음), 클립 `Greet`(2.04s 1회)·`Idle`(2.04s 루프)·`Walk`(1.0s 루프) — 이름·길이는 이전과 동일. 정점 19,652 / 트라이 26,986(이마·볼 구멍 lid 64트라이 포함).
- **`js/main.js`**: 로드 경로 `assets/nook_char_moves.glb` → `assets/nook_doll_moves.glb`.
- **`js/character.js`**:
  - 인형은 GLB 안의 자기 아틀라스(`atlas_patched`)를 그대로 쓴다. 이전 캐릭터 전용이던 고정 아틀라스 덮어쓰기(`nook_outfit10_atlas_fixed.png`)와 2D 얼굴 데칼(`nook_face.png`, `buildFaceDecal`·`skinDecalToSkeleton`)은 파일명이 `nook_char_moves.glb` 일 때만 타도록 분기(인형 얼굴은 아틀라스에 포함).
  - 크기·접지: bbox 높이 0.998 → `CHAR_HEIGHT 1.38` 로 자동 스케일(1.3829, 이전 1.385), `rawBox.min.y` 기준 발끝 y=0. 모델 bbox 는 날개·T포즈 팔 때문에 폭이 ±0.624(이전 ±0.30).
  - `state()` 계측용 뼈 회전각 목록에 날개 4뼈(`WingUpper.L/R`, `WingLower.L/R`) 추가(`Cape.L/R` 은 없는 뼈라 0).
  - 3패스 SkinnedMesh 셰이더·반투명·프리넬 림·`computeWeldedNormals`·`computeHairMask`·절차 헤어/제스처·카메라·UI·오디오 게이트는 그대로.
- **검증**(로컬 Playwright 393×852, `downloads/nook-doll-deploy/report_local.json`): 43/43 PASS — 23뼈·클립 3개·Idle/Walk/Greet 전환과 Idle 복귀·조이스틱 걷기·인사 칩·옷장·머리 트레이·방 진입·콘솔/JS/404/외부요청 0.
- **한계**: 독의 머리 8종 중 1~7번(예전 머리 크기 기준 절차 3D 헤어)은 인형 머리에 맞지 않는다(기본 0번 인형 자체 헤어는 정상). 얼굴은 아틀라스 128px대라 0.9m 클로즈업에서 또렷한 데칼보다 부드럽다.
