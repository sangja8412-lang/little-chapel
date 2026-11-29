import THREE from './three-loader.js?v=261129211138';
import { repeat } from './textures.js?v=261129211138';

/* ------------------------------------------------------------------ *
 *  작은 성당 — Three.js scene construction
 *  Every room returns its walkable bounds, obstacles, seats, stations
 *  and its own lights / animation hooks.
 * ------------------------------------------------------------------ */

const TAU = Math.PI * 2;

export function createMaterials(T) {
  const cache = new Map();
  const get = (key, make) => {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  };
  const std = options => new THREE.MeshStandardMaterial(options);
  return {
    stoneUv: (scale = 0.33, tint = 0xffffff) => get(`stoneUv|${scale}|${tint}`, () => std({
      map: repeat(T.stone, scale, scale), bumpMap: repeat(T.stoneBump, scale, scale), bumpScale: 0.06, color: tint, roughness: 0.94,
    })),
    stone: (rx = 2, ry = 2, tint = 0xffffff, rough = 0.94) => get(`stone|${rx}|${ry}|${tint}|${rough}`, () => std({
      map: repeat(T.stone, rx, ry), bumpMap: repeat(T.stoneBump, rx, ry), bumpScale: 0.12, color: tint, roughness: rough, metalness: 0,
    })),
    stoneFloor: (rx = 6, ry = 6, tint = 0xd8cfbf) => get(`floor|${rx}|${ry}|${tint}`, () => std({
      map: repeat(T.cobble, rx, ry), bumpMap: repeat(T.stoneBump, rx, ry), bumpScale: 0.08, color: tint, roughness: 0.82,
    })),
    plaster: (rx = 3, ry = 2, tint = 0xe7dcc7) => get(`plaster|${rx}|${ry}|${tint}`, () => std({
      map: repeat(T.plaster, rx, ry), color: tint, roughness: 0.96,
    })),
    marble: (rx = 1, ry = 1, tint = 0xffffff) => get(`marble|${rx}|${ry}|${tint}`, () => std({
      map: repeat(T.marble, rx, ry), color: tint, roughness: 0.22, metalness: 0.04,
    })),
    marbleWhite: (rx = 1, ry = 1) => get(`marbleW|${rx}|${ry}`, () => std({
      map: repeat(T.marbleWhite, rx, ry), color: 0xf7f3ea, roughness: 0.3,
    })),
    wood: (rx = 1, ry = 1, tint = 0xa2703f) => get(`wood|${rx}|${ry}|${tint}`, () => std({
      map: repeat(T.woodPew, rx, ry), color: tint, roughness: 0.55, metalness: 0.02,
    })),
    woodDark: (rx = 1, ry = 1) => get(`woodDark|${rx}|${ry}`, () => std({
      map: repeat(T.woodDark, rx, ry), color: 0xb08a63, roughness: 0.62,
    })),
    woodFloor: (rx = 4, ry = 8, tint = 0xffffff) => get(`woodFloor|${rx}|${ry}|${tint}`, () => std({
      map: repeat(T.woodFloor, rx, ry), color: tint, roughness: 0.6,
    })),
    cobble: (rx = 4, ry = 8, tint = 0xffffff) => get(`cobble|${rx}|${ry}|${tint}`, () => std({
      map: repeat(T.cobble, rx, ry), bumpMap: repeat(T.stoneBump, rx, ry), bumpScale: 0.07, color: tint, roughness: 0.9,
    })),
    grass: (rx = 8, ry = 8, tint = 0xffffff) => get(`grass|${rx}|${ry}|${tint}`, () => std({
      map: repeat(T.grass, rx, ry), color: tint, roughness: 0.98,
    })),
    rock: (rx = 2, ry = 2, tint = 0xffffff) => get(`rock|${rx}|${ry}|${tint}`, () => std({
      map: repeat(T.rock, rx, ry), color: tint, roughness: 0.95, flatShading: false,
    })),
    fabric: (rx = 1, ry = 1, tint = 0xffffff) => get(`fabric|${rx}|${ry}|${tint}`, () => std({
      map: repeat(T.fabric, rx, ry), color: tint, roughness: 0.9,
    })),
    carpet: (rx = 1, ry = 6) => get(`carpet|${rx}|${ry}`, () => std({
      map: repeat(T.carpet, rx, ry), color: 0xf0e3d3, roughness: 0.95,
    })),
    iron: () => get('iron', () => std({ color: 0x2a2c31, metalness: 0.72, roughness: 0.44 })),
    brass: (tint = 0xc9a35c) => get(`brass|${tint}`, () => std({ color: tint, metalness: 0.95, roughness: 0.28, envMapIntensity: 1.3 })),
    gold: () => get('gold', () => std({ color: 0xb8892f, metalness: 0.9, roughness: 0.32, emissive: 0x2a1b02, envMapIntensity: 1.4 })),
    wax: (tint = 0xf6ecd8) => get(`wax|${tint}`, () => std({ color: tint, roughness: 0.5, emissive: 0x2a1d10, emissiveIntensity: 0.35 })),
    cloth: (tint, rough = 0.92) => get(`cloth|${tint}`, () => std({ color: tint, roughness: rough })),
    leaf: (tint, flat = true) => get(`leaf|${tint}|${flat}`, () => std({ color: tint, roughness: 0.9, flatShading: flat })),
    glass: (tex, intensity = 1.05) => get(`glass|${textureKey(tex)}|${intensity}`, () => std({
      map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: intensity, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide,
    })),
    water: () => get('water', () => std({ color: 0x2b4a5a, metalness: 0.5, roughness: 0.08, transparent: true, opacity: 0.75 })),
    dark: (tint = 0x0d0f14) => get(`dark|${tint}`, () => std({ color: tint, roughness: 1 })),
  };
}

const textureKeys = new WeakMap();
let textureId = 0;
function textureKey(tex) {
  if (!textureKeys.has(tex)) textureKeys.set(tex, (textureId += 1));
  return textureKeys.get(tex);
}

/* --------------------------- geometry helpers ---------------------------- */

function lancetGeometry(w, h) {
  const r = w / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(r, 0);
  shape.lineTo(r, h - r);
  shape.absarc(0, h - r, r, 0, Math.PI, false);
  shape.lineTo(-r, 0);
  const geo = new THREE.ShapeGeometry(shape, 24);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) + r) / w, pos.getY(i) / h);
  }
  return geo;
}

function archedWallGeometry(width, height, archWidth, archHeight, depth) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.closePath();
  const r = archWidth / 2;
  const hole = new THREE.Path();
  hole.moveTo(-r, 0);
  hole.lineTo(r, 0);
  hole.lineTo(r, archHeight - r);
  hole.absarc(0, archHeight - r, r, 0, Math.PI, false);
  hole.lineTo(-r, 0);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
  geo.computeVertexNormals();
  return geo;
}

function vaultGeometry(width, length, baseY, rise, xSegments = 20, zSegments = 2) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let zi = 0; zi <= zSegments; zi += 1) {
    const z = -length / 2 + (zi / zSegments) * length;
    for (let xi = 0; xi <= xSegments; xi += 1) {
      const u = xi / xSegments;
      const x = -width + u * width * 2;
      const arch = Math.sqrt(Math.max(0, 1 - Math.pow(x / width, 2)));
      positions.push(x, baseY + rise * arch, z);
      uvs.push(u * (width / 4), (z / length + 0.5) * (length / 4));
    }
  }
  for (let zi = 0; zi < zSegments; zi += 1) {
    for (let xi = 0; xi < xSegments; xi += 1) {
      const a = zi * (xSegments + 1) + xi;
      const b = a + 1;
      const c = a + (xSegments + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* A bright gabled (pitched) ceiling: two slopes meeting at a ridge. */
function gableGeometry(width, length, baseY, rise, xSegments = 2, zSegments = 2) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let zi = 0; zi <= zSegments; zi += 1) {
    const z = -length / 2 + (zi / zSegments) * length;
    for (let xi = 0; xi <= xSegments; xi += 1) {
      const u = xi / xSegments;
      const x = -width + u * width * 2;
      const y = baseY + rise * (1 - Math.abs(x) / width);
      positions.push(x, y, z);
      uvs.push((x / width + 1) * 2, z / 3);
    }
  }
  for (let zi = 0; zi < zSegments; zi += 1) {
    for (let xi = 0; xi < xSegments; xi += 1) {
      const a = zi * (xSegments + 1) + xi;
      const b = a + 1;
      const c = a + (xSegments + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* A flat triangle with unit UVs, used for the pediment stained glass. */
function gableWindowGeometry(halfW, height) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-halfW, 0, 0, halfW, 0, 0, 0, height, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geo.setIndex([0, 1, 2]);
  return geo;
}

/* ------------------------------- builder -------------------------------- */

class Builder {
  constructor(scene, M, T) {
    this.scene = scene;
    this.M = M;
    this.T = T;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.obstacles = [];
    this.seats = [];
    this.stations = [];
    this.flames = [];
    this.anim = [];
    this.markers = [];
  }

  add(geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true, receive = true, parent = null, name = '' } = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (name) mesh.name = name;
    (parent || this.group).add(mesh);
    return mesh;
  }

  box(w, h, d, mat, x, y, z, opts = {}) {
    return this.add(new THREE.BoxGeometry(w, h, d), mat, { ...opts, x, y, z });
  }

  cyl(rt, rb, h, seg, mat, x, y, z, opts = {}) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, { ...opts, x, y, z });
  }

  sphere(r, mat, x, y, z, opts = {}) {
    return this.add(new THREE.SphereGeometry(r, opts.widthSeg || 16, opts.heightSeg || 12), mat, { ...opts, x, y, z });
  }

  rect(x, z, w, d) {
    this.obstacles.push({ type: 'rect', x, z, w, d });
  }

  circle(x, z, r) {
    this.obstacles.push({ type: 'circle', x, z, r });
  }

  seat(x, z, facing, height = 0.45, label = '의자에 앉기', approach = null) {
    this.seats.push({ x, z, facing, height, label, approach });
  }

  station(id, label, kind, x, z, radius, extra = {}) {
    this.stations.push({ id, label, kind, x, z, radius, ...extra });
  }

  flame(x, y, z, { scale = 1, light = null, seed = Math.random() * 100, color = 0xffc06a } = {}) {
    const mat = new THREE.SpriteMaterial({
      map: this.T.flame, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(0.1 * scale, 0.19 * scale, 1);
    this.group.add(sprite);
    this.flames.push({ sprite, light, seed, base: sprite.scale.clone(), lightBase: light ? light.intensity : 0 });
    return sprite;
  }

  candle(x, z, y = 0, scale = 1, withLight = false, color = 0xf6ecd8) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    this.group.add(g);
    const h = 0.11 * scale;
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.021 * scale, 0.024 * scale, h, 10), this.M.wax(color));
    wax.position.y = h / 2;
    wax.castShadow = false;
    g.add(wax);
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * scale, 0.045 * scale, 0.014 * scale, 12), this.M.brass());
    holder.position.y = 0.007 * scale;
    g.add(holder);
    let light = null;
    if (withLight) {
      light = new THREE.PointLight(0xffa54a, 2.2, 3.2, 2);
      light.position.set(x, y + h + 0.1, z);
      this.group.add(light);
    }
    this.flame(x, y + h + 0.035 * scale, z, { scale, light });
    return g;
  }

  archRib(radius, tube, x, y, z, mat, ry = 0) {
    const geo = new THREE.TorusGeometry(radius, tube, 8, 24, Math.PI);
    return this.add(geo, mat, { x, y, z, ry });
  }

  ring(x, z, radius, color = 0xe8c48a, opacity = 0.5) {
    const geo = new THREE.RingGeometry(radius * 0.82, radius, 28);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = this.add(geo, mat, { x, y: 0.03, z, rx: -Math.PI / 2, cast: false, receive: false });
    this.markers.push(mesh);
    return mesh;
  }
}

