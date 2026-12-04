import THREE from './three-loader.js?v=261205003836';

/* ------------------------------------------------------------------ *
 *  작은 성당 — 담장 너머의 밤 풍경
 *  A 360° ring of wooded hills and distant ridges, a dense forest belt
 *  right behind the boundary wall, and a deeper night sky (moon, halo,
 *  stars, milky way, far-off village lights). Everything sits outside the
 *  walkable yard, so the yard itself is untouched.
 * ------------------------------------------------------------------ */

const TAU = Math.PI * 2;

/* --------------------------------- noise --------------------------------- */

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Periodic 1D value noise over an angle (0..2π), smooth and endless. */
function ridgeNoise(seed, cells) {
  const rand = mulberry(seed);
  const grid = new Float32Array(cells);
  for (let i = 0; i < cells; i += 1) grid[i] = rand();
  return (a) => {
    const t = (((a / TAU) % 1) + 1) % 1 * cells;
    const i0 = Math.floor(t);
    const f = t - i0;
    const s = f * f * (3 - 2 * f);
    const v0 = grid[i0 % cells];
    const v1 = grid[(i0 + 1) % cells];
    return v0 * (1 - s) + v1 * s;
  };
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Distance from a point to the outside of an axis-aligned rectangle. */
function outRect(x, z, r) {
  const dx = Math.max(r.x0 - x, 0, x - r.x1);
  const dz = Math.max(r.z0 - z, 0, z - r.z1);
  return Math.hypot(dx, dz);
}

/* ------------------------------- textures -------------------------------- */

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Equirect night sky: deep indigo zenith, pale hazy band at the horizon. */
function skyDomeTexture() {
  const W = 1024;
  const H = 512;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const stops = [
    [0.0, [4, 6, 14]],
    [0.10, [6, 9, 21]],
    [0.22, [9, 14, 30]],
    [0.32, [13, 20, 40]],
    [0.40, [22, 31, 54]],
    [0.45, [40, 52, 78]],
    [0.478, [66, 80, 110]],  // the pale band the ridges cut into
    [0.5, [78, 92, 124]],
    [0.508, [52, 64, 92]],
    [0.53, [28, 37, 57]],
    [0.62, [12, 17, 29]],
    [1.0, [6, 9, 16]],
  ];
  const sample = (t) => {
    for (let i = 1; i < stops.length; i += 1) {
      if (t <= stops[i][0]) {
        const [t0, c0] = stops[i - 1];
        const [t1, c1] = stops[i];
        const k = (t - t0) / (t1 - t0);
        return [
          c0[0] + (c1[0] - c0[0]) * k,
          c0[1] + (c1[1] - c0[1]) * k,
          c0[2] + (c1[2] - c0[2]) * k,
        ];
      }
    }
    return stops[stops.length - 1][1];
  };
  const rand = mulberry(4131);
  for (let y = 0; y < H; y += 1) {
    const t = y / (H - 1);
    // the sphere's v runs opposite to the canvas rows, so sample inverted:
    // the pale band must end up on the horizon, not at the zenith
    const base = sample(1 - t);
    // a little vertical cloud banding so the gradient never looks like a ramp
    const band = Math.sin(t * 42) * 1.4 + Math.sin(t * 17 + 1.2) * 2.1;
    for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 4;
      const dither = (rand() - 0.5) * 2.2;
      img.data[i] = Math.max(0, base[0] + band + dither);
      img.data[i + 1] = Math.max(0, base[1] + band + dither);
      img.data[i + 2] = Math.max(0, base[2] + band * 1.2 + dither);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // faint high cloud streaks catching the moonlight
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i += 1) {
    const x = rand() * W;
    const y = H * (0.18 + rand() * 0.26);
    const rx = 90 + rand() * 220;
    const ry = 4 + rand() * 12;
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, 'rgba(120,140,180,0.075)');
    g.addColorStop(1, 'rgba(90,110,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.22, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** Tight star with a small cross-free bloom. */
function starSprite() {
  const S = 64;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.14, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.28, 'rgba(230,240,255,0.38)');
  g.addColorStop(0.55, 'rgba(190,215,255,0.10)');
  g.addColorStop(1, 'rgba(180,210,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return c;
}

/** The moon disc: warm ivory with the faintest maria, soft limb. */
function moonSprite() {
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rand = mulberry(77);
  const R = S * 0.5;
  const g = ctx.createRadialGradient(R, R, R * 0.1, R, R, R);
  g.addColorStop(0, 'rgba(255,255,250,1)');
  g.addColorStop(0.78, 'rgba(255,252,240,1)');
  g.addColorStop(0.92, 'rgba(252,244,224,0.95)');
  g.addColorStop(0.97, 'rgba(245,236,212,0.4)');
  g.addColorStop(1, 'rgba(240,230,202,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(R, R, R, 0, TAU);
  ctx.fill();
  // maria — very soft, only a hint of texture at night
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 18; i += 1) {
    const a = rand() * TAU;
    const rr = rand() * R * 0.6;
    const x = R + Math.cos(a) * rr;
    const y = R + Math.sin(a) * rr;
    const rad = R * (0.07 + rand() * 0.18);
    const mg = ctx.createRadialGradient(x, y, 1, x, y, rad);
    mg.addColorStop(0, 'rgba(236,232,222,0.3)');
    mg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

function spriteTexture(cnv, { srgb = true, clamp = true } = {}) {
  const tex = new THREE.CanvasTexture(cnv);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (clamp) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.anisotropy = 4;
  return tex;
}

/* --------------------------------- parts --------------------------------- */

/** Bake a few small meshes into one vertex-coloured geometry (one draw call). */
function mergeParts(parts) {
  let total = 0;
  const prepped = parts.map(({ geo, matrix, color }) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    total += g.attributes.position.count;
    return { g, color: new THREE.Color(color) };
  });
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const col = new Float32Array(total * 3);
  let o = 0;
  for (const { g, color } of prepped) {
    const p = g.attributes.position;
    pos.set(p.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    for (let i = 0; i < p.count; i += 1) {
      col[(o + i) * 3] = color.r;
      col[(o + i) * 3 + 1] = color.g;
      col[(o + i) * 3 + 2] = color.b;
    }
    o += p.count;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

const TREE_GEO = {};

function coniferGeometry() {
  if (TREE_GEO.conifer) return TREE_GEO.conifer;
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.11, 0.2, 2.6, 5, 1);
  parts.push({ geo: trunk, matrix: new THREE.Matrix4().makeTranslation(0, 1.3, 0), color: 0x241d17 });
  const tiers = [
    [1.05, 2.0, 1.35],
    [0.92, 1.9, 2.5],
    [0.76, 1.8, 3.55],
    [0.58, 1.6, 4.5],
    [0.36, 1.3, 5.35],
  ];
  tiers.forEach(([r, h, y], i) => {
    const cone = new THREE.ConeGeometry(r, h, 6, 1, true);
    parts.push({
      geo: cone,
      matrix: new THREE.Matrix4().makeTranslation(0, y + h / 2, 0),
      color: [0x22362a, 0x293f30, 0x1e3126, 0x2e4635, 0x263b2d][i],
    });
  });
  TREE_GEO.conifer = mergeParts(parts);
  return TREE_GEO.conifer;
}

function broadleafGeometry(detail = 0) {
  const key = `broad${detail}`;
  if (TREE_GEO[key]) return TREE_GEO[key];
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.1, 0.19, 2.1, 5, 1);
  parts.push({ geo: trunk, matrix: new THREE.Matrix4().makeTranslation(0, 1.05, 0), color: 0x2a211a });
  const blobs = detail
    ? [[0, 2.95, 0, 1.5], [-0.95, 2.35, 0.35, 1.15], [0.9, 2.5, -0.4, 1.05], [0.1, 3.65, 0.2, 0.95], [-0.35, 2.05, -0.8, 0.8]]
    : [[0, 2.9, 0, 1.55], [0.95, 2.4, 0.35, 1.05], [-0.8, 2.55, -0.3, 0.95]];
  const tones = detail
    ? [0x263c2d, 0x2c4634, 0x203427, 0x314b38, 0x23382a]
    : [0x263c2d, 0x2c4634, 0x203427];
  blobs.forEach(([x, y, z, r], i) => {
    const geo = new THREE.IcosahedronGeometry(r, detail);
    const m = new THREE.Matrix4().makeTranslation(x, y, z);
    m.multiply(new THREE.Matrix4().makeRotationY(i * 1.7));
    m.multiply(new THREE.Matrix4().makeScale(1, 0.86, 1));
    parts.push({ geo, matrix: m, color: tones[i % tones.length] });
  });
  TREE_GEO[key] = mergeParts(parts);
  return TREE_GEO[key];
}

/* --------------------------------- sky ----------------------------------- */

function buildSky(b, T, opts) {
  const { moonAz = 34, moonEl = 26, moonDist = 168 } = opts;
  const group = new THREE.Group();
  group.name = 'night-sky';
  b.group.add(group);

  // dome — vertical gradient with a pale band at the horizon
  const domeTex = spriteTexture(skyDomeTexture(), { clamp: false });
  domeTex.wrapS = THREE.RepeatWrapping;
  domeTex.wrapT = THREE.ClampToEdgeWrapping;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(200, 40, 24),
    new THREE.MeshBasicMaterial({
      map: domeTex, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  group.add(dome);

  // stars — 네 층: 큰 별·보통 별·잔별에, 눈에 띄는 밝은 별 몇 개
  const rand = mulberry(20261130);
  const starTex = spriteTexture(starSprite());
  const layers = [
    { count: 60, size: 2.5, color: 0xfff8ea, opacity: 0.98, el: [0.08, 1.4] },
    { count: 520, size: 1.35, color: 0xfff6e8, opacity: 0.97, el: [0.03, 1.35] },
    { count: 1300, size: 0.72, color: 0xdce8ff, opacity: 0.8, el: [0.02, 1.4] },
    { count: 1900, size: 0.42, color: 0xbcd0f5, opacity: 0.5, el: [0.02, 1.45] },
  ];
  const starMats = [];
  layers.forEach((layer, li) => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(layer.count * 3);
    for (let i = 0; i < layer.count; i += 1) {
      const a = rand() * TAU;
      const el = layer.el[0] + Math.pow(rand(), 0.85) * (layer.el[1] - layer.el[0]);
      const r = 176 + rand() * 10;
      pos[i * 3] = Math.cos(a) * Math.cos(el) * r;
      pos[i * 3 + 1] = Math.sin(el) * r;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: layer.size, map: starTex, color: layer.color, transparent: true,
      opacity: layer.opacity, blending: THREE.AdditiveBlending, depthWrite: false,
      sizeAttenuation: true, fog: false,
    });
    starMats.push({ mat, base: layer.opacity, phase: li * 1.9 });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = -9;
    group.add(pts);
  });

  // milky way — a faint band of dust along one great circle, with a soft glow
  {
    const normal = new THREE.Vector3(0.55, 0.72, -0.42).normalize();
    const u = new THREE.Vector3(0, 1, 0).cross(normal).normalize();
    const v = normal.clone().cross(u).normalize();
    const count = 2600;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const a = rand() * TAU;
      const spread = (rand() + rand() + rand() - 1.5) * 0.12;
      const dir = u.clone().multiplyScalar(Math.cos(a))
        .add(v.clone().multiplyScalar(Math.sin(a)))
        .add(normal.clone().multiplyScalar(spread))
        .normalize();
      const r = 178 + rand() * 6;
      pos[i * 3] = dir.x * r;
      pos[i * 3 + 1] = Math.abs(dir.y) * r * (dir.y < 0 ? 0.2 : 1);
      pos[i * 3 + 2] = dir.z * r;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.78, map: starTex, color: 0xcfdcf5, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = -9;
    group.add(pts);

    // 은하수 결을 따라 흐리는 빛 — 작은 별들이 겹쳐 한 줄기 안개처럼 보인다
    const hazeCount = 900;
    const hazeGeo = new THREE.BufferGeometry();
    const hazePos = new Float32Array(hazeCount * 3);
    for (let i = 0; i < hazeCount; i += 1) {
      const a = rand() * TAU;
      const spread = (rand() + rand() + rand() - 1.5) * 0.075;
      const dir = u.clone().multiplyScalar(Math.cos(a))
        .add(v.clone().multiplyScalar(Math.sin(a)))
        .add(normal.clone().multiplyScalar(spread))
        .normalize();
      const r = 176 + rand() * 4;
      hazePos[i * 3] = dir.x * r;
      hazePos[i * 3 + 1] = Math.abs(dir.y) * r * (dir.y < 0 ? 0.2 : 1);
      hazePos[i * 3 + 2] = dir.z * r;
    }
    hazeGeo.setAttribute('position', new THREE.BufferAttribute(hazePos, 3));
    const hazeMat = new THREE.PointsMaterial({
      size: 7.5, map: starTex, color: 0x9db4e0, transparent: true, opacity: 0.075,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false,
    });
    const haze = new THREE.Points(hazeGeo, hazeMat);
    haze.frustumCulled = false;
    haze.renderOrder = -9;
    group.add(haze);
  }

  // the moon and its halo
  const az = (moonAz * Math.PI) / 180;
  const el = (moonEl * Math.PI) / 180;
  const moonPos = new THREE.Vector3(
    Math.sin(az) * Math.cos(el) * moonDist,
    Math.sin(el) * moonDist,
    Math.cos(az) * Math.cos(el) * moonDist,
  );
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.halo, color: 0xffe6bc, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0.62, fog: false,
  }));
  halo.position.copy(moonPos);
  halo.scale.setScalar(moonDist * 0.3);
  halo.renderOrder = -8;
  group.add(halo);

  const wideHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.halo, color: 0x9fb6e0, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0.22, fog: false,
  }));
  wideHalo.position.copy(moonPos);
  wideHalo.scale.setScalar(moonDist * 0.78);
  wideHalo.renderOrder = -8;
  group.add(wideHalo);

  const disc = new THREE.Sprite(new THREE.SpriteMaterial({
    map: spriteTexture(moonSprite()), color: 0xffffff, transparent: true,
    blending: THREE.NormalBlending, depthWrite: false, fog: false, toneMapped: false,
  }));
  disc.position.copy(moonPos);
  disc.scale.setScalar(moonDist * 0.055);
  disc.renderOrder = -7;
  group.add(disc);

  const bloom = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.halo, color: 0xfff0cf, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0.5, fog: false,
  }));
  bloom.position.copy(moonPos);
  bloom.scale.setScalar(moonDist * 0.16);
  bloom.renderOrder = -7;
  group.add(bloom);

  // 옅은 밤안개 — a pale band of air hugging the skyline, which is what makes
  // the ridges sit behind one another instead of stacking flat
  const mistCanvas = canvas(8, 128);
  const mctx = mistCanvas.getContext('2d');
  const mgr = mctx.createLinearGradient(0, 0, 0, 128);
  mgr.addColorStop(0, 'rgba(150,170,205,0)');
  mgr.addColorStop(0.55, 'rgba(150,170,205,0.16)');
  mgr.addColorStop(0.86, 'rgba(160,178,210,0.42)');
  mgr.addColorStop(1, 'rgba(160,178,210,0.05)');
  mctx.fillStyle = mgr;
  mctx.fillRect(0, 0, 8, 128);
  const mist = new THREE.Mesh(
    new THREE.CylinderGeometry(128, 128, 20, 64, 1, true),
    new THREE.MeshBasicMaterial({
      map: spriteTexture(mistCanvas, { clamp: false }), side: THREE.BackSide,
      transparent: true, opacity: 0.75, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  mist.position.y = 6.5;
  mist.renderOrder = -6;
  mist.frustumCulled = false;
  group.add(mist);

  // 가까운 숲과 먼 산 사이에 한 겹 더 — 능선이 겹겹이 물러나 보인다
  const nearMist = new THREE.Mesh(
    new THREE.CylinderGeometry(64, 64, 10, 56, 1, true),
    new THREE.MeshBasicMaterial({
      map: spriteTexture(mistCanvas, { clamp: false }), side: THREE.BackSide,
      transparent: true, opacity: 0.34, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending, color: 0xbfd0e8,
    }),
  );
  nearMist.position.y = 3.4;
  nearMist.renderOrder = -6;
  nearMist.frustumCulled = false;
  group.add(nearMist);

  b.anim.push((t) => {
    starMats.forEach(({ mat, base, phase }) => {
      mat.opacity = base * (0.82 + 0.12 * Math.sin(t * 0.7 + phase) + 0.06 * Math.sin(t * 2.3 + phase * 1.7));
    });
    halo.material.opacity = 0.58 + 0.05 * Math.sin(t * 0.42);
  });
  return moonPos.clone().normalize();
}

/* -------------------------------- terrain -------------------------------- */

/** Mottled canopy texture: the distant hills read as wooded, not smooth. */
function canopyTexture() {
  const S = 256;
  const c = canvas(S, S);
  const ctx = theCtx(c);
  const rand = mulberry(881);
  ctx.fillStyle = '#e6e6e6';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i += 1) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 7 + rand() * 20;
    const v = 128 + rand() * 128;
    ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function theCtx(c) { return c.getContext('2d'); }

function buildRidges(b, opts) {
  const { seed = 7, lawn, inner = 30, segments = 240 } = opts;
  const notchAz = ((opts.notchAz || 0) * Math.PI) / 180;
  const n1 = ridgeNoise(seed, 7);
  const n2 = ridgeNoise(seed + 11, 7);
  const n3 = ridgeNoise(seed + 23, 11);
  const n4 = ridgeNoise(seed + 37, 23);
  const n5 = ridgeNoise(seed + 53, 31);
  const n6 = ridgeNoise(seed + 71, 61);

  // clearRect: 건물·문이 지나는 자리에는 산·숲을 세우지 않는다(여러 구역 가능)
  const clears = (Array.isArray(opts.clearRect) ? opts.clearRect : (opts.clearRect ? [opts.clearRect] : []))
    .concat([{ x0: -12.6, x1: 12.6, z0: -30, z1: -6.0 }]);

  const band = (r, c, w) => Math.exp(-(((r - c) / w) ** 2));

  function heightAt(x, z) {
    const r = Math.hypot(x, z);
    const a = Math.atan2(x, z);
    // outside the mown lawn the ground lifts a little, then drops away into a
    // wooded valley before the ridges climb again
    const lift = smoothstep(inner, inner + 4, r) * 0.5;
    let h = -0.4 + lift;
    let valley = 7.0 * band(r, 54, 22) * (0.5 + 0.75 * n1(a));
    // the range opens toward the notch azimuth: the valley the village sits in
    // and the col the moon comes up through
    let d = a - notchAz;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    const notch = 1 - 0.62 * Math.exp(-((d / 0.12) ** 2));
    // crumpled slopes: noise that shifts with radius, so the range is not a
    // smooth ring but a real ridgeline with spurs and saddles. The noise is
    // faded out near the yard, otherwise a random bump pokes up through the
    // lawn and reads as a black hill in the middle of the garden.
    const far = smoothstep(inner + 1, inner + 12, r);
    const rough = (5.2 * (n4(a + r * 0.012) - 0.5) + 2.6 * (n5(a - r * 0.018) - 0.5)) * far;
    const peak = 9 * band(r, 118, 46) * Math.pow(Math.max(0, n5(a) - 0.4) * 1.8, 1.8);
    // fine teeth along the crest, the way a near ridge keeps breaking into spurs
    const teeth = 7.2 * band(r, 124, 62) * (n6(a) - 0.34);
    let ridge = (16 * band(r, 88, 26) * (0.42 + 1.0 * n3(a))
      + 32 * band(r, 144, 46) * (0.38 + 0.95 * n2(a))
      + peak + teeth + rough
      + 1.6 * (band(r, 54, 22) + band(r, 88, 26)) * (n4(a) - 0.5)) * notch;
    // keep the chapel and the grotto clear of hills
    let clear = 0;
    for (const rect of clears) clear = Math.max(clear, smoothstep(0, 5, outRect(x, z, rect)));
    valley *= clear;
    ridge *= clear;
    return h - valley + ridge;
  }

  const rings = [inner - 2, inner + 1, inner + 4, 36, 40, 45, 50, 56, 63, 70, 78, 86, 96, 108, 122, 140, 160, 180];
  const verts = rings.length * segments;
  const pos = new Float32Array((verts + 1) * 3);
  const col = new Float32Array((verts + 1) * 3);
  const uvs = new Float32Array((verts + 1) * 2);
  const idx = [];
  const rand = mulberry(seed + 99);
  const cLow = new THREE.Color(0x1b2834);
  const cMid = new THREE.Color(0x223046);
  const cHigh = new THREE.Color(0x30405a);
  const cFar = new THREE.Color(0x3c4e6c);
  const tmp = new THREE.Color();

  // centre vertex (under the yard, hidden)
  pos[0] = 0; pos[1] = -0.45; pos[2] = 0;
  uvs[0] = 0; uvs[1] = 0;
  tmp.copy(cLow).multiplyScalar(0.7);
  col[0] = tmp.r; col[1] = tmp.g; col[2] = tmp.b;

  let v = 1;
  for (let ri = 0; ri < rings.length; ri += 1) {
    const r = rings[ri];
    for (let si = 0; si < segments; si += 1) {
      const a = (si / segments) * TAU;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      const y = heightAt(x, z);
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
      uvs[v * 2] = (si / segments) * 14;
      uvs[v * 2 + 1] = r / 26;
      const t = Math.max(0, Math.min(1, (y + 6) / 34));
      tmp.copy(cLow).lerp(cMid, smoothstep(0, 0.16, t));
      tmp.lerp(cHigh, smoothstep(0.1, 0.42, t));
      tmp.lerp(cFar, smoothstep(0.38, 0.9, t) * 0.75);
      const grain = 0.94 + rand() * 0.12;
      col[v * 3] = tmp.r * grain;
      col[v * 3 + 1] = tmp.g * grain;
      col[v * 3 + 2] = tmp.b * grain;
      v += 1;
    }
  }
  for (let si = 0; si < segments; si += 1) {
    const s0 = 1 + si;
    const s1 = 1 + ((si + 1) % segments);
    idx.push(0, s0, s1);
  }
  for (let ri = 0; ri < rings.length - 1; ri += 1) {
    const a0 = 1 + ri * segments;
    const a1 = 1 + (ri + 1) * segments;
    for (let si = 0; si < segments; si += 1) {
      const s1 = (si + 1) % segments;
      idx.push(a0 + si, a1 + si, a1 + s1);
      idx.push(a0 + si, a1 + s1, a0 + s1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, v * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, v * 3), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs.subarray(0, v * 2), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, metalness: 0, flatShading: false,
    map: canopyTexture(), emissive: 0x0b1526, emissiveIntensity: 0.45,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'far-ridges';
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  b.group.add(mesh);

  return heightAt;
}

/* --------------------------------- forest -------------------------------- */

function buildForest(b, heightAt, opts) {
  const { lawn, seed = 3, density = 1, maxR = 108, corridor = true } = opts;
  const rand = mulberry(seed);
  const near = [];   // detailed broadleaf
  const far = [];    // cheap broadleaf
  const pines = [];
  const wallX = 13.4;
  const wallZ0 = -6.5;
  const wallZ1 = 18.8;
  const clears = (Array.isArray(opts.clearRect) ? opts.clearRect : (opts.clearRect ? [opts.clearRect] : []))
    .concat([{ x0: -12.4, x1: 12.4, z0: -30.5, z1: -6.0 }]);

  const inside = (x, z, r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

  // Trees close to the wall stay low so the sky, the moon and the ridges
  // beyond them still read; the tall stands live in the valley.
  // 담장 바로 밖은 덤불, 조금 멀리서부터 키 큰 나무 — 낮은 담장 너머로
  // 나무 밑동이 보여야 덩어리가 떠 있는 것처럼 보이지 않는다.
  const treeHeight = (r) => {
    if (r < 22) return 2.6 + rand() * 2.0;
    if (r < 36) return 4.8 + rand() * 3.2;
    if (r < 80) return 5.4 + rand() * 4.5;
    return 4.4 + rand() * 3.0;
  };

  // Stands of trees, not an even scatter: groves with gaps between them read
  // as woods at night, single spaced trees read as lollipops.
  const clusters = Math.round(124 * density);
  const okSpot = (x, z) => {
    if (Math.abs(x) < wallX && z > wallZ0 && z < wallZ1) return false;
    for (const rect of clears) if (inside(x, z, rect)) return false;
    if (corridor && z > 21 && Math.abs(x) < 2.3) return false;
    return true;
  };
  for (let c = 0; c < clusters; c += 1) {
    const nearBelt = rand() < 0.46;
    const a = rand() * TAU;
    const r = nearBelt
      ? 15.0 + Math.pow(rand(), 0.85) * 17
      : 30 + Math.pow(rand(), 0.8) * (maxR - 30);
    const cx = Math.sin(a) * r;
    const cz = Math.cos(a) * r;
    if (!okSpot(cx, cz)) continue;
    const spread = 2.2 + rand() * 4.4;
    const groveTint = rand();
    const n = 4 + Math.floor(rand() * 9);
    for (let i = 0; i < n; i += 1) {
      const ga = rand() * TAU;
      const gr = Math.pow(rand(), 0.7) * spread;
      const x = cx + Math.sin(ga) * gr;
      const z = cz + Math.cos(ga) * gr;
      if (!okSpot(x, z)) continue;
      const tr = Math.hypot(x, z);
      if (tr < 14.8) continue;
      const y = inside(x, z, lawn) ? 0 : heightAt(x, z);
      if (y < -9) continue;
      const tall = treeHeight(tr) * (0.82 + rand() * 0.4);
      const item = {
        x, y: y - 0.12, z, ry: rand() * TAU, s: tall / 6.6,
        tint: Math.min(0.999, Math.max(0, groveTint + (rand() - 0.5) * 0.35)),
      };
      if (rand() < 0.26) pines.push(item);
      else if (tr < 34) near.push(item);
      else far.push(item);
    }
  }

  // a few bushes right at the fence, so the edge of the lawn is not a hard line
  const bushes = [];
  for (let i = 0; i < 680; i += 1) {
    const a = rand() * TAU;
    // 담장 곁 덤불과, 그 너머 풀밭에 흩어진 관목 — 담 밖 잔디가 빈 띠로 보이지 않게
    const r = rand() < 0.58 ? 13.9 + rand() * 4.6 : 18 + rand() * 16;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (Math.abs(x) < wallX && z > wallZ0 && z < wallZ1) continue;
    if (clears.some((rect) => inside(x, z, rect))) continue;
    bushes.push({ x, y: inside(x, z, lawn) ? 0 : heightAt(x, z), z, s: 0.6 + rand() * 1.05, ry: rand() * TAU });
  }

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, metalness: 0, flatShading: true,
    emissive: 0x070f0c, emissiveIntensity: 1,
  });
  const make = (geo, items, tints) => {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(0, 0, 0, 'YXZ');
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const color = new THREE.Color();
    items.forEach((it, i) => {
      e.set(0, it.ry, 0);
      q.setFromEuler(e);
      p.set(it.x, it.y, it.z);
      sc.set(it.s * (0.9 + (it.tint % 0.2)), it.s, it.s * (0.9 + (it.tint % 0.2)));
      m.compose(p, q, sc);
      mesh.setMatrixAt(i, m);
      const tint = tints[Math.floor(it.tint * tints.length) % tints.length];
      color.setHex(tint);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.name = 'forest';
    b.group.add(mesh);
  };

  make(coniferGeometry(), pines, [0xffffff, 0xc6d4c2, 0xa8bcaa, 0xdae4d2]);
  make(broadleafGeometry(1), near, [0xffffff, 0xd0dcc0, 0xb2c4a8]);
  make(broadleafGeometry(0), far, [0xffffff, 0xbac8b4, 0x9aae96]);

  // low scrub at the fence line
  if (bushes.length) {
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const bm = new THREE.MeshStandardMaterial({ color: 0x1e2f23, roughness: 1, flatShading: true });
    const mesh = new THREE.InstancedMesh(geo, bm, bushes.length);
    const m = new THREE.Matrix4();
    bushes.forEach((it, i) => {
      m.makeRotationY(it.ry);
      m.scale(new THREE.Vector3(it.s, it.s * 0.62, it.s));
      m.setPosition(it.x, it.y + it.s * 0.5, it.z);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    b.group.add(mesh);
  }
}

/* ------------------------- canopy on the far slopes ---------------------- */

function buildCanopyClumps(b, heightAt, opts) {
  const { seed = 9, count = 620 } = opts;
  const clears = (Array.isArray(opts.clearRect) ? opts.clearRect : (opts.clearRect ? [opts.clearRect] : []))
    .concat([{ x0: -12.6, x1: 12.6, z0: -30, z1: -6.0 }]);
  const rand = mulberry(seed + 5);
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: false, color: 0xffffff, roughness: 1, metalness: 0, flatShading: true,
    emissive: 0x08110d, emissiveIntensity: 1,
  });
  const items = [];
  for (let i = 0; i < count; i += 1) {
    const a = rand() * TAU;
    // 산기슭부터 능선까지 나무 덩이를 올려, 민둥산이 아니라 숲으로 보이게
    const r = 40 + Math.pow(rand(), 0.62) * 118;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (clears.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) continue;
    const y = heightAt(x, z);
    if (y < -7) continue;
    items.push({ x, y: y + 0.4, z, s: 2.0 + rand() * 4.0, ry: rand() * TAU, tint: rand() });
  }
  if (!items.length) return;
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const tones = [0x1c2b22, 0x21332a, 0x182620, 0x25382d, 0x1e2f2b];
  const color = new THREE.Color();
  items.forEach((it, i) => {
    e.set(0, it.ry, 0);
    q.setFromEuler(e);
    p.set(it.x, it.y, it.z);
    sc.set(it.s * 1.3, it.s * 0.82, it.s * 1.2);
    m.compose(p, q, sc);
    mesh.setMatrixAt(i, m);
    color.setHex(tones[Math.floor(it.tint * tones.length) % tones.length]);
    mesh.setColorAt(i, color);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  b.group.add(mesh);
}

/* ------------------------------ hill hamlet ------------------------------ */

/**
 * 언덕 너머 작은 마을 — 지붕 실루엵과 켜진 창 하나하나. 멀리서는 점으로,
 * 가까이서는 작은 집으로 보여 밤 풍경이 사람 사는 곳처럼 느껴진다.
 */
function buildHamlet(b, heightAt, { az = 0.35, r0 = 48, seed = 5 } = {}) {
  const rand = mulberry(seed);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x6c6152, roughness: 1 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b3733, roughness: 1 });
  const litMat = new THREE.MeshBasicMaterial({ color: 0xffcf94, toneMapped: false });
  const group = new THREE.Group();
  b.group.add(group);
  let houses = 0;
  for (let i = 0; i < 26 && houses < 13; i += 1) {
    const a = az + (rand() - 0.5) * 0.22;
    const r = r0 + (rand() - 0.5) * 22;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const y = heightAt(x, z);
    if (y < -5) continue;
    houses += 1;
    const w = 2.6 + rand() * 2.4;
    const h = 1.9 + rand() * 1.3;
    const d = 2.4 + rand() * 2.0;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(-x, -z) + (rand() - 0.5) * 0.5;
    group.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = h / 2;
    g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.8, 4), roofMat);
    roof.position.y = h + h * 0.4;
    roof.rotation.y = Math.PI / 4;
    g.add(roof);
    // 마주 보는 쪽 창 두 개 — 따뜻한 등불
    for (const sx of [-w * 0.26, w * 0.26]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.62), litMat);
      win.position.set(sx, h * 0.58, d / 2 + 0.03);
      g.add(win);
    }
    const hallo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: b.T.glow, color: 0xffb877, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, opacity: 0.35, fog: true,
    }));
    hallo.position.set(x, y + h * 0.8, z);
    hallo.scale.setScalar(7);
    group.add(hallo);
  }
  return houses;
}

