import THREE from './three-loader.js?v=261205003836';
import { repeat } from './textures.js?v=261205003836';

/* ------------------------------------------------------------------ *
 *  작은 성당 — sculpture kit
 *  Hand-sculpted (procedural) statues for the sanctuary niches and the
 *  garden grotto: draped robes with real folds, hands, faces, haloes,
 *  turned stone plinths, arched niches and a bronze corpus.
 * ------------------------------------------------------------------ */

const TAU = Math.PI * 2;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ------------------------------ textures ------------------------------- */

/* A carved-cloth bump map: soft vertical folds with a faint weave. */
function clothBumpTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const rand = mulberry(97);
  const wobble = new Float32Array(S);
  for (let x = 0; x < S; x += 1) wobble[x] = Math.sin(x * 0.11) * 6 + Math.sin(x * 0.031 + 1.7) * 12;
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const wx = x + wobble[y % S] * 0.4;
      const fold = Math.sin(wx * 0.16) * 0.5 + Math.sin(wx * 0.055 + 2.1) * 0.5;
      const weave = Math.sin(x * 2.1 + y * 0.7) * 0.06 + Math.sin(y * 2.6) * 0.05;
      const grain = (rand() - 0.5) * 0.05;
      const v = 128 + fold * 46 + weave * 60 + grain * 120;
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = clamp(v, 0, 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let bumpCache = null;
function clothBump() {
  if (!bumpCache) bumpCache = clothBumpTexture();
  return bumpCache;
}

/* A quiet painted-cloth map: soft tonal drift, no marble veins scribbling the robe. */
function clothMapTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const rand = mulberry(311);
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const drift = 0.965 + 0.028 * Math.sin(x * 0.021 + Math.sin(y * 0.017) * 2.4) + 0.014 * Math.sin(y * 0.05);
      const speck = (rand() - 0.5) * 0.035;
      const v = clamp((drift + speck) * 255, 0, 255);
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2.4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let clothCache = null;
function clothMap() {
  if (!clothCache) clothCache = clothMapTexture();
  return clothCache;
}

function statueMaterials(T) {
  const bump = clothBump();
  const carved = (map, color, rough) => new THREE.MeshStandardMaterial({
    map: clothMap(),
    bumpMap: bump,
    bumpScale: 0.07,
    color,
    roughness: rough,
    metalness: 0.02,
    envMapIntensity: 0.85,
    side: THREE.DoubleSide,
  });
  return {
    whiteRobe: carved(T.marbleWhite, 0xe6dcc8, 0.6),
    whiteShade: carved(T.marbleWhite, 0xded6c6, 0.52),
    blueMantle: carved(T.marbleWhite, 0x829dc4, 0.48),
    brownRobe: carved(T.marbleWhite, 0x7d5a33, 0.58),
    creamRobe: carved(T.marbleWhite, 0xe9dcc2, 0.55),
    skin: new THREE.MeshStandardMaterial({ color: 0xdcb693, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.45 }),
    skinShade: new THREE.MeshStandardMaterial({ color: 0xc9a17f, roughness: 0.66 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x5b4736, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.35 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x2a1f19, roughness: 0.35 }),
    eyeWhite: new THREE.MeshStandardMaterial({ color: 0xf2ebdf, roughness: 0.4 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd6ad5f, metalness: 0.92, roughness: 0.3, emissive: 0x3a2606, emissiveIntensity: 0.4, envMapIntensity: 1.3 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x6a5334, metalness: 0.78, roughness: 0.36, envMapIntensity: 1.2 }),
    carve: new THREE.MeshStandardMaterial({ color: 0xc4bba6, roughness: 0.52, metalness: 0.0, envMapIntensity: 0.5 }),
    stone: carved(T.marble, 0xe7e0d2, 0.6),
    wood: new THREE.MeshStandardMaterial({ color: 0x8a6039, roughness: 0.62 }),
  };
}

/* --------------------------- geometry helpers -------------------------- */

/** Radially displace a lathe so the cloth falls in carved vertical folds. */
function drape(geo, { amp = 0.03, freq = 9, seed = 0, heightAmp = null, panel = 0 } = {}) {
  const pos = geo.attributes.position;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const span = Math.max(1e-4, maxY - minY);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.004) continue;
    const a = Math.atan2(x, z);
    const t = (y - minY) / span;
    let kAmp = amp * (heightAmp ? heightAmp(t) : 1);
    if (panel) {
      const d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); // 0 at the front
      kAmp *= 0.18 + 0.82 * smoothstep(panel * 0.35, panel * 1.5, d);
    }
    const wave = Math.sin(a * freq + seed + Math.sin(y * 5.4 + seed) * 0.5)
      + 0.42 * Math.sin(a * freq * 1.93 + seed * 1.7 + y * 3.1)
      + 0.18 * Math.sin(a * freq * 3.1 + seed * 2.9 - y * 7.2);
    const k = 1 + kAmp * wave;
    pos.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Give the lowest ring of a lathe a wavy, cloth-like hem. */
function waveHem(geo, { amp = 0.012, freq = 7, seed = 0, below = 0.02 } = {}) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    if (y > below) continue;
    const x = pos.getX(i);
    const z = pos.getZ(i);
    if (Math.hypot(x, z) < 0.01) continue;
    const a = Math.atan2(x, z);
    pos.setY(i, y + Math.sin(a * freq + seed) * amp * (0.5 + 0.5 * Math.sin(a * freq * 0.5 + seed)));
  }
  geo.computeVertexNormals();
  return geo;
}

function lathe(profile, segments, opts = {}) {
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments, opts.phiStart || 0, opts.phiLength || TAU);
  if (opts.drape) drape(geo, opts.drape);
  if (opts.hem) waveHem(geo, opts.hem);
  return geo;
}

function mesh(geo, mat, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** A limb: tapered capsule from a to b. */
function limb(a, b, r0, r1, mat, radial = 14) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, radial, 1, false);
  // round the ends so joints blend
  const meshLimb = mesh(geo, mat);
  meshLimb.position.copy(from).add(to).multiplyScalar(0.5);
  meshLimb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const capA = mesh(new THREE.SphereGeometry(r0, radial, 10), mat);
  capA.position.copy(from);
  const capB = mesh(new THREE.SphereGeometry(r1, radial, 10), mat);
  capB.position.copy(to);
  const g = new THREE.Group();
  g.add(meshLimb, capA, capB);
  return g;
}

/* ------------------------------- face ---------------------------------- */

