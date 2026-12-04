import THREE from './three-loader.js?v=261205003836';
import { createMaterials, buildCourtyard, buildInterior, buildGarden } from './rooms.js?v=261205003836';
import { createChapelAvatar, avatarLook, AVATAR_METRICS } from './avatar.js?v=261205003836';
import { createTextures } from './textures.js?v=261205003836';

/* ------------------------------------------------------------------ *
 *  작은 성당 — WebGL world, character rig and cinematic camera
 * ------------------------------------------------------------------ */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BOW_LEN = 1.45; // one rosary bead's bow, rise and settle
const smooth = (t) => t * t * (3 - 2 * t);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

/* ------------------------- 세 공간을 잇는 문·계단 ------------------------- */
// 세 방은 각자 자기 좌표계로 지어졌지만, 문과 계단 자리에서 서로 맞물리도록
// 세계 좌표(frame)를 준다. 마당은 그대로 원점이고, 성전은 마당 정문(z=-9.2,
// 문턱 높이 0.48)에 성전 입구 벽(z=14)을 맞대고, 성모동산은 마당 동쪽 문
// (x=12.4) 너머 1m 낮은 자리에 90도 돌려 앉힌다. 이러면 문을 여닫는 순간에
// 화면을 가라앉히지 않고 실제 문턱·계단을 걸어서 넘을 수 있다.
const PORTALS = [
  {
    a: 0,
    b: 1,
    // 세계 좌표의 문틀 상자 — 이 상자가 화면에서 차지하는 자리만 이웃 방을 그린다
    min: new THREE.Vector3(-1.9, 0.0, -10.3),
    max: new THREE.Vector3(1.9, 6.4, -8.1),
    center: new THREE.Vector3(0, 2.4, -9.2),
    normal: new THREE.Vector3(0, 0, 1),   // +z가 마당 쪽
    // 성전 안 어디에 서 있어도 아치 너머 마당(나무 문짝·스테인드글라스)이 그려지도록
    // 범위를 성전 전체(제대 끝 ~29m)보다 넓게 둔다. 화면에 걸치는 사각형(portalRect)만
    // 다시 그리므로 비용은 문틈 크기로 제한된다.
    range: 34,
    door: true,
  },
  {
    a: 0,
    b: 2,
    // 마당 동쪽 돌문 — 문설주(z 7.55~8.35, 10.05~10.85)와 반원 아치(꼭대기 y 5.63)를
    // 모두 담고, 동산 쪽에서는 계단(z 12.2~14.2, 마당 좌표 x 14.2까지)까지 이어진다.
    min: new THREE.Vector3(11.0, -1.3, 7.45),
    max: new THREE.Vector3(14.2, 5.72, 10.95),
    center: new THREE.Vector3(12.2, 1.2, 9.2),
    normal: new THREE.Vector3(-1, 0, 0),  // -x가 마당 쪽
    // 성모동산 안 어디서든 계단 어귀 너머 마당이 이어져 보이도록 넉넉히.
    range: 30,
    door: false,
    // 돌문은 아치 위가 뚫린 문이라, 이웃 방(마당)의 밤하늘·산 능선을 그대로 그리면
    // 아치 위로 밝은 네모가 생긴다. 이웃 방을 문틈으로 그릴 때는 그 방의 담장 너머
    // 풍경(surroundings)을 숨겨, 문 위 하늘은 지금 방의 하늘로 남긴다.
    openSky: true,
  },
];

/* ------------------------------- 카메라 기준값 ------------------------------ */
// 걷는 동안의 기본 카메라. 3.7m → 4.6m로 물러나 캐릭터가 화면 절반을 덮지 않게
// 했고, 2026-12-01에는 6.4m로 한 번 더 물러나 성전·마당·성모동산의 배경과 다른
// 방문자 캐릭터가 한눈에 들어오게 했다. 시선은 캐릭터보다 앞쪽·위쪽(앞 1.5m)에
// 두어 캐릭터가 화면 중앙보다 살짝 아래에 서고 길·의자·건물이 함께 담긴다.
const WALK_DIST = 6.4;
const WALK_PITCH = 0.235;
const WALK_EYE = 1.06;
const WALK_AHEAD = 1.5;

/** A bead's bow: ease down, hold a moment, lift back to the resting pose. */
function bowCurve(t) {
  if (t >= BOW_LEN) return 0;
  const u = t / BOW_LEN;
  if (u < 0.3) return smooth(u / 0.3);
  if (u < 0.62) return 1;
  return 1 - smooth((u - 0.62) / 0.38);
}

/**
 * 인사(목례): 손을 앞에 모은 채 상체와 고개를 공손히 숙였다가, 잠깐 머물고
 * 천천히 일어선다. 파형이라 소리가 나지 않는 인사다 — 0.44s 숙임 · 0.30s 머묾 ·
 * 0.68s 일어섬, 모두 1.42s. 손을 드는 대신 고개를 숙이므로 기도·앉기·걷기와
 * 겹쳐도 자세가 서로 싸우지 않는다.
 */
const GREET_LEN = 1.42;
function greetCurve(t) {
  if (t >= GREET_LEN) return 0;
  const u = t / GREET_LEN;
  if (u < 0.31) return smooth(u / 0.31);
  if (u < 0.52) return 1;
  return 1 - smooth((u - 0.52) / 0.48);
}

/* --------------------- 성수 · 성호 긋기 · 묵상 자세 ---------------------- */

/** 성수에 손을 담그는 자세 — 오른팔을 내밀고 몸을 살짝 숙인다. */
const DIP_POSE = { shX: 0.42, shZ: -0.5, elX: 0.5, spine: 0.16, head: 0.24, roll: 0, turn: 0.06 };

/**
 * 성호 긋기: 이마 → 가슴 → 왼어깨 → 오른어깨 → 제자리.
 * 각 줄은 [진행도, 어깨 x, 어깨 z, 팔꿈치 x, 허리, 고개, 몸 기우림, 고개 돌림].
 * 팔이 짧은 치비라 손은 몸통 앞 가운데까지 밖에 닿지 않는다 — 몸과 고개가 따라가
 * 동작이 또렷하게 읽히도록 각도를 맞췄다(손 위치를 실제로 재어서 정한 값).
 */
const BLESS_KEYS = [
  [0.0, 0.0, -0.04, 0.08, 0.0, 0.0, 0.0, 0.0],
  [0.1, 2.49, -0.24, 0.02, -0.02, 0.3, -0.03, 0.1],
  [0.22, 2.46, -0.26, 0.05, -0.02, 0.3, -0.03, 0.1],
  [0.3, 1.72, -0.78, 0.04, 0.03, 0.1, 0.0, 0.0],
  [0.42, 1.7, -0.8, 0.06, 0.03, 0.1, 0.0, 0.0],
  [0.5, 1.58, -0.92, 0.3, 0.0, 0.06, 0.1, -0.12],
  [0.62, 1.56, -0.94, 0.32, 0.0, 0.06, 0.1, -0.12],
  [0.7, 0.52, -0.3, 1.7, -0.02, 0.06, -0.06, 0.12],
  [0.82, 0.5, -0.3, 1.72, -0.02, 0.06, -0.06, 0.12],
  [1.0, 0.0, -0.04, 0.08, 0.0, 0.0, 0.0, 0.0],
];

/** 성호 긋기의 진행도(0~1)에 해당하는 오른팔·몸통 각도. */
function blessPose(p) {
  const t = clamp(p, 0, 1);
  for (let i = 0; i < BLESS_KEYS.length - 1; i += 1) {
    const a = BLESS_KEYS[i];
    const b = BLESS_KEYS[i + 1];
    if (t <= b[0]) {
      const u = smooth(clamp((t - a[0]) / Math.max(0.0001, b[0] - a[0]), 0, 1));
      return {
        shX: a[1] + (b[1] - a[1]) * u,
        shZ: a[2] + (b[2] - a[2]) * u,
        elX: a[3] + (b[3] - a[3]) * u,
        spine: a[4] + (b[4] - a[4]) * u,
        head: a[5] + (b[5] - a[5]) * u,
        roll: a[6] + (b[6] - a[6]) * u,
        turn: a[7] + (b[7] - a[7]) * u,
      };
    }
  }
  const last = BLESS_KEYS[BLESS_KEYS.length - 1];
  return { shX: last[1], shZ: last[2], elX: last[3], spine: last[4], head: last[5], roll: last[6], turn: last[7] };
}

/**
 * '캐릭터 눈 → 카메라' 선분이 이 상자에 처음 들어오는 지점(0~1).
 * 시작점이 이미 상자 안이면 null — 캐릭터가 올라앉은 장의자처럼 피할 수 없는 것이고,
 * 선분이 상자 위를 지나가도 null(가구 위로 넘겨 본다).
 */