/* --------------------------------- trees --------------------------------- */

function tree(b, x, z, scale = 1, seed = 0) {
  const rand = mulberryLocal(seed + 3);
  const trunkH = 2.4 * scale;
  b.cyl(0.12 * scale, 0.2 * scale, trunkH, 7, b.M.woodDark(1, 1), x, trunkH / 2, z);
  const tones = [0x406b48, 0x4c7a52, 0x355940, 0x57885c, 0x3a6145];
  const blobs = 5;
  for (let i = 0; i < blobs; i += 1) {
    const r = (1.35 - i * 0.13) * scale;
    const angle = (i / blobs) * Math.PI * 2 + seed;
    const spread = i === 0 ? 0 : 0.75 * scale;
    const geo = new THREE.IcosahedronGeometry(r, 2);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v += 1) {
      const n = 0.9 + rand() * 0.22;
      pos.setXYZ(v, pos.getX(v) * n, pos.getY(v) * (0.78 + rand() * 0.22), pos.getZ(v) * n);
    }
    geo.computeVertexNormals();
    b.add(geo, b.M.leaf(tones[i % tones.length], false), {
      x: x + Math.cos(angle) * spread,
      y: trunkH + (i === 0 ? 0.55 : 0.25 + (i % 3) * 0.55) * scale,
      z: z + Math.sin(angle) * spread,
      cast: true,
      receive: false,
    });
  }
  b.circle(x, z, 0.45 * scale);
}

function mulberryLocal(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function bush(b, x, z, scale = 1, seed = 1) {
  const rand = mulberryLocal(seed);
  const geo = new THREE.IcosahedronGeometry(0.55 * scale, 1);
  const pos = geo.attributes.position;
  for (let v = 0; v < pos.count; v += 1) {
    pos.setXYZ(v, pos.getX(v) * (0.9 + rand() * 0.4), pos.getY(v) * (0.65 + rand() * 0.3), pos.getZ(v) * (0.9 + rand() * 0.4));
  }
  geo.computeVertexNormals();
  b.add(geo, b.M.leaf(0x486b4a), { x, y: 0.35 * scale, z, receive: true });
}

function lampPost(b, x, z, height = 3.1, withLight = true) {
  b.cyl(0.06, 0.1, height, 8, b.M.iron(), x, height / 2, z);
  b.cyl(0.2, 0.26, 0.14, 10, b.M.iron(), x, 0.07, z);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.34, 6), b.M.brass(0xd8b070));
  head.position.set(x, height + 0.08, z);
  b.group.add(head);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 6), b.M.iron());
  cap.position.set(x, height + 0.34, z);
  b.group.add(cap);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.glow, color: 0xffc87a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75,
  }));
  glow.position.set(x, height + 0.08, z);
  glow.scale.set(1.5, 1.5, 1);
  b.group.add(glow);
  let light = null;
  if (withLight) {
    light = new THREE.PointLight(0xffb464, 9, 11, 2);
    light.position.set(x, height + 0.06, z);
    b.group.add(light);
  }
  b.anim.push((t) => {
    const flicker = 0.9 + 0.1 * Math.sin(t * 6.3 + x) + 0.05 * Math.sin(t * 13.1 + z);
    glow.material.opacity = 0.6 * flicker;
    if (light) light.intensity = 9 * flicker;
  });
  b.circle(x, z, 0.28);
}

function bench(b, x, z, rotY = 0, label = '벤치에 앉기') {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  b.group.add(g);
  const wood = b.M.wood(2, 1, 0x9a6a42);
  const parts = [
    [1.9, 0.09, 0.5, 0, 0.46, 0],
    [1.9, 0.44, 0.08, 0, 0.68, -0.24],
  ];
  for (const [w, h, d, px, py, pz] of parts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
    m.position.set(px, py, pz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.44), b.M.iron());
    leg.position.set(side * 0.8, 0.23, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  b.rect(x, z, 2.0, 0.62);
  const facing = rotY + Math.PI;
  b.seat(x, z, facing, 0.47, label);
}

/* -------------------------------- statues -------------------------------- */

/* A lathe profile softened with vertical drapery folds. */
function drapeLathe(points, segments, { phiStart = 0, phiLength = TAU, foldAmp = 0.03, foldFreq = 8, seed = 0 } = {}) {
  const geo = new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), segments, phiStart, phiLength);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r < 0.03) continue;
    const a = Math.atan2(vx, vz);
    const along = Math.sin(a * foldFreq + seed) * (0.55 + 0.45 * Math.sin(vy * 2.4 + seed));
    const k = 1 + foldAmp * along;
    pos.setXYZ(i, vx * k, vy, vz * k);
  }
  geo.computeVertexNormals();
  return geo;
}