function headGroup(mats, { painted = true, tilt = 0.14, beard = false } = {}) {
  const g = new THREE.Group();
  const skin = painted ? mats.skin : mats.whiteRobe;
  const shade = painted ? mats.skinShade : mats.carve;
  const feature = painted ? mats.skinShade : mats.carve;

  const neck = mesh(new THREE.CylinderGeometry(0.031, 0.038, 0.075, 16), skin);
  neck.position.set(0, -0.072, 0.004);
  g.add(neck);

  const skull = mesh(new THREE.SphereGeometry(0.062, 30, 22), skin);
  skull.scale.set(0.94, 1.05, 0.97);
  g.add(skull);

  // forehead/brow and cheeks give the marble a face instead of a ball
  const brow = mesh(new THREE.SphereGeometry(0.05, 24, 16), skin);
  brow.position.set(0, 0.018, 0.03);
  brow.scale.set(0.95, 0.52, 0.62);
  g.add(brow);
  for (const side of [-1, 1]) {
    const cheek = mesh(new THREE.SphereGeometry(0.028, 18, 14), skin);
    cheek.position.set(side * 0.028, -0.014, 0.038);
    cheek.scale.set(0.95, 0.9, 0.7);
    g.add(cheek);
  }
  const jaw = mesh(new THREE.SphereGeometry(0.035, 22, 16), skin);
  jaw.position.set(0, -0.038, 0.024);
  jaw.scale.set(0.86, 0.84, 0.9);
  g.add(jaw);

  // nose: bridge + tip
  const bridge = mesh(new THREE.CylinderGeometry(0.0075, 0.011, 0.036, 10), skin);
  bridge.position.set(0, 0.002, 0.058);
  bridge.rotation.x = 0.12;
  g.add(bridge);
  const tip = mesh(new THREE.SphereGeometry(0.0105, 14, 12), skin);
  tip.position.set(0, -0.016, 0.062);
  tip.scale.set(0.9, 0.85, 1.1);
  g.add(tip);

  // eyes
  for (const side of [-1, 1]) {
    const socket = mesh(new THREE.SphereGeometry(0.0135, 14, 12), feature);
    socket.position.set(side * 0.024, 0.004, 0.049);
    socket.scale.set(1.15, 0.72, 0.5);
    g.add(socket);
    const eye = mesh(new THREE.SphereGeometry(0.0088, 14, 12), painted ? mats.eye : mats.carve);
    eye.position.set(side * 0.024, 0.004, 0.054);
    eye.scale.set(1.15, 0.42, 0.4);
    g.add(eye);
    const lid = mesh(new THREE.TorusGeometry(0.0125, 0.0028, 6, 16, Math.PI * 0.92), feature);
    lid.position.set(side * 0.024, 0.007, 0.054);
    lid.rotation.set(0.1, 0, Math.PI + 0.08);
    g.add(lid);
    const eyebrow = mesh(new THREE.TorusGeometry(0.0155, 0.0026, 6, 16, Math.PI * 0.62), feature);
    eyebrow.position.set(side * 0.025, 0.028, 0.048);
    eyebrow.rotation.set(0.2, 0, Math.PI + 0.28);
    g.add(eyebrow);
    const ear = mesh(new THREE.SphereGeometry(0.012, 12, 10), shade);
    ear.position.set(side * 0.058, 0.0, 0.006);
    ear.scale.set(0.45, 1, 0.7);
    g.add(ear);
  }

  // lips
  const lips = mesh(new THREE.TorusGeometry(0.0115, 0.0036, 8, 18, Math.PI * 0.9), feature);
  lips.position.set(0, -0.03, 0.056);
  lips.rotation.set(0.28, 0, Math.PI + 0.1);
  g.add(lips);
  const lowerLip = mesh(new THREE.SphereGeometry(0.0075, 12, 10), feature);
  lowerLip.position.set(0, -0.036, 0.056);
  lowerLip.scale.set(1.5, 0.5, 0.7);
  g.add(lowerLip);

  if (beard) {
    const beardMesh = mesh(lathe([
      [0.0, -0.085], [0.008, -0.075], [0.017, -0.062], [0.026, -0.05],
      [0.032, -0.038], [0.036, -0.026], [0.037, -0.014], [0.034, -0.004],
    ], 26, { drape: { amp: 0.06, freq: 7, seed: 4.2 } }), mats.hair);
    beardMesh.position.set(0, -0.026, 0.026);
    beardMesh.scale.set(1.0, 1.0, 0.82);
    g.add(beardMesh);
    const mouth = mesh(new THREE.SphereGeometry(0.01, 12, 10), mats.hair);
    mouth.position.set(0, -0.034, 0.054);
    mouth.scale.set(1.3, 0.5, 0.4);
    g.add(mouth);
    const moustache = mesh(new THREE.TorusGeometry(0.013, 0.0042, 6, 16, Math.PI * 0.8), mats.hair);
    moustache.position.set(0, -0.029, 0.057);
    moustache.rotation.set(-0.4, 0, Math.PI + 0.2);
    g.add(moustache);
  }

  g.rotation.x = tilt;
  g.scale.setScalar(1.0);
  return g;
}

function hairCap(mats, { r = 0.065, y = 0.012, z = -0.008, color = mats.hair } = {}) {
  const geo = new THREE.SphereGeometry(r, 26, 18, Math.PI * 0.36, Math.PI * 1.28, 0, Math.PI * 0.62);
  const m = mesh(geo, color);
  m.position.set(0, y, z);
  m.scale.set(0.99, 1.06, 1.0);
  return m;
}

/* -------------------------------- hands -------------------------------- */

function handGroup(mats, { scale = 1, pose = 'prayer' } = {}) {
  const g = new THREE.Group();
  const skin = mats.skin;
  const shade = mats.skinShade;
  const palmGeo = new THREE.BoxGeometry(0.026, 0.042, 0.011, 1, 2, 1);
  // soften the palm box into a hand
  {
    const pos = palmGeo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      if (Math.abs(y) > 0.015) pos.setX(i, x * 0.85);
    }
    palmGeo.computeVertexNormals();
  }
  for (const side of [-1, 1]) {
    const palm = mesh(palmGeo, skin);
    palm.position.set(side * 0.011, 0, 0);
    palm.rotation.z = side * 0.06;
    g.add(palm);
    // four fingers
    for (let f = 0; f < 4; f += 1) {
      const len = 0.03 - Math.abs(f - 1.2) * 0.0035;
      const finger = mesh(new THREE.CapsuleGeometry(0.0042, len, 4, 8), skin);
      finger.position.set(side * 0.011 + side * (f - 1.5) * 0.0058, 0.021 + len * 0.4, 0.001);
      finger.rotation.z = side * (0.02 + f * 0.012);
      finger.rotation.x = pose === 'prayer' ? -0.16 : -0.42;
      g.add(finger);
    }
    const thumb = mesh(new THREE.CapsuleGeometry(0.0048, 0.022, 4, 8), skin);
    thumb.position.set(side * 0.021, 0.006, 0.006);
    thumb.rotation.set(0.5, 0, side * 0.9);
    g.add(thumb);
  }
  const wrist = mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.03, 12), shade);
  wrist.position.set(0, -0.03, 0);
  g.add(wrist);
  g.scale.setScalar(scale);
  return g;
}

/* -------------------------------- halo --------------------------------- */

