# 작은 기도실 · 걸어서 만나는 기도의 공간

Three.js r170 WebGL로 지은 3D 기도 산책 웹앱입니다. 캐릭터가 걸어서 작은 성당 마당, 성당 안, 성모동산을 오가며 앉고, 기도하고, 초를 밝힙니다. 제대 좌우 아치 니치의 성모상·요셉상과 성모동산 성모상은 `statue-kit.js`의 절차적 조각이고, 제대보의 십자가 예수상은 목각 예수상 사진을 알파로 오려 높이맵으로 부조(relief)로 세운 조형입니다.

- 라이브: https://sangja8412-lang.github.io/little-chapel/
- 아이폰 390×844 미리보기: https://sangja8412-lang.github.io/little-chapel/mobile-preview.html

## 로컬 실행

```bash
python3 -m http.server 8000
# http://localhost:8000
```

설치·빌드·API 키 없음. `three@0.170.0`은 CDN(jsdelivr)에서 불러오고 `vendor/three.module.js`에 오프라인 폴백을 두었습니다.

## 구성

- `index.html` · `style.css` — 글래스모피즘 HUD와 시트 UI
- `app.js` — 이동·충돌·A* 경로탐색, 앉기/기도/초 봉헌/묵주기도/고해소, 기도 기록(`chapel-prayers`)
- `statue-kit.js` — 성모상·요셉상·성모동산 성모상 조형과 아치 니치, 제대 십자가(흑단 목재 + 예수상 부조)와 조명
- `assets/corpus-jesus.png` — 제대 예수상 알베도(RGBA, 마젠타 화면에서 누끼)
- `assets/corpus-jesus-height.png` — 같은 실루엣의 높이맵(정점 변위 `bumpMap`)
- `assets/corpus-jesus-shadow.png` — 십자가에 드리우는 접지 그림자
- `world.js` — 렌더러, 3D 캐릭터 리그·자세, 추적/기도 카메라, 촛불·파티클
- `rooms.js` — 세 공간의 건축·가구·재질·조명·그림자·빛줄기
- `textures.js` — 절차적 CanvasTexture (석재·대리석·원목·자갈·잔디·스테인드글라스·불꽃·제대화)
- `audio.js` — Web Audio 성당 잔향·종소리·촛불·발소리
- `vendor/three.module.js` — three.js r170

## 제대 십자가 예수상

참고 사진(`IMG_0287`)의 조각을 따라 다시 만들었습니다.

- **십자가**: 둥근 모서리 단면의 짙은 흑단 목재 기둥·가로보·발판을 `ExtrudeGeometry`로 만들어 제대보(`reredos`)에 세웠습니다.
- **예수상**: 참고 사진을 바탕으로 생성한 고해상도 목각 예수상 이미지를 마젠타 스크린에서 알파로 오려(디프린지 포함) 900×1001 알베도로 쓰고, 같은 실루엣에서 만든 높이맵(실루엣 거리 + 명암)으로 150×200 분할 평면의 정점을 최대 20 cm 앞으로 밀어 실제 부조로 세웠습니다. `alphaTest`로 배경을 날려 십자가 위에만 얹히고, 별도 그림자 평면이 나무에 부드러운 접지 그림자를 드리웁니다.
- **조명**: 제대 앞 스포트라이트(따뜻한 3,000K대)를 예수상에 비스듬히 비춰 갈비·허리 천 주름의 음영이 살도록 했습니다. 자산 로딩 전에는 기존 절차적 청동상이 대신 서고, 이미지가 도착하면 교체됩니다.

## 데이터 호환

`localStorage`의 `chapel-prayers`에 `{ label, date }` 배열로 저장합니다. 기존 기록과 같은 키·형식이며 라벨도 `앉아서 기도`, `제대 앞에서 기도`, `기도 초 봉헌`, `묵주기도 한 단`, `산책길에서 묵상`을 그대로 씁니다.