function segmentEnter(ax, ay, az, bx, by, bz, b) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  let t0 = 0;
  let t1 = 1;
  if (Math.abs(dx) < 1e-6) {
    if (ax < b.minX || ax > b.maxX) return null;
  } else {
    let a = (b.minX - ax) / dx;
    let c = (b.maxX - ax) / dx;
    if (a > c) { const t = a; a = c; c = t; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return null;
  }
  if (Math.abs(dz) < 1e-6) {
    if (az < b.minZ || az > b.maxZ) return null;
  } else {
    let a = (b.minZ - az) / dz;
    let c = (b.maxZ - az) / dz;
    if (a > c) { const t = a; a = c; c = t; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return null;
  }
  if (t0 <= 0.0001) return null;
  const y0 = ay + dy * t0;
  const y1 = ay + dy * t1;
  if (Math.min(y0, y1) > b.top + 0.06) return null;
  return t0;
}

/* ------------------------------- character ------------------------------- */

/**
 * 내 캐릭터. 귀여운 예배복 리그는 `avatar.js`가 만들고, 여기서는 씨앗만 정한다.
 * 씨앗은 처음 한 번 뽑아 저장해 두어 다시 들어와도 같은 모습(미사포·머리색·
 * 리본 포인트)이 이어진다.
 */
function livingSeed() {
  try {
    const saved = window.localStorage.getItem('chapel-avatar-seed');
    if (saved !== null && Number.isFinite(Number(saved))) return Number(saved);
    const seed = Math.floor(Math.random() * 9973);
    window.localStorage.setItem('chapel-avatar-seed', String(seed));
    return seed;
  } catch (error) {
    return Math.floor(Math.random() * 9973);
  }
}

function buildCharacter(T, options = {}) {
  const rig = createChapelAvatar(T, options.seed === undefined ? { ...options, seed: livingSeed() } : options);
  rig.standHipY = AVATAR_METRICS.standHipY;
  rig.sitHipY = AVATAR_METRICS.sitHipY;
  return rig;
}

/* ------------------------------- rosary fx ------------------------------- */

/** A soft golden ring painted into a canvas — the rosary light ripple. */
function makeRingTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, size * 0.3, c, c, size * 0.5);
  grad.addColorStop(0.0, 'rgba(255,224,170,0)');
  grad.addColorStop(0.52, 'rgba(255,224,170,0)');
  grad.addColorStop(0.68, 'rgba(255,240,204,0.9)');
  grad.addColorStop(0.79, 'rgba(255,206,128,0.45)');
  grad.addColorStop(0.9, 'rgba(255,186,96,0.14)');
  grad.addColorStop(1.0, 'rgba(255,180,90,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------ guide lights ----------------------------- */

/**
 * 길을 안내하는 작은 빛 점 하나. 한가운데가 밝고 가장자리로 사라지는
 * 아이보리·금빛 원반을 캔버스에 그려 둔다.
 */
function makeGuideTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, 'rgba(255,252,238,1)');
  grad.addColorStop(0.18, 'rgba(255,240,204,0.9)');
  grad.addColorStop(0.42, 'rgba(255,222,164,0.38)');
  grad.addColorStop(0.7, 'rgba(255,205,132,0.12)');
  grad.addColorStop(1.0, 'rgba(255,196,120,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* ----------------------------- visitor labels ---------------------------- */
/**
 * 다른 사람이 입는 옷. 모두 같은 아이보리 예배복이되 씨앗에 따라 미사포·
 * 머리색·리본 포인트가 조금씩 달라, 멀리서도 서로 구분된다.
 */
export function visitorPalette(seed = 0) {
  const look = avatarLook(seed);
  return {
    seed,
    hair: look.hair,
    skin: look.skin,
    accent: look.accent,
    veil: look.veil,
  };
}

/**
 * 이름표 크기(미터). 폰(390×844)에서 6.4m 뒤 카메라로 보면 예전 0.125m는
 * 화면에서 15px 남짓이라 글자가 7px로 뭉갰다. 1.84배인 0.23m면 27px, 글자가
 * 14px가 되어 걷는 동안에도 한눈에 읽힌다.
 */
const NAMEPLATE_HEIGHT = 0.23;
/** 이름표 아래 끝이 붙는 높이 — 머리 꼭대기(≈1.26m)에서 1cm 위. */
const NAMEPLATE_BOTTOM_Y = AVATAR_METRICS.labelY - 0.0625 + 0.005;

/** A soft glass pill with the visitor's nickname, drawn once into a sprite. */
function makeNameLabel(text) {
  // 캔버스를 3배로 그려 두면 커진 이름표에서도 가장자리와 한글이 뭉개지지 않는다.
  const scale = 3;
  const font = '600 40px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const canvas = document.createElement('canvas');
  const probe = canvas.getContext('2d');
  probe.font = font;
  const textWidth = Math.ceil(probe.measureText(text).width);
  const width = textWidth + 62;
  const height = 78;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const radius = 36;
  ctx.beginPath();
  ctx.moveTo(radius, 5);
  ctx.arcTo(width - 5, 5, width - 5, height - 5, radius);
  ctx.arcTo(width - 5, height - 5, 5, height - 5, radius);
  ctx.arcTo(5, height - 5, 5, 5, radius);
  ctx.arcTo(5, 5, width - 5, 5, radius);
  ctx.closePath();
  ctx.fillStyle = 'rgba(11, 16, 23, 0.68)';
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(255, 231, 187, 0.46)';
  ctx.stroke();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8efdc';
  ctx.fillText(text, width / 2, height / 2 + 1);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new THREE.SpriteMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false, opacity: 0,
  });
  const sprite = new THREE.Sprite(material);
  const h = NAMEPLATE_HEIGHT;
  sprite.scale.set(h * (width / height), h, 1);
  sprite.renderOrder = 4;
  return sprite;
}

/* ------------------------------------------------------------------ world */