function halo(mats, { r = 0.1, y = 0, z = -0.045, stars = 12, tilt = -0.24 } = {}) {
  const g = new THREE.Group();
  g.position.set(0, y, z);
  g.rotation.x = tilt;
  const ring = mesh(new THREE.TorusGeometry(r, 0.0038, 8, 64), mats.gold);
  g.add(ring);
  const starGeo = new THREE.OctahedronGeometry(0.0085, 0);
  for (let i = 0; i < stars; i += 1) {
    const a = (i / stars) * TAU;
    const star = mesh(starGeo, mats.gold, { cast: false });
    star.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    star.scale.set(1, 1, 0.5);
    star.rotation.z = a;
    g.add(star);
  }
  // a faint gold shimmer behind the head
  return g;
}

/* ------------------------------- plinth -------------------------------- */

function plinth(mats, { r = 0.3, h = 0.2, mat = mats.stone } = {}) {
  const g = new THREE.Group();
  const stone = (rt, rb, height, y) => {
    const m = mesh(new THREE.CylinderGeometry(rt, rb, height, 8, 1), mat);
    m.position.y = y;
    m.rotation.y = Math.PI / 8;
    g.add(m);
    return m;
  };
  stone(r * 1.06, r * 1.12, h * 0.22, h * 0.11);
  stone(r * 0.94, r * 1.02, h * 0.12, h * 0.28);
  stone(r * 0.9, r * 0.9, h * 0.38, h * 0.53);
  stone(r * 0.98, r * 0.9, h * 0.1, h * 0.77);
  stone(r * 1.03, r * 0.99, h * 0.14, h * 0.89);
  const top = mesh(new THREE.CylinderGeometry(r * 0.99, r * 1.0, h * 0.06, 8, 1), mat);
  top.position.y = h * 0.97;
  top.rotation.y = Math.PI / 8;
  g.add(top);
  return g;
}

/* ------------------------------- figures ------------------------------- */

const ROBE_PROFILE = [
  [0.0, 0.0], [0.196, 0.0], [0.204, 0.012], [0.200, 0.032], [0.193, 0.062],
  [0.184, 0.11], [0.174, 0.18], [0.164, 0.26], [0.154, 0.34], [0.145, 0.42],
  [0.136, 0.49], [0.129, 0.55], [0.126, 0.60], [0.130, 0.65], [0.133, 0.69],
  [0.130, 0.725], [0.120, 0.762], [0.101, 0.789], [0.072, 0.812], [0.040, 0.825],
  [0.0, 0.832],
];

function figureBody({ mats, robeMat, mantleMat, veilMat, mantle = true, veil = true, seed = 3 }) {
  const g = new THREE.Group();

  // under-robe: narrow at the shoulders, full at the hem
  const robe = mesh(lathe(ROBE_PROFILE, 96, {
    drape: { amp: 0.078, freq: 9, seed, heightAmp: (t) => 0.32 + 1.25 * (1 - t) * (1 - t) },
    hem: { amp: 0.013, freq: 6, seed },
  }), robeMat);
  g.add(robe);

  // shoulders: rounded caps that give the figure a human top line
  for (const side of [-1, 1]) {
    const cap = mesh(new THREE.SphereGeometry(0.058, 22, 16), robeMat);
    cap.position.set(side * 0.082, 0.779, 0.0);
    cap.scale.set(1.15, 0.92, 0.92);
    g.add(cap);
  }

  // a fuller over-drape falling down the front, gathered at the waist
  const front = mesh(lathe([
    [0.200, 0.012], [0.202, 0.03], [0.194, 0.08], [0.184, 0.15], [0.173, 0.24],
    [0.162, 0.33], [0.152, 0.42], [0.143, 0.5], [0.136, 0.56], [0.132, 0.61],
    [0.130, 0.66],
  ], 64, {
    phiStart: -0.78, phiLength: 1.56,
    drape: { amp: 0.07, freq: 5, seed: seed + 1.3, heightAmp: (t) => 0.5 + 0.9 * t },
    hem: { amp: 0.02, freq: 4, seed: seed + 0.7 },
  }), robeMat);
  front.scale.set(1.035, 1, 1.035);
  g.add(front);

  // mantle: a cape behind the body, its edges falling beside the arms
  if (mantle) {
    const mGeo = lathe([
      [0.074, 0.848], [0.094, 0.826], [0.112, 0.798], [0.126, 0.766], [0.138, 0.730],
      [0.148, 0.690], [0.157, 0.645], [0.166, 0.595], [0.175, 0.540], [0.184, 0.480],
      [0.193, 0.415], [0.202, 0.345], [0.211, 0.275], [0.220, 0.200], [0.227, 0.130],
      [0.232, 0.070], [0.235, 0.020],
    ], 76, {
      phiStart: 1.5, phiLength: TAU - 3.0,
      drape: { amp: 0.075, freq: 6, seed: seed + 2.6, heightAmp: (t) => 0.45 + 1.05 * t },
      hem: { amp: 0.024, freq: 5, seed: seed + 4.1, below: 0.05 },
    });
    const mantleMesh = mesh(mGeo, mantleMat || robeMat);
    mantleMesh.scale.set(1.02, 1, 1.02);
    g.add(mantleMesh);
    // collar rolled over the shoulders
    const collar = mesh(new THREE.TorusGeometry(0.088, 0.014, 8, 40, Math.PI * 1.1), mantleMat || robeMat);
    collar.position.set(0, 0.828, -0.012);
    collar.rotation.set(Math.PI / 2, 0, 0.05);
    collar.rotation.z = Math.PI * 0.45;
    g.add(collar);
  }

  // veil: over the crown, down the sides of the face and onto the shoulders
  if (veil) {
    const vGeo = lathe([
      [0.0, 0.968], [0.014, 0.964], [0.030, 0.956], [0.050, 0.945], [0.062, 0.930],
      [0.070, 0.912], [0.074, 0.893], [0.075, 0.872], [0.074, 0.852], [0.080, 0.830],
      [0.094, 0.806], [0.110, 0.782], [0.124, 0.758], [0.134, 0.734],
    ], 64, {
      phiStart: 0.6, phiLength: TAU - 1.2,
      drape: { amp: 0.024, freq: 7, seed: seed + 3.4, heightAmp: (t) => 0.3 + 1.0 * (1 - t) },
      hem: { amp: 0.014, freq: 5, seed: seed + 5, below: 0.008 },
    });
    const veilMesh = mesh(vGeo, veilMat || robeMat);
    g.add(veilMesh);
    // the rim of the veil framing the face
    const rim = mesh(new THREE.TorusGeometry(0.072, 0.0072, 8, 44, Math.PI * 1.28), veilMat || robeMat);
    rim.position.set(0, 0.893, 0.014);
    rim.rotation.z = -Math.PI * 0.14;
    g.add(rim);
  }

  return g;
}

