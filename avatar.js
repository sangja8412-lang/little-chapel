import THREE from './three-loader.js?v=261130220352';

/* ------------------------------------------------------------------ *
 *  작은 성당 — 귀여운 예배복 캐릭터 (치비 리그)
 *
 *  동물의 숲처럼 큰 동그란 머리 · 짧은 팔다리 · 토실한 몸통의 치비 비율에
 *  따뜻한 아이보리 예배복, 금빛 십자가 목걸이, 유저마다 다른 미사포·머리색·
 *  리본 포인트를 얹은 캐릭터를 만든다.
 *
 *  바깥에서는 `createChapelAvatar(T, seedOrOptions)` 하나만 부르면 되고,
 *  돌려주는 리그는 기존 애니메이션(pray·sit·walk·rosary·reach·wave)이 쓰는
 *  이름을 그대로 유지한다:
 *    root, rig, hips, spine, torso, headPivot,
 *    arms.L/R = { shoulder, elbow, hand }, legs.L/R = { hip, knee, shoe },
 *    shadow, mats
 * ------------------------------------------------------------------ */

/** 카메라·이름표가 참고하는 캐릭터의 실제 크기(미터). */
export const AVATAR_METRICS = Object.freeze({
  height: 0.97,
  standHipY: 0.36,
  sitHipY: 0.47,
  eyeY: 0.72,
  labelY: 1.18,
  radius: 0.24,
});

const HAIR_TONES = [0x3d2a1f, 0x5a3927, 0x7c5636, 0x2c221c, 0x96703f];
const SKIN_TONES = [0xf8dabd, 0xf3cdaa, 0xe8bd94];
const ACCENT_TONES = [0xc9a25a, 0xa4b79f, 0xd8a8a2, 0xadbfd0, 0xd9c07c];
// 아이보리 예배복 세 가지: [옷, 망토(조금 진한 크림), 금빛 테두리]
const ROBE_TONES = [
  [0xf6efdf, 0xeadfc6, 0xc9aa70],
  [0xf8f2e6, 0xebe3d0, 0xcfb57e],
  [0xf1e8d4, 0xe1d4b6, 0xc0a269],
];

/** 작은 씨앗 하나로 늘 같은 모습이 나오는 난수기. */
function mulberry32(a) {
  let t = a >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rand, list) => list[Math.floor(rand() * list.length) % list.length];

/* ------------------------------ lace texture ------------------------------ */

let laceTexture = null;