function maryStatue(b, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(0.86);
  b.group.add(g);

  /* --- one clean white-marble palette for the whole statue --- */
  const stone = (tint, rough) => new THREE.MeshStandardMaterial({
    map: repeat(b.T.marbleWhite, 2, 4),
    color: tint,
    roughness: rough,
    metalness: 0.02,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide,
  });
  const marble = stone(0xf7f3ea, 0.30);      // robe, veil, pedestal — softly polished
  const marbleSoft = stone(0xefe8db, 0.42);  // layered folds and shadowed cloth
  const marbleFace = stone(0xf6f1e6, 0.36);  // face and hands
  const carve = new THREE.MeshStandardMaterial({ color: 0xd6cfc0, roughness: 0.55, metalness: 0.0 });

  const put = (mesh, px, py, pz, { parent = g, rx = 0, ry = 0, rz = 0 } = {}) => {
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  /* a smooth tapering limb between two points (sleeves, arms) */
  const limb = (ax, ay, az, bx, by, bz, radius, taper, mat) => {
    const a = new THREE.Vector3(ax, ay, az);
    const c = new THREE.Vector3(bx, by, bz);
    const dir = new THREE.Vector3().subVectors(c, a);
    const len = dir.length();
    const body = Math.max(0.001, len - radius * (1 + taper));
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, body, 6, 14), mat);
    mesh.position.copy(a).add(c).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };

  /* --- round white marble pedestal --- */
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.74, 0.07, 48), marbleSoft), 0, 0.035, 0);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.63, 0.70, 0.10, 48), marble), 0, 0.12, 0);
  put(new THREE.Mesh(new THREE.TorusGeometry(0.595, 0.036, 10, 46), marble), 0, 0.185, 0, { rx: Math.PI / 2 });
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.585, 0.19, 48), marble), 0, 0.30, 0);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.555, 0.545, 0.045, 48), marbleSoft), 0, 0.415, 0);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.545, 0.552, 0.035, 48), marble), 0, 0.455, 0);

  const y0 = 0.472;

  /* --- gown: long flared robe, waist drawn in, shoulders sloping --- */
  const gown = new THREE.Mesh(drapeLathe([
    [0.0, 0.0], [0.302, 0.0], [0.352, 0.012], [0.350, 0.055], [0.336, 0.11],
    [0.324, 0.2], [0.308, 0.32], [0.290, 0.46], [0.270, 0.6], [0.250, 0.73],
    [0.233, 0.85], [0.217, 0.95], [0.208, 1.02], [0.213, 1.1], [0.215, 1.17],
    [0.212, 1.24], [0.2, 1.3], [0.15, 1.35], [0.07, 1.38], [0.0, 1.39],
  ], 52, { foldAmp: 0.026, foldFreq: 14, seed: 0.6 }), marble);
  gown.scale.set(1.05, 1, 0.95);
  put(gown, 0, y0, 0);

  /* --- a second, fuller drape layered over the front: layered folds, no hard edges --- */
  for (const [phiStart, phiLength, lift, amp, seed] of [
    [-1.45, 2.9, 0.0, 0.055, 2.2],
    [-1.15, 2.3, 0.16, 0.05, 4.7],
  ]) {
    const layer = new THREE.Mesh(drapeLathe([
      [0.345, 0.02], [0.342, 0.1], [0.328, 0.2], [0.312, 0.31],
      [0.296, 0.43], [0.279, 0.56], [0.262, 0.68], [0.247, 0.79],
      [0.236, 0.88], [0.228, 0.95],
    ], 34, { phiStart, phiLength, foldAmp: amp, foldFreq: 6, seed }), marbleSoft);
    layer.scale.set(1.07, 1, 0.99);
    put(layer, 0, y0 + lift, 0);
  }

  /* --- soft back drape of the veil, falling past the waist --- */
  const backDrape = new THREE.Mesh(drapeLathe([
    [0.30, 1.13], [0.305, 1.02], [0.312, 0.9], [0.318, 0.76],
    [0.322, 0.62], [0.318, 0.5], [0.308, 0.4],
  ], 40, { phiStart: 1.15, phiLength: TAU - 2.3, foldAmp: 0.05, foldFreq: 7, seed: 5.3 }), marbleSoft);
  backDrape.scale.set(1.04, 1, 1.02);
  put(backDrape, 0, y0, 0);

  /* --- waist cord --- */
  put(new THREE.Mesh(new THREE.TorusGeometry(0.213, 0.011, 8, 40), marbleSoft), 0, y0 + 0.985, 0, { rx: Math.PI / 2 });

  /* --- shoulders under the veil, so the figure reads as head, arms and robe --- */
  const shoulders = new THREE.Mesh(drapeLathe([
    [0.238, 1.34], [0.246, 1.3], [0.24, 1.24], [0.226, 1.18], [0.216, 1.12],
  ], 40, { foldAmp: 0.03, foldFreq: 8, seed: 7.1 }), marbleSoft);
  shoulders.scale.set(1.02, 1, 1.0);
  put(shoulders, 0, y0, 0);

  /* --- veil over the crown, open in front so the face shows --- */
  const veil = new THREE.Mesh(drapeLathe([
    [0.02, 1.664], [0.072, 1.646], [0.122, 1.602], [0.15, 1.535],
    [0.157, 1.465], [0.171, 1.395], [0.199, 1.325], [0.243, 1.245],
    [0.288, 1.155], [0.313, 1.06], [0.323, 0.94], [0.328, 0.82],
  ], 46, { phiStart: 1.14, phiLength: TAU - 2.28, foldAmp: 0.042, foldFreq: 9, seed: 2.9 }), marble);
  veil.scale.set(1.02, 1, 1.0);
  put(veil, 0, y0, 0);

  /* --- veil panels framing the cheeks and falling over the shoulders --- */
  for (const side of [-1, 1]) {
    const panel = put(new THREE.Mesh(drapeLathe([
      [0.128, 0.0], [0.132, -0.08], [0.136, -0.18], [0.134, -0.3],
      [0.128, -0.42], [0.118, -0.54], [0.104, -0.64], [0.088, -0.7],
    ], 20, { foldAmp: 0.05, foldFreq: 5, seed: side > 0 ? 1.1 : 3.4 }), marbleSoft), side * 0.132, y0 + 1.5, 0.028);
    panel.rotation.set(0.04, side * 0.5, side * 0.05);
    panel.scale.set(1, 1, 0.68);
  }

  /* --- head: gently bowed, peaceful downward gaze --- */
  const headG = new THREE.Group();
  headG.position.set(0, y0 + 1.47, 0.012);
  headG.rotation.x = 0.15;
  g.add(headG);

  put(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.14, 16), marbleFace), 0, -0.11, 0.004, { parent: headG });
  const head = put(new THREE.Mesh(new THREE.SphereGeometry(0.137, 24, 20), marbleFace), 0, 0.0, 0.0, { parent: headG });
  head.scale.set(0.97, 1.06, 1.0);
  const jaw = put(new THREE.Mesh(new THREE.SphereGeometry(0.089, 18, 14), marbleFace), 0, -0.058, 0.028, { parent: headG });
  jaw.scale.set(0.93, 0.84, 0.96);

  // hair parting just under the veil, framing the forehead
  for (const side of [-1, 1]) {
    const hair = put(new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), marbleSoft), side * 0.075, 0.075, 0.088, { parent: headG });
    hair.scale.set(0.9, 0.8, 0.7);
    hair.rotation.z = side * 0.5;
  }

  const nose = put(new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), marbleFace), 0, -0.012, 0.134, { parent: headG });
  nose.scale.set(0.8, 1.5, 0.95);
  for (const side of [-1, 1]) {
    const eye = put(new THREE.Mesh(new THREE.SphereGeometry(0.0155, 12, 10), carve), side * 0.049, 0.022, 0.114, { parent: headG });
    eye.scale.set(1.25, 0.7, 0.6);
    const lid = put(new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0045, 6, 14, Math.PI * 0.85), carve), side * 0.049, 0.03, 0.113, { parent: headG });
    lid.rotation.set(0.1, 0, Math.PI + 0.1);
    const brow = put(new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0038, 6, 14, Math.PI * 0.75), carve), side * 0.051, 0.062, 0.108, { parent: headG });
    brow.rotation.set(0.12, 0, Math.PI + 0.2);
  }
  const lips = put(new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0042, 6, 14, Math.PI * 0.8), carve), 0, -0.062, 0.126, { parent: headG });
  lips.rotation.set(0.12, 0, Math.PI + 0.14);

  /* --- arms folded up from the elbows, hands joined in prayer at the chest --- */
  const handY = y0 + 1.145;
  for (const side of [-1, 1]) {
    const shoulder = [side * 0.192, y0 + 1.315, 0.005];
    const elbow = [side * 0.243, y0 + 1.045, 0.09];
    const wrist = [side * 0.07, y0 + 1.13, 0.235];
    limb(...shoulder, ...elbow, 0.072, 0.92, marble);
    limb(...elbow, ...wrist, 0.058, 0.9, marble);
    // wide sleeve opening hanging from the elbow
    const cuff = new THREE.Mesh(new THREE.ConeGeometry(0.098, 0.26, 14, 1, true), marbleSoft);
    cuff.position.set(side * 0.258, y0 + 0.97, 0.05);
    cuff.rotation.set(0.16, 0, side * 0.18);
    cuff.castShadow = true;
    g.add(cuff);

    const palm = put(new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), marbleFace), side * 0.031, handY, 0.252);
    palm.scale.set(0.44, 1.2, 0.8);
    palm.rotation.set(-0.1, side * 0.12, side * 0.2);
  }
  const fingers = put(new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 12), marbleFace), 0, handY + 0.085, 0.256);
  fingers.scale.set(0.42, 1.5, 0.62);
  fingers.rotation.x = -0.06;

  /* --- a very faint cool halo of light behind the head (no gold ring) --- */
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.halo, color: 0xdfe8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.16,
  }));
  glow.position.set(0, y0 + 1.66, -0.08);
  glow.scale.set(1.45, 1.45, 1);
  g.add(glow);

  return g;
}

/* ------------------------------- courtyard ------------------------------- */