/** Sleeved arm from shoulder to wrist, with a wide cuff. */
function sleevedArm({ sleeveMat, shoulder, elbow, wrist, r = 0.045, cuff = 0.052 }) {
  const g = new THREE.Group();
  g.add(limb(shoulder, elbow, r, r * 0.88, sleeveMat));
  g.add(limb(elbow, wrist, r * 0.82, r * 0.58, sleeveMat));
  const dir = new THREE.Vector3(wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]).normalize();
  const cuffMesh = mesh(new THREE.CylinderGeometry(cuff, r * 0.64, 0.06, 16, 1, true), sleeveMat);
  cuffMesh.position.set(wrist[0] - dir.x * 0.024, wrist[1] - dir.y * 0.024, wrist[2] - dir.z * 0.024);
  cuffMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  g.add(cuffMesh);
  return g;
}

function standingMadonna(mats, { withChild = true, painted = true, seed = 3, scale = 1 } = {}) {
  const g = new THREE.Group();
  const robeMat = mats.whiteRobe;
  const mantleMat = painted ? mats.blueMantle : mats.whiteShade;
  g.add(figureBody({ mats, robeMat, mantleMat, veilMat: mantleMat, seed }));

  const head = headGroup(mats, { painted });
  head.position.set(0.004, 0.898, 0.008);
  head.rotation.y = withChild ? -0.18 : 0.02;
  head.rotation.z = 0.02;
  g.add(head);


  const h = halo(mats, { r: 0.134, y: 0.952, z: -0.155, tilt: -0.02 });
  h.position.x = 0.004;
  g.add(h);

  if (painted) {
    // a blue sash gathered at the waist, its ends falling down the front
    const band = mesh(new THREE.TorusGeometry(0.152, 0.019, 8, 48), mats.blueMantle);
    band.position.set(0, 0.592, 0.004);
    band.rotation.x = Math.PI / 2;
    band.scale.set(1.0, 0.94, 1.0);
    g.add(band);
    for (const side of [-1, 1]) {
      const tail = mesh(new THREE.BoxGeometry(0.032, 0.2, 0.012), mats.blueMantle);
      tail.position.set(side * 0.03, 0.482, 0.148);
      tail.rotation.set(0.1, side * 0.18, side * 0.06);
      g.add(tail);
    }
    const knot = mesh(new THREE.SphereGeometry(0.026, 14, 12), mats.blueMantle);
    knot.position.set(0, 0.588, 0.158);
    knot.scale.set(1.2, 0.8, 0.7);
    g.add(knot);
  }

  if (withChild) {
    // the left arm cradles the child; the right hand is raised in prayer
    g.add(sleevedArm({
      sleeveMat: robeMat,
      shoulder: [-0.132, 0.768, 0.012], elbow: [-0.156, 0.662, 0.062], wrist: [-0.082, 0.636, 0.160],
    }));
    const cradle = handGroup(mats, { scale: 1.06, pose: 'hold' });
    cradle.position.set(-0.08, 0.632, 0.176);
    cradle.rotation.set(-1.2, 0.32, 0.22);
    g.add(cradle);

    g.add(sleevedArm({
      sleeveMat: robeMat,
      shoulder: [0.132, 0.768, 0.012], elbow: [0.150, 0.664, 0.052], wrist: [0.048, 0.644, 0.150],
    }));
    const prayer = handGroup(mats, { scale: 1.0, pose: 'prayer' });
    prayer.position.set(0.032, 0.652, 0.166);
    prayer.rotation.set(-0.5, 0.16, -0.08);
    g.add(prayer);

    // the child, swaddled on the cradle arm
    const child = new THREE.Group();
    child.position.set(-0.082, 0.706, 0.132);
    child.rotation.set(-0.12, -0.38, 0.14);
    const swaddle = mesh(lathe([
      [0.0, -0.105], [0.046, -0.10], [0.056, -0.07], [0.058, -0.03], [0.055, 0.01],
      [0.048, 0.045], [0.036, 0.068], [0.0, 0.074],
    ], 40, { drape: { amp: 0.032, freq: 6, seed: 8.2 } }), painted ? mats.blueMantle : mats.whiteShade);
    child.add(swaddle);
    const childHead = mesh(new THREE.SphereGeometry(0.036, 22, 18), painted ? mats.skin : mats.whiteRobe);
    childHead.position.set(0, 0.098, 0.01);
    childHead.scale.set(0.95, 1.03, 0.95);
    child.add(childHead);
    const childHalo = halo(mats, { r: 0.032, y: 0.098, z: -0.062, stars: 0, tilt: -0.1 });
    child.add(childHalo);
    for (const side of [-1, 1]) {
      const arm = mesh(new THREE.CapsuleGeometry(0.011, 0.035, 4, 8), painted ? mats.skin : mats.whiteRobe);
      arm.position.set(side * 0.03, 0.028, 0.042);
      arm.rotation.set(0.6, 0, side * 0.7);
      child.add(arm);
    }
    g.add(child);
  } else {
    // open-armed pose: hands turned outward, palms up
    for (const side of [-1, 1]) {
      g.add(sleevedArm({
        sleeveMat: robeMat,
        shoulder: [side * 0.132, 0.768, 0.012], elbow: [side * 0.168, 0.672, 0.048], wrist: [side * 0.196, 0.606, 0.108],
      }));
      const handOpen = handGroup(mats, { scale: 1.04, pose: 'open' });
      handOpen.position.set(side * 0.202, 0.594, 0.122);
      handOpen.rotation.set(-1.42, 0, side * 0.5);
      g.add(handOpen);
    }
  }

  g.scale.setScalar(scale);
  return g;
}