/** 미사포 가장자리에 쓰는 작은 레이스 무늬 — 한 번만 그려 모두가 함께 쓴다. */
function laceMap() {
  if (laceTexture) return laceTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(198, 178, 142, 0.55)';
  ctx.lineWidth = 1.6;
  for (let y = 8; y < size; y += 16) {
    for (let x = 8; x < size; x += 16) {
      ctx.beginPath();
      ctx.arc(x + ((y / 16) % 2 ? 8 : 0), y, 4.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + ((y / 16) % 2 ? 8 : 0), y, 1.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(198, 178, 142, 0.45)';
      ctx.fill();
    }
  }
  laceTexture = new THREE.CanvasTexture(canvas);
  laceTexture.wrapS = THREE.RepeatWrapping;
  laceTexture.wrapT = THREE.RepeatWrapping;
  laceTexture.repeat.set(3, 2);
  laceTexture.colorSpace = THREE.SRGBColorSpace;
  return laceTexture;
}

/* -------------------------------- palettes -------------------------------- */

/**
 * 씨앗으로 정해지는 한 사람의 모습. 멀리 있는 다른 사람(visitor)도 이 팔레트로
 * 같은 옷을 입되 머리색·미사포·리본 포인트만 살짝 달라진다.
 */
export function avatarLook(seed = 0) {
  const s = Math.abs(Math.floor(Number(seed) || 0));
  const rand = mulberry32((s + 1) * 2654435761);
  return {
    seed: s,
    hair: pick(rand, HAIR_TONES),
    skin: pick(rand, SKIN_TONES),
    accent: pick(rand, ACCENT_TONES),
    robe: pick(rand, ROBE_TONES),
    veil: rand() < 0.6,
    bun: rand() < 0.28,
    pins: rand() < 0.35,
    trims: rand() < 0.7,
  };
}

/* --------------------------------- builder -------------------------------- */

/**
 * @param {object} T        텍스처 모음 (그림자 텍스처)
 * @param {number|object} seedOrOptions  씨앗 숫자 또는 { seed, simple, light, cast, ... }
 */
export function createChapelAvatar(T, seedOrOptions = {}) {
  const options = typeof seedOrOptions === 'number' ? { seed: seedOrOptions } : (seedOrOptions || {});
  const look = avatarLook(options.seed || 0);
  if (options.hair !== undefined) look.hair = options.hair;
  if (options.skin !== undefined) look.skin = options.skin;
  if (options.accent !== undefined) look.accent = options.accent;
  if (options.veil !== undefined) look.veil = !!options.veil;

  const [robeColor, mantleColor, trimColor] = look.robe;
  const simple = !!options.simple;
  const cast = options.cast !== false;

  const std = (params) => new THREE.MeshStandardMaterial(params);
  const mats = {
    robe: std({ color: robeColor, roughness: 0.93 }),
    mantle: std({ color: mantleColor, roughness: 0.9 }),
    trim: std({ color: trimColor, roughness: 0.45, metalness: 0.22 }),
    gold: std({ color: 0xefc779, roughness: 0.3, metalness: 0.45, emissive: 0x6a4708, emissiveIntensity: 0.55 }),
    skin: std({ color: look.skin, roughness: 0.76 }),
    hair: std({ color: look.hair, roughness: 0.86 }),
    eye: std({ color: 0x2a1d19, roughness: 0.22 }),
    glint: new THREE.MeshBasicMaterial({ color: 0xfffaf0 }),
    blush: std({ color: 0xef9d8e, roughness: 0.95, transparent: true, opacity: 0.55 }),
    mouth: std({ color: 0x8c5348, roughness: 0.6 }),
    veil: std({ color: 0xfdf8ee, roughness: 0.95, map: laceMap(), side: THREE.DoubleSide }),
    accent: std({ color: look.accent, roughness: 0.82 }),
    leg: std({ color: 0xe9ddc7, roughness: 0.9 }),
    shoe: std({ color: 0x8a6a4e, roughness: 0.78 }),
  };

  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.62),
    new THREE.MeshBasicMaterial({ map: T && T.shadow, transparent: true, opacity: 0.4, depthWrite: false, color: 0x000000 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  shadow.renderOrder = 1;
  root.add(shadow);

  /* ------------------------------- body ---------------------------------- */

  const hips = new THREE.Group();
  hips.position.y = AVATAR_METRICS.standHipY;
  rig.add(hips);
  const spine = new THREE.Group();
  hips.add(spine);

  // 아래로 살짝 퍼지는 아이보리 튜닉. 짧은 다리가 아래로 보이도록 무릎 위에서 끝난다.
  const robeProfile = [
    [0.0, -0.148], [0.188, -0.144], [0.200, -0.122], [0.196, -0.092],
    [0.183, -0.056], [0.168, -0.018], [0.156, 0.020], [0.150, 0.058],
    [0.153, 0.098], [0.162, 0.136], [0.170, 0.170], [0.166, 0.200],
    [0.140, 0.224], [0.092, 0.241], [0.0, 0.248],
  ];
  const torso = new THREE.Mesh(
    new THREE.LatheGeometry(robeProfile.map(([r, y]) => new THREE.Vector2(r, y)), 30),
    mats.robe,
  );
  torso.scale.set(1.0, 1.0, 0.94);
  torso.castShadow = true;
  torso.receiveShadow = true;
  spine.add(torso);

  // 밑단의 금빛 자수 띠
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.194, 0.0095, 8, 34), mats.trim);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = -0.132;
  hem.scale.set(1.0, 0.94, 1);
  spine.add(hem);

  // 어깨를 덮는 짧은 망토(펠러린)와 그 아래 금빛 테두리
  const mantleProfile = [
    [0.0, 0.138], [0.176, 0.140], [0.182, 0.156], [0.178, 0.176],
    [0.166, 0.196], [0.144, 0.216], [0.106, 0.234], [0.055, 0.245], [0.0, 0.249],
  ];
  const mantle = new THREE.Mesh(
    new THREE.LatheGeometry(mantleProfile.map(([r, y]) => new THREE.Vector2(r, y)), 30),
    mats.mantle,
  );
  mantle.scale.set(1.0, 1.0, 0.94);
  mantle.castShadow = true;
  spine.add(mantle);

  const mantleTrim = new THREE.Mesh(new THREE.TorusGeometry(0.183, 0.0075, 8, 32), mats.trim);
  mantleTrim.rotation.x = Math.PI / 2;
  mantleTrim.position.y = 0.141;
  mantleTrim.scale.set(1.0, 0.94, 1);
  spine.add(mantleTrim);

  // 목선
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 8, 26), mats.trim);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.232;
  spine.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.06, 16), mats.skin);
  neck.position.y = 0.244;
  spine.add(neck);

  // 허리 리본(포인트 색)
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.160, 0.013, 8, 32), mats.accent);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.036;
  sash.scale.set(1.0, 0.94, 1);
  spine.add(sash);
  if (!simple) {
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mats.accent);
      tail.scale.set(1, 0.55, 0.5);
      tail.position.set(side * 0.04, 0.026, -0.150);
      tail.rotation.z = side * 0.5;
      spine.add(tail);
    }
  }

  if (!simple) {
    for (const side of [-1, 1]) {
      const stole = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.196, 0.012), mats.mantle);
      stole.position.set(side * 0.046, 0.052, -0.150);
      stole.rotation.x = 0.045;
      stole.rotation.z = side * 0.02;
      spine.add(stole);
      const stoleTip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.016, 0.013), mats.trim);
      stoleTip.position.set(side * 0.046, -0.05, -0.156);
      spine.add(stoleTip);
    }
  }

  // 가슴 앞 작은 금빛 십자가 목걸이
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.0045, 6, 24), mats.trim);
  cord.rotation.x = Math.PI / 2 - 0.22;
  cord.position.set(0, 0.196, -0.108);
  spine.add(cord);
  const cross = new THREE.Group();
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.0125, 0.058, 0.008), mats.gold);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0125, 0.008), mats.gold);
  crossH.position.y = 0.012;
  cross.add(crossV, crossH);
  cross.position.set(0, 0.116, -0.166);
  cross.rotation.x = -0.16;
  spine.add(cross);

  /* -------------------------------- head --------------------------------- */

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.248;
  spine.add(headPivot);

  const HEAD_Y = 0.148;
  const HEAD_R = 0.195;
  const head = new THREE.Mesh(new THREE.SphereGeometry(HEAD_R, 24, 18), mats.skin);
  head.scale.set(1.0, 0.98, 0.96);
  head.position.y = HEAD_Y;
  head.castShadow = true;
  headPivot.add(head);

  // 머리카락: 정수리를 덮는 둥근 모자 + 목덜미를 감싸는 뒷머리
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
    mats.hair,
  );
  hairCap.position.set(0, HEAD_Y + 0.004, 0.006);
  hairCap.scale.set(1.01, 1.0, 1.03);
  hairCap.castShadow = true;
  hairCap.receiveShadow = false;
  headPivot.add(hairCap);

  // 이마 위로 살짝 내려오는 앞머리 – 눈은 덮지 않는다
  const bangs = new THREE.Mesh(
    new THREE.SphereGeometry(0.209, 24, 12, Math.PI * 0.9, Math.PI * 1.2, Math.PI * 0.29, Math.PI * 0.18),
    mats.hair,
  );
  bangs.position.set(0, HEAD_Y + 0.004, 0.006);
  bangs.scale.set(1.01, 1.0, 1.03);
  headPivot.add(bangs);

  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.168, 18, 14), mats.hair);
  backHair.position.set(0, HEAD_Y - 0.052, 0.045);
  backHair.scale.set(1.06, 1.02, 0.92);
  headPivot.add(backHair);

  if (look.bun) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), mats.hair);
    bun.position.set(0, HEAD_Y + 0.176, 0.085);
    bun.scale.set(1.1, 0.9, 1);
    headPivot.add(bun);
  }

  if (!simple) {
    // 옆머리: 얼굴 옆으로 흘러내리는 짧은 컬
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.1, 5, 10), mats.hair);
      lock.position.set(side * 0.172, HEAD_Y - 0.03, -0.012);
      lock.rotation.z = side * 0.16;
      lock.rotation.x = -0.1;
      headPivot.add(lock);
    }

    if (look.pins) {
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), mats.gold);
      pin.position.set(0.152, HEAD_Y + 0.1, -0.132);
      headPivot.add(pin);
    }
  }

  // 흰 미사포(레이스 베일): 정수리에 살짝 얹혀 등 뒤로 부드럽게 늘어진다.
  // 앞머리와 얼굴은 가리지 않아 아이처럼 맑은 인상이 남는다.
  if (look.veil) {
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.203, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.30),
      mats.veil,
    );
    crown.position.set(0, HEAD_Y + 0.028, 0.01);
    crown.scale.set(1.04, 0.92, 1.05);
    crown.castShadow = true;
    headPivot.add(crown);

    const drape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.196, 0.238, 0.26, 26, 1, true, Math.PI + 0.78, Math.PI * 2 - 1.56),
      mats.veil,
    );
    drape.position.set(0, HEAD_Y - 0.115, 0.014);
    drape.castShadow = true;
    headPivot.add(drape);

    const shoulderVeil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.236, 0.258, 0.075, 26, 1, true, Math.PI + 0.82, Math.PI * 2 - 1.64),
      mats.veil,
    );
    shoulderVeil.position.set(0, HEAD_Y - 0.272, 0.016);
    headPivot.add(shoulderVeil);

    if (!simple) {
      // 가장자리의 작은 레이스 알갱이
      const count = 18;
      for (let i = 0; i < count; i += 1) {
        const a = Math.PI + 0.84 + (Math.PI * 2 - 1.68) * (i / (count - 1));
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 6, 5), mats.veil);
        bead.position.set(
          Math.sin(a) * 0.256,
          HEAD_Y - 0.307 + Math.sin(i * 1.7) * 0.004,
          Math.cos(a) * 0.256 + 0.016,
        );
        headPivot.add(bead);
      }
    }
  }

  if (!simple) {
    // 얼굴: 큰 눈과 반짝임, 발그레한 볼, 작은 미소
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.043, 14, 12), mats.eye);
      eye.position.set(side * 0.074, HEAD_Y - 0.022, -0.164);
      eye.scale.set(1, 1.2, 0.62);
      headPivot.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 8, 6), mats.glint);
      glint.position.set(side * 0.059, HEAD_Y + 0.001, -0.194);
      glint.scale.set(1, 1.05, 0.7);
      headPivot.add(glint);

      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), mats.blush);
      blush.position.set(side * 0.117, HEAD_Y - 0.068, -0.144);
      blush.scale.set(1, 0.62, 0.34);
      headPivot.add(blush);

    }

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), mats.skin);
    nose.position.set(0, HEAD_Y - 0.052, -0.187);
    nose.scale.set(1, 0.8, 0.7);
    headPivot.add(nose);

    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0055, 6, 14, Math.PI), mats.mouth);
    smile.position.set(0, HEAD_Y - 0.082, -0.174);
    smile.rotation.set(0.24, 0, Math.PI);
    headPivot.add(smile);
  }

  /* -------------------------------- limbs -------------------------------- */

  const arms = {};
  const legs = {};
  const SHOULDER_Y = 0.196;

  for (const side of [-1, 1]) {
    const key = side < 0 ? 'L' : 'R';

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.168, SHOULDER_Y, 0);
    spine.add(shoulder);

    // 짧고 통통한 소매
    const sleeve = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), mats.mantle);
    sleeve.scale.set(1, 1.02, 0.98);
    sleeve.position.y = -0.022;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.05, 6, 12), mats.robe);
    upper.position.y = -0.078;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.112;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.05, 6, 12), mats.robe);
    fore.position.y = -0.038;
    fore.castShadow = true;
    elbow.add(fore);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0085, 7, 16), mats.trim);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.072;
    elbow.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), mats.skin);
    hand.position.y = -0.1;
    hand.scale.set(0.9, 1.05, 0.78);
    hand.castShadow = true;
    elbow.add(hand);

    arms[key] = { shoulder, elbow, hand };

    const hip = new THREE.Group();
    hip.position.set(side * 0.072, 0, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.055, 6, 12), mats.leg);
    thigh.position.y = -0.078;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.155;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.062, 6, 12), mats.leg);
    shin.position.y = -0.075;
    shin.castShadow = true;
    knee.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.055, 0.125), mats.shoe);
    shoe.position.set(0, -0.152, -0.022);
    shoe.castShadow = true;
    knee.add(shoe);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 8), mats.shoe);
    toe.scale.set(1, 0.62, 1.05);
    toe.position.set(0, -0.156, -0.078);
    knee.add(toe);

    legs[key] = { hip, knee, shoe };
  }

  /* ------------------------------- lighting ------------------------------ */

  if (options.light !== false) {
    const fill = new THREE.PointLight(0xffe6c4, 2.6, 3.4, 2);
    fill.position.set(0, 1.35, 0.35);
    root.add(fill);
  }
  if (!cast) {
    root.traverse((node) => { if (node.isMesh && node !== shadow) node.castShadow = false; });
  }

  return { root, rig, hips, spine, torso, headPivot, arms, legs, shadow, mats, look };
}