export function buildCourtyard(scene, M, T) {
  const b = new Builder(scene, M, T);
  const rand = mulberryLocal(2024);

  // ground
  b.box(64, 0.4, 64, M.grass(22, 22, 0xd6dec4), 0, -0.2, 3, { cast: false });
  // paved path to the chapel
  b.box(3.8, 0.06, 25, M.cobble(3, 14), 0, 0.02, 2.5, { cast: false });
  b.box(15, 0.06, 6.2, M.cobble(8, 4), 0, 0.02, -5.6, { cast: false });
  // branch to the garden gate
  for (let i = 0; i < 7; i += 1) {
    const t = i / 6;
    const x = 2.4 + t * 8.4;
    const z = 6.5 + Math.sin(t * 2.2) * 2.6 + t * 1.4;
    b.box(2.4, 0.06, 2.4, M.cobble(1, 1), x, 0.02, z, { cast: false, ry: t * 0.7 });
  }

  // chapel facade — a real arched opening cut through the stone wall
  const frontZ = -9.2;
  const facadeMesh = new THREE.Mesh(
    archedWallGeometry(18.6, 11.0, 3.7, 5.9, 0.9),
    M.stoneUv(0.34, 0xcabfae),
  );
  facadeMesh.position.set(0, 0, frontZ - 0.9);
  facadeMesh.castShadow = true;
  facadeMesh.receiveShadow = true;
  b.group.add(facadeMesh);
  // recess behind the doors
  b.box(3.6, 5.9, 0.3, M.dark(0x120f0c), 0, 2.95, frontZ - 0.74, { cast: false });
  for (const side of [-1, 1]) {
    b.box(1.66, 5.0, 0.14, M.woodDark(2, 3), side * 0.85, 2.5, frontZ - 0.16, { cast: false });
    b.cyl(0.05, 0.05, 0.22, 8, M.brass(0xd8b878), side * 0.14, 2.4, frontZ - 0.06, { rx: Math.PI / 2 });
  }
  b.add(new THREE.TorusGeometry(1.85, 0.2, 8, 30, Math.PI), M.stone(2, 1, 0xc2b6a4), { x: 0, y: 4.05, z: frontZ + 0.02, cast: true });
  // door steps
  for (let i = 0; i < 3; i += 1) {
    b.box(5.0 - i * 0.35, 0.16, 1.2 - i * 0.2, M.stone(2, 1, 0xb9ad9b), 0, 0.08 + i * 0.16, frontZ + 1.3 - i * 0.3, { cast: false });
  }
  // rose window
  const rose = b.add(new THREE.CircleGeometry(1.5, 40), M.glass(repeat(T.glassRose, 1, 1), 1.25), { x: 0, y: 8.45, z: frontZ + 0.03, cast: false });
  rose.receiveShadow = false;
  b.add(new THREE.TorusGeometry(1.62, 0.15, 8, 32), M.stone(2, 1, 0xc7bbaa), { x: 0, y: 8.45, z: frontZ + 0.06 });
  // facade details: pilasters, small lancets
  for (const x of [-8.0, -3.6, 3.6, 8.0]) {
    b.box(0.9, 11.0, 0.35, M.stone(1, 2, 0xb4a897), x, 5.5, frontZ + 0.12);
    b.box(1.15, 0.28, 0.5, M.stone(1, 1, 0xc7bbaa), x, 11.05, frontZ + 0.14);
  }
  for (const x of [-5.7, 5.7]) {
    b.add(lancetGeometry(1.5, 4.2), M.glass(repeat(T.glassLancet, 1, 1), 0.95), { x, y: 4.6, z: frontZ + 0.05, cast: false });
    b.add(new THREE.TorusGeometry(0.8, 0.11, 8, 22, Math.PI), M.stone(1, 1, 0xc2b6a4), { x, y: 8.8, z: frontZ + 0.05 });
    b.box(0.26, 4.2, 0.2, M.stone(1, 1, 0xc2b6a4), x - 0.86, 6.7, frontZ + 0.05);
    b.box(0.26, 4.2, 0.2, M.stone(1, 1, 0xc2b6a4), x + 0.86, 6.7, frontZ + 0.05);
    b.box(2.0, 0.18, 0.26, M.stone(1, 1, 0xc2b6a4), x, 4.55, frontZ + 0.05);
  }
  // gable + roof behind the facade
  const gable = new THREE.Shape();
  gable.moveTo(-9.3, 0);
  gable.lineTo(9.3, 0);
  gable.lineTo(9.3, 1.4);
  gable.lineTo(0, 5.8);
  gable.lineTo(-9.3, 1.4);
  gable.closePath();
  const gableMesh = b.add(new THREE.ExtrudeGeometry(gable, { depth: 0.6, bevelEnabled: false }), M.stoneUv(0.34, 0xbfb3a2), { x: 0, y: 10.9, z: frontZ - 0.56 });
  gableMesh.castShadow = true;
  // roof plane
  const roofMat = M.stone(4, 2, 0x53505a, 0.85);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.3, 17.5), roofMat);
  roof.position.set(0, 13.6, frontZ - 9.4);
  roof.rotation.x = -0.34;
  roof.castShadow = true;
  b.group.add(roof);
  // side walls of the nave behind the facade
  for (const side of [-1, 1]) {
    b.box(0.8, 10.4, 18, M.stone(3, 2, 0xb7ab9a), side * 9.3, 5.2, frontZ - 9.2);
  }
  b.box(18.6, 10.4, 0.8, M.stone(3, 2, 0xb2a695), 0, 5.2, frontZ - 18.4);
  // bell tower
  b.box(3.2, 13.5, 3.2, M.stone(2, 2, 0xc2b6a4), 0, 6.75, frontZ - 2.4);
  b.box(3.8, 0.4, 3.8, M.stone(2, 1, 0xb4a897), 0, 13.4, frontZ - 2.4);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.5, 4.4, 4), M.stone(1, 1, 0x4d4a55, 0.85));
  spire.position.set(0, 15.8, frontZ - 2.4);
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  b.group.add(spire);
  for (const side of [-1, 1]) {
    b.box(0.5, 0.5, 0.5, M.dark(0x1b1610), side * 1.6, 12.4, frontZ - 2.4);
  }
  // cross on the spire
  const crossMat = M.brass(0xd8b878);
  b.box(0.12, 1.5, 0.12, crossMat, 0, 18.6, frontZ - 2.4);
  b.box(0.9, 0.12, 0.12, crossMat, 0, 18.9, frontZ - 2.4);
  // chapel silhouette obstacles
  b.rect(0, frontZ - 0.6, 18.8, 1.4);
  b.rect(-7.6, frontZ - 5, 3.4, 6);
  b.rect(7.6, frontZ - 5, 3.4, 6);

  // door station
  b.station('enter', '성당 안으로 들어가기', 'door', 0, frontZ + 1.4, 2.6, { to: 1, auto: true, icon: '⛪' });
  b.ring(0, frontZ + 1.6, 0.9, 0xffd79a, 0.32);

  // low stone boundary wall + hedge
  for (const side of [-1, 1]) {
    b.box(0.6, 1.0, 25.5, M.stone(6, 1, 0xa89c8b), side * 12.6, 0.5, 3.0, { cast: true });
    b.box(25.8, 1.0, 0.6, M.stone(6, 1, 0xa89c8b), 0, 0.5, -8.2, { cast: true });
  }
  b.box(28.8, 1.0, 0.6, M.stone(6, 1, 0xa89c8b), 0, 0.5, 17.2, { cast: false });
  // garden gate on the east
  b.box(0.8, 4.2, 0.8, M.stone(1, 2, 0xb3a794), 11.4, 2.1, 9.2);
  b.box(0.8, 4.2, 0.8, M.stone(1, 2, 0xb3a794), 13.4, 2.1, 9.2);
  b.add(new THREE.TorusGeometry(1.0, 0.18, 8, 24, Math.PI), M.stone(1, 1, 0xb3a794), { x: 12.4, y: 4.2, z: 9.2, ry: Math.PI / 2 });
  b.station('garden', '성모동산으로 가기', 'door', 11.3, 9.4, 2.4, { to: 2, auto: true, icon: '🌿' });
  b.ring(11.3, 9.4, 0.9, 0xbfe6c0, 0.3);

  // trees, bushes, benches, lamps
  const treeSpots = [[-9.5, 10.5, 1.15], [-10.4, 2.0, 0.95], [-8.6, -3.2, 1.0], [9.6, 12.4, 1.1], [10.3, 1.0, 0.9], [7.2, -5.6, 0.8], [-4.6, 12.8, 0.85], [4.9, 12.9, 0.95]];
  treeSpots.forEach(([x, z, s], i) => tree(b, x, z, s, i * 7));
  for (let i = 0; i < 14; i += 1) bush(b, (rand() - 0.5) * 22, -3 + (rand() - 0.5) * 22, 0.9 + rand() * 0.7, i + 5);
  lampPost(b, -2.9, 7.2);
  lampPost(b, 2.9, 7.2);
  lampPost(b, -2.9, -1.6);
  lampPost(b, 2.9, -1.6);
  bench(b, -7.4, 4.6, Math.PI / 2 - 0.15, '벤치에 앉기');
  bench(b, 7.6, 5.4, -Math.PI / 2 + 0.1, '벤치에 앉기');
  b.station('bench', '벤치에 앉기', 'seat', -7.4, 4.6, 2.2, { seat: { x: -7.4, z: 4.6, facing: Math.PI / 2 - 0.15 + Math.PI, height: 0.47 } });
  b.station('pray', '마당에서 기도', 'prayer', -7.4, 5.9, 2.4, { prayer: '조용한 기도', icon: '🙏' });

  // fireflies
  const fireflyGeo = new THREE.BufferGeometry();
  const fireflyCount = 90;
  const fireflyPos = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i += 1) {
    fireflyPos[i * 3] = (rand() - 0.5) * 24;
    fireflyPos[i * 3 + 1] = 0.4 + rand() * 3.4;
    fireflyPos[i * 3 + 2] = -6 + rand() * 20;
  }
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
  const fireflies = new THREE.Points(fireflyGeo, new THREE.PointsMaterial({
    size: 0.11, map: T.glow, color: 0xffe0a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  b.group.add(fireflies);
  const fireflyBase = fireflyPos.slice();
  b.anim.push((t) => {
    const arr = fireflies.geometry.attributes.position.array;
    for (let i = 0; i < fireflyCount; i += 1) {
      arr[i * 3] = fireflyBase[i * 3] + Math.sin(t * 0.4 + i) * 0.9;
      arr[i * 3 + 1] = fireflyBase[i * 3 + 1] + Math.sin(t * 0.7 + i * 1.7) * 0.5;
      arr[i * 3 + 2] = fireflyBase[i * 3 + 2] + Math.cos(t * 0.35 + i * 0.9) * 0.9;
    }
    fireflies.geometry.attributes.position.needsUpdate = true;
  });

  // moon + halo
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff3d4 }));
  moon.position.set(-26, 28, -46);
  b.group.add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.halo, color: 0xffe7b8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 }));
  moonGlow.position.copy(moon.position);
  moonGlow.scale.set(22, 22, 1);
  b.group.add(moonGlow);

  scene.background = T.sky;
  scene.fog = new THREE.FogExp2(0x131c2f, 0.011);
  scene.environment = T.env;
  scene.environmentIntensity = 0.35;

  scene.add(new THREE.HemisphereLight(0x93aede, 0x3c3527, 1.25));
  const moonLight = new THREE.DirectionalLight(0xc8d5f5, 2.3);
  moonLight.position.set(-16, 22, -14);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  moonLight.shadow.camera.left = -20;
  moonLight.shadow.camera.right = 20;
  moonLight.shadow.camera.top = 24;
  moonLight.shadow.camera.bottom = -10;
  moonLight.shadow.camera.near = 1;
  moonLight.shadow.camera.far = 70;
  moonLight.shadow.bias = -0.0006;
  moonLight.shadow.normalBias = 0.03;
  scene.add(moonLight);
  const pathLight = new THREE.PointLight(0xffd9ae, 7, 18, 2);
  pathLight.position.set(0, 4.2, 3.0);
  scene.add(pathLight);
  const fillMoon = new THREE.DirectionalLight(0x8ea6d8, 0.5);
  fillMoon.position.set(6, 9, 16);
  scene.add(fillMoon);
  const doorLight = new THREE.PointLight(0xffc27a, 22, 14, 2);
  doorLight.position.set(0, 4.6, frontZ + 1.8);
  scene.add(doorLight);
  for (const side of [-1, 1]) {
    const up = new THREE.SpotLight(0xffd7a0, 22, 14, 0.55, 0.7, 1.6);
    up.position.set(side * 4.6, 0.4, frontZ + 2.2);
    up.target.position.set(side * 4.2, 8.0, frontZ);
    scene.add(up);
    scene.add(up.target);
  }
  b.anim.push((t) => {
    doorLight.intensity = 13 + Math.sin(t * 2.1) * 0.8;
  });

  return {
    id: 0,
    name: '성당 마당',
    icon: '🏡',
    scene,
    bounds: { minX: -12.1, maxX: 12.1, minZ: -8.2, maxZ: 15.1 },
    floorHeight: () => 0.07,
    obstacles: b.obstacles,
    seats: b.seats,
    stations: b.stations,
    flames: b.flames,
    anim: b.anim,
    markers: b.markers,
    spawn: { x: 0, z: 10.2, facing: 0 },
    cameraBounds: { minX: -12.4, maxX: 12.4, minZ: -7.9, maxZ: 16.6 },
    sky: T.sky,
    exposure: 1.12,
  };
}

/* -------------------------------- interior ------------------------------- */

