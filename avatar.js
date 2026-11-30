import THREE from './three-loader.js?v=261130222819';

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
const SKIN_TONES = [0xf7d5b6, 0xf2c9a5, 0xe9bc96];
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
  ctx.strokeStyle = 'rgba(203, 184, 150, 0.32)';
  ctx.lineWidth = 1.6;
  for (let y = 8; y < size; y += 16) {
    for (let x = 8; x < size; x += 16) {
      ctx.beginPath();
      ctx.arc(x + ((y / 16) % 2 ? 8 : 0), y, 4.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + ((y / 16) % 2 ? 8 : 0), y, 1.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(203, 184, 150, 0.26)';
      ctx.fill();
    }
  }
  laceTexture = new THREE.CanvasTexture(canvas);
  laceTexture.wrapS = THREE.RepeatWrapping;
  laceTexture.wrapT = THREE.RepeatWrapping;
  laceTexture.repeat.set(4, 3);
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
    veil: rand() < 0.45,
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
    veil: std({ color: 0xf3f6fb, roughness: 0.9, map: laceMap(), side: THREE.DoubleSide }),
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
    [0.0, -0.186], [0.184, -0.182], [0.199, -0.156], [0.194, -0.118],
    [0.181, -0.072], [0.167, -0.024], [0.157, 0.018], [0.153, 0.058],
    [0.159, 0.098], [0.169, 0.136], [0.176, 0.170], [0.171, 0.200],
    [0.146, 0.224], [0.095, 0.241], [0.0, 0.248],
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
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.190, 0.0075, 8, 34), mats.trim);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = -0.170;
  hem.scale.set(1.0, 0.94, 1);
  spine.add(hem);

  // 어깨를 감싸는 부드러운 요크(같은 아이보리 톤 한 겹)
  const yokeProfile = [
    [0.0, 0.176], [0.181, 0.178], [0.183, 0.190], [0.177, 0.205],
    [0.163, 0.220], [0.140, 0.233], [0.100, 0.243], [0.052, 0.248], [0.0, 0.249],
  ];
  const yoke = new THREE.Mesh(
    new THREE.LatheGeometry(yokeProfile.map(([r, y]) => new THREE.Vector2(r, y)), 30),
    mats.mantle,
  );
  yoke.scale.set(1.0, 1.0, 0.94);
  yoke.castShadow = true;
  spine.add(yoke);

  // 목선: 얇은 크림색 깃
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.014, 8, 26), mats.mantle);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.228;
  collar.scale.set(1.0, 0.94, 1);
  spine.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.06, 16), mats.skin);
  neck.position.y = 0.244;
  spine.add(neck);

  // 허리 리본(포인트 색)
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.0115, 8, 32), mats.accent);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.036;
  sash.scale.set(1.0, 0.94, 1);
  spine.add(sash);

  if (!simple) {
    for (const side of [-1, 1]) {
      const stole = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.19, 0.011), mats.mantle);
      stole.position.set(side * 0.038, 0.056, -0.158);
      stole.rotation.x = 0.045;
      stole.rotation.z = side * 0.02;
      spine.add(stole);
      const stoleTip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.012), mats.trim);
      stoleTip.position.set(side * 0.038, -0.048, -0.163);
      spine.add(stoleTip);
    }
  }

  // 가슴 앞 작은 금빛 십자가 목걸이
  if (!simple) {
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.0045, 6, 24), mats.trim);
    cord.rotation.x = Math.PI / 2 - 0.22;
    cord.position.set(0, 0.196, -0.108);
    spine.add(cord);
  }
  const cross = new THREE.Group();
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.066, 0.009), mats.gold);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.009), mats.gold);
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
  hairCap.castShadow = false;
  headPivot.add(hairCap);

  // 이마 위로 살짝 내려오는 앞머리 – 눈은 덮지 않는 부드러운 컬 세 가닥
  for (const [x, y, z, sx, sy, sz] of (simple ? [] : [
    [0, 0.212, -0.198, 1.5, 0.8, 0.75],
    [-0.084, 0.204, -0.183, 0.95, 0.78, 0.72],
    [0.084, 0.204, -0.183, 0.95, 0.78, 0.72],
    [-0.148, 0.176, -0.132, 0.7, 0.85, 0.7],
    [0.148, 0.176, -0.132, 0.7, 0.85, 0.7],
  ])) {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), mats.hair);
    tuft.position.set(x, y, z);
    tuft.scale.set(sx, sy, sz);
    headPivot.add(tuft);
  }

  const backHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.203, 22, 16, Math.PI * 0.5 - 1.75, 3.5, Math.PI * 0.40, Math.PI * 0.42),
    mats.hair,
  );
  backHair.castShadow = false;
  backHair.position.set(0, HEAD_Y + 0.004, 0.006);
  backHair.scale.set(1.01, 1.0, 1.03);
  headPivot.add(backHair);

  if (look.bun && !look.veil) {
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

    if (look.pins && !look.veil) {
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), mats.gold);
      pin.position.set(0.152, HEAD_Y + 0.1, -0.132);
      headPivot.add(pin);
    }
  }

  // 흰 미사포(레이스 베일): 머리카락 아래에서 시작해 등 뒤로 가볍게 흘러내린다.
  if (look.veil) {
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.212, 28, 18, Math.PI * 0.5 - 2.18, 4.36, 0, Math.PI * 0.63),
      mats.veil,
    );
    crown.position.set(0, HEAD_Y + 0.004, 0.006);
    crown.scale.set(1.02, 1.0, 1.03);
    crown.castShadow = false;
    headPivot.add(crown);

    const drape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.152, 0.212, 0.34, 22, 1, true, Math.PI + 1.75, Math.PI * 2 - 3.5),
      mats.veil,
    );
    drape.position.set(0, HEAD_Y - 0.075, 0.026);
    drape.castShadow = false;
    headPivot.add(drape);

    if (!simple) {
      // 가장자리의 작은 레이스 알갱이
      const count = 12;
      for (let i = 0; i < count; i += 1) {
        const a = Math.PI + 1.77 + (Math.PI * 2 - 3.54) * (i / (count - 1));
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 6, 5), mats.veil);
        bead.position.set(
          Math.sin(a) * 0.207,
          HEAD_Y - 0.245 + Math.sin(i * 1.7) * 0.004,
          Math.cos(a) * 0.207 + 0.028,
        );
        headPivot.add(bead);
      }
    }
  } else if (!simple) {
    // 미사포를 쓰지 않는 날에는 목덜미에 작은 리본 하나
    const bow = new THREE.Group();
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), mats.accent);
      loop.scale.set(1.15, 0.72, 0.5);
      loop.position.set(side * 0.03, 0, 0);
      loop.rotation.z = side * 0.35;
      bow.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), mats.accent);
    bow.add(knot);
    bow.position.set(0, HEAD_Y - 0.135, 0.205);
    bow.rotation.x = 0.3;
    headPivot.add(bow);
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
  const SHOULDER_Y = 0.162;

  for (const side of [-1, 1]) {
    const key = side < 0 ? 'L' : 'R';

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.198, SHOULDER_Y, 0);
    spine.add(shoulder);

    // 짧고 통통한 소매
    const sleeve = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), mats.mantle);
    sleeve.scale.set(1, 1.02, 0.98);
    sleeve.position.y = -0.022;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.038, 6, 12), mats.robe);
    upper.position.y = -0.072;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.104;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.042, 6, 12), mats.robe);
    fore.position.y = -0.038;
    fore.castShadow = true;
    elbow.add(fore);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0095, 7, 16), mats.trim);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.072;
    elbow.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), mats.skin);
    hand.position.y = -0.1;
    hand.scale.set(0.9, 1.05, 0.78);
    hand.castShadow = true;
    elbow.add(hand);

    arms[key] = { shoulder, elbow, hand };

    const hip = new THREE.Group();
    hip.position.set(side * 0.074, 0, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.04, 6, 12), mats.leg);
    thigh.position.y = -0.068;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.132;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.07, 6, 12), mats.leg);
    shin.position.y = -0.082;
    shin.castShadow = true;
    knee.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.062, 0.142), mats.shoe);
    shoe.position.set(0, -0.163, -0.028);
    shoe.castShadow = true;
    knee.add(shoe);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 9), mats.shoe);
    toe.scale.set(1, 0.6, 1.05);
    toe.position.set(0, -0.168, -0.092);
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