export class ChapelWorld {
  constructor(canvas, options = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    // 폰(아이폰 웹뷰·아이패드·안드로이드)은 픽셀 비율을 1.5로 묶는다. 아이폰 17의
    // devicePixelRatio는 3이라 2로 묶어도 780×1688(약 132만 화소)을 매 프레임 칠해야
    // 했는데, 1.5면 화소가 44% 줄어든다. 6.4m 뒤에서 보는 잔잔한 밤 화면이라
    // 선명도 차이가 거의 보이지 않고, 발열·끊김이 먼저 사라진다.
    this.touchDevice = (navigator.maxTouchPoints || 0) > 0 || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
    this.pixelRatioCap = this.touchDevice ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelRatioCap));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // 그림자 맵은 매 프레임 다시 그리지 않는다. 건물·나무·장의자·촛대는 움직이지
    // 않으므로 한 번 구워 두고, 캐릭터가 걷거나 문이 열리고 닫힐 때만(초당 15회
    // 이하) 다시 그린다. 문턱 너머 이웃 방은 구워 둔 그림자를 그대로 쓴다 —
    // 이웃 방(숲 663그루·성모상 34,000면)의 2048px 그림자 맵을 프레임마다 다시
    // 그리던 부담이 통째로 사라진다.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.shadowDirty = true;
    this.shadowClock = 0;
    this.shadowAnchor = new THREE.Vector3(Infinity, 0, 0);
    this.shadowFacing = NaN;
    this.shadowPose = NaN;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const T = createTextures(this.renderer);
    this.T = T;

    this.camera = new THREE.PerspectiveCamera(52, 1, 0.08, 220);
    this.cameraPos = new THREE.Vector3(0, 3, 8);
    this.lookTarget = new THREE.Vector3(0, 1.2, 0);
    this.M = createMaterials(T);
    this.rooms = [
      buildCourtyard(new THREE.Scene(), this.M, T),
      buildInterior(new THREE.Scene(), this.M, T, options.candles || []),
      buildGarden(new THREE.Scene(), this.M, T),
    ];
    this.character = buildCharacter(T);
    for (const room of this.rooms) {
      for (const station of room.stations) {
        let best = null;
        let bestDistance = 2.4;
        for (const marker of room.markers || []) {
          const d = Math.hypot(marker.position.x - station.x, marker.position.z - station.z);
          if (d < bestDistance) { bestDistance = d; best = marker; }
        }
        if (best) station.ring = best;
      }
    }
    for (const room of this.rooms) this.collectBlockers(room);
    // 담장 너머 풍경 덩이(하늘·산·숲) — 돌문 문틈 너머 이웃 방을 그릴 때 숨긴다.
    for (const room of this.rooms) {
      room.surroundings = room.scene.getObjectByName('surroundings') || null;
    }

    this.roomIndex = 0;
    this.scene = null;
    this.room = null;
    this.time = 0;
    // 카메라가 장애물을 만나면 굽히는 거리·각도. 부드럽게 되돌아오도록 따로 둔다.
    this.camDist = WALK_DIST;
    this.camSwing = 0;
    this.camAhead = 0;
    this.camAngle = 1;   // 지금 카메라가 향한 방향(문 열 때 문 너머를 바라보는 데도 쓴다)
    // 카메라의 세계 좌표 자세 — 방이 바뀌어도 화면이 튀지 않도록 이 값을 축으로 삼는다.
    this.camWorldPos = new THREE.Vector3();
    this.camWorldQuat = new THREE.Quaternion();
    this.lookWorld = new THREE.Vector3();
    this.tmpQuat = new THREE.Quaternion();
    this.portals = PORTALS;
    this.THREE = THREE;   // 시험·디버깅에서 광선을 쏴 볼 때 쓴다
    this.portalLive = new Set();

    // Other people praying alongside me. Their rigs live in their own group so a
    // room change can clear them without touching the chapel itself.
    this.remotes = new Map();
    this.remoteGroup = new THREE.Group();
    this.remoteGroup.name = 'visitors';

    // Rosary light FX live in their own group so rooms can be swapped cleanly.
    this.ringTex = makeRingTexture();
    this.fx = new THREE.Group();
    this.fx.name = 'rosary-fx';
    this.ripples = [];
    this.puffs = [];
    // One reusable warm light that each bead briefly lifts around the feet.
    this.glow = new THREE.PointLight(0xffcf92, 0, 6.0, 2);
    this.glow.position.set(0, 0.36, 0);
    this.fx.add(this.glow);

    // 걸어갈 길을 바닥에 은은한 빛 점으로 짚어 주는 안내등. 카메라가 어느 쪽을
    // 보든 동그란 빛으로 보이도록 작은 스프라이트로 띄운다.
    this.guide = new THREE.Group();
    this.guide.name = 'guide-lights';
    this.guideDots = [];
    const guideTex = makeGuideTexture();
    for (let i = 0; i < 9; i += 1) {
      const mat = new THREE.SpriteMaterial({
        map: guideTex,
        color: 0xffecc0,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const dot = new THREE.Sprite(mat);
      dot.renderOrder = 3;
      dot.visible = false;
      this.guide.add(dot);
      this.guideDots.push(dot);
    }
    this.guideFade = 0;

    this.resize();
    // 세 방 모두 같은 빛 분위기로 맞춰 둔다 — 이웃 방이 문턱 너머로 함께 보이므로.
    for (let i = 0; i < this.rooms.length; i += 1) this.applyMood(i);
    this.setRoom(0, true);
    this.prewarm();
  }

  /**
   * 세 방의 셰이더·그림자 맵을 미리 만들어 둔다. 처음 문을 열고 성전에 들어서거나
   * 성모동산으로 넘어갈 때 새 재질을 컴파일하느라 화면이 한두 박자 멈추덝 것이
   * 실기기에서 "중간중간 끊김"으로 보였다. 로딩 화면이 떠 있는 동안 세 방을 조금씩
   * 그려 두면 그 멈춤이 사라진다(화면에는 1픽셀만 그리고 로딩 화면 아래에 가린다).
   */
  prewarm() {
    const r = this.renderer;
    const cam = this.camera;
    const savedPos = cam.position.clone();
    const savedQuat = cam.quaternion.clone();
    const savedFov = cam.fov;
    const savedAspect = cam.aspect;
    r.setRenderTarget(null);
    r.setScissorTest(true);
    r.setScissor(0, 0, 1, 1);
    cam.fov = 70;
    cam.aspect = 1;
    cam.updateProjectionMatrix();
    cam.position.set(0, 30, 0);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld(true);
    try {
      for (let i = 0; i < this.rooms.length; i += 1) {
        const room = this.rooms[i];
        r.compile(room.scene, cam);
        r.shadowMap.needsUpdate = true;
        r.render(room.scene, cam);
        room.shadowReady = true;
      }
    } catch (error) {
      // 미리 만들기가 실패해도 화면은 그대로 그려져야 한다(첫 방문 때 컴파일).
      for (const room of this.rooms) room.shadowReady = false;
    }
    r.setScissorTest(false);
    cam.position.copy(savedPos);
    cam.quaternion.copy(savedQuat);
    cam.fov = savedFov;
    cam.aspect = savedAspect;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    r.shadowMap.needsUpdate = true;
    this.shadowDirty = true;
  }

  /** 다음 프레임에 그림자 맵을 한 번 다시 그리게 한다(문 열림·방 전환·자세 변화). */
  requestShadowUpdate() {
    this.shadowDirty = true;
  }

  /**
   * 방마다 카메라가 파고들면 안 되는 상자를 모은다. 걸음을 막는 장애물(obstacles)의
   * 실제 높이를 장면의 메시에서 재 두면, 계단·장의자·제대·기둥·감실 뒤로 카메라가
   * 들어가 캐릭터만 떠 보이는 일을 프레임마다 싼 값에 막을 수 있다.
   */
  collectBlockers(room) {
    const boxes = [];
    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    room.scene.updateMatrixWorld(true);
    room.scene.traverse((node) => {
      if (!node.isMesh || node.isInstancedMesh || node.isSprite || node.isPoints) return;
      const mat = node.material;
      if (!mat || Array.isArray(mat) || mat.transparent) return;
      if (!node.geometry) return;
      if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
      box.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);
      box.getSize(size);
      // 바닥·하늘·벽처럼 방을 통째로 덮는 것은 카메라 경계가 맡는다.
      if (size.x > 24 || size.z > 24) return;
      boxes.push({ minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, top: box.max.y });
    });
    const blockers = [];
    const addRect = (minX, maxX, minZ, maxZ) => {
      let top = 0;
      for (let i = 0; i < boxes.length; i += 1) {
        const bx = boxes[i];
        if (bx.maxX < minX || bx.minX > maxX) continue;
        if (bx.maxZ < minZ || bx.minZ > maxZ) continue;
        if (bx.top > top) top = bx.top;
      }
      blockers.push({ minX, maxX, minZ, maxZ, top: top > 0.2 ? top : 1.4 });
    };
    for (const o of room.obstacles) {
      // 성당 정면처럼 방을 가로지르는 큰 벽은 카메라 경계(cameraBounds)가 이미 막는다.
      if (o.type === 'rect' && o.w > 15) continue;
      if (o.type === 'rect') addRect(o.x - o.w / 2, o.x + o.w / 2, o.z - o.d / 2, o.z + o.d / 2);
      else addRect(o.x - o.r, o.x + o.r, o.z - o.r, o.z + o.r);
    }
    // 나무 잎 덩이처럼 걷는 길은 열어 두되 화면은 가리면 안 되는 것들
    for (const c of room.camBlocks || []) {
      blockers.push({ minX: c.x - c.r, maxX: c.x + c.r, minZ: c.z - c.r, maxZ: c.z + c.r, top: c.top || 3.4 });
    }
    room.blockers = blockers;
  }

  /** 방(room)의 세계 좌표 자리. 문·계단에서 세 방이 서로 맞물린다. */
  frameOf(index) {
    return this.rooms[index].frame || { x: 0, y: 0, z: 0, ry: 0 };
  }

  /** 방의 지역 좌표 → 세계 좌표 */
  toWorld(index, x, z, y = 0) {
    const f = this.frameOf(index);
    const c = Math.cos(f.ry);
    const s = Math.sin(f.ry);
    return { x: f.x + x * c + z * s, y: f.y + y, z: f.z - x * s + z * c };
  }

  /** 세계 좌표 → 방의 지역 좌표 */
  toLocal(index, wx, wz, wy = 0) {
    const f = this.frameOf(index);
    const c = Math.cos(-f.ry);
    const s = Math.sin(-f.ry);
    const dx = wx - f.x;
    const dz = wz - f.z;
    return { x: dx * c + dz * s, y: wy - f.y, z: -dx * s + dz * c };
  }

  /**
   * 성당 문(마당 정문·성당 안 출입문)을 연다/닫는다. — 이제 실제로는 하나의 문이다.
   * swing은 어느 쪽으로 문짝이 돌아갈지다: 'in'은 성전 안쪽, 'out'은 마당 바깥쪽.
   * 들어올 때는 몸이 향하는 성전 안으로, 나갈 때는 마당으로 열려야 문이 몸을 가로지르지 않는다.
   * 이미 열려 있는 문은 도중에 방향을 뒤집지 않고, 닫힌 뒤에 바뀐 방향으로 다시 연다.
   */
  setDoor(name, open, swing) {
    const door = this.rooms[0].doors;
    if (!door) return;
    const want = swing === 'out' ? -1 : swing === 'in' ? 1 : null;
    if (want !== null) {
      if (door.open <= 0.02) {
        door.swing = want;
        door.pendingSwing = 0;
      } else {
        door.pendingSwing = want;
      }
    }
    door.target = open ? 1 : 0;
  }

  /** 무거운 문짝은 천천히 열리고, 조금 빠르게 닫힌다. */
  updateDoors(dt) {
    const door = this.rooms[0].doors;
    if (!door) return;
    if (door.open !== door.target) {
      // 문짝이 움직이는 동안에는 그 문짝 그림자도 따라 움직여야 한다.
      this.shadowDirty = true;
      const speed = door.target > door.open ? 0.82 : 1.15;
      const step = speed * dt;
      door.open = door.target > door.open
        ? Math.min(door.target, door.open + step)
        : Math.max(door.target, door.open - step);
      if (door.open <= 0.001 && door.pendingSwing) {
        door.swing = door.pendingSwing;
        door.pendingSwing = 0;
      }
    }
    const eased = smooth(clamp(door.open, 0, 1));
    const angle = eased * door.maxAngle * (door.swing < 0 ? -1 : 1);
    for (const leaf of door.leaves) leaf.pivot.rotation.y = -leaf.side * angle;
    if (door.light) door.light.intensity = eased * door.lightPower;
    if (door.spill) door.spill.opacity = eased * 0.26;
  }

  /**
   * 방을 바꾼다. `keepCamera`면 지금의 세계 좌표 카메라 자세를 그대로 새 방의
   * 지역 좌표로 옮겨 받는다 — 문턱을 걸어 넘는 동안 화면이 튀지 않는다.
   */
  setRoom(index, instant = false, keepCamera = false) {
    const previous = this.room;
    if (previous) this.room.scene.remove(this.character.root);
    if (previous) this.room.scene.remove(this.fx);
    if (previous) this.room.scene.remove(this.remoteGroup);
    if (previous) this.room.scene.remove(this.guide);
    this.roomIndex = index;
    this.room = this.rooms[index];
    this.scene = this.room.scene;
    this.clearFx();
    this.clearRemotes();
    this.scene.add(this.character.root);
    this.scene.add(this.fx);
    this.scene.add(this.remoteGroup);
    this.scene.add(this.guide);
    this.guideFade = 0;
    for (const dot of this.guideDots) { dot.visible = false; dot.material.opacity = 0; }
    if (keepCamera) {
      // 세계 좌표 자세를 새 방 기준 지역 좌표로 다시 적는다.
      const f = this.frameOf(index);
      this.cameraPos.copy(this.camWorldPos).sub(new THREE.Vector3(f.x, f.y, f.z)).applyAxisAngle(Y_AXIS, -f.ry);
      this.lookTarget.copy(this.lookWorld).sub(new THREE.Vector3(f.x, f.y, f.z)).applyAxisAngle(Y_AXIS, -f.ry);
    }
    this.applyMood(index);
    // 방을 옮겨 캐릭터가 다른 장면에 들어갔으니 그림자도 한 번 다시 그린다.
    this.shadowDirty = true;
    this.shadowAnchor.set(Infinity, 0, 0);
  }

  /** 방문할 때마다 조금씩 달라지는 빛 분위기 — 맑은 저녁 · 황혼 · 고요한 밤. */
  setMood(name) {
    this.mood = name;
    // 이웃 방이 문턱 너머로 함께 보이므로 세 방 모두 같은 분위기로 맞춰 둔다.
    for (let i = 0; i < this.rooms.length; i += 1) this.applyMood(i);
  }

  applyMood(index = this.roomIndex) {
    const room = this.rooms[index];
    if (!room) return;
    const exposure = room.applyMood ? room.applyMood(this.mood || 'dusk') : room.exposure;
    room.exposureNow = exposure || room.exposure || 1.1;
    if (index === this.roomIndex) this.renderer.toneMappingExposure = room.exposureNow;
  }

  /**
   * 자동으로 걸어가는 동안 바닥에 작은 금빛·아이보리 빛 점을 띄운다. 점들은
   * 목적지를 향해 천천히 흘러가고, 도착하거나 길을 멈추면 조용히 사라진다.
   */
  updateGuide(dt, state) {
    const path = state.guide || [];
    const want = path.length ? 1 : 0;
    this.guideFade += (want - this.guideFade) * Math.min(1, dt * (want ? 3.0 : 5.0));
    const dots = this.guideDots;
    const hide = () => {
      for (const dot of dots) { dot.visible = false; dot.material.opacity = 0; }
    };
    if (this.guideFade < 0.012) { hide(); return; }
    const pts = [{ x: state.x, z: state.z }, ...path];
    const segs = [];
    let total = 0;
    for (let i = 1; i < pts.length; i += 1) {
      const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      if (len < 0.001) continue;
      segs.push({ a: pts[i - 1], b: pts[i], len, start: total });
      total += len;
    }
    if (!segs.length) { hide(); return; }
    const spacing = 0.95;
    const flow = (this.time * 0.6) % spacing;
    const count = Math.min(dots.length, Math.max(1, Math.ceil(total / spacing)));
    for (let i = 0; i < dots.length; i += 1) {
      const dot = dots[i];
      if (i >= count) { dot.visible = false; dot.material.opacity = 0; continue; }
      const s = Math.min(total, 0.62 + i * spacing + flow);
      let seg = segs[segs.length - 1];
      for (let k = 0; k < segs.length; k += 1) {
        if (s <= segs[k].start + segs[k].len) { seg = segs[k]; break; }
      }
      const t = clamp((s - seg.start) / seg.len, 0, 1);
      const x = seg.a.x + (seg.b.x - seg.a.x) * t;
      const z = seg.a.z + (seg.b.z - seg.a.z) * t;
      const floor = this.room.floorHeight ? this.room.floorHeight(x, z) : 0;
      // 발밑 가까운 점은 서서히, 멀어지는 점은 옅게 — 길의 끝만 남긴다.
      const near = clamp((s - 0.55) / 0.75, 0, 1);
      const far = clamp((total - s) / 1.6, 0, 1);
      const pulse = 0.72 + 0.28 * Math.sin(this.time * 2.2 - i * 0.65);
      dot.position.set(x, floor + 0.16, z);
      const size = 0.46 * (0.86 + 0.14 * pulse);
      dot.scale.set(size, size, 1);
      dot.material.opacity = this.guideFade * near * far * pulse;
      dot.visible = dot.material.opacity > 0.01;
    }
  }

  /* ------------------------------ visitors ------------------------------- */

  /** Someone else in this room: their own rig, colour and name above their head. */
  addRemote(id, { name, seed = 0, x = 0, z = 0, facing = 0 }) {
    if (this.remotes.has(id)) return this.remotes.get(id);
    const character = buildCharacter(this.T, {
      ...visitorPalette(seed),
      simple: true,
      light: false,
      cast: false,
    });
    const label = makeNameLabel(name || '지나가는 이');
    label.position.set(0, NAMEPLATE_BOTTOM_Y + NAMEPLATE_HEIGHT / 2, 0);
    character.root.add(label);
    const floorY = this.room && this.room.floorHeight ? this.room.floorHeight(x, z) : 0;
    character.root.position.set(x, floorY, z);
    character.root.rotation.y = facing;
    this.remoteGroup.add(character.root);
    const remote = {
      id,
      name: name || '지나가는 이',
      ...character,
      label,
      walkPhase: Math.random() * 6.28,
      sim: { x, z, facing, sit: 0, pray: 0, rosary: 0, reach: 0, dip: 0, bless: 0, medi: 0, wave: 0 },
      want: { x, z, facing, sit: 0, pray: 0, rosary: 0, reach: 0, dip: 0, bless: 0, medi: 0 },
      speed: 0,
      walking: false,
      wave: 0,
      greetTime: 9,
      greetPrev: 0,
      bowTime: 9,
      beads: -1,
      seen: 0,
    };
    this.remotes.set(id, remote);
    return remote;
  }

  removeRemote(id) {
    const remote = this.remotes.get(id);
    if (!remote) return;
    this.remoteGroup.remove(remote.root);
    remote.root.traverse((node) => {
      if (node.isSprite) {
        if (node.material) {
          if (node.material.map) node.material.map.dispose();
          node.material.dispose();
        }
        return;
      }
      if (node.geometry) node.geometry.dispose();
      if (node.material) {
        if (node.material.map && node.material.map !== this.T.shadow) node.material.map.dispose();
        node.material.dispose();
      }
    });
    this.remotes.delete(id);
  }

  clearRemotes() {
    for (const id of [...this.remotes.keys()]) this.removeRemote(id);
  }

  /* ------------------------------ my own label ---------------------------- */

  /**
   * 내 머리 위에도 이름표를 단다. 산사처럼 `나 : 고요한 촛불` 한 줄이 조용한
   * 반투명 캡슐로 떠 있고, 가까이서 기도·묵주기도할 때는 부드럽게 사라진다.
   */
  setLocalName(name) {
    const text = `나 : ${name || '순례자'}`;
    if (this.localLabel) {
      this.character.root.remove(this.localLabel);
      if (this.localLabel.material.map) this.localLabel.material.map.dispose();
      this.localLabel.material.dispose();
    }
    const label = makeNameLabel(text);
    label.material.opacity = 0.9;
    label.scale.multiplyScalar(0.85);
    // 크기를 줄인 만큼 아래 끝은 그대로 머리 위에 두고 중심만 내린다.
    label.position.set(0, NAMEPLATE_BOTTOM_Y + label.scale.y / 2, 0);
    this.character.root.add(label);
    this.localLabel = label;
    this.character.label = label;
    this.localName = text;
    return label;
  }

  /** 기도·묵주기도처럼 카메라가 가까이 붙을 때 이름표를 조용히 지운다. */
  updateLocalLabel(dt, state) {
    if (!this.localLabel) return;
    const mat = this.localLabel.material;
    const close = Math.max(state.prayCam || 0, state.rosaryCam || 0, state.blessCam || 0);
    const want = 0.9 * (1 - Math.min(1, close * 1.3));
    mat.opacity += (want - mat.opacity) * Math.min(1, dt * 5);
    this.localLabel.visible = mat.opacity > 0.02;
  }

  /** A far-off person bobs their head toward me: a greeting with no words. */
  waveFrom(id) {
    const remote = this.remotes.get(id);
    if (remote) remote.wave = 1;
  }

  /**
   * Drive every visitor toward the pose their own browser last sent. Positions
   * arrive a few times a second, so they are eased across the gap instead of
   * jumping, and only the nearest handful are drawn on a phone.
   */
  updateRemotes(dt, peers, local) {
    if (!this.room) return;
    const near = [];
    const present = new Set();
    for (const peer of peers) {
      present.add(peer.id);
      let remote = this.remotes.get(peer.id);
      if (!remote) {
        remote = this.addRemote(peer.id, peer);
      }
      remote.seen = this.time;
      remote.want.x = peer.x;
      remote.want.z = peer.z;
      remote.want.facing = peer.facing || 0;
      remote.want.sit = peer.sit || 0;
      remote.want.pray = peer.pray || 0;
      remote.want.rosary = peer.rosary || 0;
      remote.want.reach = peer.reach || 0;
      remote.want.dip = peer.dip || 0;
      remote.want.bless = peer.bless || 0;
      remote.want.medi = peer.medi || 0;
      if (typeof peer.beads === 'number' && peer.beads !== remote.beads) {
        if (remote.beads >= 0 && peer.beads > remote.beads) remote.bowTime = 0;
        remote.beads = peer.beads;
      }
      const k = 1 - Math.exp(-9 * dt);
      const kSlow = 1 - Math.exp(-6 * dt);
      const moved = Math.hypot(remote.want.x - remote.sim.x, remote.want.z - remote.sim.z);
      remote.sim.x += (remote.want.x - remote.sim.x) * k;
      remote.sim.z += (remote.want.z - remote.sim.z) * k;
      let turn = remote.want.facing - remote.sim.facing;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      remote.sim.facing += turn * k;
      remote.sim.sit += (remote.want.sit - remote.sim.sit) * kSlow;
      remote.sim.pray += (remote.want.pray - remote.sim.pray) * kSlow;
      remote.sim.rosary += (remote.want.rosary - remote.sim.rosary) * kSlow;
      remote.sim.reach += (remote.want.reach - remote.sim.reach) * kSlow;
      remote.sim.dip += (remote.want.dip - remote.sim.dip) * kSlow;
      remote.sim.medi += (remote.want.medi - remote.sim.medi) * kSlow;
      // 성호 동작은 진행도(0~1)를 그대로 따라가야 손이 제자리로 돌아온다.
      remote.sim.bless = remote.want.bless > 0.0001 || remote.sim.bless > 0.0001
        ? remote.sim.bless + (remote.want.bless - remote.sim.bless) * Math.min(1, dt * 14)
        : 0;
      remote.speed = remote.speed * 0.82 + (moved / Math.max(dt, 0.001)) * 0.18;
      remote.walking = remote.speed > 0.35;
      remote.walkPhase += dt * (remote.walking ? 7.2 : 0);
      remote.wave = Math.max(0, remote.wave - dt * 0.75);
      remote.bowTime = Math.min(BOW_LEN + 1, remote.bowTime + dt);
      const bow = bowCurve(remote.bowTime);
      const floorY = this.room.floorHeight ? this.room.floorHeight(remote.sim.x, remote.sim.z) : 0;
      remote.root.position.set(remote.sim.x, floorY, remote.sim.z);
      remote.root.rotation.y = remote.sim.facing;
      this.poseRig(remote, {
        x: remote.sim.x,
        z: remote.sim.z,
        facing: remote.sim.facing,
        walking: remote.walking,
        sit: clamp(remote.sim.sit, 0, 1),
        pray: clamp(remote.sim.pray, 0, 1),
        rosary: clamp(remote.sim.rosary, 0, 1),
        reach: clamp(remote.sim.reach, 0, 1),
        dip: clamp(remote.sim.dip, 0, 1),
        bless: clamp(remote.sim.bless, 0, 1),
        medi: clamp(remote.sim.medi, 0, 1),
        bow,
        wave: remote.wave,
      }, remote.walkPhase, dt);
      // The name fades out with distance so a distant crowd does not clutter the view.
      const d = Math.hypot(remote.sim.x - local.x, remote.sim.z - local.z);
      const want = d < 7 ? 1 : d > 11 ? 0 : (11 - d) / 4;
      const mat = remote.label.material;
      mat.opacity += (want - mat.opacity) * Math.min(1, dt * 4);
      remote.label.visible = mat.opacity > 0.02;
      near.push({ remote, d });
    }
    // Only the nearest twelve visitors are rendered on a phone.
    near.sort((a, b) => a.d - b.d);
    near.forEach((entry, index) => { entry.remote.root.visible = index < 12; });
    for (const id of [...this.remotes.keys()]) {
      if (!present.has(id)) this.removeRemote(id);
    }
  }

  /* ----------------------------- rosary light ---------------------------- */

  fxFloor(x, z) {
    return this.room && this.room.floorHeight ? this.room.floorHeight(x, z) : 0;
  }

  clearFx() {
    for (const ring of this.ripples) {
      this.fx.remove(ring.mesh);
      ring.mat.dispose();
    }
    this.ripples.length = 0;
    for (const puff of this.puffs) {
      this.fx.remove(puff.obj);
      if (puff.obj.geometry) puff.obj.geometry.dispose();
      if (puff.obj.material) puff.obj.material.dispose();
    }
    this.puffs.length = 0;
    if (this.glow) this.glow.intensity = 0;
  }

  /** A short-lived object animated by a per-frame callback, then removed. */
  puff(obj, life, tick) {
    obj.frustumCulled = false;
    this.fx.add(obj);
    this.puffs.push({ obj, age: 0, life, tick });
  }

  /** One soft golden ring spreading out over the stone from the character's feet. */
  ripple(x, z, { size = 2.4, strength = 0.9, delay = 0, life = 1.9 } = {}) {
    const geo = this.rippleGeo || (this.rippleGeo = new THREE.PlaneGeometry(1, 1));
    const mat = new THREE.MeshBasicMaterial({
      map: this.ringTex,
      color: 0xffe0ab,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, this.fxFloor(x, z) + 0.024, z);
    mesh.scale.setScalar(0.42);
    this.fx.add(mesh);
    this.ripples.push({ mesh, mat, age: -delay, life, size, strength });
  }

  /** A brief warm glow around the feet, as if each bead lit the stone. */
  beadGlow(x, z, strength = 1) {
    this.glow.position.set(x, this.fxFloor(x, z) + 0.36, z);
    this.glow.intensity = Math.max(this.glow.intensity, 2.4 * strength);
  }

  /** The tenth bead: three widening rings, a rising halo and gold sparks. */
  bloom(x, z) {
    const floor = this.fxFloor(x, z);
    this.ripple(x, z, { size: 3.8, strength: 1.0, life: 2.2 });
    this.ripple(x, z, { size: 5.4, strength: 0.7, delay: 0.16, life: 2.5 });
    this.ripple(x, z, { size: 6.8, strength: 0.45, delay: 0.34, life: 2.8 });
    this.glow.position.set(x, floor + 0.62, z);
    this.glow.intensity = Math.max(this.glow.intensity, 8.5);

    // a warm halo rising from the feet, then widening and fading
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.T.halo,
      color: 0xffe9c2,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    halo.position.set(x, floor + 0.66, z);
    halo.scale.set(1.1, 1.1, 1);
    this.puff(halo, 3.1, (t) => {
      const e = 1 - Math.pow(1 - t, 2.2);
      const s = 1.1 + 4.6 * e;
      halo.scale.set(s, s, 1);
      halo.position.y = floor + 0.66 + e * 0.85;
      halo.material.opacity = Math.sin(Math.PI * Math.min(1, t * 1.04)) * 0.72;
    });

    // gold sparks drifting upward like the light of a decade gathered together
    const count = 90;
    const positions = new Float32Array(count * 3);
    const seeds = [];
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.pow(Math.random(), 0.6) * 1.45;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = Math.random() * 0.4;
      positions[i * 3 + 2] = Math.sin(a) * r;
      seeds.push({
        a,
        side: Math.random() < 0.5 ? -1 : 1,
        vy: 0.35 + Math.random() * 0.85,
        sway: 0.25 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.2,
      map: this.T.glow,
      color: 0xffe3b4,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false,
    });
    const points = new THREE.Points(geo, mat);
    points.position.set(x, floor + 0.05, z);
    this.puff(points, 3.6, (t, dt) => {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i += 1) {
        const s = seeds[i];
        arr[i * 3] += Math.cos(s.a) * s.sway * dt * 0.16;
        arr[i * 3 + 1] += s.vy * dt * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.5)));
        arr[i * 3 + 2] += Math.sin(s.a + s.phase) * s.sway * dt * 0.12;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = t < 0.12 ? (t / 0.12) * 0.95 : Math.max(0, 1 - (t - 0.12) / 0.88) * 0.95;
      mat.size = 0.2 * (1 - t * 0.35);
    });
  }

  updateFx(dt) {
    for (let i = this.ripples.length - 1; i >= 0; i -= 1) {
      const ring = this.ripples[i];
      ring.age += dt;
      if (ring.age < 0) continue;
      const t = ring.age / ring.life;
      if (t >= 1) {
        this.fx.remove(ring.mesh);
        ring.mat.dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      const e = 1 - Math.pow(1 - t, 2.4);
      ring.mesh.scale.setScalar(0.42 + (ring.size - 0.42) * e);
      ring.mat.opacity = ring.strength * (1 - t) * (0.9 + 0.1 * Math.sin(t * 9.0));
    }
    for (let i = this.puffs.length - 1; i >= 0; i -= 1) {
      const puff = this.puffs[i];
      puff.age += dt;
      const t = clamp(puff.age / puff.life, 0, 1);
      puff.tick(t, dt);
      if (puff.age >= puff.life) {
        this.fx.remove(puff.obj);
        if (puff.obj.geometry) puff.obj.geometry.dispose();
        if (puff.obj.material) puff.obj.material.dispose();
        this.puffs.splice(i, 1);
      }
    }
    if (this.glow) {
      this.glow.intensity = Math.max(0, this.glow.intensity - dt * (2.6 + this.glow.intensity * 1.1));
      if (this.glow.intensity < 0.02) this.glow.intensity = 0;
    }
  }

  resize() {
    const canvas = this.renderer.domElement;
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.viewport = { width, height };
  }

  /** Screen coordinates to a point on the floor of the current room. */
  screenToGround(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const point = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, point)) return null;
    return { x: point.x, z: point.z };
  }

  /** 누를 수 있는 물건(성수대·십자가의 길 액자)을 화면에서 직접 찾는다. */
  pickStation(clientX, clientY) {
    if (!this.room || !this.room.tappables || !this.room.tappables.length) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects(this.room.tappables, true);
    for (const hit of hits) {
      if (hit.distance > 16) break;
      let node = hit.object;
      while (node) {
        if (node.userData && node.userData.stationId) return node.userData.stationId;
        node = node.parent;
      }
    }
    return null;
  }

  /* ------------------------------ candles ------------------------------- */

  /**
   * 빈 자리 하나. 캐릭터가 선 자리(x, z)를 주면 가까운 촛대부터 채워,
   * 오른쪽에서 밝혔는데 왼쪽 촛대에 초가 생기는 일이 없다.
   */
  nextCandleSlot(x = null, z = null) {
    const room = this.rooms[1];
    const units = (room && room.candleUnits) || [];
    const stands = (room && room.candleStands) || [];
    const order = stands.map((stand, index) => ({ stand, index }));
    if (x !== null && z !== null) {
      order.sort((a, b) => Math.hypot(x - a.stand.x, z - a.stand.z) - Math.hypot(x - b.stand.x, z - b.stand.z));
    }
    for (const { stand } of order) {
      for (let i = stand.start; i < stand.start + stand.count; i += 1) {
        if (units[i] && !units[i].group.visible) return i;
      }
    }
    for (let i = 0; i < units.length; i += 1) if (units[i] && !units[i].group.visible) return i;
    return null;
  }

  /** 이미 켜져 있는 초에 '내 초' 표시만 다시 덧붙인다. */
  markCandle(slot) {
    const unit = this.rooms[1] && this.rooms[1].candleUnits && this.rooms[1].candleUnits[slot];
    if (!unit) return false;
    unit.ring.visible = true;
    unit.glow.visible = true;
    return true;
  }

  /** 한 자리의 초를 밝힌다. ts는 이 초를 켠 시각(ms) — 1시간 뒤에 꺼진다. */
  lightCandleSlot(slot, { mine = true, ts = Date.now() } = {}) {
    const unit = this.rooms[1] && this.rooms[1].candleUnits && this.rooms[1].candleUnits[slot];
    if (!unit) return false;
    unit.litTs = ts;
    unit.group.visible = true;
    unit.smokeT = -1;
    unit.smoke.visible = false;
    if (mine) this.markCandle(slot);
    this.lastCandleSlot = slot;
    // 새로 밝힌 초의 그림자가 다음 프레임에 함께 생기게 한다.
    this.requestShadowUpdate();
    return true;
  }

  /** 예전 이름 — 다음 빈 자리에 내 초를 밝힌다. */
  addCandle(slot) {
    const target = typeof slot === 'number' ? slot : this.nextCandleSlot();
    if (target === null || target === undefined) return false;
    return this.lightCandleSlot(target, { mine: true });
  }

  /** 성수에 손을 담갔을 때의 잔물결과 물방울. */
  waterDip(x, z, y = 0.6) {
    const floor = this.fxFloor(x, z);
    this.ripple(x, z, { size: 1.15, strength: 0.5, life: 1.4 });
    this.waterDrops(x, y, z, { count: 14, spread: 0.34, up: 0.55, color: 0xdff0ff });
    this.glow.position.set(x, floor + 0.7, z);
    this.glow.intensity = Math.max(this.glow.intensity, 1.6);
  }

  /** 손끝에서 떨어지는 물방울 — 성호를 그을 때 손에 남은 성수. */
  waterDrops(x, y, z, { count = 12, spread = 0.3, up = 0.4, color = 0xcfe6ff } = {}) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const seeds = [];
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * spread;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = Math.sin(a) * r;
      seeds.push({ vy: 0.5 + Math.random() * up, delay: Math.random() * 0.35, drift: 0.1 + Math.random() * 0.16 });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.05,
      map: this.T.glow,
      color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false,
    });
    const points = new THREE.Points(geo, mat);
    points.position.set(x, y, z);
    this.puff(points, 1.5, (t, dt) => {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i += 1) {
        const s = seeds[i];
        if (t * 1.5 < s.delay) continue;
        arr[i * 3 + 1] -= s.vy * dt;
        arr[i * 3] += Math.sin(t * 8 + i) * s.drift * dt;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 0.85 * (1 - t);
    });
  }

  updateCharacter(dt, state) {
    const c = this.character;
    const floorY = this.room.floorHeight ? this.room.floorHeight(state.x, state.z) : 0;
    // 문턱 돌계단을 오를 때는 발이 단에 묻히지 않도록 조금씩 높여 준다.
    c.root.position.set(state.x, floorY + (state.lift || 0), state.z);
    // facing
    let target = state.facing;
    let delta = target - c.root.rotation.y;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    c.root.rotation.y += delta * Math.min(1, dt * 9);

    this.walkPhase = (this.walkPhase || 0) + dt * (state.walking ? 7.2 : 0);
    this.poseRig(c, state, this.walkPhase, dt);
  }

  /**
   * The body language shared by my own character and everyone else's: walking,
   * sitting, praying, folding hands for the rosary, reaching for a candle,
   * bowing over a bead and a polite bow in greeting.
   */
  poseRig(c, state, phase, dt = 1 / 60) {
    const walk = state.walking ? 1 : 0;
    const sit = state.sit || 0;
    const pray = state.pray || 0;
    const rosary = state.rosary || 0;
    const bow = state.bow || 0;
    const reach = state.reach || 0;
    const wave = state.wave || 0;
    const dip = clamp(state.dip || 0, 0, 1);
    const blessP = clamp(state.bless || 0, 0, 1);
    const blessOn = blessP > 0.0001;
    const medi = clamp(state.medi || 0, 0, 1);
    const ritual = blessOn ? blessPose(blessP) : (dip > 0.001 ? DIP_POSE : null);
    const ritualW = blessOn ? 1 : dip;
    const devot = Math.min(1, pray + rosary);
    const breath = Math.sin(this.time * 1.6) * 0.5 + 0.5;

    // 인사는 신호(wave)의 크기가 아니라 '새로 들어온 순간'으로 시작한다. 내 쪽이든
    // 방문자 쪽이든 wave가 1로 올라오면 목례를 처음부터 다시 틀고, 곡선이 끝나면
    // 손과 고개가 저절로 제자리로 돌아온다. 기도·묵주기도 중에는 겹치지 않게 줄인다.
    if (wave > (c.greetPrev || 0) + 0.35) c.greetTime = 0;
    c.greetPrev = wave;
    c.greetTime = Math.min(GREET_LEN + 1, (Number.isFinite(c.greetTime) ? c.greetTime : 9) + dt);
    const greet = greetCurve(c.greetTime) * (1 - Math.min(1, devot));

    const swing = Math.sin(phase) * 0.62 * walk * (1 - sit);
    const swing2 = Math.sin(phase + Math.PI) * 0.62 * walk * (1 - sit);

    const standHip = c.standHipY || 0.5;
    const sitHip = c.sitHipY || 0.53;
    // 리그는 배율로 키운 상태라 골반 높이는 그 배율로 나눠 넣는다.
    const hScale = c.heightScale || 1;
    c.hips.position.y = (THREE.MathUtils.lerp(standHip, sitHip, sit) + Math.sin(phase * 2) * 0.014 * walk * (1 - sit)) / hScale;
    // 목례: 허리와 고개가 함께 앞으로 숙는다(각 -부호가 앞쪽 숙임).
    c.spine.rotation.x = -0.03 + sit * 0.03 - pray * 0.03 - rosary * 0.02 - bow * 0.13 - greet * 0.27;
    c.spine.rotation.y = Math.sin(phase) * 0.06 * walk * (1 - sit) + rosary * Math.sin(this.time * 0.9) * 0.022;
    // Each rosary bead: a small bow of the head, then the head lifts again.
    c.headPivot.rotation.x = pray * 0.3 - rosary * 0.05 - bow * 0.44 - greet * 0.33 + Math.sin(this.time * 1.1) * 0.012 * (1 - greet);
    c.headPivot.rotation.y = Math.sin(this.time * 0.4) * 0.05 * (1 - devot);
    // 성수에 손을 담그거나 성호를 그을 때는 몸통과 고개가 함께 따라간다.
    if (ritual) {
      c.spine.rotation.x += ritual.spine * ritualW;
      c.spine.rotation.z = ritual.roll * ritualW;
      c.headPivot.rotation.x += ritual.head * ritualW;
      c.headPivot.rotation.y += ritual.turn * ritualW;
    } else {
      c.spine.rotation.z = 0;
    }
    // 십자가의 길 앞에서 묵상할 때는 고개를 조용히 숙인다.
    c.headPivot.rotation.x -= medi * 0.32;
    c.spine.rotation.x -= medi * 0.05;

    for (const [key, sign] of [['L', 1], ['R', -1]]) {
      const leg = c.legs[key];
      const base = sign > 0 ? swing : swing2;
      // 앉을 때: 허벅지는 앞으로 90도(1.54rad), 종아리는 아래로 90도(-1.60rad) 굽혀
      // 무릎이 치마 앞으로 나오고 발은 의자 앞에서 살짝 늘어지게 한다.
      const hipX = base * (1 - sit) + sit * 1.54;
      const kneeX = -(Math.max(0, -base) * 0.9) * (1 - sit) - sit * 1.60;
      leg.hip.rotation.x = hipX;
      leg.knee.rotation.x = kneeX;
      leg.hip.rotation.z = sign * 0.02 * (1 - sit) - sign * 0.11 * sit;
      leg.shoe.rotation.x = -kneeX * 0.18;

      const arm = c.arms[key];
      // 인사할 때는 팔 흔들기를 거의 멈춰야 모은 손이 흔들리지 않는다.
      const armSwing = (sign > 0 ? swing2 : swing) * 0.75 * (1 - sit) * (1 - greet * 0.8);
      // rosary keeps the hands gently folded in front of the chest
      const lift = pray * 0.85 + rosary * 0.66;
      const clasp = pray * 0.55 + rosary * 0.46;
      // 인사는 손을 들지 않는다 — 양손을 배 앞에 가지런히 모으고 고개만 숙인다.
      arm.shoulder.rotation.x = armSwing + lift + reach * (key === 'R' ? 0.95 : 0.05) + greet * 0.50 + sit * 0.32;
      arm.shoulder.rotation.z = sign * (0.04 + clasp + sit * 0.1 + greet * 0.48);
      arm.elbow.rotation.x = 0.08 - Math.max(0, armSwing) * 0.25 + pray * 1.8 + rosary * 1.55 + bow * 0.14
        - reach * (key === 'R' ? -0.15 : 0) + greet * 1.56 + sit * 0.52;
      arm.elbow.rotation.y = sign * (clasp * -0.26 - greet * 0.2);
      // 모은 손이 배 앞 가운데로 오도록 팔꿈치를 안쪽으로 살짝 접는다.
      arm.elbow.rotation.z = sign * greet * 0.58;
      arm.hand.rotation.x = devot * 0.25 + bow * 0.2 + greet * 0.18;
      arm.hand.rotation.z = 0;
      // 성수·성호 동작: 오른팔만 따로 목표 자세로 보간한다.
      if (key === 'R' && ritual) {
        const w = clamp(ritualW, 0, 1);
        arm.shoulder.rotation.x += (ritual.shX - arm.shoulder.rotation.x) * w;
        arm.shoulder.rotation.z += (ritual.shZ - arm.shoulder.rotation.z) * w;
        arm.elbow.rotation.x += (ritual.elX - arm.elbow.rotation.x) * w;
        arm.elbow.rotation.y += (0 - arm.elbow.rotation.y) * w;
        arm.hand.rotation.x += (0.12 - arm.hand.rotation.x) * w;
        arm.hand.rotation.z += (0 - arm.hand.rotation.z) * w;
      }
    }
    c.torso.scale.y = 1 + breath * 0.012 + devot * 0.01;
    // 앉으면 치마가 골반을 축으로 무릎 위로 접혀 앞으로 펼쳐진다.
    if (c.skirt) {
      c.skirt.rotation.x = sit * 1.2;
      c.skirt.position.y = sit * 0.012;
      c.skirt.scale.set(1 + sit * 0.05, 1 - sit * 0.26, 1 + sit * 0.05);
    }
    c.shadow.material.opacity = 0.55 - sit * 0.05;
    c.shadow.position.y = 0.02;
    // 이름표는 머리를 따라 내려간다 — 앉거나 고개를 숙여도 머리 바로 위에 붙어 있게.
    if (c.label) {
      c.label.position.y = NAMEPLATE_BOTTOM_Y + c.label.scale.y / 2
        - sit * 0.2 - bow * 0.05 - rosary * 0.03 - greet * 0.06;
    }
  }

  snapCamera(x, z, facing) {
    const floor = this.room.floorHeight ? this.room.floorHeight(x, z) : 0;
    const dist = WALK_DIST;
    const pitch = WALK_PITCH;
    this.cameraPos.set(
      x + Math.sin(facing) * dist * Math.cos(pitch),
      floor + WALK_EYE + Math.sin(pitch) * dist + 0.14,
      z + Math.cos(facing) * dist * Math.cos(pitch),
    );
    this.lookTarget.set(x, floor + WALK_EYE, z);
    this.camDist = dist;
    this.camSwing = 0;
    this.camAhead = 0;
    this.syncCameraPose();
  }

  /**
   * 지금 방의 지역 좌표 카메라 자세를 세계 좌표 자세로 옮겨 적는다. 문턱을 넘어
   * 방이 바뀌어도 이 세계 자세를 그대로 이어받아 화면이 튀지 않는다.
   */
  syncCameraPose() {
    const f = this.frameOf(this.roomIndex);
    const offset = this._offset || (this._offset = new THREE.Vector3());
    offset.set(f.x, f.y, f.z);
    this.camWorldPos.copy(this.cameraPos).applyAxisAngle(Y_AXIS, f.ry).add(offset);
    this.lookWorld.copy(this.lookTarget).applyAxisAngle(Y_AXIS, f.ry).add(offset);
    const m = this._lookMatrix || (this._lookMatrix = new THREE.Matrix4());
    m.lookAt(this.cameraPos, this.lookTarget, Y_AXIS);
    const q = this._lookQuat || (this._lookQuat = new THREE.Quaternion());
    q.setFromRotationMatrix(m);
    this.camWorldQuat.copy(q).premultiply(this.tmpQuat.setFromAxisAngle(Y_AXIS, f.ry));
    this.applyCameraToRoom(this.roomIndex);
  }

  /** 세계 좌표 카메라 자세를 해당 방의 지역 좌표로 옮겨 카메라에 넣는다. */
  applyCameraToRoom(index) {
    const f = this.frameOf(index);
    const c = Math.cos(-f.ry);
    const s = Math.sin(-f.ry);
    const dx = this.camWorldPos.x - f.x;
    const dy = this.camWorldPos.y - f.y;
    const dz = this.camWorldPos.z - f.z;
    this.camera.position.set(dx * c + dz * s, dy, -dx * s + dz * c);
    this.camera.quaternion.copy(this.camWorldQuat).premultiply(this.tmpQuat.setFromAxisAngle(Y_AXIS, -f.ry));
    this.camera.updateMatrixWorld(true);
  }

  /** 카메라를 방 경계 안으로 가둔다. 문턱 통로(cameraGate) 안에서는 문밖까지 열어 준다. */
  clampCamera(cx, cz) {
    const b = this.room.cameraBounds;
    if (!b) return { x: cx, z: cz };
    const g = this.room.cameraGate;
    if (g && cx > g.minX && cx < g.maxX && cz > g.minZ && cz < g.maxZ) {
      return {
        x: clamp(cx, Math.min(b.minX, g.minX), Math.max(b.maxX, g.maxX)),
        z: clamp(cz, Math.min(b.minZ, g.minZ), Math.max(b.maxZ, g.maxZ)),
      };
    }
    return { x: clamp(cx, b.minX, b.maxX), z: clamp(cz, b.minZ, b.maxZ) };
  }

  updateCamera(dt, state) {
    const prayCam = state.prayCam || 0;
    const rosaryCam = state.rosaryCam || 0;
    const tilt = state.camTilt || 0;
    // The rosary keeps a wider, slightly higher view so the hands and the gold
    // ring on the stone around the feet stay in frame above the panel.
    let dist = THREE.MathUtils.lerp(THREE.MathUtils.lerp(WALK_DIST, 2.2, prayCam), 3.7, rosaryCam);
    let pitch = THREE.MathUtils.lerp(THREE.MathUtils.lerp(WALK_PITCH, 0.1, prayCam), 0.38, rosaryCam);
    let eyeY = THREE.MathUtils.lerp(THREE.MathUtils.lerp(WALK_EYE, 0.98, prayCam), 1.02, rosaryCam);
    // 성수·성호 동작은 손이 보이도록 앞에서 조금 높이 내려다본다.
    const blessCam = clamp(state.blessCam || 0, 0, 1);
    if (blessCam > 0.001) {
      dist = THREE.MathUtils.lerp(dist, 3.15, blessCam);
      pitch = THREE.MathUtils.lerp(pitch, 0.44, blessCam);
      eyeY = THREE.MathUtils.lerp(eyeY, 0.98, blessCam);
    }
    // 십자가의 길 묵상: 장의자 너머 성전 안쪽에서, 벽의 액자까지 함께 담는다.
    const mediCam = clamp(state.medi || 0, 0, 1);
    if (mediCam > 0.001) {
      dist = THREE.MathUtils.lerp(dist, 3.35, mediCam);
      pitch = THREE.MathUtils.lerp(pitch, 0.55, mediCam);
      eyeY = THREE.MathUtils.lerp(eyeY, 0.95, mediCam);
    }
    // 앉으면 무릎과 모은 손이 함께 담기도록 시선을 조금 내리고 카메라를 당긴다.
    const seated = clamp(state.sit || 0, 0, 1);
    if (seated > 0.01) {
      const k = seated * 0.9;
      dist = THREE.MathUtils.lerp(dist, 2.86, k);
      pitch = THREE.MathUtils.lerp(pitch, 0.35, k);
      eyeY = THREE.MathUtils.lerp(eyeY, 0.7, k);
    }
    const floorY = this.room.floorHeight ? this.room.floorHeight(state.x, state.z) : 0;
    // 문을 열고 들어가는 동안에는 문 전체가 프레임에 담기게 조금 물러난다.
    const doorCam = clamp(state.doorCam || 0, 0, 1);
    if (doorCam > 0.01) {
      dist = THREE.MathUtils.lerp(dist, 6.4, doorCam * 0.9);
      pitch = THREE.MathUtils.lerp(pitch, 0.19, doorCam);
    }
    // 문턱을 지나는 동안에는 카메라도 문틈을 따라 함께 지나가도록 가까이 붙는다.
    const passCam = clamp(state.passCam || 0, 0, 1);
    if (passCam > 0.01) {
      dist = THREE.MathUtils.lerp(dist, 2.95, passCam);
      pitch = THREE.MathUtils.lerp(pitch, 0.24, passCam);
    }
    // Tilting raises the gaze without lifting the camera, so the ceiling and the
    // pediment window come into view while walking through the nave.
    const lookY = eyeY + tilt * 1.9 - rosaryCam * 0.18;
    // 걷는 동안에는 조금 앞을 본다 — 캐릭터가 화면 아래쪽에 서고 앞길이 열린다.
    const wantAhead = state.walking && !seated && prayCam < 0.05 ? WALK_AHEAD : 0;
    this.camAhead += (wantAhead - this.camAhead) * Math.min(1, dt * 2.0);
    const ahead = this.camAhead;
    // 카메라는 캐릭터를 축으로 돌아가고(거리 = 캐릭터와의 거리), 시선만 앞쪽
    // 지점을 본다. 시선을 앞에 두면 캐릭터가 화면 중앙보다 아래에 서고, 카메라
    // 거리는 실제로 벌어진 거리라 캐릭터가 화면을 덮지 않는다.
    const anchor = new THREE.Vector3(state.x, floorY + eyeY, state.z);
    const target = new THREE.Vector3(
      state.x - Math.sin(state.facing) * ahead,
      floorY + lookY,
      state.z - Math.cos(state.facing) * ahead,
    );
    let baseYaw = state.camYaw;
    // 앉으면 등받이·팔걸이가 시야를 막는다. 통로 쪽으로 비켜 서서 얼굴과 모은 손을 본다.
    // 기도·묵주기도 중에도 같은 쪽을 지켜야 장의자나 팔걸이가 앞을 가로지지 않는다.
    if (seated > 0.01) {
      baseYaw += ((state.x || 0) >= 0 ? -1 : 1) * 2.45 * seated;
    } else {
      baseYaw += (prayCam * 2.15) + (rosaryCam * 2.15);
    }

    const b = this.room.cameraBounds;
    const blockers = this.room.blockers || [];
    // 장애물에 막히면 각도를 조금씩 비켜 가며 가장 잘 보이는 자리를 고른다.
    // 묵상할 때는 액자를 정면에 두도록 비켜 서기를 멈춘다.
    const swing = seated > 0.01 ? 1 : (1 - Math.max(prayCam, rosaryCam) * 0.6) * (1 - mediCam);
    const offsets = [0, 0.32, -0.32, 0.66, -0.66, 1.05, -1.05, 1.55, -1.55];
    const cos = Math.cos(pitch);
    const sin = Math.sin(pitch);
    let bestYaw = baseYaw;
    let bestScore = -Infinity;
    let bestDist = dist;
    for (let i = 0; i < offsets.length; i += 1) {
      const yaw = baseYaw + offsets[i] * swing;
      let cx = anchor.x + Math.sin(yaw) * dist * cos;
      let cz = anchor.z + Math.cos(yaw) * dist * cos;
      const cy = floorY + eyeY + sin * dist + 0.15;
      if (b) {
        const spot = this.clampCamera(cx, cz);
        cx = spot.x;
        cz = spot.z;
      }
      // 카메라가 방 밖으로 밀려나면 그만큼 실제 거리도 짧아진다.
      const reach = Math.hypot(cx - anchor.x, cy - anchor.y, cz - anchor.z);
      let limit = 1;
      let inside = false;
      for (let j = 0; j < blockers.length; j += 1) {
        const bl = blockers[j];
        // 카메라 자체가 장의자·기둥 속으로 들어가는 자리는 먼저 걸러 낸다.
        if (cy < bl.top + 0.1
          && cx > bl.minX - 0.25 && cx < bl.maxX + 0.25
          && cz > bl.minZ - 0.25 && cz < bl.maxZ + 0.25) { inside = true; break; }        const t = segmentEnter(anchor.x, anchor.y, anchor.z, cx, cy, cz, bl);
        if (t !== null && t < limit) limit = t;
      }
      const d = reach * limit;
      const score = (inside ? -8 : Math.min(d, dist)) - Math.abs(offsets[i]) * 0.42;
      if (score > bestScore) { bestScore = score; bestYaw = yaw; bestDist = Math.max(1.35, d * 0.97); }
    }
    // 비켜 서는 각도는 천천히 따라가고, 거리는 당길 때 빠르게·풀 때 느리게 움직인다.
    let swingDelta = bestYaw - baseYaw;
    while (swingDelta > Math.PI) swingDelta -= Math.PI * 2;
    while (swingDelta < -Math.PI) swingDelta += Math.PI * 2;
    this.camSwing += (swingDelta - this.camSwing) * Math.min(1, dt * 3.4);
    const wantDist = bestDist;
    const rate = wantDist < this.camDist ? 13 : 3.2;
    this.camDist += (wantDist - this.camDist) * Math.min(1, dt * rate);
    const useDist = this.camDist;
    const useYaw = baseYaw + this.camSwing;
    const desired = new THREE.Vector3(
      anchor.x + Math.sin(useYaw) * useDist * cos,
      floorY + eyeY + sin * useDist + 0.15,
      anchor.z + Math.cos(useYaw) * useDist * cos,
    );
    if (b) {
      const spot = this.clampCamera(desired.x, desired.z);
      desired.x = spot.x;
      desired.z = spot.z;
    }
    const floor = this.room.floorHeight ? this.room.floorHeight(desired.x, desired.z) : 0;
    desired.y = Math.max(desired.y, floor + 0.55);
    // 계단·터·옹벽처럼 발밑 높이가 갑자기 바뀌는 자리에서는 그 지면이 캐릭터를
    // 가려 몸통이 바닥에 파묻힌 것처럼 보였다. 캐릭터 발에서 카메라로 가는 시선이
    // 사이사이 지면보다 항상 위로 지나가도록 카메라를 들어 올린다(계단을 내려간 직후
    // 카메라가 아직 위층에 걸려 있을 때 특히).
    if (this.room.floorHeight) {
      const feetY = floorY + 0.45;
      const clear = 0.15;
      let need = desired.y;
      for (let i = 1; i <= 6; i += 1) {
        const t = i / 6;
        const gx = anchor.x + (desired.x - anchor.x) * t;
        const gz = anchor.z + (desired.z - anchor.z) * t;
        const g = this.room.floorHeight(gx, gz) + clear;
        if (g <= feetY + clear) continue;
        need = Math.max(need, feetY + (g - feetY) / t);
      }
      desired.y = Math.min(need, desired.y + 1.4);
    }
    const k = 1 - Math.exp(-6.5 * dt);
    this.cameraPos.lerp(desired, k);
    this.lookTarget.lerp(target, 1 - Math.exp(-8 * dt));
    this.syncCameraPose();
  }

  /* -------------------- 문턱 너머의 이웃 방 (심리스) -------------------- */

  /**
   * 문·계단 자리에서 이웃 방을 같은 시점으로 한 번 더 그린다. 먼저 그린 지금 방의
   * 깊이값이 문틀·담장을 그대로 가려 주므로, 문이 열린 틈으로만 반대편 공간이
   * 보인다. 화면 영역을 문틀로 잘라 두어 하늘·지평선이 덧칠되지 않는다.
   */
  portalViews() {
    const views = [];
    const here = this.roomIndex;
    const player = this.playerWorld;
    if (!player) return views;
    for (const portal of this.portals) {
      if (portal.a !== here && portal.b !== here) continue;
      const dx = player.x - portal.center.x;
      const dz = player.z - portal.center.z;
      if (Math.hypot(dx, dz) > portal.range) continue;
      // 카메라가 문턱 평면에 바짝 붙었으면 그리지 않는다 — 그때는 문틀 상자가
      // 화면을 넘어가 엉뚱한 곳에 공간이 비친다.
      const cam = this.camWorldPos;
      const side = (cam.x - portal.center.x) * portal.normal.x + (cam.z - portal.center.z) * portal.normal.z;
      const playerSide = (player.x - portal.center.x) * portal.normal.x + (player.z - portal.center.z) * portal.normal.z;
      if (Math.abs(side) < 0.7) continue;
      // 카메라가 아직 문밖(반대편)에 있으면 그 공간이 카메라를 둘러싼 배경이다.
      const surround = side * Math.sign(playerSide) < 0;
      // 마당에서 문이 닫혀 있으면 성전 안은 문짝에 가려 보이지 않는다 — 그때만 건너뛴다.
      // (성전 안에서는 문짝 자체가 마당 쪽에 있으므로 닫혀 있어도 마당을 그려야 한다.
      //  성전은 문간 벽만 있고 문짝은 마당 장면에만 있다.)
      if (!surround && portal.door && here === portal.a && this.rooms[0].doors.open < 0.05) continue;
      views.push({ room: portal.a === here ? portal.b : portal.a, portal, surround });
    }
    return views;
  }

  /**
   * 문틀 상자가 화면에서 차지하는 사각형(픽셀). 지금 카메라가 놓인 방의 지역 좌표로
   * 문틀을 옮긴 뒤 투영한다. 화면 밖이거나 카메라 뒤로 넘어가면 null.
   */
  portalRect(portal) {
    const w = this.viewport.width;
    const h = this.viewport.height;
    const f = this.frameOf(this.roomIndex);
    const v = this._corners || (this._corners = new THREE.Vector3());
    const cs = this._cornerView || (this._cornerView = new THREE.Vector3());
    const offset = this._rectOffset || (this._rectOffset = new THREE.Vector3());
    offset.set(f.x, f.y, f.z);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < 8; i += 1) {
      v.set(
        i & 1 ? portal.max.x : portal.min.x,
        i & 2 ? portal.max.y : portal.min.y,
        i & 4 ? portal.max.z : portal.min.z,
      );
      // 세계 좌표 → 지금 방의 지역 좌표
      v.sub(offset);
      v.applyAxisAngle(Y_AXIS, -f.ry);
      // 카메라 뒤쪽 모서리가 있으면 투영이 뒤집혀 엉뚱한 사각형이 나온다.
      cs.copy(v).applyMatrix4(this.camera.matrixWorldInverse);
      if (cs.z > -0.15) return null;
      v.project(this.camera);
      minX = Math.min(minX, v.x);
      maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y);
      maxY = Math.max(maxY, v.y);
    }
    if (maxX < -1 || minX > 1 || maxY < -1 || minY > 1) return null;
    const x = clamp((minX * 0.5 + 0.5) * w - 3, 0, w);
    const y = clamp((minY * 0.5 + 0.5) * h - 3, 0, h);
    const x2 = clamp((maxX * 0.5 + 0.5) * w + 3, 0, w);
    const y2 = clamp((maxY * 0.5 + 0.5) * h + 3, 0, h);
    if (x2 - x < 2 || y2 - y < 2) return null;
    return { x, y, w: x2 - x, h: y2 - y };
  }

  /** 지금 방 + 문틀 너머의 이웃 방을 차례로 그린다. */
  renderFrame() {
    const renderer = this.renderer;
    // 문틀 사각형을 재려면 카메라가 지금 방 기준으로 먼저 놓여 있어야 한다.
    this.applyCameraToRoom(this.roomIndex);
    const views = this.portalViews();
    // 매 프레임 새 배열·객체를 만들지 않도록 그릴 목록은 한 번 만들어 둔 것을 쓴다.
    const draw = this._drawViews || (this._drawViews = []);
    draw.length = 0;
    for (let i = 0; i < views.length; i += 1) {
      const view = views[i];
      const rect = this.portalRect(view.portal);
      if (!rect) continue;
      view.rect = rect;
      draw.push(view);
    }
    // 그림자 맵은 이 프레임에서 한 번만, 그것도 필요할 때만 다시 그린다. 아래 문턱
    // 너머 이웃 방 패스는 구워 둔 그림자를 그대로 쓰므로 그림자 맵을 두 번 그리지 않는다.
    if (this.shadowDirty) {
      renderer.shadowMap.needsUpdate = true;
      this.shadowDirty = false;
    }
    let around = null;
    for (let i = 0; i < draw.length; i += 1) {
      if (draw[i].surround) { around = draw[i]; break; }
    }
    if (around) {
      // 카메라가 아직 문밖에 있다 — 그 공간(마당)을 먼저 온 화면으로 그리고,
      // 지금 방(성전)은 열린 문틀 자리에만 덧그린다.
      const room = this.rooms[around.room];
      this.applyCameraToRoom(around.room);
      renderer.toneMappingExposure = room.exposureNow || room.exposure || 1.1;
      renderer.autoClear = true;
      renderer.render(room.scene, this.camera);
      room.shadowReady = true;
      this.renderThrough(this.roomIndex, around.rect, around.portal);
    } else {
      this.applyCameraToRoom(this.roomIndex);
      renderer.toneMappingExposure = this.room.exposureNow || this.room.exposure || 1.1;
      renderer.autoClear = true;
      renderer.render(this.room.scene, this.camera);
      this.room.shadowReady = true;
      for (let i = 0; i < draw.length; i += 1) {
        const view = draw[i];
        this.renderThrough(view.room, view.rect, view.portal);
      }
    }
    // 탭 판정·HUD는 언제나 지금 방의 시점을 쓴다.
    this.applyCameraToRoom(this.roomIndex);
    renderer.toneMappingExposure = this.room.exposureNow || this.room.exposure || 1.1;
  }

  /** 문틀 사각형 안에만 다른 방을 그린다(깊이값은 그대로 두고 색만 얹는다). */
  renderThrough(index, rect, portal) {
    const renderer = this.renderer;
    const room = this.rooms[index];
    const background = room.scene.background;
    // 아치 위가 뚫린 돌문은 이웃 방의 밤하늘(산·숲 포함)을 그리지 않는다 — 사각형은
    // 문틀의 투영이라 아치보다 넓게 잡히고, 그 하늘이 아치 위에 네모로 덧칠됐다.
    const surroundings = portal && portal.openSky ? room.surroundings : null;
    room.scene.background = null;
    if (surroundings) surroundings.visible = false;
    renderer.autoClear = false;
    renderer.toneMappingExposure = room.exposureNow || room.exposure || 1.1;
    renderer.setScissorTest(true);
    renderer.setScissor(rect.x, rect.y, rect.w, rect.h);
    this.applyCameraToRoom(index);
    // 이 방의 그림자를 아직 한 번도 굽지 않았다면 이때 굽는다(보통은 prewarm에서 끝난다).
    if (!room.shadowReady) renderer.shadowMap.needsUpdate = true;
    renderer.render(room.scene, this.camera);
    renderer.setScissorTest(false);
    room.shadowReady = true;
    if (surroundings) surroundings.visible = true;
    room.scene.background = background;
    renderer.autoClear = true;
  }

  /** 시험용: 지금 화면을 렌더 타깃에 그려 JPEG data URL로 돌려준다(합성 버퍼와 무관). */
  captureFrame(quality = 0.86) {
    const renderer = this.renderer;
    const pr = renderer.getPixelRatio();
    const w = Math.max(2, Math.round(this.viewport.width * pr));
    const h = Math.max(2, Math.round(this.viewport.height * pr));
    if (!this._captureRT || this._captureRT.width !== w || this._captureRT.height !== h) {
      if (this._captureRT) this._captureRT.dispose();
      this._captureRT = new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace });
    }
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(this._captureRT);
    // 분위기에 맞춰뒀던 노출을 그대로 쓴다(방마다 다른 exposure로 잠깐 바뀌지 않게).
    this.renderFrame();
    const buf = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(this._captureRT, 0, 0, w, h, buf);
    renderer.setRenderTarget(previous);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y += 1) {
      image.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    }
    ctx.putImageData(image, 0, 0);
    return canvas.toDataURL('image/jpeg', quality);
  }

  /**
   * 그림자 맵을 다시 그릴 때를 정한다. 캐릭터가 0.35m 넘게 걷거나 0.3rad 넘게 돌아섰을
   * 때, 그리고 앉기·기도처럼 자세가 바뀔 때만 다시 그리고, 걷는 동안에도 초당 15회를
   * 넘기지 않는다. 밤 화면의 부드러운 그림자라 15Hz면 캐릭터 그림자가 따라오는 것이
   * 눈에 띄지 않고, 그림자 맵 한 장(2048px, 방 하나 전체)을 매 프레임 두 번(지금 방 +
   * 문턱 너머 이웃 방) 그리던 부담은 거의 사라진다.
   */
  trackShadowNeed(dt, state) {
    this.shadowClock += dt;
    const p = this.playerWorld;
    if (!p) return;
    const moved = Math.hypot(p.x - this.shadowAnchor.x, p.z - this.shadowAnchor.z);
    const facing = state.facing || 0;
    const turned = Number.isFinite(this.shadowFacing)
      ? Math.abs(Math.atan2(Math.sin(facing - this.shadowFacing), Math.cos(facing - this.shadowFacing)))
      : 0;
    const pose = (state.sit || 0) + (state.pray || 0) + (state.rosary || 0)
      + (state.dip || 0) + (state.bless || 0) + (state.medi || 0);
    const poseMoved = Number.isFinite(this.shadowPose) ? Math.abs(pose - this.shadowPose) : 0;
    if (moved > 0.35 || turned > 0.3 || poseMoved > 0.12) {
      if (this.shadowClock >= 1 / 15) {
        this.shadowDirty = true;
        this.shadowClock = 0;
        this.shadowAnchor.copy(p);
        this.shadowFacing = facing;
        this.shadowPose = pose;
      }
    }
  }

  update(dt, state, draw = true) {
    this.time += dt;
    this.playerWorld = this.toWorld(this.roomIndex, state.x, state.z);
    this.trackShadowNeed(dt, state);
    this.updateDoors(dt);
    this.updateCharacter(dt, state);
    this.updateCamera(dt, state);
    this.updateLocalLabel(dt, state);
    this.updateGuide(dt, state);
    this.updateFx(dt);
    if (state.peers) this.updateRemotes(dt, state.peers, state);
    const room = this.room;
    for (let i = 0; i < room.anim.length; i += 1) room.anim[i](this.time, dt);
    const t = this.time;
    for (const f of room.flames) {
      const flicker = 0.86 + 0.14 * Math.sin(t * 8.2 + f.seed) + 0.08 * Math.sin(t * 17.3 + f.seed * 2.1);
      f.sprite.scale.set(f.base.x * (0.92 + 0.12 * flicker), f.base.y * flicker, 1);
      f.sprite.material.opacity = 0.82 + 0.18 * flicker;
      if (f.light) f.light.intensity = f.lightBase * (0.78 + 0.32 * flicker);
    }
    // station markers breathe
    for (const m of room.stations) {
      if (m.ring) m.ring.material.opacity = 0.25 + 0.15 * (0.5 + 0.5 * Math.sin(t * 2 + m.x));
    }
    if (draw) this.renderFrame();
  }
}