export function buildInterior(scene, M, T, candleCount = 0) {
  const b = new Builder(scene, M, T);
  const W = 9;
  const Z0 = -15;
  const Z1 = 14;
  const wallH = 9.6;

  // floor — pale stone tiles, bright and open
  b.box(W * 2 + 1.6, 0.3, Z1 - Z0, M.stoneFloor(7, 12, 0xe9e3d6), 0, -0.15, (Z0 + Z1) / 2, { cast: false });
  // central aisle runner — soft ivory with a thin gold border
  b.box(2.4, 0.03, 22.4, M.fabric(1, 12, 0xd8ccb4), 0, 0.02, 2.6, { cast: false });
  for (const side of [-1, 1]) {
    b.box(0.06, 0.032, 22.4, M.cloth(0xc3a76a, 0.55), side * 1.14, 0.023, 2.6, { cast: false });
  }
  // sanctuary platform — white marble, three shallow steps
  b.box(W * 2 - 0.8, 0.45, 6.2, M.marble(4, 2, 0xe6dfd0), 0, 0.225, Z0 + 3.1, { cast: false });
  for (let i = 0; i < 3; i += 1) {
    b.box(6.4, 0.15, 0.42, M.marble(2, 1, 0xefe9dc), 0, 0.075 + i * 0.15, -9.35 + i * 0.42, { cast: false });
  }

  // side walls — bright cream plaster with a pale stone wainscot
  for (const side of [-1, 1]) {
    b.box(0.8, wallH, Z1 - Z0, M.plaster(3, 10, 0xf4efe3), side * (W + 0.4), wallH / 2, (Z0 + Z1) / 2);
    // wainscot
    b.box(0.14, 1.15, Z1 - Z0 - 0.4, M.stone(8, 1, 0xe9e2d3), side * (W - 0.02), 0.58, (Z0 + Z1) / 2);
    // cornice
    b.box(0.3, 0.24, Z1 - Z0, M.plaster(6, 2, 0xfbf7ec), side * (W - 0.1), wallH - 0.2, (Z0 + Z1) / 2);
  }
  // back wall (altar end)
  b.box(W * 2 + 1.6, wallH, 0.8, M.plaster(4, 6, 0xf2ece0), 0, wallH / 2, Z0 - 0.4);
  // front wall with a real arched entrance
  const entryWall = new THREE.Mesh(archedWallGeometry(W * 2 + 1.6, wallH, 3.4, 5.6, 0.8), M.stoneUv(0.36, 0xe8e1d3));
  entryWall.position.set(0, 0, Z1);
  entryWall.castShadow = true;
  entryWall.receiveShadow = true;
  b.group.add(entryWall);
  b.add(new THREE.TorusGeometry(1.7, 0.2, 8, 28, Math.PI), M.plaster(2, 2, 0xf6f1e6), { x: 0, y: 3.9, z: Z1 + 0.02 });
  // doors
  b.box(3.1, 5.4, 0.4, M.dark(0x141110), 0, 2.7, Z1 + 0.55, { cast: false });
  for (const side of [-1, 1]) {
    b.box(1.4, 5.1, 0.16, M.wood(2, 3, 0xc79a6a), side * 0.73, 2.55, Z1 + 0.32, { cast: false });
    b.sphere(0.06, M.brass(), side * 0.12, 2.6, Z1 + 0.22);
  }
  // rose window over the door
  b.add(new THREE.CircleGeometry(1.12, 36), M.glass(repeat(T.glassRose, 1, 1), 1.1), { x: 0, y: 8.3, z: Z1 - 0.02, cast: false });
  b.add(new THREE.TorusGeometry(1.22, 0.12, 8, 30), M.plaster(2, 1, 0xf1ebdd), { x: 0, y: 8.3, z: Z1 - 0.03 });

  // windows + shafts + pools
  const windowZ = [-6.6, -1.6, 3.4, 8.4];
  const shaftColors = [0x8fb7ff, 0xffd79a, 0x9fd6c4, 0xffc2c2];
  windowZ.forEach((z, idx) => {
    for (const side of [-1, 1]) {
      const x = side * (W - 0.02);
      // glass
      b.add(lancetGeometry(1.95, 6.4), M.glass(repeat(T.glassLancet, 1, 1), 1.25), { x, y: 2.5, z, ry: side * -Math.PI / 2, cast: false, receive: false });
      // pale stone frame
      const frameMat = M.plaster(1, 1, 0xefe8da);
      b.box(0.18, 5.42, 0.26, frameMat, x - side * 0.08, 5.21, z - 1.1);
      b.box(0.18, 5.42, 0.26, frameMat, x - side * 0.08, 5.21, z + 1.1);
      b.box(0.34, 0.22, 2.5, frameMat, x - side * 0.08, 2.45, z);
      b.add(new THREE.TorusGeometry(0.975, 0.14, 8, 22, Math.PI), frameMat, { x: x - side * 0.05, y: 7.925, z, ry: side * -Math.PI / 2 });
      // mullion
      b.box(0.08, 5.3, 0.09, M.iron(), x - side * 0.12, 5.15, z - 0.28);
      // light pool on the floor
      const pool = b.add(new THREE.PlaneGeometry(4.6, 6.4), new THREE.MeshBasicMaterial({
        map: T.poolWarm, color: shaftColors[idx], transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false,
      }), { x: side * 4.2, y: 0.035, z, rx: -Math.PI / 2, cast: false, receive: false });
      pool.rotation.z = side * 0.25;
      // volumetric shaft planes
      const mat = new THREE.MeshBasicMaterial({
        map: T.shaft, color: shaftColors[idx], transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      for (const spread of [-0.3, 0.3]) {
        const plane = b.add(new THREE.PlaneGeometry(2.1, 8.4), mat, {
          x: side * 5.1, y: 3.7, z: z + Math.sin(spread) * 1.0, rz: -side * 0.62, ry: spread, cast: false, receive: false,
        });
        plane.renderOrder = 2;
      }
    }
  });

  // white square piers along the nave
  for (const z of [-9.0, -4.0, 1.0, 6.0, 11.0]) {
    for (const side of [-1, 1]) {
      const x = side * 7.75;
      b.box(0.72, 8.9, 0.72, M.plaster(1, 8, 0xf8f4ea), x, 4.45, z);
      b.box(0.94, 0.22, 0.94, M.plaster(1, 1, 0xf8f4ea), x, 0.11, z);
      b.box(0.88, 0.28, 0.88, M.plaster(1, 1, 0xfbf8f0), x, 8.74, z);
      b.box(1.0, 0.12, 1.0, M.plaster(1, 1, 0xfbf8f0), x, 8.94, z);
      b.circle(x, z, 0.52);
    }
  }

  // bright cream gabled ceiling with a white ridge beam
  const gable = b.add(gableGeometry(W + 0.9, Z1 - Z0, wallH - 0.3, 3.5, 2, 3), M.plaster(4, 10, 0xf7f2e7), { z: (Z0 + Z1) / 2, cast: false, receive: false });
  gable.material.side = THREE.DoubleSide;
  b.materialVault = gable;
  b.box(0.34, 0.4, Z1 - Z0, M.plaster(1, 10, 0xfffbf2), 0, wallH + 3.15, (Z0 + Z1) / 2, { cast: false, receive: false });
  // slim tie beams between the piers
  for (const z of [-4.0, 1.0, 6.0, 11.0]) {
    b.box(W * 2 + 0.6, 0.2, 0.24, M.plaster(1, 1, 0xfffbf2), 0, wallH - 0.15, z, { cast: false, receive: false });
  }

  /* ----------------------------- sanctuary ----------------------------- */
  // white marble altar dressed with a linen cloth
  b.box(4.2, 0.16, 2.4, M.marble(2, 1, 0xf1ebde), 0, 0.53, -12.4);
  b.box(3.4, 0.94, 1.5, M.marble(2, 1, 0xe8e0d1), 0, 0.47, -12.4);
  b.box(3.8, 0.06, 1.9, M.fabric(2, 1, 0xfffcf4), 0, 0.62, -12.35, { cast: false });
  b.box(3.9, 0.42, 0.06, M.fabric(2, 1, 0xfffcf4), 0, 0.42, -11.6, { cast: false });
  b.rect(0, -12.4, 4.4, 2.6);
  // brass cross and candles on the altar
  b.box(0.08, 0.8, 0.08, M.brass(0xd9b877), 0, 1.05, -12.6);
  b.box(0.44, 0.08, 0.08, M.brass(0xd9b877), 0, 1.24, -12.6);
  for (const x of [-1.55, 1.55]) {
    b.cyl(0.05, 0.12, 0.5, 10, M.brass(0xd9b877), x, 0.9, -12.55);
    b.cyl(0.032, 0.032, 0.3, 8, M.wax(), x, 1.26, -12.55);
    b.flame(x, 1.44, -12.55, { scale: 1.05 });
  }
  b.station('altar', '제대 앞에서 기도', 'prayer', 0, -10.2, 3.0, { prayer: '제대 앞에서 기도', icon: '🙏' });
  b.ring(0, -10.2, 1.05, 0xffe0a8, 0.4);

  /* --- pediment reredos: warm wood wall with a diamond slat lattice --- */
  const rerZ = -13.42;
  const rerW = 8.6;
  const rerBase = 0.45;
  const rerSide = 6.1;
  const rerPeak = 8.55;
  const rerShape = new THREE.Shape();
  rerShape.moveTo(-rerW / 2, rerBase);
  rerShape.lineTo(rerW / 2, rerBase);
  rerShape.lineTo(rerW / 2, rerSide);
  rerShape.lineTo(0, rerPeak);
  rerShape.lineTo(-rerW / 2, rerSide);
  rerShape.closePath();
  const rerTexture = repeat(T.reredosWood, 1, 1);
  rerTexture.repeat.set(1 / 5.2, 1 / 5.2);
  rerTexture.offset.set(0.5, 0);
  const reredos = new THREE.Mesh(new THREE.ShapeGeometry(rerShape, 6), new THREE.MeshStandardMaterial({
    map: rerTexture, roughness: 0.58, metalness: 0.02, envMapIntensity: 0.5,
  }));
  reredos.position.set(0, 0, rerZ);
  reredos.castShadow = false;
  reredos.receiveShadow = true;
  b.group.add(reredos);
  // wood trim along the gable edges
  const trimMat = M.wood(2, 3, 0x8f5d3a);
  for (const sx of [-1, 1]) {
    b.box(0.22, rerSide - rerBase, 0.3, trimMat, sx * (rerW / 2 + 0.03), (rerBase + rerSide) / 2, rerZ + 0.03);
    const slopeLen = Math.hypot(rerW / 2, rerPeak - rerSide);
    const slopeAng = Math.atan2(rerPeak - rerSide, rerW / 2);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.24, 0.32), trimMat);
    beam.position.set(sx * rerW / 4, (rerSide + rerPeak) / 2, rerZ + 0.03);
    beam.rotation.z = -sx * slopeAng;
    beam.castShadow = true;
    b.group.add(beam);
  }

  /* --- bronze crucifix hung on the reredos --- */
  const bronze = new THREE.MeshStandardMaterial({ color: 0x3c332a, metalness: 0.72, roughness: 0.38, envMapIntensity: 1.1 });
  b.box(0.16, 2.75, 0.14, bronze, 0, 5.05, rerZ + 0.13);
  b.box(1.55, 0.16, 0.14, bronze, 0, 5.75, rerZ + 0.13);
  const corpusBody = b.box(0.24, 0.78, 0.16, bronze, 0, 5.28, rerZ + 0.27);
  corpusBody.rotation.x = 0.04;
  const corpusHead = b.sphere(0.13, bronze, 0, 5.78, rerZ + 0.27);
  corpusHead.scale.set(0.86, 1.1, 0.9);
  corpusHead.rotation.x = 0.25;
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.12), bronze);
    arm.position.set(sx * 0.36, 5.56, rerZ + 0.27);
    arm.rotation.z = sx * 0.12;
    arm.castShadow = true;
    b.group.add(arm);
  }
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.16), bronze);
  legs.position.set(0, 4.62, rerZ + 0.27);
  b.group.add(legs);

  /* --- triangular stained glass in the pediment above the reredos --- */
  const winBase = 7.0;
  const winPeak = 11.3;
  const winHalf = 6.85;
  const pediment = new THREE.Mesh(gableWindowGeometry(winHalf, winPeak - winBase), M.glass(repeat(T.glassGable, 3, 1), 1.05));
  pediment.position.set(0, winBase, rerZ - 0.5);
  pediment.castShadow = false;
  pediment.receiveShadow = false;
  b.group.add(pediment);
  // white surround along the sloped edges
  const pedSlope = Math.hypot(winHalf, winPeak - winBase);
  const pedAng = Math.atan2(winPeak - winBase, winHalf);
  for (const sx of [-1, 1]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(pedSlope, 0.28, 0.34), M.plaster(1, 1, 0xfbf7ee));
    edge.position.set(sx * winHalf / 2, (winBase + winPeak) / 2, rerZ - 0.42);
    edge.rotation.z = -sx * pedAng;
    b.group.add(edge);
  }
  b.box(winHalf * 2 + 0.3, 0.28, 0.34, M.plaster(1, 1, 0xfbf7ee), 0, winBase + 0.04, rerZ - 0.42, { cast: false });
  const pedGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.halo, color: 0xbfe6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.2,
  }));
  pedGlow.position.set(0, 9.0, rerZ - 0.95);
  pedGlow.scale.set(11, 8, 1);
  b.group.add(pedGlow);
  // cool daylight falling from the window into the sanctuary
  const windowLight = new THREE.PointLight(0xcfeeff, 15, 20, 2);
  windowLight.position.set(0, 8.6, -11.9);
  scene.add(windowLight);
  b.anim.push((t) => { windowLight.intensity = 14 + Math.sin(t * 0.7) * 0.8; });
  const beamMat2 = new THREE.MeshBasicMaterial({
    map: T.shaft, color: 0xbfe9ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  for (const [bx, tilt] of [[-1.7, -0.1], [0, 0], [1.7, 0.1]]) {
    const beam = b.add(new THREE.PlaneGeometry(2.4, 10), beamMat2, { x: bx, y: 3.4, z: -9.4, rx: 1.15, ry: tilt, cast: false, receive: false });
    beam.renderOrder = 2;
  }

  /* --- pediment end walls so the gable closes above the front and back walls --- */
  for (const endZ of [Z0 - 0.2, Z1 + 0.1]) {
    const endShape = new THREE.Shape();
    endShape.moveTo(-(W + 0.9), 5.6);
    endShape.lineTo(W + 0.9, 5.6);
    endShape.lineTo(W + 0.9, wallH - 0.3);
    endShape.lineTo(0, wallH + 3.2);
    endShape.lineTo(-(W + 0.9), wallH - 0.3);
    endShape.closePath();
    const endPanel = new THREE.Mesh(new THREE.ShapeGeometry(endShape, 4), M.plaster(3, 4, 0xf2ece0));
    endPanel.position.set(0, 0, endZ);
    endPanel.receiveShadow = true;
    b.group.add(endPanel);
  }

  /* --- wood lattice screens in the sanctuary side walls --- */
  const latMat = M.wood(2, 2, 0xa06c46);
  for (const side of [-1, 1]) {
    const cx = side * 6.85;
    const panelW = 3.9;
    const panelH = 4.7;
    const baseY = 0.45;
    b.box(panelW, panelH, 0.16, M.dark(0x2c231a), cx, baseY + panelH / 2, rerZ + 0.02, { cast: false });
    b.box(panelW + 0.34, 0.26, 0.3, latMat, cx, baseY + panelH + 0.08, rerZ + 0.06);
    b.box(panelW + 0.34, 0.26, 0.3, latMat, cx, baseY - 0.08, rerZ + 0.06);
    for (const sx of [-1, 1]) {
      b.box(0.26, panelH + 0.4, 0.3, latMat, cx + sx * (panelW / 2 + 0.12), baseY + panelH / 2, rerZ + 0.06);
    }
    for (let i = 0; i <= 8; i += 1) {
      const x = cx - panelW / 2 + (panelW / 8) * i;
      b.box(0.07, panelH, 0.18, latMat, x, baseY + panelH / 2, rerZ + 0.1, { cast: false });
    }
    for (const hy of [panelH * 0.42, panelH * 0.7]) {
      b.box(panelW, 0.07, 0.18, latMat, cx, baseY + hy, rerZ + 0.1, { cast: false });
    }
    for (let i = 0; i < 8; i += 1) {
      const x = cx - panelW / 2 + (panelW / 8) * (i + 0.5);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(panelW / 16, 0.03, 6, 16, Math.PI), latMat);
      arch.position.set(x, baseY + panelH * 0.55, rerZ + 0.12);
      b.group.add(arch);
    }
    b.rect(cx, rerZ + 0.12, panelW + 0.34, 0.45);
  }

  /* --- niche statues on either side of the sanctuary --- */
  const nicheFigure = (sx, robeTint, mantleTint) => {
    const px = sx * 5.85;
    const pz = rerZ + 0.75;
    const base = 0.45;
    const robeMat = new THREE.MeshStandardMaterial({ color: robeTint, roughness: 0.7, metalness: 0.0 });
    const mantleMat = new THREE.MeshStandardMaterial({ color: mantleTint, roughness: 0.66, metalness: 0.02, side: THREE.DoubleSide });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe9d3b4, roughness: 0.55 });
    const body = new THREE.Mesh(drapeLathe([
      [0.0, 0.0], [0.25, 0.0], [0.26, 0.08], [0.245, 0.26], [0.232, 0.5], [0.222, 0.74],
      [0.212, 0.95], [0.203, 1.1], [0.198, 1.2], [0.178, 1.3], [0.12, 1.36], [0.0, 1.38],
    ], 26, { foldAmp: 0.03, foldFreq: 9, seed: sx > 0 ? 1.3 : 2.7 }), robeMat);
    body.position.set(px, base, pz);
    body.castShadow = true;
    body.receiveShadow = true;
    b.group.add(body);
    const mantle = new THREE.Mesh(drapeLathe([
      [0.21, 1.29], [0.216, 1.18], [0.226, 1.0], [0.24, 0.8], [0.255, 0.55], [0.268, 0.24],
    ], 26, { phiStart: 1.05, phiLength: TAU - 2.1, foldAmp: 0.035, foldFreq: 7, seed: sx > 0 ? 3.1 : 4.6 }), mantleMat);
    mantle.position.set(px, base, pz);
    b.group.add(mantle);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.108, 18, 14), skin);
    head.position.set(px, base + 1.455, pz + 0.02);
    head.scale.set(0.95, 1.05, 0.98);
    head.castShadow = true;
    b.group.add(head);
    const veil = new THREE.Mesh(drapeLathe([
      [0.02, 1.6], [0.068, 1.58], [0.112, 1.54], [0.138, 1.47], [0.15, 1.37], [0.168, 1.28],
    ], 24, { phiStart: 1.15, phiLength: TAU - 2.3, foldAmp: 0.03, foldFreq: 6, seed: sx > 0 ? 5.2 : 6.4 }), mantleMat);
    veil.position.set(px, base, pz);
    b.group.add(veil);
    // hands folded at the chest
    const hands = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skin);
    hands.position.set(px, base + 1.14, pz + 0.2);
    hands.scale.set(0.7, 1.25, 0.55);
    b.group.add(hands);
    b.circle(px, pz, 0.42);
  };
  nicheFigure(-1, 0xefe7d6, 0x3f5da8);
  nicheFigure(1, 0xe6dcc6, 0x6d5a3c);

  /* --- pipe organ against the right sanctuary wall --- */
  const organZ = -11.1;
  b.box(0.6, 5.6, 3.4, M.wood(2, 3, 0x72452c), 8.72, 2.8 + 0.45, organZ);
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.92, roughness: 0.26, envMapIntensity: 1.4 });
  for (let i = 0; i < 9; i += 1) {
    const h = 2.3 + Math.sin((i / 8) * Math.PI) * 2.5;
    b.cyl(0.075, 0.095, h, 12, pipeMat, 8.32, 0.45 + h / 2, organZ + 1.5 - i * 0.375);
  }
  b.rect(8.4, organZ, 1.2, 3.6);

  /* --- plants and tall candles flanking the sanctuary --- */
  for (const side of [-1, 1]) {
    b.cyl(0.05, 0.13, 1.35, 10, M.brass(), side * 2.75, 1.12, -12.85);
    b.cyl(0.03, 0.03, 0.34, 8, M.wax(), side * 2.75, 1.96, -12.85);
    b.flame(side * 2.75, 2.16, -12.85, { scale: 1.05 });
    b.cyl(0.3, 0.24, 0.36, 16, M.dark(0x3a2a20), side * 3.78, 0.63, -12.95);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      b.add(new THREE.ConeGeometry(0.09, 0.9 + (i % 3) * 0.3, 7), M.leaf(0x2f5d3a, true), {
        x: side * 3.78 + Math.cos(a) * 0.15,
        y: 1.02 + (i % 3) * 0.1,
        z: -12.95 + Math.sin(a) * 0.15,
        rz: Math.cos(a) * 0.32,
        rx: Math.sin(a) * 0.32,
      });
    }
  }

  /* --- gold tabernacle on a white marble plinth behind the altar --- */
  const tabernacleMat = new THREE.MeshStandardMaterial({
    color: 0xe2bb6a, metalness: 0.78, roughness: 0.26, emissive: 0x5a3d0c, emissiveIntensity: 0.7, envMapIntensity: 1.4,
  });
  b.box(1.34, 0.62, 0.8, M.marbleWhite(1, 1), 0, 0.76, -13.02);
  b.box(0.92, 0.88, 0.62, tabernacleMat, 0, 1.49, -13.02);
  b.box(0.62, 0.62, 0.04, M.brass(0xf0d79a), 0, 1.49, -12.7);
  // sanctuary lamp on a brass stand beside the altar
  b.cyl(0.05, 0.1, 1.5, 10, M.brass(), 2.6, 1.2, -12.1);
  b.cyl(0.24, 0.16, 0.1, 12, M.brass(), 2.6, 1.96, -12.1);
  b.sphere(0.15, M.brass(0xd7b16a), 2.6, 2.08, -12.1);
  b.flame(2.6, 2.22, -12.1, { scale: 1.0 });
  const reredosLight = new THREE.PointLight(0xffe8c4, 10, 13, 2);
  reredosLight.position.set(0, 4.2, -12.4);
  scene.add(reredosLight);
  b.anim.push((t) => { reredosLight.intensity = 9.6 + Math.sin(t * 0.9) * 0.5; });
  const sanctuaryLight = new THREE.PointLight(0xffbf80, 6, 9, 2);
  sanctuaryLight.position.set(2.6, 2.2, -12.1);
  scene.add(sanctuaryLight);
  b.anim.push((t) => { sanctuaryLight.intensity = 5.6 + Math.sin(t * 2.4) * 0.5; });

  // pews
  const pewRows = [-5.9, -4.2, -2.5, 2.3, 4.0, 5.7, 7.4];
  const pewMat = M.wood(3, 1, 0xe0b287);
  const pewDark = M.woodDark(1, 1);
  for (const z of pewRows) {
    for (const side of [-1, 1]) {
      const cx = side * 3.95;
      const g = new THREE.Group();
      g.position.set(cx, 0, z);
      b.group.add(g);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.09, 0.52), pewMat);
      seat.position.y = 0.45;
      seat.castShadow = true;
      seat.receiveShadow = true;
      g.add(seat);
      // The backrest sits on the entrance side (+z) so the seat faces the altar (-z),
      // and the kneeler lies in front of the seat, toward the altar.
      const back = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.62, 0.09), pewMat);
      back.position.set(0, 0.76, 0.27);
      back.rotation.x = 0.12;
      back.castShadow = true;
      g.add(back);
      const top = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.07, 0.16), pewMat);
      top.position.set(0, 1.08, 0.31);
      top.castShadow = true;
      g.add(top);
      const kneeler = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.07, 0.24), pewDark);
      kneeler.position.set(0, 0.16, -0.46);
      kneeler.castShadow = true;
      g.add(kneeler);
      for (const end of [-1, 1]) {
        const inner = end === -side;
        const panel = new THREE.Mesh(
          inner ? new THREE.BoxGeometry(0.1, 0.5, 0.62) : new THREE.BoxGeometry(0.1, 1.15, 0.7),
          pewDark,
        );
        panel.position.set(end * 2.38, inner ? 0.5 : 0.55, -0.02);
        panel.castShadow = true;
        g.add(panel);
      }
      b.rect(cx, z, 4.85, 1.05);
      // face 0 looks toward -z (the altar); hips sit just in front of the backrest.
      const seatZ = z + 0.04;
      b.seat(cx - side * 1.85, seatZ, 0, 0.47, '의자에 앉기');
    }
  }
  // a pair of candle racks at the front right
  const rackX = 6.35;
  const rackZ = -6.9;
  const rack = new THREE.Group();
  rack.position.set(rackX, 0, rackZ);
  b.group.add(rack);
  const rackIron = b.M.iron();
  for (const dz of [-0.5, 0, 0.5]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.06), rackIron);
    bar.position.set(0, 0.62 + (dz + 0.5) * 0.16, dz);
    bar.castShadow = true;
    rack.add(bar);
  }
  for (const dx of [-0.7, 0.7]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, 0.06), rackIron);
    leg.position.set(dx, 0.42, 0);
    rack.add(leg);
  }
  const tray = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 1.3), b.M.brass(0xb08d52));
  tray.position.y = 0.12;
  tray.castShadow = true;
  tray.receiveShadow = true;
  rack.add(tray);
  b.rect(rackX, rackZ, 1.8, 1.4);
  const candleSpots = [];
  for (let i = 0; i < 12; i += 1) {
    const dx = -0.62 + (i % 4) * 0.42;
    const dz = -0.45 + Math.floor(i / 4) * 0.42;
    candleSpots.push({ x: rackX + dx, z: rackZ + dz, y: 0.62 + Math.floor(i / 4) * 0.08 });
  }
  const candleRackLight = new THREE.PointLight(0xff9c46, 8, 7.5, 2);
  candleRackLight.position.set(rackX, 1.35, rackZ);
  scene.add(candleRackLight);
  b.anim.push((t) => { candleRackLight.intensity = 7.4 + Math.sin(t * 3.1) * 0.7 + Math.sin(t * 7.7) * 0.3; });
  b.station('candle', '초 봉헌', 'candle', rackX - 1.1, rackZ, 2.6, { icon: '🕯️' });
  b.ring(rackX - 1.2, rackZ, 0.85, 0xffc98a, 0.36);

  // confessional (back left)
  const confX = -6.6;
  const confZ = 10.8;
  const conf = new THREE.Group();
  conf.position.set(confX, 0, confZ);
  b.group.add(conf);
  const confWood = b.M.woodDark(2, 2);
  const boxMain = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.7, 1.5), confWood);
  boxMain.position.y = 1.35;
  boxMain.castShadow = true;
  boxMain.receiveShadow = true;
  conf.add(boxMain);
  const topBox = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 1.7), confWood);
  topBox.position.y = 2.79;
  topBox.castShadow = true;
  conf.add(topBox);
  // central curtain
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.9), b.M.cloth(0x4a2230, 0.95));
  curtain.position.set(0, 1.2, 0.77);
  conf.add(curtain);
  // side grilles
  for (const side of [-1, 1]) {
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), b.M.iron());
    grille.position.set(side * 0.85, 1.5, 0.77);
    conf.add(grille);
  }
  b.rect(confX, confZ, 2.7, 1.7);
  b.station('confession', '고해소 둘러보기', 'confession', confX, confZ + 1.25, 2.3, { icon: '🕊️' });
  b.ring(confX, confZ + 1.3, 0.8, 0xcfd8ff, 0.3);
  const confLight = new THREE.PointLight(0xffcf9a, 2.6, 4.5, 2);
  confLight.position.set(confX, 2.2, confZ + 1.0);
  scene.add(confLight);
  b.flame(confX + 1.1, 2.3, confZ + 0.8, { scale: 0.8 });

  // holy water font near the door
  b.cyl(0.35, 0.28, 0.8, 12, M.stone(1, 1, 0xbfb3a2), 3.6, 0.4, 12.4);
  b.cyl(0.42, 0.42, 0.12, 12, M.water(), 3.6, 0.86, 12.4);
  b.circle(3.6, 12.4, 0.5);
  b.station('exit', '마당으로 나가기', 'door', 0, 13.2, 2.4, { to: 0, auto: true, icon: '🚪' });
  b.ring(0, 13.1, 0.95, 0xffe0a8, 0.3);

  // candles from saved prayers
  const lit = Math.min(candleSpots.length, candleCount);
  for (let i = 0; i < lit; i += 1) {
    const spot = candleSpots[i];
    b.cyl(0.026, 0.03, 0.13, 8, M.wax(0xf3e3c6), spot.x, spot.y + 0.06, spot.z);
    b.flame(spot.x, spot.y + 0.16, spot.z, { scale: 0.95 });
  }
  b.candleSlots = candleSpots;

  // dust motes
  const dustCount = 220;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = mulberryLocal(77);
  for (let i = 0; i < dustCount; i += 1) {
    dustPos[i * 3] = (dustSeed() - 0.5) * 15;
    dustPos[i * 3 + 1] = 0.6 + dustSeed() * 7.4;
    dustPos[i * 3 + 2] = -12 + dustSeed() * 24;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.045, map: T.dust, color: 0xfff0d0, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  b.group.add(dust);
  const dustBase = dustPos.slice();
  b.anim.push((t) => {
    const arr = dust.geometry.attributes.position.array;
    for (let i = 0; i < dustCount; i += 1) {
      arr[i * 3] = dustBase[i * 3] + Math.sin(t * 0.12 + i * 0.7) * 0.5;
      arr[i * 3 + 1] = dustBase[i * 3 + 1] + Math.sin(t * 0.2 + i * 1.3) * 0.3;
      arr[i * 3 + 2] = dustBase[i * 3 + 2] + Math.cos(t * 0.1 + i * 0.4) * 0.5;
    }
    dust.geometry.attributes.position.needsUpdate = true;
  });

  scene.background = T.skyInterior;
  scene.fog = new THREE.FogExp2(0xded6c6, 0.009);
  scene.environment = T.env;
  scene.environmentIntensity = 0.6;

  scene.add(new THREE.HemisphereLight(0xf2f7ff, 0xd9cbb4, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.3);
  sun.position.set(9, 26, 5);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -13;
  sun.shadow.camera.right = 13;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -16;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 55;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0xdce9ff, 1.0);
  fill.position.set(-10, 10, 8);
  scene.add(fill);
  const altarSpot = new THREE.SpotLight(0xfff0d2, 26, 20, 0.6, 0.7, 1.5);
  altarSpot.position.set(0, 8.6, -11.0);
  altarSpot.target.position.set(0, 1.1, -12.2);
  scene.add(altarSpot);
  scene.add(altarSpot.target);

  // wall sconces
  for (const side of [-1, 1]) {
    const z = side > 0 ? 6 : -3;
    b.box(0.18, 0.5, 0.18, M.brass(), side * 8.35, 3.7, z);
    b.flame(side * 8.2, 4.05, z, { scale: 0.9 });
    const l = new THREE.PointLight(0xffb066, 6.5, 10, 2);
    l.position.set(side * 8.1, 4.0, z);
    scene.add(l);
  }
  // hanging lamps over the nave
  for (const z of [1.6, 7.8]) {
    b.cyl(0.012, 0.012, 6.0, 6, M.brass(0x8f7136), 0, 9.6, z, { cast: false });
    b.add(new THREE.ConeGeometry(0.44, 0.34, 14, 1, true), M.brass(0x8f7136), { x: 0, y: 6.5, z, cast: false });
    b.sphere(0.15, M.wax(0xffe9c4), 0, 6.36, z, { cast: false });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: T.glow, color: 0xffc98a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7,
    }));
    glow.position.set(0, 6.36, z);
    glow.scale.set(2.2, 2.2, 1);
    b.group.add(glow);
    const lampLight = new THREE.PointLight(0xffc98a, 10, 12, 2);
    lampLight.position.set(0, 6.3, z);
    scene.add(lampLight);
    b.anim.push((t) => { lampLight.intensity = 9.4 + Math.sin(t * 1.7 + z) * 0.6; });
  }
  scene.add(new THREE.AmbientLight(0xcfd6e2, 0.55));
  const backWash = new THREE.PointLight(0xffd9ae, 8, 13, 2);
  backWash.position.set(0, 8.2, Z0 + 2.4);
  scene.add(backWash);
  // soft coloured light coming from the two window walls
  for (const side of [-1, 1]) {
    const cLight = new THREE.PointLight(side > 0 ? 0xffcf9a : 0x9fc0ff, 5.0, 16, 2);
    cLight.position.set(side * 7.6, 6.2, side > 0 ? 1.0 : -3.0);
    scene.add(cLight);
  }

  return {
    id: 1,
    name: '성당 내부',
    icon: '⛪',
    scene,
    bounds: { minX: -8.2, maxX: 8.2, minZ: -13.9, maxZ: 13.4 },
    floorHeight: (x, z) => (z < -9.35 ? 0.45 : z < -8.5 ? 0.45 * (( -8.5 - z) / 0.85) : 0),
    obstacles: b.obstacles,
    seats: b.seats,
    stations: b.stations,
    flames: b.flames,
    anim: b.anim,
    markers: b.markers,
    spawn: { x: 0, z: 12.6, facing: 0 },
    cameraBounds: { minX: -8.3, maxX: 8.3, minZ: -14.4, maxZ: 13.2 },
    sky: T.skyInterior,
    candleSlots: candleSpots,
    exposure: 1.22,
  };
}