function standingJoseph(mats, { seed = 4.1, scale = 1 } = {}) {
  const g = new THREE.Group();
  g.add(figureBody({ mats, robeMat: mats.creamRobe, mantleMat: mats.brownRobe, veilMat: null, seed, mantle: true, veil: false }));

  const head = headGroup(mats, { painted: true, beard: true });
  head.position.set(0, 0.898, 0.008);
  head.rotation.y = 0.1;
  g.add(head);
  const hair = hairCap(mats, { r: 0.063, y: 0.004, z: -0.004 });
  hair.position.set(0, 0.902, 0.004);
  g.add(hair);

  // cloak drawn over the left shoulder and falling down the front
  const cloak = mesh(lathe([
    [0.095, 0.845], [0.125, 0.81], [0.15, 0.755], [0.168, 0.69], [0.182, 0.62],
    [0.194, 0.54], [0.204, 0.45], [0.213, 0.36], [0.220, 0.27], [0.226, 0.19], [0.230, 0.13],
  ], 56, {
    phiStart: -1.62, phiLength: 1.05,
    drape: { amp: 0.06, freq: 5, seed: 9.3, heightAmp: (t) => 0.4 + 1.0 * t },
    hem: { amp: 0.02, freq: 4, seed: 2.2, below: 0.04 },
  }), mats.brownRobe);
  cloak.scale.set(1.03, 1, 1.03);
  g.add(cloak);

  // right hand holds the staff, left hand rests at the chest
  g.add(sleevedArm({
    sleeveMat: mats.creamRobe,
    shoulder: [0.132, 0.768, 0.012], elbow: [0.158, 0.668, 0.048], wrist: [0.170, 0.586, 0.078],
  }));
  const grip = handGroup(mats, { scale: 1.0, pose: 'hold' });
  grip.position.set(0.174, 0.582, 0.086);
  grip.rotation.set(-0.2, 0.24, 0.1);
  g.add(grip);

  g.add(sleevedArm({
    sleeveMat: mats.creamRobe,
    shoulder: [-0.132, 0.768, 0.012], elbow: [-0.152, 0.672, 0.052], wrist: [-0.052, 0.652, 0.146],
  }));
  const chest = handGroup(mats, { scale: 1.0, pose: 'prayer' });
  chest.position.set(-0.03, 0.662, 0.162);
  chest.rotation.set(-0.55, -0.22, 0.1);
  g.add(chest);

  // staff with a lily top
  const staff = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.99, 12), mats.wood);
  pole.position.set(0, 0.495, 0);
  staff.add(pole);
  const knob = mesh(new THREE.SphereGeometry(0.025, 14, 12), mats.wood);
  knob.position.set(0, 1.0, 0);
  staff.add(knob);
  for (let i = 0; i < 3; i += 1) {
    const petal = mesh(new THREE.ConeGeometry(0.018, 0.08, 8), mats.creamRobe);
    const a = (i / 3) * TAU;
    petal.position.set(Math.cos(a) * 0.023, 1.04, Math.sin(a) * 0.023);
    petal.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    staff.add(petal);
  }
  staff.position.set(0.182, 0, 0.092);
  staff.rotation.z = -0.03;
  g.add(staff);

  g.scale.setScalar(scale);
  return g;
}

/* -------------------------------- niches ------------------------------- */

/**
 * An arched wall niche with a plinth, a lit statue and a soft contact shadow.
 * kind: 'madonna' | 'joseph'
 */
export function buildNicheStatue(b, kind, { x, z, y = 0.45, facing = 0, scale = 1.6 } = {}) {
  const T = b.T;
  const mats = statueMaterials(T);
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = facing;

  // recessed back panel + moulded arch surround
  const backMat = new THREE.MeshStandardMaterial({ color: 0xc0a683, roughness: 0.96, metalness: 0 });
  const nicheW = 1.34;
  const nicheH = 2.2;
  const archR = nicheW / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-nicheW / 2, 0);
  shape.lineTo(nicheW / 2, 0);
  shape.lineTo(nicheW / 2, nicheH - archR);
  shape.absarc(0, nicheH - archR, archR, 0, Math.PI, false);
  shape.lineTo(-nicheW / 2, 0);
  const back = mesh(new THREE.ShapeGeometry(shape, 32), backMat, { cast: false });
  back.scale.set(0.82, 0.965, 1);
  back.position.set(0, 0.16, -0.1);
  back.receiveShadow = true;
  group.add(back);

  // arched moulding framing the niche
  const frameMat = new THREE.MeshStandardMaterial({ map: repeat(T.marble, 1, 1), color: 0xefe6d6, roughness: 0.5 });
  const archTube = mesh(new THREE.TorusGeometry(archR + 0.035, 0.055, 10, 40, Math.PI), frameMat);
  archTube.position.set(0, 0.16 + nicheH - archR, -0.04);
  group.add(archTube);
  for (const side of [-1, 1]) {
    const jamb = mesh(new THREE.BoxGeometry(0.12, nicheH - archR, 0.12), frameMat);
    jamb.position.set(side * (archR + 0.035), 0.16 + (nicheH - archR) / 2, -0.04);
    group.add(jamb);
    const base = mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.16, 12), frameMat);
    base.position.set(side * (archR + 0.035), 0.08, -0.04);
    group.add(base);
  }

  // the statue on its turned stone plinth
  const base = plinth(mats, { r: 0.42, h: 0.2 });
  base.position.y = 0.16;
  group.add(base);

  const figure = kind === 'joseph'
    ? standingJoseph(mats, { scale: scale / 1.02 })
    : standingMadonna(mats, { withChild: kind !== 'madonna-open', scale: scale / 1.02 });
  figure.position.y = 0.16 + 0.2;
  figure.rotation.y = 0.18;
  group.add(figure);

  // soft contact shadow at the plinth
  const shadow = mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map: T.shadow, transparent: true, opacity: 0.4, depthWrite: false, color: 0x000000 }),
    { cast: false, receive: false },
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.012, 0.02);
  shadow.renderOrder = 1;
  group.add(shadow);

  // warm downlight in the niche
  const spot = new THREE.SpotLight(0xffdcae, 8, 11, 0.4, 0.72, 1.35);
  spot.position.set(0.45, 3.7, 1.5);
  spot.target.position.set(0, 1.15, -0.05);
  group.add(spot.target);
  group.add(spot);
  const fill = new THREE.PointLight(0xffcf98, 1.8, 4.0, 2);
  fill.position.set(0, 1.55, 0.85);
  group.add(fill);

  b.group.add(group);
  return group;
}

/* ---------------------- scanned marble madonna (GLB) -------------------- */

/**
 * A very small binary-glTF reader. It reads the geometry only — positions,
 * normals and triangle indices, with node transforms baked in — and hands
 * back one BufferGeometry. Textures, skins and animations are ignored
 * because the grotto statue wears our own marble material.
 * Keeps the app dependency-free: no GLTFLoader, no second copy of three.js.
 */