/** 수평선에 따뜻한 기운 — 차가운 밤하늘 아래로 집집이 켜 둔 빛이 번진다. */
function buildHorizonWarmth(b) {
  const c = canvas(8, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,170,90,0)');
  g.addColorStop(0.72, 'rgba(255,168,96,0.05)');
  g.addColorStop(0.9, 'rgba(255,176,104,0.26)');
  g.addColorStop(1, 'rgba(255,186,120,0.04)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 128);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(150, 150, 24, 64, 1, true),
    new THREE.MeshBasicMaterial({
      map: spriteTexture(c, { clamp: false }), side: THREE.BackSide, transparent: true,
      opacity: 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    }),
  );
  mesh.position.y = 4.0;
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  b.group.add(mesh);
}

/* ---------------------------- village lights ----------------------------- */

function buildVillageLights(b, heightAt, opts) {
  const { seed = 21, count = 432 } = opts;
  const rand = mulberry(seed);
  const pos = [];
  const colors = [];
  const clusters = 19;
  const notchA = 0;
  for (let c = 0; c < clusters; c += 1) {
    const a0 = c === 0 ? notchA + (rand() - 0.5) * 0.06 : (c / clusters) * TAU + rand() * 0.5;
    const r0 = c === 0 ? 42 + rand() * 10 : 46 + rand() * 34;
    const n = Math.round(count / clusters);
    for (let i = 0; i < n; i += 1) {
      const a = a0 + (rand() - 0.5) * 0.16;
      const r = r0 + (rand() - 0.5) * 14;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      const y = heightAt(x, z) + 0.7 + rand() * 2.1;
      pos.push(x, y, z);
      // 집집이 다른 색온도 — 따뜻한 등불과 조금 찬 불빛이 섞인다
      const warm = rand();
      colors.push(warm < 0.7 ? 1.0 : 0.72, warm < 0.7 ? 0.72 : 0.82, warm < 0.7 ? 0.42 : 1.0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  const mat = new THREE.PointsMaterial({
    size: 3.6, map: b.T.glow, vertexColors: true, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  b.group.add(pts);

  // a soft amber bloom over each cluster
  for (let c = 0; c < clusters; c += 1) {
    const a0 = (c / clusters) * TAU + 0.21;
    const r0 = c === 0 ? 44 : 46 + ((c * 7) % 26);
    const x = Math.sin(a0) * r0;
    const z = Math.cos(a0) * r0;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: b.T.halo, color: 0xffa45c, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, opacity: 0.24, fog: true,
    }));
    sprite.position.set(x, heightAt(x, z) + 3.0, z);
    sprite.scale.setScalar(34);
    b.group.add(sprite);
  }

  b.anim.push((t) => {
    mat.opacity = 0.84 + 0.1 * Math.sin(t * 0.9) + 0.04 * Math.sin(t * 3.1);
  });
}

/* ------------------------------ meadow glow ------------------------------ */

/** 담장 너머 풀밭·숲 가장자리에 도는 반딧불과 등불 — 밤이 살아 있게. */
function buildMeadowGlow(b, heightAt, opts) {
  const { seed = 31, count = 190 } = opts;
  const rand = mulberry(seed);
  const pos = new Float32Array(count * 3);
  const base = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const a = rand() * TAU;
    const r = 22 + Math.pow(rand(), 0.8) * 46;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const y = heightAt(x, z) + 0.5 + rand() * 2.6;
    base[i * 3] = x; base[i * 3 + 1] = y; base[i * 3 + 2] = z;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.75, map: b.T.glow, color: 0xffcf8e, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  b.group.add(pts);
  b.anim.push((t) => {
    const arr = pts.geometry.attributes.position.array;
    for (let i = 0; i < count; i += 1) {
      arr[i * 3] = base[i * 3] + Math.sin(t * 0.21 + i * 1.3) * 1.1;
      arr[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.37 + i * 0.7) * 0.5;
      arr[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.18 + i * 0.9) * 1.1;
    }
    pts.geometry.attributes.position.needsUpdate = true;
    mat.opacity = 0.45 + 0.14 * Math.sin(t * 0.8) + 0.06 * Math.sin(t * 2.6);
  });
}

/* ---------------------------------- api ---------------------------------- */

/**
 * Fill everything outside the walkable yard: sky dome with stars and moon,
 * a ring of wooded hills, the forest belt behind the wall, village lights.
 * Returns the moon direction (unit vector) so a room can aim its moonlight.
 */
export function buildSurroundings(b, {
  lawn,
  seed = 7,
  inner = 30,
  moonAz = 0,
  moonEl = 5,
  treeDensity = 1,
  corridor = true,
  clearRect = null,
} = {}) {
  // 담장 너머의 산·숲·하늘·달은 한 덩이('surroundings')로 묶는다. 문틈 너머 이웃
  // 방을 그릴 때(buildWorld의 renderThrough) 이 덩이만 잠깐 숨기면, 이웃 방의 하늘이
  // 문 위 하늘을 네모로 덧칠하지 않는다.
  const hostGroup = b.group;
  const root = new THREE.Group();
  root.name = 'surroundings';
  b.group = root;
  const opts = { lawn, seed, inner, notchAz: moonAz - 5, clearRect };
  const heightAt = buildRidges(b, opts);
  // find the lowest col of the skyline near the chosen side, and let the moon
  // rise through it — a moon above a ridge gap instead of behind a peak
  const crestAt = (deg) => {
    const azr = (deg * Math.PI) / 180;
    let crest = 0;
    for (let r = 70; r <= 190; r += 4) {
      const y = heightAt(Math.sin(azr) * r, Math.cos(azr) * r);
      crest = Math.max(crest, (Math.atan2(y, r) * 180) / Math.PI);
    }
    return crest;
  };
  const bestAz = moonAz;
  const crest = crestAt(bestAz);
  const moonElFinal = Math.min(Math.max(moonEl, crest + 2.2), 12.5);
  const moonDir = buildSky(b, b.T, { moonAz: bestAz, moonEl: moonElFinal });
  buildForest(b, heightAt, { ...opts, density: treeDensity, corridor });
  // 담장 너머 풀밭의 반딧불
  buildMeadowGlow(b, heightAt, { seed: seed + 5, count: Math.round(190 * treeDensity) });
  // 산비탈의 나무 덩이 — 민둥산 위에 낮게 깔리는 숲 실루엣
  buildCanopyClumps(b, heightAt, { seed, count: Math.round(700 * treeDensity) });
  buildVillageLights(b, heightAt, { seed: seed + 14 });
  // 달이 뜨는 골짜기 쪽 작은 마을 — 집과 켜진 창
  buildHamlet(b, heightAt, { az: (moonAz * Math.PI) / 180 + 0.34, r0: 48, seed: seed + 41 });
  buildHamlet(b, heightAt, { az: (moonAz * Math.PI) / 180 - 0.85, r0: 38, seed: seed + 57 });
  buildHorizonWarmth(b);
  b.group = hostGroup;
  hostGroup.add(root);
  return moonDir;
}