/* --------------------------------- garden -------------------------------- */

export function buildGarden(scene, M, T) {
  const b = new Builder(scene, M, T);
  const rand = mulberryLocal(555);

  b.box(52, 0.4, 52, M.grass(20, 20, 0xd2dcc2), 0, -0.2, 3, { cast: false });
  // winding path
  for (let i = 0; i < 12; i += 1) {
    const t = i / 11;
    const z = 14 - t * 20;
    const x = Math.sin(t * 3.2) * 1.9;
    b.box(2.6, 0.05, 2.4, M.cobble(1, 1, 0xd7d0c2), x, 0.02, z, { cast: false, ry: Math.sin(t * 3.2) * 0.25 });
  }
  // clearing in front of the grotto
  b.box(11, 0.05, 7, M.cobble(4, 3, 0xcfc8ba), 0, 0.02, -6.2, { cast: false });

  // grotto rocks in an arch
  const grottoZ = -10.6;
  const rockMat = M.rock(1, 1, 0xa8a196);
  for (let i = 0; i < 30; i += 1) {
    const a = (i / 30) * Math.PI * 1.98 - 0.05;
    const r = 3.3;
    const x = Math.cos(a) * r;
    const y = 0.4 + Math.sin(a) * r;
    if (Math.abs(x) < 1.6 && Math.sin(a) < 0.15) continue;
    const geo = new THREE.DodecahedronGeometry(0.9 + rand() * 0.5, 0);
    const mesh = b.add(geo, rockMat, { x: x, y: Math.max(0.4, y * 0.72), z: grottoZ + (rand() - 0.5) * 1.2, ry: rand() * TAU, cast: true, receive: true });
    mesh.scale.set(1.3 + rand() * 0.6, 1.0 + rand() * 0.5, 1.2 + rand() * 0.5);
  }
  // boulder cluster on top
  for (let i = 0; i < 12; i += 1) {
    const geo = new THREE.DodecahedronGeometry(1.0 + rand() * 0.8, 0);
    b.add(geo, rockMat, {
      x: (rand() - 0.5) * 7.2, y: 3.0 + rand() * 1.6, z: grottoZ - 1.3 + (rand() - 0.5) * 1.8, ry: rand() * TAU,
    }).scale.set(1.4, 0.9, 1.2);
  }
  // cave darkness
  b.box(4.6, 4.0, 1.2, M.dark(0x080a0c), 0, 2.0, grottoZ - 1.6, { cast: false, receive: false });
  b.rect(0, grottoZ - 0.2, 9.0, 2.8);
  // side rocks to block walking through the arch walls
  b.rect(-3.9, grottoZ + 0.4, 3.0, 3.2);
  b.rect(3.9, grottoZ + 0.4, 3.0, 3.2);

  // statue of Mary
  maryStatue(b, 0, grottoZ + 0.9);
  b.circle(0, grottoZ + 0.9, 0.78);
  b.station('rosary', '묵주기도', 'rosary', 0, -6.6, 3.2, { prayer: '묵주기도 한 단', icon: '📿' });
  b.ring(0, -6.6, 1.1, 0xc9d8ff, 0.42);

  // votive candles at the grotto
  for (let i = 0; i < 6; i += 1) {
    const x = -1.4 + i * 0.56;
    b.box(0.16, 0.2, 0.16, M.cloth(0x7a1d18, 0.5), x, 0.1, grottoZ + 1.9);
    b.flame(x, 0.3, grottoZ + 1.9, { scale: 0.9 });
  }
  const candleLight = new THREE.PointLight(0xffa34c, 3.4, 6, 2);
  candleLight.position.set(0, 1.1, grottoZ + 2.0);
  scene.add(candleLight);
  b.anim.push((t) => { candleLight.intensity = 3.1 + Math.sin(t * 2.7) * 0.35 + Math.sin(t * 6.1) * 0.18; });

  // rosary stones in front of the statue
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * TAU;
    b.sphere(0.07, M.marbleWhite(1, 1), Math.cos(a) * 0.85, 0.07, -6.6 + Math.sin(a) * 0.55);
  }

  // path lamps
  lampPost(b, -2.6, 8.5, 2.6);
  lampPost(b, 2.8, 3.0, 2.6);
  lampPost(b, -4.8, -2.4, 2.6);
  // benches looking at the statue (backrest toward the path, gaze toward the grotto)
  const benchA = { x: -4.4, z: -4.2, ry: 0.45 + Math.PI };
  const benchB = { x: 4.6, z: -4.4, ry: -0.5 + Math.PI };
  bench(b, benchA.x, benchA.z, benchA.ry, '의자에 앉기');
  bench(b, benchB.x, benchB.z, benchB.ry, '의자에 앉기');
  b.station('bench', '의자에 앉기', 'seat', benchB.x, benchB.z, 2.0, { seat: { x: benchB.x, z: benchB.z, facing: benchB.ry + Math.PI, height: 0.47 } });
  b.station('walk', '산책길에서 묵상', 'prayer', 6.6, 5.2, 2.6, { prayer: '산책길에서 묵상', icon: '🌾' });
  b.ring(6.6, 5.2, 0.9, 0xd8e4c0, 0.3);
  b.station('exit', '마당으로 돌아가기', 'door', 0, 14.2, 2.4, { to: 0, auto: true, icon: '🚪' });
  b.ring(0, 13.9, 0.95, 0xffe0a8, 0.3);

  // trees, bushes, flowers
  const spots = [[-7.6, 8.6, 1.2], [-9.2, 1.4, 1.0], [-7.2, -6.4, 0.95], [8.0, 9.4, 1.1], [9.4, 2.2, 0.9], [7.6, -7.2, 1.0], [-10.6, -2.4, 0.85], [10.6, 12.2, 0.9]];
  spots.forEach(([x, z, s], i) => tree(b, x, z, s, i * 11 + 2));
  for (let i = 0; i < 16; i += 1) {
    const bx = (rand() - 0.5) * 26;
    const bz = -8 + (rand() - 0.5) * 30;
    if (bz < -3.5 && Math.abs(bx) < 4.2) continue;
    bush(b, bx, bz, 0.8 + rand() * 0.8, i + 20);
  }
  const flowerColors = [0xe8b7c6, 0xf0e2a8, 0xcbd8f0, 0xf3c9a8, 0xffffff];
  const flowerGeo = new THREE.SphereGeometry(0.055, 6, 5);
  for (let i = 0; i < 70; i += 1) {
    const x = (rand() - 0.5) * 20;
    const z = -7 + rand() * 20;
    if (Math.abs(x) < 2.2 && z > -8 && z < 15) continue;
    b.sphere(0.05, M.cloth(flowerColors[i % flowerColors.length], 0.8), x, 0.18, z);
    b.cyl(0.008, 0.008, 0.18, 4, M.leaf(0x3d5a34), x, 0.09, z, { cast: false });
  }

  // fireflies
  const count = 110;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = (rand() - 0.5) * 26;
    pos[i * 3 + 1] = 0.3 + rand() * 3.2;
    pos[i * 3 + 2] = -9 + rand() * 22;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const fireflies = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.1, map: T.glow, color: 0xd8ecb0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  b.group.add(fireflies);
  const base = pos.slice();
  b.anim.push((t) => {
    const arr = fireflies.geometry.attributes.position.array;
    for (let i = 0; i < count; i += 1) {
      arr[i * 3] = base[i * 3] + Math.sin(t * 0.3 + i * 1.2) * 1.0;
      arr[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.6 + i * 2.1) * 0.4;
      arr[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.25 + i * 0.6) * 1.0;
    }
    fireflies.geometry.attributes.position.needsUpdate = true;
  });

  scene.background = T.sky;
  scene.fog = new THREE.FogExp2(0x101a22, 0.016);
  scene.environment = T.env;
  scene.environmentIntensity = 0.3;
  scene.add(new THREE.HemisphereLight(0x9db6d8, 0x2f3a26, 1.0));
  const moonLight = new THREE.DirectionalLight(0xbed0ee, 2.1);
  moonLight.position.set(10, 20, -12);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  moonLight.shadow.camera.left = -16;
  moonLight.shadow.camera.right = 16;
  moonLight.shadow.camera.top = 18;
  moonLight.shadow.camera.bottom = -12;
  moonLight.shadow.camera.near = 1;
  moonLight.shadow.camera.far = 60;
  moonLight.shadow.bias = -0.0006;
  moonLight.shadow.normalBias = 0.03;
  scene.add(moonLight);
  const statueSpot = new THREE.SpotLight(0xfff1d2, 15, 18, 0.5, 0.85, 1.4);
  statueSpot.position.set(0, 6.6, -3.6);
  statueSpot.target.position.set(0, 1.2, -9.7);
  scene.add(statueSpot);
  scene.add(statueSpot.target);
  // soft warm fill so the white robe and pale mantle stay readable at night
  const statueFill = new THREE.PointLight(0xfff0d8, 3.6, 7.0, 2);
  statueFill.position.set(0, 2.0, grottoZ + 2.2);
  scene.add(statueFill);
  b.anim.push((t) => { statueFill.intensity = 3.4 + Math.sin(t * 1.4) * 0.2; });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff4d8 }));
  moon.position.set(18, 26, -38);
  b.group.add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.halo, color: 0xffe9c0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
  moonGlow.position.copy(moon.position);
  moonGlow.scale.set(18, 18, 1);
  b.group.add(moonGlow);

  return {
    id: 2,
    name: '성모동산',
    icon: '🌿',
    scene,
    bounds: { minX: -11.4, maxX: 11.4, minZ: -7.0, maxZ: 14.8 },
    floorHeight: () => 0.07,
    obstacles: b.obstacles,
    seats: b.seats,
    stations: b.stations,
    flames: b.flames,
    anim: b.anim,
    markers: b.markers,
    spawn: { x: 0, z: 13.2, facing: 0 },
    cameraBounds: { minX: -12.5, maxX: 12.5, minZ: -8.5, maxZ: 16.5 },
    sky: T.sky,
    exposure: 1.02,
  };
}