function readGlbGeometry(buffer) {
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a glb file');
  let json = null;
  let bin = null;
  let offset = 12;
  while (offset + 8 <= buffer.byteLength) {
    const length = dv.getUint32(offset, true);
    const kind = dv.getUint32(offset + 4, true);
    const start = offset + 8;
    if (kind === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, start, length)));
    else if (kind === 0x004e4942) bin = new Uint8Array(buffer, start, length);
    offset = start + length + ((4 - (length % 4)) % 4);
  }
  if (!json || !bin) throw new Error('glb chunks missing');

  const DIMS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
  const rdv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const component = (view) => {
    switch (view) {
      case 5120: return [1, (o) => rdv.getInt8(o)];
      case 5121: return [1, (o) => rdv.getUint8(o)];
      case 5122: return [2, (o) => rdv.getInt16(o, true)];
      case 5123: return [2, (o) => rdv.getUint16(o, true)];
      case 5125: return [4, (o) => rdv.getUint32(o, true)];
      default: return [4, (o) => rdv.getFloat32(o, true)];
    }
  };
  const readAccessor = (index) => {
    const acc = json.accessors[index];
    const comps = DIMS[acc.type];
    const [size, get] = component(acc.componentType);
    const bv = json.bufferViews[acc.bufferView];
    const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const stride = bv.byteStride || comps * size;
    const out = new Float64Array(acc.count * comps);
    for (let i = 0; i < acc.count; i += 1) {
      for (let c = 0; c < comps; c += 1) out[i * comps + c] = get(base + i * stride + c * size);
    }
    return out;
  };

  const positions = [];
  const normals = [];
  const indices = [];
  let vertexBase = 0;
  let highest = 0;
  let hasNormals = true;

  const addPrimitive = (prim, world) => {
    if ((prim.mode ?? 4) !== 4 || prim.attributes.POSITION === undefined) return;
    const pos = readAccessor(prim.attributes.POSITION);
    const nor = prim.attributes.NORMAL !== undefined ? readAccessor(prim.attributes.NORMAL) : null;
    const idx = prim.indices !== undefined ? readAccessor(prim.indices) : null;
    const count = pos.length / 3;
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(world);
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let i = 0; i < count; i += 1) {
      v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(world);
      positions.push(v.x, v.y, v.z);
      if (nor) {
        n.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]).applyMatrix3(normalMatrix).normalize();
        normals.push(n.x, n.y, n.z);
      }
    }
    if (!nor) hasNormals = false;
    if (idx) {
      for (let i = 0; i < idx.length; i += 1) indices.push(idx[i] + vertexBase);
    } else {
      for (let i = 0; i < count; i += 1) indices.push(i + vertexBase);
    }
    vertexBase += count;
    highest = Math.max(highest, vertexBase - 1);
  };

  const visit = (nodeIndex, parent) => {
    const node = json.nodes[nodeIndex];
    const local = new THREE.Matrix4();
    if (node.matrix) {
      local.fromArray(node.matrix);
    } else {
      local.compose(
        new THREE.Vector3(...(node.translation || [0, 0, 0])),
        new THREE.Quaternion(...(node.rotation || [0, 0, 0, 1])),
        new THREE.Vector3(...(node.scale || [1, 1, 1])),
      );
    }
    const world = parent ? parent.clone().multiply(local) : local;
    if (node.mesh !== undefined) {
      for (const prim of json.meshes[node.mesh].primitives) addPrimitive(prim, world);
    }
    for (const child of node.children || []) visit(child, world);
  };
  const scene = json.scenes[json.scene || 0];
  for (const node of scene.nodes || []) visit(node, null);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (hasNormals) geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(highest > 65535
    ? new THREE.BufferAttribute(new Uint32Array(indices), 1)
    : new THREE.BufferAttribute(new Uint16Array(indices), 1));
  if (!hasNormals) geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/** The grotto pedestal is sized for the carved base of the scanned Madonna. */
const GROTTO = { footingY: 0.09, plinthY: 0.18, plinthR: 0.62, plinthH: 0.3 };
const GROTTO_TOP = GROTTO.plinthY + GROTTO.plinthH * 0.97;

/* -------------------------------- garden ------------------------------- */

/**
 * The grotto Madonna. The marble figure is Michelangelo's Bruges Madonna,
 * a CC0 3D scan from SMK (the Danish national gallery) shipped as
 * assets/madonna-bruges.glb. Until that file arrives the procedurally
 * sculpted figure stands in its place, so the garden is never empty.
 * Returns { group, ready } where ready resolves with the loaded mesh.
 */
export function buildGardenStatue(b, { x = 0, z = -9.7, y = 0.02 } = {}) {
  const T = b.T;
  const mats = statueMaterials(T);
  const group = new THREE.Group();
  group.position.set(x, y, z);

  // a low rock footing, then the white plinth
  const footing = mesh(new THREE.CylinderGeometry(0.9, 1.02, 0.18, 14), new THREE.MeshStandardMaterial({
    map: repeat(T.rock, 1, 1), color: 0xbdb6a8, roughness: 0.95,
  }));
  footing.position.y = GROTTO.footingY;
  footing.rotation.y = 0.2;
  group.add(footing);

  const base = plinth(mats, {
    r: GROTTO.plinthR,
    h: GROTTO.plinthH,
    // warm limestone, a step off the marble so the figure reads as its own stone
    mat: new THREE.MeshStandardMaterial({ map: repeat(T.marble, 1, 1), color: 0xd7cbb2, roughness: 0.74, metalness: 0.02, envMapIntensity: 0.45 }),
  });
  base.position.y = GROTTO.plinthY;
  group.add(base);

  // placeholder figure — stands in until the scan is in hand
  const figure = standingMadonna(mats, { withChild: false, painted: false, seed: 5.7, scale: 1.5 });
  figure.position.y = GROTTO_TOP - 0.012;
  figure.rotation.y = 0.0;
  group.add(figure);

  // the marble madonna himself, front (+z) toward the benches and the rosary stones
  const marble = new THREE.MeshStandardMaterial({
    color: 0xf4f0e8,
    roughness: 0.42,
    metalness: 0.04,
    envMapIntensity: 0.75,
  });
  const statue = new THREE.Group();
  statue.position.y = GROTTO_TOP - 0.01;
  group.add(statue);

  const ready = fetch('./assets/madonna-bruges.glb')
    .then((res) => {
      if (!res.ok) throw new Error('madonna ' + res.status);
      return res.arrayBuffer();
    })
    .then((buf) => {
      const geo = readGlbGeometry(buf);
      const bod = new THREE.Mesh(geo, marble);
      bod.castShadow = true;
      bod.receiveShadow = true;
      bod.name = 'madonna-bruges';
      statue.add(bod);
      group.remove(figure);
      const box = geo.boundingBox;
      const info = {
        faces: geo.index.count / 3,
        vertices: geo.attributes.position.count,
        height: Number((box.max.y - box.min.y).toFixed(3)),
        width: Number((box.max.x - box.min.x).toFixed(3)),
        depth: Number((box.max.z - box.min.z).toFixed(3)),
        topY: Number((statue.position.y + box.max.y).toFixed(3)),
        bytes: buf.byteLength,
      };
      window.__CHAPEL_MADONNA__ = info;
      window.__CHAPEL_MADONNA_READY__ = true;
      return bod;
    })
    .catch((error) => {
      // the procedural figure stays up; the garden keeps working offline
      console.warn('[chapel] scanned madonna unavailable, keeping the sculpted figure.', error);
      window.__CHAPEL_MADONNA__ = { error: String(error && error.message ? error.message : error) };
      return null;
    });

  // a soft frontal key from just above the entrance so the veil, the face
  // and the child read as carved volume instead of a flat white silhouette.
  // It does not cast shadows: the moonlight already grounds her, and a shadow
  // caster this close would drop the face into its own veil shade.
  const marbleKey = new THREE.SpotLight(0xfff4e2, 20, 11, 0.52, 0.95, 1.5);
  marbleKey.position.set(0.7, 2.75, 2.75);
  marbleKey.target.position.set(0, 1.45, -0.05);
  group.add(marbleKey);
  group.add(marbleKey.target);
  // a cooler rim from the upper left so the veil edge and the shoulder separate
  const marbleRim = new THREE.PointLight(0xdfe9ff, 1.6, 4.6, 2);
  marbleRim.position.set(-1.35, 2.55, -0.75);
  group.add(marbleRim);

  // 낮은 곳에서 올려 비추는 따뜻한 업라이트 두 줄기 — 대리석 옷주름이 깊어 보인다
  for (const side of [-1, 1]) {
    const up = new THREE.SpotLight(0xffd6a0, 3.8, 4.2, 0.5, 0.9, 1.6);
    up.position.set(side * 0.95, 0.16, 0.9);
    up.target.position.set(side * 0.16, 1.95, -0.05);
    up.castShadow = false;
    group.add(up);
    group.add(up.target);
    // 발치의 작은 등잔 — 업라이트가 어디서 오는지 눈에 보이게
    const lamp = mesh(
      new THREE.CylinderGeometry(0.07, 0.1, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa85a, emissiveIntensity: 1.0, roughness: 0.4 }),
    );
    lamp.position.set(side * 0.95, 0.09, 0.9);
    group.add(lamp);
  }

  // 성모 뒤로 번지는 은은한 후광 — 동굴 벽에 빛이 번져 인물이 떠오른다
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.halo, color: 0xffe2b8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.2,
  }));
  halo.position.set(0, 2.2, -0.75);
  halo.scale.setScalar(2.9);
  group.add(halo);
  b.anim.push((t) => { halo.material.opacity = 0.17 + 0.04 * Math.sin(t * 0.7); });

  // stone-soft ground shadow
  const shadow = mesh(
    new THREE.PlaneGeometry(2.9, 2.9),
    new THREE.MeshBasicMaterial({ map: T.shadow, transparent: true, opacity: 0.42, depthWrite: false, color: 0x000000 }),
    { cast: false, receive: false },
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.006, 0.1);
  shadow.renderOrder = 1;
  group.add(shadow);

  b.group.add(group);
  return { group, ready, statue };
}

/* ------------------------- sanctuary crucifix -------------------------- */

/** Rounded-section timber used for the cross: a rounded rectangle extruded. */
function timberGeometry(w, d, len, r = 0.022) {
  const hw = w / 2;
  const hd = d / 2;
  const rr = Math.min(r, hw * 0.8, hd * 0.8);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + rr, -hd);
  shape.lineTo(hw - rr, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + rr);
  shape.lineTo(hw, hd - rr);
  shape.quadraticCurveTo(hw, hd, hw - rr, hd);
  shape.lineTo(-hw + rr, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - rr);
  shape.lineTo(-hw, -hd + rr);
  shape.quadraticCurveTo(-hw, -hd, -hw + rr, -hd);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: len, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 2, curveSegments: 3,
  });
  geo.translate(0, 0, -len / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Push every vertex of a plane forward along +z by the relief map, so the
 * painted corpus becomes a piece of sculpture with a real silhouette and
 * real shading instead of a flat decal.
 */
function displaceRelief(geo, image, { base = 0.012, depth = 0.15, samples = 512 } = {}) {
  const S = samples;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, S, S);
  const data = ctx.getImageData(0, 0, S, S).data;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const heights = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i += 1) {
    const u = clamp(uv.getX(i), 0, 1);
    const v = clamp(uv.getY(i), 0, 1);
    const x = Math.min(S - 1, Math.round(u * (S - 1)));
    const y = Math.min(S - 1, Math.round((1 - v) * (S - 1)));
    heights[i] = data[(y * S + x) * 4] / 255;
  }
  // one blur pass over the grid so facets do not show at grazing angles
  const pass = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i += 1) {
    let sum = 0;
    let n = 0;
    const x = i % (geo.parameters.widthSegments + 1);
    const y = (i / (geo.parameters.widthSegments + 1)) | 0;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx > geo.parameters.widthSegments || yy > geo.parameters.heightSegments) continue;
        sum += heights[yy * (geo.parameters.widthSegments + 1) + xx];
        n += 1;
      }
    }
    pass[i] = sum / n;
  }
  for (let i = 0; i < pos.count; i += 1) pos.setZ(i, base + pass[i] * depth);
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

/**
 * The crucifix over the altar: a dark hardwood cross with the carved corpus
 * mounted on it. The corpus is a museum-grade carved statue image that is cut
 * out with its alpha and displaced into a relief from a matching height map,
 * so it keeps real volume under the sanctuary spot light.
 *
 * Returns { group, ready } — ready resolves once the photographic corpus is
 * in place; if the assets cannot load the procedural bronze corpus stays.
 */
export function buildCrucifix(T, {
  z = 0,
  baseY = 0.78,
  armY = 3.42,
  armLength = 1.49,
  corpusHeight = 1.55,
  corpusUrl = './assets/corpus-jesus.png',
  heightUrl = './assets/corpus-jesus-height.png',
} = {}) {
  const group = new THREE.Group();
  group.position.z = z;

  const ebony = new THREE.MeshStandardMaterial({
    map: repeat(T.woodDark, 1.6, 5.5), color: 0x352618, roughness: 0.68, metalness: 0.03, envMapIntensity: 0.28,
  });
  const ebonyGrain = new THREE.MeshStandardMaterial({
    map: repeat(T.woodDark, 4, 1.2), color: 0x3a2a1c, roughness: 0.66, metalness: 0.03, envMapIntensity: 0.28,
  });

  // the corpus hangs from its outstretched hands, which sit on the crossbeam
  const handDrop = 0.085 * corpusHeight;
  const corpusTop = armY + 0.015 + handDrop;
  const feetY = corpusTop - corpusHeight;
  // the upright reaches just above the head of the corpus, as on the reference
  const topY = corpusTop + 0.13;

  const upright = mesh(timberGeometry(0.2, 0.17, topY - baseY), ebony);
  upright.rotation.x = Math.PI / 2;
  upright.position.y = (topY + baseY) / 2;
  group.add(upright);

  const beam = mesh(timberGeometry(0.19, 0.16, armLength), ebonyGrain);
  beam.rotation.y = Math.PI / 2;
  beam.position.set(0, armY, 0.005);
  group.add(beam);

  // small ledger block the feet rest on, as on the reference cross
  const footRest = mesh(timberGeometry(0.3, 0.1, 0.13), ebonyGrain);
  footRest.position.set(0, feetY - 0.025, 0.075);
  group.add(footRest);

  // ---- the corpus ---------------------------------------------------------
  const aspect = 900 / 1001; // saved texture proportions
  const corpusW = corpusHeight * aspect;
  const corpusGeo = new THREE.PlaneGeometry(corpusW, corpusHeight, 150, 200);
  const corpusMat = new THREE.MeshStandardMaterial({
    color: 0xd8cec0, roughness: 0.7, metalness: 0.02, alphaTest: 0.45, envMapIntensity: 0.25, side: THREE.FrontSide,
  });
  const corpus = mesh(corpusGeo, corpusMat);
  corpus.position.set(0, corpusTop - corpusHeight / 2, 0.105);
  corpus.castShadow = true;
  corpus.receiveShadow = true;
  group.add(corpus);

  // the soft shadow the corpus throws onto the wood behind it
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(corpusW * 1.08, corpusHeight * 1.05),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false }),
  );
  shadowPlane.position.set(0, corpus.position.y, 0.092);
  group.add(shadowPlane);
  new THREE.TextureLoader().load('./assets/corpus-jesus-shadow.png', (tex) => {
    shadowPlane.material.alphaMap = tex;
    shadowPlane.material.needsUpdate = true;
  }, undefined, () => {});

  // keep the old bronze figure underneath until the photo corpus is ready
  const fallback = buildCorpus(statueMaterials(T), { height: corpusHeight * 0.9 });
  fallback.position.copy(corpus.position).setZ(corpus.position.z - 0.02);
  group.add(fallback);

  let settled = false;
  const ready = new Promise((resolve) => {
    const loader = new THREE.TextureLoader();
    let pending = 2;
    const done = () => {
      pending -= 1;
      if (pending === 0) resolve(true);
    };
    loader.load(corpusUrl, (map) => {
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      map.generateMipmaps = true;
      map.minFilter = THREE.LinearMipmapLinearFilter;
      corpusMat.map = map;
      corpusMat.needsUpdate = true;
      if (settled === false) {
        group.remove(fallback);
        settled = true;
      }
      done();
    }, undefined, () => { done(); });
    loader.load(heightUrl, (map) => {
      map.colorSpace = THREE.NoColorSpace;
      displaceRelief(corpusGeo, map.image, { depth: 0.2 });
      corpusMat.bumpMap = map;
      corpusMat.bumpScale = 2.4;
      corpusMat.needsUpdate = true;
      done();
    }, undefined, () => { done(); });
  });

  return { group, ready, corpus };
}

/* ------------------------------- corpus -------------------------------- */

/** Bronze corpus for the crucifix, built around the cross centre. */
export function buildCorpus(mats, { height = 1.02 } = {}) {
  const g = new THREE.Group();
  const bronze = mats.bronze;
  const s = height / 1.02;

  // torso: ribcage tapering to the waist
  const torso = mesh(lathe([
    [0.0, 0.0], [0.088, 0.0], [0.096, 0.03], [0.098, 0.09], [0.101, 0.15],
    [0.105, 0.22], [0.109, 0.29], [0.108, 0.35], [0.098, 0.40], [0.072, 0.435],
    [0.034, 0.448], [0.0, 0.452],
  ], 40, { drape: { amp: 0.012, freq: 5, seed: 1.7 } }), bronze);
  torso.scale.set(1.0, 1, 0.68);
  g.add(torso);

  // pectorals and abdomen suggestion
  for (const side of [-1, 1]) {
    const pec = mesh(new THREE.SphereGeometry(0.042, 16, 12), bronze);
    pec.position.set(side * 0.04, 0.345, 0.052);
    pec.scale.set(1.1, 0.7, 0.4);
    g.add(pec);
  }
  for (let i = 0; i < 3; i += 1) {
    const ab = mesh(new THREE.SphereGeometry(0.026, 12, 10), bronze);
    ab.position.set(0, 0.185 + i * 0.05, 0.062);
    ab.scale.set(1.25, 0.55, 0.35);
    g.add(ab);
  }

  // hips + loincloth
  const hips = mesh(new THREE.SphereGeometry(0.095, 20, 14), bronze);
  hips.position.set(0, -0.01, 0);
  hips.scale.set(1.0, 0.75, 0.72);
  g.add(hips);
  const cloth = mesh(lathe([
    [0.099, 0.055], [0.104, 0.0], [0.101, -0.07], [0.092, -0.13], [0.08, -0.17], [0.07, -0.2],
  ], 40, { phiStart: -1.5, phiLength: 3.0, drape: { amp: 0.03, freq: 5, seed: 2.4 } }), bronze);
  cloth.scale.set(1.0, 1, 0.78);
  g.add(cloth);

  // legs: thighs, knees, shins, feet together
  for (const side of [-1, 1]) {
    g.add(limb([side * 0.05, -0.06, 0.0], [side * 0.048, -0.3, 0.01], 0.05, 0.038, bronze));
    g.add(limb([side * 0.048, -0.3, 0.01], [side * 0.035, -0.53, 0.02], 0.038, 0.026, bronze));
    const foot = mesh(new THREE.BoxGeometry(0.05, 0.035, 0.12), bronze);
    foot.position.set(side * 0.035, -0.545, 0.045);
    foot.rotation.x = 0.2;
    g.add(foot);
  }

  // arms raised along the crossbeam
  for (const side of [-1, 1]) {
    g.add(limb([side * 0.085, 0.40, 0.0], [side * 0.3, 0.47, 0.01], 0.042, 0.032, bronze));
    g.add(limb([side * 0.3, 0.47, 0.01], [side * 0.47, 0.5, 0.02], 0.032, 0.026, bronze));
    const hand = mesh(new THREE.SphereGeometry(0.032, 12, 10), bronze);
    hand.position.set(side * 0.5, 0.505, 0.025);
    hand.scale.set(1.15, 0.75, 0.6);
    g.add(hand);
    for (let f = 0; f < 3; f += 1) {
      const finger = mesh(new THREE.CapsuleGeometry(0.006, 0.03, 3, 6), bronze);
      finger.position.set(side * (0.525 + f * 0.004), 0.512 + f * 0.006, 0.03);
      finger.rotation.z = Math.PI / 2 + side * 0.1;
      g.add(finger);
    }
  }

  // head bowed, crowned with thorns
  const neck = mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.06, 12), bronze);
  neck.position.set(0, 0.47, 0.005);
  g.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 0.53, 0.02);
  head.rotation.x = 0.34;
  const skull = mesh(new THREE.SphereGeometry(0.062, 22, 16), bronze);
  skull.scale.set(0.9, 1.06, 0.96);
  head.add(skull);
  const face = mesh(new THREE.SphereGeometry(0.05, 18, 12), bronze);
  face.position.set(0, -0.012, 0.028);
  face.scale.set(0.9, 0.85, 0.55);
  head.add(face);
  const nose = mesh(new THREE.ConeGeometry(0.011, 0.036, 8), bronze);
  nose.position.set(0, -0.012, 0.058);
  nose.rotation.x = Math.PI / 2;
  head.add(nose);
  const beard = mesh(new THREE.SphereGeometry(0.038, 16, 12), bronze);
  beard.position.set(0, -0.045, 0.028);
  beard.scale.set(0.9, 0.8, 0.8);
  head.add(beard);
  const thorn = mesh(new THREE.TorusGeometry(0.056, 0.008, 6, 26), bronze);
  thorn.position.set(0, 0.036, -0.004);
  thorn.rotation.x = Math.PI / 2 - 0.12;
  head.add(thorn);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU;
    const spike = mesh(new THREE.ConeGeometry(0.006, 0.024, 5), bronze);
    spike.position.set(Math.cos(a) * 0.058, 0.046, Math.sin(a) * 0.058);
    spike.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    head.add(spike);
  }
  g.add(head);

  g.scale.setScalar(s);
  return g;
}

export { statueMaterials };
