import THREE from './three-loader.js?v=261203113039';
import { repeat } from './textures.js?v=261203113039';
import { buildNicheStatue, buildGardenStatue, buildCrucifix } from './statue-kit.js?v=261203113039';
import { buildSurroundings } from './surroundings.js?v=261203113039';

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
    // 스테인드글라스는 '뒤에서 빛이 통과하는' 판이라 조명 대신 스스로 빛나게 둔다.
    // (조명을 받으면 밝은 성당 안에서 색이 허옇게 날아간다.)
    glass: (tex, intensity = 1.05, tint = 0x000000) => get(`glass|${textureKey(tex)}|${intensity}|${tint}`, () => std({
      map: tex, color: tint, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: intensity,
      roughness: 0.55, metalness: 0.0, envMapIntensity: 0.3, side: THREE.DoubleSide,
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

/* A lancet outline written into a Shape/Path: square sill, semicircular head. */
function lancetPath(target, w, h, dx = 0, dy = 0) {
  const r = w / 2;
  target.moveTo(dx - r, dy);
  target.lineTo(dx + r, dy);
  target.lineTo(dx + r, dy + h - r);
  target.absarc(dx, dy + h - r, r, 0, Math.PI, false);
  target.lineTo(dx - r, dy);
  return target;
}

/* A carved stone surround whose inner edge is the exact lancet opening. */
function lancetRingGeometry(w, h, t, depth, bevel = 0.016) {
  const outer = new THREE.Shape();
  lancetPath(outer, w + 2 * t, h + 2 * t, 0, -t);
  const hole = new THREE.Path();
  lancetPath(hole, w, h, 0, 0);
  outer.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 48,
  });
  geo.computeVertexNormals();
  return geo;
}

/* 성당 안 세장창: 조각한 석재 테두리 · 깊은 창틀 · 한 장의 스테인드글라스. */
function buildLancetWindow(b, { side, wallX, z, y0, w, h, depth = 0.44, frame = 0.30, tex, glow = 0.95, tint = 0x000000, stone }) {
  const group = new THREE.Group();
  group.position.set(side * wallX, y0, z);
  group.rotation.y = -side * Math.PI / 2;   // local +Z → 방 안쪽
  b.group.add(group);

  // 창틀 — 안쪽 모서리가 유리 윤곽과 같은 세장창 고리
  const surround = new THREE.Mesh(lancetRingGeometry(w, h, frame, depth), stone);
  surround.castShadow = true;
  surround.receiveShadow = true;
  group.add(surround);

  // 앞면에 한 겹 덧두른 몰딩
  const moulding = new THREE.Mesh(lancetRingGeometry(w + 2 * frame, h + 2 * frame, 0.075, 0.055), stone);
  moulding.position.z = depth - 0.022;
  moulding.castShadow = true;
  moulding.receiveShadow = true;
  group.add(moulding);

  // 유리 — 창틀 속으로 0.4m 들어앉아 깊이를 만든다
  const glass = new THREE.Mesh(lancetGeometry(w, h), b.M.glass(tex, glow, tint));
  glass.position.set(0, 0, 0.055);
  glass.castShadow = false;
  glass.receiveShadow = false;
  group.add(glass);

  // 창턱 — 방 안으로 내민 돌 선반과 그 아래 턱
  const sillDepth = depth + 0.16;
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * frame + 0.14, 0.15, sillDepth), stone);
  sill.position.set(0, -frame - 0.055, sillDepth / 2 - 0.10);
  sill.castShadow = true;
  sill.receiveShadow = true;
  group.add(sill);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * frame + 0.18, 0.055, 0.09), stone);
  lip.position.set(0, -frame - 0.012, depth + 0.015);
  lip.castShadow = true;
  group.add(lip);
  return group;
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
    // 걷는 길은 막지 않지만 카메라가 뚫고 지나가면 안 되는 것(나무 잎 덩이 등)
    this.camBlocks = [];
    this.seats = [];
    this.stations = [];
    this.flames = [];
    this.anim = [];
    this.markers = [];
    this.tappables = [];
    // 밤 조명을 한 번에 그리려고 모아 두는 자리 (flushGlowBits)
    this.bollards = [];
    this.stringBulbs = [];
    this.stringWire = [];
    this.pools = [];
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

  /** 카메라만 피해 가는 장애물 — 나무 잎 덩이처럼 걸음은 지나가도 화면은 가리면 안 되는 것 */
  camBlock(x, z, r, top) {
    this.camBlocks.push({ x, z, r, top });
  }

  seat(x, z, facing, height = 0.45, label = '의자에 앉기', approach = null) {
    this.seats.push({ x, z, facing, height, label, approach });
  }

  station(id, label, kind, x, z, radius, extra = {}) {
    this.stations.push({ id, label, kind, x, z, radius, ...extra });
  }

  /** 화면에서 직접 눌러 찾아갈 수 있는 물건 (성수대·십자가의 길 액자). */
  tapable(object, stationId) {
    object.userData.stationId = stationId;
    object.traverse((node) => { node.userData.stationId = stationId; });
    this.tappables.push(object);
    return object;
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
  // 몸이 지나는 자리는 줄기 굵기만큼만 막는다 — 잎 덩이는 키보다 위에 있어
  // 나무 밑으로는 얼마든지 걸어갈 수 있는데, 예전 반경(0.45*scale)은 그 아래를
  // 통째로 막아 "보이는 틈으로 못 간다"는 말이 나왔다.
  b.circle(x, z, 0.24 * scale);
  // 잎 덩이는 걷는 길은 비켜 가되, 카메라가 그 속을 지나가면 화면이 잎으로 덮인다.
  b.camBlock(x, z, 1.45 * scale, trunkH + 2.1 * scale);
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

/* ------------------------------------------------------------------ *
 *  밤 조명 — 클래식 성당 가로등 · 낮은 정원등 · 전구 줄
 *  조명(PointLight)을 마구 늘리면 셰이더가 무거워지므로, 실제 빛은 길을 따라
 *  몇 개만 두고 나머지는 스스로 빛나는 유리와 더한빛(글로우)으로 채운다.
 *  가로등은 조각을 하나의 지오메트리로 합쳐(꼭짓점 색) 드로우콜을 아낀다.
 * ------------------------------------------------------------------ */

/** 여러 조각을 꼭짓점 색을 가진 지오메트리 하나로 합친다. */
function mergeGeos(parts) {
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

const LAMP = { height: 3.1, headY: 2.62 };
const LAMP_ASSETS = {};

function lampMaterials() {
  if (LAMP_ASSETS.mat) return LAMP_ASSETS;
  LAMP_ASSETS.mat = new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: 0.62, roughness: 0.4, envMapIntensity: 0.9,
  });
  // 등불 유리 — 밤에도 스스로 따뜻하게 빛난다.
  LAMP_ASSETS.glass = new THREE.MeshStandardMaterial({
    color: 0xffd79a, emissive: 0xffa441, emissiveIntensity: 1.45, roughness: 0.34,
    metalness: 0, transparent: true, opacity: 0.95, side: THREE.DoubleSide,
  });
  return LAMP_ASSETS;
}

/** 가로등 몸체 — 팔각 기단·청동 링·곡선 브래킷·뾰족 지붕·십자가 꼭지. */
function lampFixtureGeometry() {
  if (LAMP_ASSETS.fixture) return LAMP_ASSETS.fixture;
  const iron = 0x2b2d33;
  const ironDark = 0x1e2025;
  const brass = 0xc9a562;
  const stone = 0x9b9384;
  const parts = [];
  const put = (geo, color, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    m.setPosition(x, y, z);
    parts.push({ geo, matrix: m, color });
  };
  // 석재 기단 세 단 + 청동 받침
  put(new THREE.CylinderGeometry(0.34, 0.42, 0.11, 8), stone, 0, 0.055, 0);
  put(new THREE.CylinderGeometry(0.27, 0.34, 0.10, 8), 0xb3ab9b, 0, 0.16, 0);
  put(new THREE.CylinderGeometry(0.18, 0.26, 0.13, 8), 0xc4bcab, 0, 0.275, 0);
  put(new THREE.CylinderGeometry(0.13, 0.18, 0.06, 10), brass, 0, 0.37, 0);
  // 기둥 — 아래가 굵고 위로 가늘게, 두 곳에 청동 띠
  const shaftH = LAMP.headY - 0.44;
  put(new THREE.CylinderGeometry(0.05, 0.075, shaftH, 10), iron, 0, 0.40 + shaftH / 2, 0);
  put(new THREE.CylinderGeometry(0.088, 0.088, 0.035, 10), brass, 0, 0.40 + shaftH * 0.45, 0);
  put(new THREE.CylinderGeometry(0.085, 0.1, 0.05, 10), brass, 0, LAMP.headY - 0.06, 0);
  // 두 갈래 곡선 브래킷 — 끝에 작은 등을 매단다
  for (const s of [-1, 1]) {
    const arc = new THREE.TorusGeometry(0.23, 0.019, 5, 12, Math.PI * 0.86);
    put(arc, ironDark, s * 0.23, LAMP.headY - 0.30, 0, 0, 0, s > 0 ? -0.15 : Math.PI + 0.15);
    put(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 4), ironDark, s * 0.44, LAMP.headY - 0.48, 0);
    // 작은 등 받침과 지붕
    put(new THREE.CylinderGeometry(0.055, 0.075, 0.03, 6), brass, s * 0.44, LAMP.headY - 0.56, 0);
    put(new THREE.ConeGeometry(0.085, 0.075, 6), ironDark, s * 0.44, LAMP.headY - 0.40, 0);
    put(new THREE.CylinderGeometry(0.01, 0.01, 0.05, 4), brass, s * 0.44, LAMP.headY - 0.34, 0);
  }
  // 머리 — 육각 등틀의 위아래 테와 세로 살
  const lampBase = LAMP.headY + 0.06;
  put(new THREE.CylinderGeometry(0.185, 0.13, 0.05, 6), brass, 0, lampBase, 0);
  put(new THREE.CylinderGeometry(0.145, 0.185, 0.05, 6), brass, 0, lampBase + 0.40, 0);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + Math.PI / 6;
    put(new THREE.BoxGeometry(0.018, 0.38, 0.018), brass, Math.cos(a) * 0.165, lampBase + 0.2, Math.sin(a) * 0.165);
  }
  // 뾰족 지붕과 꼭지 십자
  put(new THREE.ConeGeometry(0.235, 0.2, 6), ironDark, 0, lampBase + 0.50, 0);
  put(new THREE.CylinderGeometry(0.06, 0.09, 0.05, 6), brass, 0, lampBase + 0.62, 0);
  put(new THREE.SphereGeometry(0.035, 8, 6), brass, 0, lampBase + 0.68, 0);
  put(new THREE.BoxGeometry(0.022, 0.13, 0.022), brass, 0, lampBase + 0.77, 0);
  put(new THREE.BoxGeometry(0.078, 0.022, 0.022), brass, 0, lampBase + 0.81, 0);
  LAMP_ASSETS.fixture = mergeGeos(parts);
  return LAMP_ASSETS.fixture;
}

function lampGlassGeometry() {
  if (LAMP_ASSETS.glassGeo) return LAMP_ASSETS.glassGeo;
  const lampBase = LAMP.headY + 0.08;
  const parts = [];
  // 육각 등불 유리
  parts.push({
    geo: new THREE.CylinderGeometry(0.145, 0.185, 0.36, 6, 1, true),
    matrix: new THREE.Matrix4().makeTranslation(0, lampBase + 0.2, 0),
    color: 0xffffff,
  });
  // 브래킷에 매단 작은 등 유리
  for (const s of [-1, 1]) {
    parts.push({
      geo: new THREE.CylinderGeometry(0.05, 0.07, 0.15, 6, 1, true),
      matrix: new THREE.Matrix4().makeTranslation(s * 0.44, LAMP.headY - 0.48, 0),
      color: 0xffffff,
    });
  }
  LAMP_ASSETS.glassGeo = mergeGeos(parts);
  return LAMP_ASSETS.glassGeo;
}

/** 성당 외벽에 다는 작은 청동 벽등 — 문 양옆 필러스에 따뜻한 점을 찍는다. */
function wallLantern(b, { x, y, z, side = 1, glow = 0.85 }) {
  const brass = b.M.brass(0xc9a562);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.26), brass);
  arm.position.set(x, y + 0.18, z - 0.13 * side);
  b.group.add(arm);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.26, 6, 1, true), lampMaterials().glass);
  cage.position.set(x, y, z - 0.28 * side);
  b.group.add(cage);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.1, 6), b.M.iron());
  cap.position.set(x, y + 0.18, z - 0.28 * side);
  cap.castShadow = true;
  b.group.add(cap);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.halo, color: 0xffc07a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: glow,
  }));
  halo.position.set(x, y, z - 0.28 * side);
  halo.scale.set(1.5, 1.5, 1);
  halo.renderOrder = 4;
  b.group.add(halo);
  b.anim.push((t) => { halo.material.opacity = glow * (0.88 + Math.sin(t * 3.4 + x) * 0.07); });
}

/**
 * 마당·동산의 클래식 가로등. 아래에 매단 꽃바구니와 바닥의 따뜻한 빛 웅덩이까지.
 * withLight면 길을 실제로 비추는 점광원을 하나 둔다(많이 두면 무거워진다).
 */
function lampPost(b, x, z, height = 3.1, withLight = true) {
  const { mat, glass } = lampMaterials();
  const s = height / LAMP.height;
  const body = new THREE.Mesh(lampFixtureGeometry(), mat);
  body.position.set(x, 0, z);
  body.scale.setScalar(s);
  body.castShadow = true;
  body.receiveShadow = false;
  b.group.add(body);
  const bulb = new THREE.Mesh(lampGlassGeometry(), glass);
  bulb.position.set(x, 0, z);
  bulb.scale.setScalar(s);
  b.group.add(bulb);
  // 등 아래 매단 꽃바구니 — 따뜻한 불빛에 꽃이 배어 보인다
  const basketY = LAMP.headY * s - 0.62;
  for (const side of [-1, 1]) {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 4), b.M.iron());
    wire.position.set(x + side * 0.13, basketY + 0.20, z);
    wire.rotation.z = 0.34 * side;
    b.group.add(wire);
  }
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.1, 0.14, 10), b.M.woodDark(1, 1));
  basket.position.set(x, basketY, z);
  basket.castShadow = true;
  b.group.add(basket);
  const petalTones = [0xf4e3c8, 0xf0c0cc, 0xfbeed8, 0xe8b7c6];
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), b.M.cloth(petalTones[i % 4], 0.85));
    dot.position.set(x + Math.cos(a) * 0.1, basketY + 0.09 + (i % 3) * 0.03, z + Math.sin(a) * 0.1);
    b.group.add(dot);
  }
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + 0.4;
    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.26, 3), b.M.leaf(0x4a6b3e, true));
    vine.position.set(x + Math.cos(a) * 0.14, basketY - 0.16, z + Math.sin(a) * 0.14);
    b.group.add(vine);
  }
  // 등불 번짐과 바닥 빛 웅덩이
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.halo, color: 0xffc078, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9,
  }));
  glow.position.set(x, (LAMP.headY + 0.24) * s, z);
  glow.scale.set(2.6 * s, 2.6 * s, 1);
  glow.renderOrder = 4;
  b.group.add(glow);
  b.pools.push({ x, z, r: 2.5 * s, opacity: 0.5 });
  let light = null;
  if (withLight) {
    light = new THREE.PointLight(0xffb066, 10.5, 12, 2);
    light.position.set(x, (LAMP.headY + 0.24) * s, z);
    b.group.add(light);
  }
  b.anim.push((t) => {
    const flicker = 0.9 + 0.1 * Math.sin(t * 6.3 + x) + 0.05 * Math.sin(t * 13.1 + z);
    glow.material.opacity = 0.78 * flicker;
    if (light) light.intensity = 10.2 * flicker;
  });
  b.circle(x, z, 0.3);
}

/**
 * 길을 따라 낮게 서는 정원등(볼라드 랜턴). 드로우콜을 아끼려고 한 번에 모아
 * flushGlowBits에서 인스턴스로 그린다.
 */
function bollardLantern(b, x, z, { scale = 1, light = false } = {}) {
  b.bollards.push({ x, z, s: scale });
  if (light) {
    const l = new THREE.PointLight(0xffb877, 3.4, 5.6, 2);
    l.position.set(x, 0.72 * scale, z);
    b.group.add(l);
    b.anim.push((t) => { l.intensity = 3.2 + Math.sin(t * 4.1 + x * 2.1) * 0.25; });
  }
  b.circle(x, z, 0.16 * scale);
}

/** 나뭇가지·울타리·아치를 잇는 따뜻한 전구 줄. */
function stringLights(b, a, c, { sag = 0.55, bulbs = 16, sway = 0.0 } = {}) {
  for (let i = 0; i <= bulbs; i += 1) {
    const t = i / bulbs;
    const x = a[0] + (c[0] - a[0]) * t;
    const z = a[2] + (c[2] - a[2]) * t;
    const baseY = a[1] + (c[1] - a[1]) * t;
    const y = baseY - sag * Math.sin(Math.PI * t) + sway * Math.sin(t * Math.PI * 2 + a[0]) * 0.04;
    b.stringBulbs.push({ x, y, z, s: 1 + (i % 3) * 0.12, phase: i * 0.7 + a[0] * 3 + z * 0.5, color: i % 5 === 0 ? 0xfff0cf : 0xffc880, swing: Math.sin(t * Math.PI) * 0.03 + 0.012, tx: x, tz: z, ty: y, t: t, ax: a[0], az: a[2], cx: c[0], cz: c[2] });
    if (i < bulbs) {
      const t2 = (i + 1) / bulbs;
      const x2 = a[0] + (c[0] - a[0]) * t2;
      const z2 = a[2] + (c[2] - a[2]) * t2;
      const y2 = a[1] + (c[1] - a[1]) * t2 - sag * Math.sin(Math.PI * t2) + sway * Math.sin(t2 * Math.PI * 2 + a[0]) * 0.04;
      b.stringWire.push(x, y, z, x2, y2, z2);
    }
  }
}

/**
 * 돌문·아치에 감긴 장미 덩굴과 따뜻한 전구 줄.
 * 기둥을 타고 오르는 줄기 두 가닥과 아치를 타고 넘는 줄기 한 가닥, 그 위의
 * 잎·장미와, 아치 아래로 늘어진 전구 두 줄. 한 번에 그리도록 병합한다.
 */
function gateRoseVine(b, { x, z0, z1, topY, radius = 1.28 }) {
  const leaves = [];
  const blooms = [];
  const vines = [];
  const rand = mulberryLocal(4181);
  const addVine = (pts, tube = 0.026) => {
    vines.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, tube, 5, false), matrix: null, color: 0x3f4c31 });
    // 줄기를 따라 잎과 장미를 흩어 심는다
    for (let i = 2; i < pts.length - 1; i += 1) {
      const p = pts[i];
      const n = pts[i + 1];
      const dir = new THREE.Vector3().subVectors(n, p).normalize();
      const out = new THREE.Vector3(p.x - x, 0, 0).normalize();
      const side = new THREE.Vector3(1, 0, 0).multiplyScalar(rand() < 0.5 ? 1 : -1);
      const leafGeo = new THREE.ConeGeometry(0.055, 0.16, 4);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x + out.x * 0.05 + side.x * 0.02, p.y + (rand() - 0.5) * 0.04, p.z + (rand() - 0.5) * 0.08),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(
          (rand() - 0.5) * 1.1, rand() * Math.PI * 2, (rand() - 0.5) * 0.9,
        )),
        new THREE.Vector3(1, 1, 1),
      );
      leaves.push({ geo: leafGeo, matrix: m, color: rand() < 0.5 ? 0x3c5a36 : 0x47683d });
      if (rand() < 0.3) {
        const r = 0.045 + rand() * 0.02;
        blooms.push({
          geo: new THREE.SphereGeometry(r, 7, 5),
          matrix: new THREE.Matrix4().makeTranslation(p.x + out.x * 0.1, p.y + 0.03, p.z + (rand() - 0.5) * 0.1),
          color: rand() < 0.55 ? 0xd98ea2 : 0xe8c3c9,
        });
      }
    }
  };
  // 기둥을 감아 오르는 두 가닥 — 기둥 크기(0.8)보다 살짝 바깥
  for (const zc of [z0, z1]) {
    const phase = rand() * Math.PI * 2;
    const pts = [];
    for (let i = 0; i <= 44; i += 1) {
      const t = i / 44;
      const a = phase + t * Math.PI * 2 * 3.1;
      pts.push(new THREE.Vector3(x + Math.cos(a) * 0.55, 0.1 + t * (topY - 0.25), zc + Math.sin(a) * 0.55));
    }
    addVine(pts, 0.028);
    // 한 가닥 더 감아 덩굴이 풍성해 보이게
    const pts2 = pts.map((q, i) => new THREE.Vector3(
      x + Math.cos(i * 0.42 + phase) * 0.6, q.y * 0.94 + 0.06, q.z + Math.sin(i * 0.42 + phase) * 0.06,
    ));
    addVine(pts2, 0.022);
  }
  // 아치를 타고 넘는 줄기 — 문틀 바깥을 따라 반원으로
  const archPts = [];
  for (let i = 0; i <= 30; i += 1) {
    const a = Math.PI - (i / 30) * Math.PI;
    archPts.push(new THREE.Vector3(x + 0.1 + Math.sin(i * 1.7) * 0.03, topY + Math.sin(a) * (radius + 0.06), 9.2 + Math.cos(a) * (radius + 0.06)));
  }
  addVine(archPts, 0.03);

  const vineMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02 });
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.02 });
  const bloomMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.02, emissive: 0x2a0d13, emissiveIntensity: 0.35 });
  for (const [parts, mat] of [[vines, vineMat], [leaves, leafMat], [blooms, bloomMat]]) {
    const mesh = new THREE.Mesh(mergeGeos(parts), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    b.group.add(mesh);
  }

  // 아치 아래로 늘어진 전구 두 줄과, 아치를 따라 흐르는 전구
  stringLights(b, [x + 0.18, topY + 0.1, z0 + 0.12], [x + 0.18, topY + 0.1, z1 - 0.12], { sag: 0.62, bulbs: 20 });
  stringLights(b, [x + 0.3, topY - 0.5, z0 + 0.2], [x + 0.3, topY - 0.5, z1 - 0.2], { sag: 0.34, bulbs: 16 });
  for (let i = 0; i <= 14; i += 1) {
    const a = Math.PI - (i / 14) * Math.PI;
    b.stringBulbs.push({
      x: x + 0.24, y: topY + Math.sin(a) * (radius + 0.2), z: 9.2 + Math.cos(a) * (radius + 0.2),
      s: 1.05, phase: i * 0.9, color: i % 4 === 0 ? 0xfff2d6 : 0xffc880, swing: 0.008,
      tx: x + 0.24, tz: 9.2 + Math.cos(a) * (radius + 0.2), ty: topY + Math.sin(a) * (radius + 0.2), t: i / 14,
      ax: x + 0.24, az: 9.2 + radius, cx: x + 0.24, cz: 9.2 - radius,
    });
  }
}

/** 모아 둔 정원등·전구·바닥 빛 웅덩이를 인스턴스로 한꺼번에 그린다. */
function flushGlowBits(b) {  // 낮은 정원등 — 철제 기둥과 켜진 유리함
  if (b.bollards.length) {
    const postParts = [
      { geo: new THREE.CylinderGeometry(0.075, 0.095, 0.03, 8), matrix: new THREE.Matrix4().makeTranslation(0, 0.015, 0), color: 0x8f887a },
      { geo: new THREE.CylinderGeometry(0.028, 0.042, 0.52, 8), matrix: new THREE.Matrix4().makeTranslation(0, 0.29, 0), color: 0x2b2d33 },
      { geo: new THREE.CylinderGeometry(0.055, 0.075, 0.03, 8), matrix: new THREE.Matrix4().makeTranslation(0, 0.545, 0), color: 0xc9a562 },
      { geo: new THREE.ConeGeometry(0.105, 0.07, 6), matrix: new THREE.Matrix4().makeTranslation(0, 0.735, 0), color: 0x1e2025 },
      { geo: new THREE.SphereGeometry(0.016, 6, 5), matrix: new THREE.Matrix4().makeTranslation(0, 0.785, 0), color: 0xc9a562 },
    ];
    const glassParts = [
      { geo: new THREE.CylinderGeometry(0.052, 0.062, 0.16, 6, 1, true), matrix: new THREE.Matrix4().makeTranslation(0, 0.63, 0), color: 0xffffff },
    ];
    const postMesh = new THREE.InstancedMesh(mergeGeos(postParts), lampMaterials().mat, b.bollards.length);
    const glassMesh = new THREE.InstancedMesh(mergeGeos(glassParts), lampMaterials().glass, b.bollards.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    b.bollards.forEach((it, i) => {
      q.setFromEuler(new THREE.Euler(0, it.s * 7.3, 0));
      p.set(it.x, 0, it.z);
      sc.setScalar(it.s);
      m.compose(p, q, sc);
      postMesh.setMatrixAt(i, m);
      glassMesh.setMatrixAt(i, m);
      b.pools.push({ x: it.x, z: it.z, r: 1.05 * it.s, opacity: 0.32 });
    });
    postMesh.instanceMatrix.needsUpdate = true;
    glassMesh.instanceMatrix.needsUpdate = true;
    postMesh.castShadow = true;
    postMesh.receiveShadow = false;
    b.group.add(postMesh);
    b.group.add(glassMesh);
  }

  // 전구 줄 — 선 하나와 빛 알갱이 하나
  if (b.stringWire.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.stringWire), 3));
    const wire = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      color: 0xd8a868, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    b.group.add(wire);
  }
  if (b.stringBulbs.length) {
    const n = b.stringBulbs.length;
    const pos = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const sizes = new Float32Array(n);
    const tmp = new THREE.Color();
    b.stringBulbs.forEach((it, i) => {
      pos[i * 3] = it.x; pos[i * 3 + 1] = it.y; pos[i * 3 + 2] = it.z;
      tmp.setHex(it.color);
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
      sizes[i] = it.s;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.34, map: b.T.halo, vertexColors: true, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    b.group.add(pts);
    const base = pos.slice();
    b.anim.push((t) => {
      const arr = pts.geometry.attributes.position.array;
      for (let i = 0; i < n; i += 1) {
        const it = b.stringBulbs[i];
        const sway = Math.sin(t * 0.75 + it.phase) * it.swing;
        arr[i * 3] = base[i * 3] + sway;
        arr[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 1.3 + it.phase) * 0.012;
        arr[i * 3 + 2] = base[i * 3 + 2] + sway * 0.6;
      }
      pts.geometry.attributes.position.needsUpdate = true;
      mat.opacity = 0.86 + Math.sin(t * 2.1) * 0.06;
    });
  }

  // 바닥에 번지는 따뜻한 빛 웅덩이 — 조명 대신 화면을 밝히는 값싼 방법
  if (b.pools.length) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: b.T.poolWarm, color: 0xffd7a0, transparent: true, opacity: 0.58,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, b.pools.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    b.pools.forEach((it, i) => {
      p.set(it.x, 0.075, it.z);
      sc.set(it.r * 2.4, it.r * 2.4, 1);
      m.compose(p, q, sc);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.renderOrder = 2;
    b.group.add(mesh);
  }
}

/** 벽·종탑을 아래에서 훑고 올라가는 따뜻한 빛(업라이팅). */
function upLight(b, { x, y, z, tx, ty, tz, color = 0xffcf96, intensity = 16, distance = 16, angle = 0.52, penumbra = 0.75 }) {
  const spot = new THREE.SpotLight(color, intensity, distance, angle, penumbra, 1.5);
  spot.position.set(x, y, z);
  spot.target.position.set(tx, ty, tz);
  b.group.add(spot);
  b.group.add(spot.target);
  b.anim.push((t) => { spot.intensity = intensity * (0.97 + Math.sin(t * 1.7 + x) * 0.03); });
  return spot;
}

/** 창에서 밤 마당으로 스며 나오는 빛 — 스프라이트 한 장. */
function windowGlow(b, { x, y, z, sx = 2.2, sy = 3.0, color = 0xffc98a, opacity = 0.32, ry = 0 }) {
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.halo, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity,
  }));
  glow.position.set(x, y, z);
  glow.scale.set(sx, sy, 1);
  glow.renderOrder = 3;
  b.group.add(glow);
  b.anim.push((t) => { glow.material.opacity = opacity * (0.9 + Math.sin(t * 1.3 + x) * 0.08); });
  return glow;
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

/* ------------------------------------------------------------------ *
 *  Detail props — stonework, ironwork, blossom, night light
 *  잔디·조약돌·꽃잎처럼 수가 많은 것은 InstancedMesh로 한 번에 그린다.
 * ------------------------------------------------------------------ */

const GEO = {
  pebble: new THREE.DodecahedronGeometry(0.5, 0),
  tuft: new THREE.ConeGeometry(0.42, 1, 4, 1, true).translate(0, 0.5, 0),
  dot: new THREE.SphereGeometry(0.5, 7, 6),
  leaf: new THREE.ConeGeometry(0.5, 1, 3, 1).translate(0, 0.5, 0),
  petal: new THREE.ConeGeometry(0.36, 1, 4, 1).translate(0, 0.5, 0),
  bar: new THREE.BoxGeometry(1, 1, 1),
  disc: new THREE.CircleGeometry(0.5, 18),
  blob: new THREE.IcosahedronGeometry(0.5, 1),
};

class Scatter {
  constructor() {
    this.buckets = new Map();
  }

  add(key, geo, mat, it) {
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { geo, mat, items: [] };
      this.buckets.set(key, bucket);
    }
    bucket.items.push(it);
  }

  flush(parent, { cast = false, receive = true } = {}) {
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    for (const { geo, mat, items } of this.buckets.values()) {
      if (!items.length) continue;
      const inst = new THREE.InstancedMesh(geo, mat, items.length);
      items.forEach((it, i) => {
        euler.set(it.rx || 0, it.ry || 0, it.rz || 0);
        quat.setFromEuler(euler);
        pos.set(it.x || 0, it.y || 0, it.z || 0);
        const s = it.s === undefined ? 1 : it.s;
        scl.set(it.sx === undefined ? s : it.sx, it.sy === undefined ? s : it.sy, it.sz === undefined ? s : it.sz);
        matrix.compose(pos, quat, scl);
        inst.setMatrixAt(i, matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = cast;
      inst.receiveShadow = receive;
      parent.add(inst);
    }
    this.buckets.clear();
  }
}

function blockedAt(b, x, z, pad = 0.4) {
  for (const o of b.obstacles) {
    if (o.type === 'rect') {
      if (Math.abs(x - o.x) < o.w / 2 + pad && Math.abs(z - o.z) < o.d / 2 + pad) return true;
    } else if (Math.hypot(x - o.x, z - o.z) < o.r + pad) return true;
  }
  return false;
}

/* 잔디밭에 흩뿌리는 풀포기 — 낮은 이끼 덩이와 가끔 솟은 잎 */
function grassTufts(b, s, rand, { x0, x1, z0, z1, count, skip }) {
  const greens = [0x4a6b3a, 0x577a44, 0x3d5a31, 0x648a4c, 0x51703c];
  for (let i = 0; i < count; i += 1) {
    const x = x0 + rand() * (x1 - x0);
    const z = z0 + rand() * (z1 - z0);
    if (skip && skip(x, z)) continue;
    if (blockedAt(b, x, z, 0.1)) continue;
    const tint = greens[i % greens.length];
    const h = 0.11 + rand() * 0.2;
    s.add(`tuft${i % greens.length}`, GEO.tuft, b.M.leaf(tint, true), {
      x, y: -0.01, z, sx: 0.1 + rand() * 0.09, sy: h, sz: 0.1 + rand() * 0.09, ry: rand() * TAU, rz: (rand() - 0.5) * 0.35,
    });
  }
}

/* 잔디에 깔리는 이끼 자리 (지금은 쓰지 않음) */
function lawnMoss(b, s, rand, { x0, x1, z0, z1, count, skip }) {
  const tones = [0x3f5634, 0x36492d, 0x475f39, 0x2f4229];
  for (let i = 0; i < count; i += 1) {
    const x = x0 + rand() * (x1 - x0);
    const z = z0 + rand() * (z1 - z0);
    if (skip && skip(x, z)) continue;
    if (blockedAt(b, x, z, 0.05)) continue;
    s.add(`moss${i % 4}`, GEO.blob, b.M.leaf(tones[i % 4], true), {
      x, y: -0.03, z,
      sx: 0.55 + rand() * 0.8, sy: 0.035, sz: 0.5 + rand() * 0.7,
      ry: rand() * TAU,
    });
  }
}

/* 잔디에 피는 작은 들꽃 */
function wildFlowers(b, s, rand, { x0, x1, z0, z1, count, skip, colors = [0xffffff, 0xf2e7a6, 0xedd3dc] }) {
  for (let i = 0; i < count; i += 1) {
    const x = x0 + rand() * (x1 - x0);
    const z = z0 + rand() * (z1 - z0);
    if (skip && skip(x, z)) continue;
    if (blockedAt(b, x, z, 0.08)) continue;
    const color = colors[(rand() * colors.length) | 0];
    const h = 0.12 + rand() * 0.12;
    s.add(`stem${i % 3}`, GEO.leaf, b.M.leaf(0x3f5c33, false), { x, y: 0, z, sx: 0.012, sy: h, sz: 0.012 });
    s.add(`bloom${color}`, GEO.dot, b.M.cloth(color, 0.8), { x, y: h, z, s: 0.028 + rand() * 0.016 });
  }
}

/* 측백나무 — 길쭉한 원뿔을 층층이 쌓은 사이프러스 */
function conifer(b, x, z, height = 3.4, seed = 0) {
  const rand = mulberryLocal(seed + 31);
  const s = height / 3.4;
  b.cyl(0.07 * s, 0.12 * s, height * 0.3, 6, b.M.woodDark(1, 1), x, height * 0.15, z);
  const tones = [0x27412d, 0x2f4d34, 0x223a28, 0x35553a];
  for (let i = 0; i < 8; i += 1) {
    const t = i / 7;
    const r = (0.62 - t * 0.44) * s;
    const h = (0.92 - t * 0.26) * s;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), b.M.leaf(tones[i % tones.length], true));
    cone.position.set(x + (rand() - 0.5) * 0.05, 0.42 * s + i * 0.38 * s, z + (rand() - 0.5) * 0.05);
    cone.rotation.y = rand() * TAU;
    cone.castShadow = true;
    b.group.add(cone);
  }
  b.circle(x, z, 0.3 * s);
}

/* 석등 — 따뜻한 불빛이 새어 나오는 정원 등 */
function stoneLantern(b, x, z, { height = 1.5, withLight = false, ry = 0 } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  b.group.add(g);
  const stone = new THREE.MeshStandardMaterial({ color: 0xbcb19d, roughness: 0.88, metalness: 0.02 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0xa79c88, roughness: 0.9, metalness: 0.02 });
  const put = (geo, mat, px, py, pz, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.x = rx;
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  put(new THREE.CylinderGeometry(0.3, 0.36, 0.12, 6), stoneDark, 0, 0.06, 0);
  put(new THREE.CylinderGeometry(0.17, 0.22, 0.09, 6), stone, 0, 0.16, 0);
  put(new THREE.CylinderGeometry(0.075, 0.1, height * 0.44, 8), stone, 0, 0.2 + height * 0.22, 0);
  const collarY = 0.2 + height * 0.44;
  put(new THREE.CylinderGeometry(0.2, 0.14, 0.1, 6), stone, 0, collarY + 0.05, 0);
  // 불상(火箱) — 네 기둥 사이로 빛이 보인다
  const lampY = collarY + 0.1;
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + Math.PI / 4;
    put(new THREE.BoxGeometry(0.055, 0.26, 0.055), stoneDark, Math.cos(a) * 0.13, lampY + 0.13, Math.sin(a) * 0.13);
  }
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshStandardMaterial({
    color: 0xffdca8, emissive: 0xffb066, emissiveIntensity: 1.9, roughness: 0.6,
  }));
  core.position.set(0, lampY + 0.13, 0);
  g.add(core);
  put(new THREE.CylinderGeometry(0.31, 0.27, 0.06, 6), stoneDark, 0, lampY + 0.27, 0);
  const roof = put(new THREE.ConeGeometry(0.34, 0.22, 6), stone, 0, lampY + 0.41, 0);
  roof.castShadow = true;
  put(new THREE.SphereGeometry(0.055, 8, 6), stoneDark, 0, lampY + 0.55, 0);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.glow, color: 0xffc98a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72,
  }));
  glow.position.set(0, lampY + 0.13, 0);
  glow.scale.set(1.1, 1.1, 1);
  g.add(glow);
  let light = null;
  if (withLight) {
    light = new THREE.PointLight(0xffb877, 4.6, 6.5, 2);
    light.position.set(x, lampY + 0.15, z);
    b.group.add(light);
  }
  b.anim.push((t) => {
    const f = 0.9 + 0.08 * Math.sin(t * 5.1 + x) + 0.04 * Math.sin(t * 11.3 + z);
    glow.material.opacity = 0.62 * f;
    core.material.emissiveIntensity = 1.7 * f;
    if (light) light.intensity = 4.4 * f;
  });
  b.circle(x, z, 0.3);
}

/* 낮은 돌담 위로 이어지는 철제 울타리 */
function ironFence(b, s, { x0, z0, x1, z1, y = 1.0, height = 0.62, step = 0.34 }) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const dx = (x1 - x0) / len;
  const dz = (z1 - z0) / len;
  const ry = -Math.atan2(dz, dx);
  const count = Math.max(2, Math.round(len / step));
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    const post = i % 8 === 0;
    const h = post ? height * 1.22 : height * (0.92 + 0.08 * Math.sin(i * 1.7));
    s.add('fenceBar', GEO.bar, b.M.iron(), { x, y: y + h / 2, z, sx: post ? 0.07 : 0.032, sy: h, sz: post ? 0.07 : 0.032 });
    if (post) {
      s.add('fenceTip', GEO.dot, b.M.iron(), { x, y: y + h + 0.05, z, s: 0.085 });
    }
  }
  for (const ry2 of [y + 0.14, y + height - 0.09]) {
    s.add('fenceRail', GEO.bar, b.M.iron(), { x: (x0 + x1) / 2, y: ry2, z: (z0 + z1) / 2, sx: len, sy: 0.045, sz: 0.045, ry });
  }
}

/* 마당 입구 나무 팻말 */
function signPost(b, x, z, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  b.group.add(g);
  const postMat = b.M.woodDark(2, 2);
  for (const sx of [-0.62, 0.62]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.62, 0.1), postMat);
    post.position.set(sx, 0.81, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    g.add(post);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.12, 4), postMat);
    cap.position.set(sx, 1.68, 0);
    cap.rotation.y = Math.PI / 4;
    g.add(cap);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.94, 0.07), b.M.wood(1, 1, 0xc08f5c));
  board.position.set(0, 1.06, 0.01);
  board.castShadow = true;
  board.receiveShadow = true;
  g.add(board);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1.44, 0.86),
    new THREE.MeshStandardMaterial({ map: b.T.signBoard, roughness: 0.82, metalness: 0.02 }),
  );
  face.position.set(0, 1.06, 0.052);
  g.add(face);
  for (const sx of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.045, 0.14), postMat);
    slope.position.set(0, 1.63, sx * 0.055);
    slope.rotation.x = sx * 0.5;
    slope.castShadow = true;
    g.add(slope);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.06), postMat);
  ridge.position.set(0, 1.69, 0);
  ridge.castShadow = true;
  g.add(ridge);
  b.circle(x, z, 0.55);
}

/* 장미가 휘감긴 철제 아치 — 길 입구를 넘어가는 문 */
function roseArch(b, s, { x, z, width = 4.2, height = 2.55 }) {
  const iron = b.M.iron();
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, height, 8), iron);
    post.position.set(x + side * width / 2, height / 2, z);
    post.castShadow = true;
    b.group.add(post);
    b.circle(x + side * width / 2, z, 0.24);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.14, 8), iron);
    foot.position.set(x + side * width / 2, 0.07, z);
    b.group.add(foot);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(width / 2, 0.055, 8, 34, Math.PI), iron);
  arch.position.set(x, height, z);
  arch.castShadow = true;
  b.group.add(arch);
  // 아치 사이를 잇는 살
  for (let i = 1; i < 7; i += 1) {
    const a = (i / 7) * Math.PI;
    const px = x + Math.cos(a) * (width / 2);
    const py = height + Math.sin(a) * (width / 2);
    const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, Math.sin(a) * (width / 2) * 0.9 + 0.2, 5), iron);
    tie.position.set(px, py - (Math.sin(a) * (width / 2)) / 2 - 0.05, z);
    b.group.add(tie);
  }
  // 덩굴과 장미
  const rand = mulberryLocal(77);
  const leafMat = b.M.leaf(0x3d5f3a, true);
  for (let i = 0; i <= 26; i += 1) {
    const t = i / 26;
    const a = t * Math.PI;
    const px = x + Math.cos(a) * (width / 2);
    const py = height + Math.sin(a) * (width / 2);
    const pz = z + (rand() - 0.5) * 0.16;
    s.add('roseLeaf', GEO.leaf, leafMat, {
      x: px, y: py - 0.05, z: pz, sx: 0.05, sy: 0.15 + rand() * 0.1, sz: 0.05,
      ry: rand() * TAU, rz: (rand() - 0.5) * 1.6,
    });
    if (i % 3 === 0) {
      s.add('roseBloom', GEO.dot, b.M.cloth(i % 2 ? 0xc4576d : 0xe0a8b6, 0.85), {
        x: px + (rand() - 0.5) * 0.12, y: py - 0.02 + rand() * 0.1, z: pz + (rand() - 0.5) * 0.1, s: 0.075 + rand() * 0.03,
      });
    }
  }
  // 기둥을 타고 오르는 덩굴
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i += 1) {
      const y = 0.3 + i * 0.24;
      s.add('roseLeaf', GEO.leaf, leafMat, {
        x: x + side * width / 2 + (rand() - 0.5) * 0.2, y, z: z + 0.09 + (rand() - 0.5) * 0.12,
        sx: 0.045, sy: 0.14 + rand() * 0.08, sz: 0.045, ry: rand() * TAU, rz: (rand() - 0.5) * 1.5,
      });
      if (i % 3 === 1) {
        s.add('roseBloom', GEO.dot, b.M.cloth(0xd2697d, 0.85), {
          x: x + side * width / 2 + (rand() - 0.5) * 0.16, y: y + 0.08, z: z + 0.12, s: 0.07,
        });
      }
    }
  }
}

/* 수국 한 송이 — 잎 위에 작은 꽃송이가 모인 덩어리 */
function hydrangea(b, s, rand, x, z, scale = 1, color = 0x9db4e0) {
  s.add('hydLeaf', GEO.leaf, b.M.leaf(0x3f6040, true), {
    x, y: 0.02, z, sx: 0.16 * scale, sy: 0.32 * scale, sz: 0.16 * scale, ry: rand() * TAU, rz: (rand() - 0.5) * 0.5,
  });
  const petals = 9;
  for (let i = 0; i < petals; i += 1) {
    const a = (i / petals) * TAU + rand() * 0.3;
    const r = (i === 0 ? 0 : 0.12) * scale;
    s.add(`hyd${color}`, GEO.dot, b.M.cloth(color, 0.86), {
      x: x + Math.cos(a) * r,
      y: 0.3 * scale + (i === 0 ? 0.06 * scale : 0) + rand() * 0.04 * scale,
      z: z + Math.sin(a) * r,
      s: (0.1 + rand() * 0.04) * scale,
    });
  }
}

/* 백합 한 송이 — 여섯 꽃잎이 벌어진 흰 꽃 */
function lily(b, s, x, y, z, scale = 1, seed = 0) {
  const rand = mulberryLocal(seed + 13);
  const base = rand() * TAU;
  for (let i = 0; i < 6; i += 1) {
    const a = base + (i / 6) * TAU;
    s.add('lilyPetal', GEO.petal, b.M.cloth(0xfdf7ea, 0.78), {
      x: x + Math.sin(a) * 0.03 * scale, y: y, z: z + Math.cos(a) * 0.03 * scale,
      sx: 0.052 * scale, sy: (0.1 + rand() * 0.03) * scale, sz: 0.052 * scale,
      rx: 1.18, ry: a,
    });
  }
  s.add('lilyHeart', GEO.dot, b.M.cloth(0xe4bd55, 0.6), { x, y: y + 0.012 * scale, z, s: 0.03 * scale });
}

/* 장미 한 송이 */
function rose(b, s, rand, x, y, z, scale = 1, color = 0xc4576d) {
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU;
    const r = 0.045 * scale;
    s.add(`rose${color}`, GEO.dot, b.M.cloth(color, 0.82), {
      x: x + Math.cos(a) * r, y: y + (i % 2) * 0.012 * scale, z: z + Math.sin(a) * r, s: (0.062 + rand() * 0.02) * scale,
    });
  }
  s.add(`rose${color}`, GEO.dot, b.M.cloth(color, 0.82), { x, y: y + 0.03 * scale, z, s: 0.05 * scale });
}

/* 화단 — 돌 테두리 · 이끼 둔덕 · 수국 · 풀포기 */
function flowerBed(b, s, rand, { x0, z0, x1, z1, hydrangeas = 5, hydColors = [0x9db4e0, 0xd7b6d2, 0xf0ecea, 0xb9cbe8], seed = 1 }) {
  const w = x1 - x0;
  const d = z1 - z0;
  // 돌 테두리
  const peri = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
  for (const [ax, az, bx, bz] of peri) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(2, Math.round(len / 0.3));
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      s.add('bedStone', GEO.pebble, b.M.stone(1, 1, 0xb0a693), {
        x: ax + (bx - ax) * t + (rand() - 0.5) * 0.05,
        y: 0.03 + rand() * 0.02,
        z: az + (bz - az) * t + (rand() - 0.5) * 0.05,
        s: 0.13 + rand() * 0.06, sy: 0.09 + rand() * 0.04, ry: rand() * TAU,
      });
    }
  }
  // 이끼·흙 둔덕
  const mounds = Math.max(3, Math.round((w * d) / 1.6));
  for (let i = 0; i < mounds; i += 1) {
    s.add('bedMoss', GEO.blob, b.M.grass(1, 1, 0x8a9c72), {
      x: x0 + 0.25 + rand() * (w - 0.5), y: 0.01, z: z0 + 0.25 + rand() * (d - 0.5),
      sx: 0.34 + rand() * 0.26, sy: 0.1, sz: 0.3 + rand() * 0.2, ry: rand() * TAU,
    });
  }
  // 수국
  for (let i = 0; i < hydrangeas; i += 1) {
    hydrangea(b, s, rand, x0 + 0.35 + rand() * (w - 0.7), z0 + 0.35 + rand() * (d - 0.7), 0.85 + rand() * 0.5, hydColors[(i + seed) % hydColors.length]);
  }
  // 풀포기와 양치
  const tufts = Math.round(w * d * 5);
  for (let i = 0; i < tufts; i += 1) {
    const x = x0 + rand() * w;
    const z = z0 + rand() * d;
    const h = 0.22 + rand() * 0.3;
    s.add(`fern${i % 3}`, GEO.leaf, b.M.leaf([0x3f6038, 0x4b7040, 0x35522f][i % 3], true), {
      x, y: 0, z, sx: 0.1, sy: h, sz: 0.06, ry: rand() * TAU, rz: (rand() - 0.5) * 0.9,
    });
  }
  // 흰 꽃무더기
  for (let i = 0; i < w * d * 4; i += 1) {
    s.add('bedFlower', GEO.dot, b.M.cloth(i % 3 ? 0xfbf6ea : 0xf3e4b0, 0.8), {
      x: x0 + rand() * w, y: 0.12 + rand() * 0.16, z: z0 + rand() * d, s: 0.026 + rand() * 0.02,
    });
  }
  b.rect((x0 + x1) / 2, (z0 + z1) / 2, w, d);
}

/* 바위에 내려앉은 이끼 */
function mossPatches(s, b, rand, { cx, cy, cz, spread, count, radius = 0.34 }) {
  for (let i = 0; i < count; i += 1) {
    const a = rand() * TAU;
    const r = radius * (0.35 + rand() * 0.8);
    s.add('mossPatch', GEO.blob, b.M.grass(1, 1, 0x7d9163), {
      x: cx + Math.cos(a) * spread * (0.5 + rand() * 0.5),
      y: cy + (rand() - 0.35) * 1.2,
      z: cz + (rand() - 0.5) * 0.9,
      sx: r * 1.5, sy: r * 0.42, sz: r * 1.2, ry: rand() * TAU,
    });
  }
}

/* 하늘의 별 — 은은하게 깜빡이는 별밭 */
function starField(b, { count = 150, radius = 78, seed = 3, size = 0.85, color = 0xfff3da, opacity = 0.8 }) {
  const rand = mulberryLocal(seed);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const a = rand() * TAU;
    const el = 0.12 + rand() * 1.1;
    const r = radius * (0.75 + rand() * 0.45);
    pos[i * 3] = Math.cos(a) * Math.cos(el) * r;
    pos[i * 3 + 1] = Math.sin(el) * r;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size, map: b.T.glow, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  b.group.add(points);
  b.anim.push((t) => {
    mat.opacity = opacity * (0.78 + 0.16 * Math.sin(t * 0.9) + 0.06 * Math.sin(t * 2.7));
  });
  return points;
}

/* 바람에 흩날리는 꽃잎 */
function petalDrift(b, { x0, x1, z0, z1, yTop = 4.2, count = 48, color = 0xf2cfd8, size = 0.03, seed = 8, opacity = 0.62 }) {
  const rand = mulberryLocal(seed);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const base = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    base[i * 3] = x0 + rand() * (x1 - x0);
    base[i * 3 + 1] = 0.4 + rand() * yTop;
    base[i * 3 + 2] = z0 + rand() * (z1 - z0);
    pos[i * 3] = base[i * 3];
    pos[i * 3 + 1] = base[i * 3 + 1];
    pos[i * 3 + 2] = base[i * 3 + 2];
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size, map: b.T.dust, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  b.group.add(points);
  b.anim.push((t) => {
    const arr = points.geometry.attributes.position.array;
    for (let i = 0; i < count; i += 1) {
      const y = base[i * 3 + 1] - ((t * 0.22 + i * 0.37) % (yTop + 0.6)) + 0.3;
      arr[i * 3] = base[i * 3] + Math.sin(t * 0.4 + i) * 0.55;
      arr[i * 3 + 1] = y < 0.1 ? y + yTop : y;
      arr[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.33 + i * 1.3) * 0.55;
    }
    points.geometry.attributes.position.needsUpdate = true;
  });
  return points;
}

/* 창에서 쏟아지는 빛줄기 — 반투명 원뿔 */
function lightCone(b, { x, y, z, dir = [0, -1, 0], len = 6, rTop = 0.5, rBot = 1.8, color = 0xffe3ae, opacity = 0.1 }) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, 14, 1, true);
  const mat = new THREE.MeshBasicMaterial({
    map: b.T.shaft, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  mesh.position.set(x + d.x * len / 2, y + d.y * len / 2, z + d.z * len / 2);
  mesh.renderOrder = 2;
  b.group.add(mesh);
  return mesh;
}

/* 황동 벽등(스콘스) */
function sconce(b, { side, z, y = 3.55, withLight = false }) {
  const x = side * 8.93;
  const brass = b.M.brass(0xd0a85f);
  const plate = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), brass);
  plate.scale.set(0.55, 1.5, 1);
  plate.position.set(x - side * 0.02, y, z);
  b.group.add(plate);
  const arm = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.019, 6, 14, Math.PI * 0.85), brass);
  arm.position.set(x - side * 0.15, y + 0.02, z);
  arm.rotation.set(Math.PI / 2, 0, side > 0 ? Math.PI : 0);
  b.group.add(arm);
  const cupX = x - side * 0.3;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.05, 10), brass);
  cup.position.set(cupX, y + 0.05, z);
  b.group.add(cup);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.12, 8), b.M.wax(0xf6ecd8));
  stem.position.set(cupX, y + 0.13, z);
  b.group.add(stem);
  b.flame(cupX, y + 0.22, z, { scale: 0.85 });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.glow, color: 0xffc27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55,
  }));
  glow.position.set(cupX, y + 0.2, z);
  glow.scale.set(0.9, 0.9, 1);
  b.group.add(glow);
  if (withLight) {
    const light = new THREE.PointLight(0xffb066, 5.4, 8.5, 2);
    light.position.set(cupX, y + 0.28, z);
    b.group.add(light);
    b.anim.push((t) => { light.intensity = 5.0 + Math.sin(t * 4.3 + z) * 0.35; });
  }
}

/* ---------------------------- brass chandelier ---------------------------- */
/* 성당 안 네이브 천장에 매다는 황동 촛불 샹들리에.
   고딕 2단 링 + 장식 세장창 판(발란스) + 체인·캐노피, 한 기에 촛불 18개.
   프레임·촛불은 공유 지오메트리 + InstancedMesh 로 묶고, 빛은 실시간 조명을
   늘리지 않고 발광 쿼드(촛불)와 Points 후광만으로 낸다. */
function buildChandeliers(b, spots, ceilY) {
  const brass = b.M.brass(0xdcb46e);
  const up = new THREE.Vector3(0, 1, 0);

  const chain = [];
  const canopy = [];
  const stem = [];
  const crown = [];
  const arm = [];
  const bobeche = [];
  const cup = [];
  const wax = [];
  const valance = [];
  const drop = [];
  const tips = [];

  const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(s, s, s),
  );

  const rod = (list, a, c, r) => {
    const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const len = d.length();
    if (len < 1e-4) return;
    const q = new THREE.Quaternion().setFromUnitVectors(up, d.divideScalar(len));
    list.push(new THREE.Matrix4().compose(
      new THREE.Vector3((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2),
      q,
      new THREE.Vector3(r, len, r),
    ));
  };

  /* 중심 줄기에서 링까지 부드럽게 휘어진 팔 (베지어 곡선을 잘게 나눈 마디) */
  const sweep = (x, z, angle, r0, y0, r1, y1, bulge) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const at = (t) => {
      const u = 1 - t;
      const rr = u * u * r0 + 2 * u * t * ((r0 + r1) / 2 + bulge) + t * t * r1;
      const yy = u * u * y0 + 2 * u * t * ((y0 + y1) / 2) + t * t * y1;
      return [x + ca * rr, yy, z + sa * rr];
    };
    let prev = at(0);
    for (let s = 1; s <= 5; s += 1) {
      const next = at(s / 5);
      rod(arm, prev, next, 0.026);
      prev = next;
    }
  };

  const candleAt = (x, y, z) => {
    bobeche.push(mat4(x, y + 0.008, z));
    cup.push(mat4(x, y + 0.045, z));
    wax.push(mat4(x, y + 0.16, z));
    tips.push([x, y + 0.29, z]);
  };

  for (const { x = 0, z, radius: R, y: my = 5.55 } of spots) {
    const uy = my + 0.62;                       // 위쪽 작은 링
    const cy = uy + 0.45;                       // 체인이 모이는 왕관
    const rU = R * 0.56;

    // 천장 캐노피와 체인
    canopy.push(mat4(x, ceilY - 0.3, z));
    const chainTop = ceilY - 0.34;
    const chainLow = cy + 0.06;
    const links = Math.max(3, Math.round((chainTop - chainLow) / 0.135));
    for (let i = 0; i < links; i += 1) {
      const y = chainTop - (i / links) * (chainTop - chainLow);
      chain.push(mat4(x, y, z, 0, i % 2 === 0 ? 0 : Math.PI / 2, 0));
    }

    // 중심 줄기와 왕관
    stem.push(mat4(x, cy - 1.55, z));
    crown.push(mat4(x, cy, z));

    // 두 개의 고딕 링
    for (const [ry, rad, tube, seg] of [[my, R, 0.034, 76], [uy, rU, 0.026, 56]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, seg), brass);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, ry, z);
      b.group.add(ring);
    }
    // 링 아래로 늘어뜨린 고딕 장식 방울 — 가는 줄기 끝에 다이아몬드 모양 드롭
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU + Math.PI / 12;
      const dx = x + Math.cos(a) * R;
      const dz = z + Math.sin(a) * R;
      rod(valance, [dx, my - 0.015, dz], [dx, my - 0.13, dz], 0.008);
      drop.push(mat4(dx, my - 0.2, dz, Math.PI, 0, 0));
    }

    // 팔 — 바깥 링 8개, 위 링 4개
    for (let i = 0; i < 8; i += 1) {
      sweep(x, z, (i / 8) * TAU + Math.PI / 12, 0.075, my - 0.34, R - 0.015, my - 0.02, R * 0.16);
    }
    for (let i = 0; i < 4; i += 1) {
      sweep(x, z, (i / 4) * TAU + Math.PI / 8, 0.06, uy - 0.3, rU - 0.012, uy - 0.02, rU * 0.2);
    }

    // 촛불 — 바깥 12개, 위 6개
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      candleAt(x + Math.cos(a) * R, my, z + Math.sin(a) * R);
    }
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + Math.PI / 6;
      candleAt(x + Math.cos(a) * rU, uy, z + Math.sin(a) * rU);
    }
  }

  const instanced = (geo, mat, list, cast = false) => {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = cast;
    mesh.receiveShadow = false;
    b.group.add(mesh);
    return mesh;
  };

  const candleWax = new THREE.MeshStandardMaterial({
    color: 0xfff4de, roughness: 0.55, metalness: 0, emissive: 0x7a4a18, emissiveIntensity: 0.5,
  });

  const canopyProfile = [
    [0.0, 0.0], [0.06, 0.015], [0.13, 0.06], [0.2, 0.14], [0.235, 0.22], [0.245, 0.3],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const stemProfile = [
    [0.0, -0.34], [0.02, -0.315], [0.055, -0.27], [0.075, -0.22], [0.045, -0.17],
    [0.028, -0.12], [0.06, -0.09], [0.1, -0.03], [0.052, 0.016], [0.1, 0.075], [0.05, 0.14], [0.034, 0.31],
    [0.088, 0.48], [0.052, 0.6], [0.032, 0.9], [0.05, 1.2], [0.036, 1.45], [0.026, 1.55],
  ].map(([r, y]) => new THREE.Vector2(r, y));

  instanced(new THREE.TorusGeometry(0.055, 0.011, 5, 10), brass, chain);
  instanced(new THREE.LatheGeometry(canopyProfile, 18), brass, canopy);
  instanced(new THREE.LatheGeometry(stemProfile, 18), brass, stem);
  instanced(new THREE.SphereGeometry(0.085, 12, 8), brass, crown);
  instanced(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), brass, arm);
  instanced(new THREE.CylinderGeometry(0.085, 0.055, 0.016, 12), brass, bobeche);
  instanced(new THREE.CylinderGeometry(0.052, 0.038, 0.055, 10), brass, cup);
  instanced(new THREE.CylinderGeometry(0.021, 0.024, 0.185, 10), candleWax, wax);
  instanced(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), brass, valance);
  instanced(new THREE.ConeGeometry(0.032, 0.12, 6), brass, drop);

  // 촛불 — 서로 직교하는 두 장의 판이라 어느 방향에서 봐도 불꽃으로 보인다
  const fw = 0.06;
  const fh = 0.15;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (const [tx, ty, tz] of tips) {
    for (let k = 0; k < 2; k += 1) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      const dx = (Math.cos(a) * fw) / 2;
      const dz = (Math.sin(a) * fw) / 2;
      const base = positions.length / 3;
      const y0 = ty - fh * 0.34;
      const y1 = ty + fh * 0.66;
      positions.push(tx - dx, y0, tz - dz, tx + dx, y0, tz + dz, tx + dx, y1, tz + dz, tx - dx, y1, tz - dz);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const flameGeo = new THREE.BufferGeometry();
  flameGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  flameGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  flameGeo.setIndex(indices);
  const flameMat = new THREE.MeshBasicMaterial({
    map: b.T.flame, color: 0xffd9a6, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  b.group.add(new THREE.Mesh(flameGeo, flameMat));

  // 촛불 하나하나의 은은한 후광 (Points 한 번의 draw call)
  const haloPos = new Float32Array(tips.length * 3);
  tips.forEach(([tx, ty, tz], i) => {
    haloPos[i * 3] = tx;
    haloPos[i * 3 + 1] = ty + 0.02;
    haloPos[i * 3 + 2] = tz;
  });
  const haloTex = b.T.glow;
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
  const haloMat = new THREE.PointsMaterial({
    map: haloTex, color: 0xffb46a, size: 0.78, sizeAttenuation: true,
    transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  b.group.add(new THREE.Points(haloGeo, haloMat));

  // 기기 전체를 감싸는 큰 빛무리
  const washPos = new Float32Array(spots.length * 3);
  spots.forEach(({ x = 0, z, y = 5.55 }, i) => {
    washPos[i * 3] = x;
    washPos[i * 3 + 1] = y + 0.15;
    washPos[i * 3 + 2] = z;
  });
  const washGeo = new THREE.BufferGeometry();
  washGeo.setAttribute('position', new THREE.BufferAttribute(washPos, 3));
  const washMat = new THREE.PointsMaterial({
    map: haloTex, color: 0xffa95c, size: 3.2, sizeAttenuation: true,
    transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  b.group.add(new THREE.Points(washGeo, washMat));

  b.anim.push((t) => {
    const flicker = 0.9 + 0.06 * Math.sin(t * 3.1) + 0.04 * Math.sin(t * 7.7 + 1.3);
    flameMat.opacity = 0.78 + 0.2 * flicker;
    haloMat.opacity = 0.26 + 0.08 * flicker;
    washMat.opacity = 0.12 + 0.03 * flicker;
  });
}

/* 성수대 — 대리석 받침과 물그릇, 놋쇠 십자 */
function holyWaterFont(b, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  b.group.add(g);
  const marble = b.M.marbleWhite(1, 1);
  const profile = [
    [0.0, 0.0], [0.2, 0.0], [0.24, 0.04], [0.22, 0.1], [0.14, 0.12],
    [0.12, 0.42], [0.16, 0.5], [0.3, 0.56], [0.4, 0.62], [0.42, 0.7],
    [0.36, 0.74], [0.3, 0.72], [0.26, 0.66], [0.24, 0.6],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(profile, 26), marble);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  g.add(bowl);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), b.M.water());
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.6;
  g.add(water);
  // 물빛이 은은하게 도는 자리
  const sheen = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.glow, color: 0xbfe4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.3,
  }));
  sheen.position.set(0, 0.66, 0);
  sheen.scale.set(0.62, 0.62, 1);
  g.add(sheen);
  b.anim.push((t) => { sheen.material.opacity = 0.22 + 0.1 * Math.sin(t * 1.3); });
  // 놋쇠 십자
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), b.M.brass(0xe0bb74));
  crossV.position.y = 0.9;
  g.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03), b.M.brass(0xe0bb74));
  crossH.position.y = 0.97;
  g.add(crossH);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.04, 10), b.M.brass(0xd0a85f));
  collar.position.y = 0.76;
  g.add(collar);
  b.circle(x, z, 0.5);
  return g;
}

/* --------------------- 십자가의 길 (Way of the Cross) --------------------- */

/** 옆 통로 기둥에 거는 네 처 — 제목과 짧은 묵상. */
export const WAY_OF_CROSS = [
  {
    num: 1,
    roman: 'I',
    title: '예수님께서 사형 선고를 받으심',
    side: -1,
    z: 6.0,
    text: '아무 잘못도 없으신 분이 사람들의 목소리 앞에 서셨습니다.\n오늘 나도 누군가를 너무 쉽게 판단하지는 않았는지 조용히 돌아봅니다.',
  },
  {
    num: 5,
    roman: 'V',
    title: '시몬이 예수님의 십자가를 대신 지심',
    side: -1,
    z: -4.0,
    text: '지나가던 시몬이 억지로 진 십자가는 끝내 그를 바꾸어 놓았습니다.\n누군가의 무거운 하루를 조금 덜어 주는 일은 이렇게 뜻밖에 시작됩니다.',
  },
  {
    num: 11,
    roman: 'XI',
    title: '예수님께서 십자가에 못 박히심',
    side: 1,
    z: -4.0,
    text: '두 팔을 벌리신 채 마지막까지 사랑을 내어 주셨습니다.\n미처 다 하지 못한 사랑을 떠올리며, 오늘 남은 한 걸음을 조용히 봉헌합니다.',
  },
  {
    num: 14,
    roman: 'XIV',
    title: '예수님께서 무덤에 묻히심',
    side: 1,
    z: 6.0,
    text: '돌이 닫히고 모든 것이 끝난 것처럼 보인 순간에도, 그 자리는 끝이 아니었습니다.\n내 마음의 닫힌 돌 하나가 열리는 기다림을 청합니다.',
  },
];

/** 처의 그림 — 따뜻한 저녁빛 위에 십자가(제14처는 무덤)와 로마 숫자를 그린다. */
function wayOfCrossPicture(num, roman) {
  const w = 512;
  const h = 700;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rand = mulberryLocal(71 + num * 13);

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#d3dae4');
  sky.addColorStop(0.34, '#e9d9b8');
  sky.addColorStop(0.68, '#d3b083');
  sky.addColorStop(1, '#8d6a45');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // 언덕 실루엣
  ctx.beginPath();
  ctx.moveTo(0, h * 0.8);
  for (let i = 0; i <= 10; i += 1) {
    ctx.lineTo((i / 10) * w, h * 0.8 - Math.sin(i * 1.7 + num) * 26 - rand() * 12);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = 'rgba(116, 90, 62, 0.62)';
  ctx.fill();

  // 십자가(무덤) 뒤의 따뜻한 빛
  const halo = ctx.createRadialGradient(w * 0.5, h * 0.4, 14, w * 0.5, h * 0.4, w * 0.8);
  halo.addColorStop(0, 'rgba(255, 249, 226, 0.92)');
  halo.addColorStop(0.42, 'rgba(255, 226, 172, 0.34)');
  halo.addColorStop(1, 'rgba(255, 208, 150, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  if (num === 14) {
    // 무덤: 바위에 뚫린 아치와 옆으로 누인 십자가
    ctx.fillStyle = 'rgba(126, 102, 78, 0.9)';
    ctx.beginPath();
    ctx.moveTo(w * 0.32, h * 0.78);
    ctx.lineTo(w * 0.32, h * 0.5);
    ctx.quadraticCurveTo(w * 0.5, h * 0.33, w * 0.68, h * 0.5);
    ctx.lineTo(w * 0.68, h * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(116, 84, 42, 0.85)';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = 'rgba(58, 44, 34, 0.92)';
    ctx.beginPath();
    ctx.moveTo(w * 0.37, h * 0.78);
    ctx.lineTo(w * 0.37, h * 0.55);
    ctx.quadraticCurveTo(w * 0.5, h * 0.42, w * 0.63, h * 0.55);
    ctx.lineTo(w * 0.63, h * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.translate(w * 0.52, h * 0.86);
    ctx.rotate(-0.42);
    ctx.fillStyle = 'rgba(96, 62, 36, 0.95)';
    ctx.fillRect(-7, -120, 14, 200);
    ctx.fillRect(-48, -74, 96, 13);
    ctx.restore();
  } else {
    // 십자가: 진한 목재, 가장자리에 가는 금빛
    const cx = w * 0.5 + (num === 5 ? 26 : 0);
    const top = h * 0.2;
    const base = h * 0.8;
    ctx.fillStyle = 'rgba(86, 56, 34, 0.95)';
    ctx.fillRect(cx - 12, top, 24, base - top);
    ctx.fillRect(cx - 92, top + h * 0.19, 184, 22);
    ctx.strokeStyle = 'rgba(150, 104, 48, 0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 12, top, 24, base - top);
    ctx.strokeRect(cx - 92, top + h * 0.19, 184, 22);
    // 십자가 아래 무릎 꿇은 이의 작은 모습
    ctx.fillStyle = 'rgba(252, 244, 224, 0.92)';
    ctx.beginPath();
    ctx.ellipse(cx - 56, base - 18, 20, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 56, base - 56, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  // 가장자리 어둡게
  const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.8);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(96, 72, 44, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 로마 숫자 — 밝은 카르투슈 위에
  ctx.fillStyle = 'rgba(252, 245, 228, 0.8)';
  ctx.beginPath();
  ctx.ellipse(w / 2, h - 78, 78, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(108, 74, 34, 0.95)';
  ctx.font = '600 58px ui-serif, Georgia, "Nanum Myeongjo", serif';
  ctx.textAlign = 'center';
  ctx.fillText(roman, w / 2, h - 58);
  ctx.strokeStyle = 'rgba(150, 108, 52, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.38, h - 40);
  ctx.lineTo(w * 0.62, h - 40);
  ctx.stroke();

  // 종이 결 같은 작은 점들
  for (let i = 0; i < 420; i += 1) {
    ctx.fillStyle = `rgba(255, 240, 214, ${0.02 + rand() * 0.05})`;
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** 기둥 안쪽 면에 거는 작은 금테 액자. */
function wayOfCrossFrame(b, { side, z, num, roman, y = 1.95 }) {
  const g = new THREE.Group();
  g.position.set(side * 7.79, y, z);
  g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  b.group.add(g);
  const W = 0.6;
  const H = 0.84;
  // 금테는 액자 전체를 덮는 얇은 패널 — 그림이 그 가운데를 가려 테두리만 남는다.
  const frame = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.05), b.M.gold());
  frame.position.z = 0.025;
  frame.castShadow = true;
  g.add(frame);
  const tex = wayOfCrossPicture(num, roman);
  const picture = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.14, H - 0.14),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.22,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  picture.position.z = 0.052;
  g.add(picture);
  // 액자에서 흘러나오는 은은한 빛
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.halo, color: 0xffd9a4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.12,
  }));
  glow.position.z = 0.22;
  glow.scale.set(1.15, 1.5, 1);
  g.add(glow);
  return g;
}


/* 독서대(앰보) — 계단 위에 세운 목조 경사면과 펼친 복음서 */
function ambo(b, x, z, ry = 0, y = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  b.group.add(g);
  const stone = b.M.marble(1, 1, 0xeee7d8);
  const wood = b.M.wood(1, 1, 0x9a6a44);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.7), stone);
  base.position.y = 0.05;
  base.castShadow = true;
  g.add(base);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 1.02, 8), stone);
  shaft.position.y = 0.61;
  shaft.castShadow = true;
  g.add(shaft);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 0.52), wood);
  desk.position.set(0, 1.2, -0.02);
  desk.rotation.x = -0.42;
  desk.castShadow = true;
  g.add(desk);
  // 펼친 복음서
  for (const sx of [-1, 1]) {
    const page = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.34), b.M.fabric(1, 1, 0xfffdf6));
    page.position.set(sx * 0.16, 1.28, 0);
    page.rotation.x = -0.42;
    page.rotation.z = sx * 0.04;
    g.add(page);
  }
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.36), b.M.cloth(0x7a1f2c, 0.8));
  spine.position.set(0, 1.27, 0);
  spine.rotation.x = -0.42;
  g.add(spine);
  b.rect(x, z, 0.9, 0.8);
}

/* 무릎 꿇는 기도대 */
function kneeler(b, x, z, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  b.group.add(g);
  const wood = b.M.woodDark(2, 2);
  const pad = b.M.cloth(0x6e1f2b, 0.95);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.34), pad);
  deck.position.set(0, 0.14, 0.16);
  deck.receiveShadow = true;
  g.add(deck);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.62), wood);
    side.position.set(sx * 0.42, 0.21, 0);
    side.castShadow = true;
    g.add(side);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), wood);
    post.position.set(sx * 0.42, 0.62, -0.24);
    post.castShadow = true;
    g.add(post);
  }
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.3), wood);
  shelf.position.set(0, 1.0, -0.2);
  shelf.rotation.x = -0.35;
  shelf.castShadow = true;
  g.add(shelf);
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.18), b.M.fabric(1, 1, 0xfffaf0));
  book.position.set(0.14, 1.04, -0.2);
  book.rotation.x = -0.35;
  g.add(book);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.05), wood);
  rail.position.set(0, 0.44, -0.24);
  g.add(rail);
  b.rect(x, z, 0.95, 0.7);
}

/* 다단 초 봉헌대 */
function votiveStand(b, x, z, ry = 0, tiers = 3) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  b.group.add(g);
  const iron = b.M.iron();
  const brass = b.M.brass(0xb08d52);
  for (const sx of [-0.55, 0.55]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.05), iron);
    leg.position.set(sx, 0.5, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  for (let t = 0; t < tiers; t += 1) {
    const y = 0.42 + t * 0.24;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.045, 0.34), brass);
    tray.position.set(0, y, -0.06 + t * 0.06);
    tray.castShadow = true;
    tray.receiveShadow = true;
    g.add(tray);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.07, 0.03), brass);
    lip.position.set(0, y + 0.05, -0.06 + t * 0.06 + 0.18);
    g.add(lip);
  }
  // 촛불 (일부만 켠다)
  const rand = mulberryLocal(91 + tiers);
  for (let t = 0; t < tiers; t += 1) {
    const y = 0.42 + t * 0.24;
    for (let i = 0; i < 5; i += 1) {
      const cx = -0.48 + i * 0.24;
      const cz = -0.06 + t * 0.06;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.09, 8), b.M.cloth(0x8d1f26, 0.45));
      cup.position.set(cx, y + 0.065, cz);
      g.add(cup);
      if (rand() < 0.72) {
        b.flame(x + Math.cos(ry) * cx + Math.sin(ry) * cz, y + 0.13, z - Math.sin(ry) * cx + Math.cos(ry) * cz, { scale: 0.8 });
      }
    }
  }
  b.rect(x, z, 1.3, 0.55);
}

/* -------------------- 성전 안 럭셔리 봉헌초 촛대 --------------------- */

/** 새 초의 높이와 수명 — 1시간 동안 서서히 짧아지다 꺼진다. */
const SHRINE_WAX_H = 0.30;
const CANDLE_HOUR_MS = 60 * 60 * 1000;

/** 황동 명판에 새긴 글씨 — "초 봉헌". */
function shrinePlaqueTexture() {
  const W = 256;
  const H = 88;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#edd8a8');
  g.addColorStop(0.42, '#cfa961');
  g.addColorStop(0.78, '#b08a44');
  g.addColorStop(1, '#8d6b30');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(74,52,18,.7)';
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.strokeStyle = 'rgba(255,240,205,.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(9, 9, W - 18, H - 18);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,244,214,.35)';
  ctx.font = '600 44px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  ctx.fillText('초 봉헌', W / 2, H / 2 + 3);
  ctx.fillStyle = 'rgba(52,34,12,.9)';
  ctx.fillText('초 봉헌', W / 2, H / 2 + 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * 럭셔리 봉헌초 촛대 — 대리석 기단, 조각한 황동 기둥과 고딕 아치 프레임,
 * 계단식 받침 세 단(한 단에 네 자리), 반투명 유리 보티브 홀더, 헌금함과 명판.
 * 로컬 좌표에서 앞쪽이 -x이고, 왼쪽 촛대는 그룹을 180° 돌려 통로를 마주 본다.
 * 돌려주는 단위(unit)는 초 하나하나 — 시간이 지나면 초가 짧아지고 불이 꺼진다.
 */
function votiveShrine(b, { x, z, dir = 1, saved = [] } = {}) {
  const brassParts = [];
  const marbleParts = [];
  const greenParts = [];
  const glassParts = [];
  const push = (list, geo, color, pos, rot, scale) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0));
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(pos[0], pos[1], pos[2]), q,
      new THREE.Vector3(scale ? scale[0] : 1, scale ? scale[1] : 1, scale ? scale[2] : 1),
    );
    list.push({ geo, matrix: m, color });
  };

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = dir > 0 ? 0 : Math.PI;
  b.group.add(group);

  /* --- 대리석 기단 두 단 — 아래는 짙은 초록 대리석, 위는 흰 대리석 --- */
  push(greenParts, new THREE.BoxGeometry(1.34, 0.17, 2.06), 0x46614f, [0, 0.085, 0]);
  push(marbleParts, new THREE.BoxGeometry(1.18, 0.13, 1.90), 0xf7f3ea, [0, 0.235, 0]);
  // 기단을 두르는 황동 띠와 모서리 장식
  push(brassParts, new THREE.BoxGeometry(1.36, 0.022, 2.08), 0xd0aa62, [0, 0.175, 0]);
  push(brassParts, new THREE.BoxGeometry(1.22, 0.02, 1.94), 0xe0b872, [0, 0.303, 0]);
  for (const side of [-1, 1]) {
    push(brassParts, new THREE.BoxGeometry(1.20, 0.05, 0.03), 0xb9974f, [0, 0.24, side * 0.958]);
    push(brassParts, new THREE.BoxGeometry(0.03, 0.05, 1.90), 0xb9974f, [side * 0.598, 0.24, 0]);
    // 기단 모서리의 조그만 황동 발
    push(brassParts, new THREE.CylinderGeometry(0.05, 0.06, 0.06, 10), 0xb9974f, [side * 0.55, 0.03, side * 0.93]);
  }

  /* --- 계단식 받침 세 단 (한 단에 네 자리) --- */
  const tiers = [
    { cx: -0.435, w: 0.33, len: 1.68, top: 0.62, zs: [-0.61, -0.20, 0.20, 0.61] },
    { cx: -0.105, w: 0.33, len: 1.58, top: 0.72, zs: [-0.57, -0.19, 0.19, 0.57] },
    { cx: 0.225, w: 0.33, len: 1.48, top: 0.82, zs: [-0.53, -0.18, 0.18, 0.53] },
  ];
  for (const tier of tiers) {
    const h = tier.top - 0.31;
    push(marbleParts, new THREE.BoxGeometry(tier.w, h, tier.len), 0xf1ebde, [tier.cx, 0.31 + h / 2, 0]);
    push(brassParts, new THREE.BoxGeometry(0.10, 0.018, tier.len + 0.03), 0xcb9f57, [tier.cx - tier.w / 2 + 0.05, tier.top + 0.009, 0]);
    push(brassParts, new THREE.BoxGeometry(0.03, 0.062, tier.len + 0.03), 0xb9974f, [tier.cx - tier.w / 2 - 0.015, tier.top - 0.03, 0]);
    // 단 아랫면의 얕은 그림자 띠 — 계단의 층이 또렷하게 읽힌다
    push(greenParts, new THREE.BoxGeometry(tier.w + 0.005, 0.02, tier.len + 0.005), 0x8d9686, [tier.cx, tier.top - 0.062, 0]);
    // 단 앞면의 작은 사엽 장식 네 개
    for (const dz of [-tier.len * 0.3, -tier.len * 0.1, tier.len * 0.1, tier.len * 0.3]) {
      push(brassParts, new THREE.TorusGeometry(0.028, 0.006, 5, 12), 0xc9a35c, [tier.cx - tier.w / 2 - 0.024, tier.top - 0.11, dz], [0, Math.PI / 2, 0]);
    }
  }

  /* --- 뒤쪽의 짙은 초록 대리석 제대판 + 고딕 아치 테두리 --- */
  const halfW = 0.90;
  const springing = 0.99;
  const peak = 1.63;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(-halfW, springing);
  shape.quadraticCurveTo(-halfW, peak * 0.86, 0, peak);
  shape.quadraticCurveTo(halfW, peak * 0.86, halfW, springing);
  shape.lineTo(halfW, 0);
  shape.closePath();
  const panelGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.10, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 16,
  });
  push(greenParts, panelGeo, 0x4f7360, [0.39, 0.31, 0], [0, Math.PI / 2, 0]);
  // 패널 안쪽에 한 겹 더 들어간 금빛 판 (아치 모양 그대로)
  push(greenParts, panelGeo, 0x6a4f22, [0.40, 0.34, 0], [0, Math.PI / 2, 0], [0.86, 0.88, 0.6]);

  // 아치 테두리 — 패널 앞면을 따라 흐르는 황동 관
  const ctrlY = springing + (peak - springing) * 0.72;
  const archX = 0.335;
  const left = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(archX, 0.31 + springing, -halfW),
    new THREE.Vector3(archX, 0.31 + ctrlY, -halfW),
    new THREE.Vector3(archX, 0.31 + peak, 0),
  ).getPoints(16);
  const right = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(archX, 0.31 + peak, 0),
    new THREE.Vector3(archX, 0.31 + ctrlY, halfW),
    new THREE.Vector3(archX, 0.31 + springing, halfW),
  ).getPoints(16);
  push(brassParts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...left, ...right.slice(1)]), 54, 0.032, 6, false), 0xc9a35c, [0, 0, 0]);
  push(brassParts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...left, ...right.slice(1)].map((p) => p.clone().add(new THREE.Vector3(0, -0.07, 0)))), 54, 0.016, 5, false), 0xd8b878, [0, 0, 0]);

  // 아치를 받치는 조각한 황동 기둥 두 기
  const colProfile = [
    [0, 0], [0.082, 0], [0.082, 0.028], [0.056, 0.05], [0.042, 0.09], [0.056, 0.15], [0.036, 0.21],
    [0.032, 0.76], [0.044, 0.82], [0.03, 0.86], [0.062, 0.905], [0.08, 0.945], [0.08, 0.985], [0, 0.985],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const colGeo = new THREE.LatheGeometry(colProfile, 16);
  for (const side of [-1, 1]) {
    push(brassParts, colGeo, 0xc9a35c, [archX, 0.31, side * halfW]);
    push(brassParts, new THREE.TorusGeometry(0.062, 0.009, 6, 16), 0xe0be84, [archX, 0.31 + 0.985, side * halfW], [Math.PI / 2, 0, 0]);
  }

  // 아치 꼭대기의 십자가
  push(brassParts, new THREE.SphereGeometry(0.032, 10, 8), 0xd8b878, [archX, 0.31 + peak + 0.02, 0]);
  push(brassParts, new THREE.BoxGeometry(0.020, 0.24, 0.020), 0xc9a35c, [archX, 0.31 + peak + 0.155, 0]);
  push(brassParts, new THREE.BoxGeometry(0.020, 0.020, 0.14), 0xc9a35c, [archX, 0.31 + peak + 0.195, 0]);

  /* --- 헌금함과 황동 명판 --- */
  push(brassParts, new THREE.BoxGeometry(0.14, 0.26, 0.40), 0xbb9752, [-0.72, 0.44, 0.60]);
  push(brassParts, new THREE.BoxGeometry(0.155, 0.032, 0.415), 0xd6b06a, [-0.72, 0.575, 0.60]);
  push(brassParts, new THREE.BoxGeometry(0.008, 0.024, 0.17), 0x2b2216, [-0.792, 0.548, 0.60]);

  /* --- 초 자리: 반투명 유리 보티브 홀더(정적) --- */
  const spots = [];
  for (const tier of tiers) {
    for (const cz of tier.zs) {
      const spot = { x: tier.cx, y: tier.top + 0.016, z: cz };
      spots.push(spot);
      push(glassParts, new THREE.CylinderGeometry(0.062, 0.052, 0.125, 14, 1, true), 0xffc078, [spot.x, spot.y + 0.0625, spot.z]);
      push(brassParts, new THREE.TorusGeometry(0.062, 0.006, 6, 18), 0xe2c288, [spot.x, spot.y + 0.125, spot.z], [Math.PI / 2, 0, 0]);
      push(brassParts, new THREE.CylinderGeometry(0.054, 0.06, 0.022, 14), 0xc9a35c, [spot.x, spot.y + 0.011, spot.z]);
    }
  }

  // 병합 — 황동·대리석·초록 대리석·유리 각각 한 번에 그린다
  const merged = (parts, mat) => {
    if (!parts.length) return;
    const mesh = new THREE.Mesh(mergeGeos(parts), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  merged(brassParts, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.94, roughness: 0.29, envMapIntensity: 1.4 }));
  merged(marbleParts, new THREE.MeshStandardMaterial({ map: b.T.marble, vertexColors: true, roughness: 0.24, metalness: 0.05, envMapIntensity: 1.1 }));
  const greenMesh = mergeGeos(greenParts);
  group.add(new THREE.Mesh(greenMesh, new THREE.MeshStandardMaterial({ map: b.T.marble, vertexColors: true, roughness: 0.19, metalness: 0.1, envMapIntensity: 1.3 })));
  const glassMesh = new THREE.Mesh(mergeGeos(glassParts), new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.46, roughness: 0.1, metalness: 0.0,
    emissive: 0x8a4a12, emissiveIntensity: 0.95, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.0,
  }));
  glassMesh.castShadow = false;
  glassMesh.receiveShadow = false;
  glassMesh.renderOrder = 1;
  group.add(glassMesh);

  /* --- 황동 명판 --- */
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.30, 0.10),
    new THREE.MeshStandardMaterial({ map: shrinePlaqueTexture(), roughness: 0.4, metalness: 0.6, envMapIntensity: 1.2 }),
  );
  plaque.position.set(-0.794, 0.455, 0.60);
  plaque.rotation.y = -Math.PI / 2;
  group.add(plaque);

  // 아치 안쪽의 은은한 후광 — 제대판이 조금 더 깊고 따뜻하게 보인다
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.halo, color: 0xffd9a2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.16,
  }));
  halo.position.set(0.36, 0.31 + peak - 0.08, 0);
  halo.scale.setScalar(0.6);
  halo.renderOrder = 3;
  group.add(halo);

  /* --- 초 하나하나: 시간에 따라 짧아지고 꺼진다 --- */
  const units = [];
  const savedFor = new Map(saved.map((entry) => [entry.slot, entry]));
  const rand = mulberryLocal(dir > 0 ? 731 : 977);
  spots.forEach((spot, i) => {
    const g = new THREE.Group();
    g.position.set(spot.x, spot.y, spot.z);
    g.visible = false;
    group.add(g);
    // 초 — 높이 1로 만든 원기둥을 scale.y로 줄인다
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1, 9), b.M.wax(0xf7e9cc));
    wax.castShadow = false;
    wax.receiveShadow = false;
    g.add(wax);
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({
      map: b.T.flame, color: 0xffd08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95,
    }));
    flame.scale.set(0.105, 0.235, 1);
    flame.renderOrder = 4;
    g.add(flame);
    // 내가 봉헌한 초 표시 — 작은 금빛 고리와 은은한 빛
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.066, 0.0065, 6, 22),
      new THREE.MeshBasicMaterial({ color: 0xffe8bc, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    ring.visible = false;
    ring.renderOrder = 3;
    g.add(ring);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: b.T.glow, color: 0xffe1a6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.3,
    }));
    glow.scale.set(1.0, 1.0, 1);
    glow.visible = false;
    glow.renderOrder = 3;
    g.add(glow);
    // 꺼질 때 피어오르는 한 줄기 연기
    const smoke = new THREE.Sprite(new THREE.SpriteMaterial({
      map: b.T.glow, color: 0xcdd4de, transparent: true, blending: THREE.NormalBlending, depthWrite: false, opacity: 0,
    }));
    smoke.position.set(spot.x, spot.y + SHRINE_WAX_H + 0.02, spot.z);
    smoke.scale.setScalar(0.12);
    smoke.visible = false;
    group.add(smoke);

    const unit = {
      group: g, wax, flame, ring, glow, smoke, spot,
      seed: rand() * 100, litTs: 0, smokeT: -1, smokeBaseY: spot.y + SHRINE_WAX_H + 0.02,
    };
    const entry = savedFor.get(i);
    if (entry && entry.ts && Date.now() - entry.ts < CANDLE_HOUR_MS) {
      unit.litTs = entry.ts;
      g.visible = true;
      if (entry.mine !== false) { ring.visible = true; glow.visible = true; }
    }
    units.push(unit);
  });

  const setWax = (unit, p) => {
    const h = Math.max(0.012, SHRINE_WAX_H * (1 - 0.88 * p));
    unit.wax.scale.y = h;
    unit.wax.position.y = h / 2;
    unit.flame.position.y = h + 0.012;
    unit.glow.position.y = h + 0.05;
    return h;
  };
  const endCandle = (unit) => {
    unit.litTs = 0;
    unit.group.visible = false;
    unit.ring.visible = false;
    unit.glow.visible = false;
    unit.smokeT = 0;
    unit.smoke.visible = true;
  };

  // 저장된 초는 들어오자마자 이미 타 있는 만큼의 길이로 맞춰 둔다.
  const now0 = Date.now();
  for (const unit of units) {
    if (!unit.litTs) continue;
    setWax(unit, Math.min(1, (now0 - unit.litTs) / CANDLE_HOUR_MS));
  }

  /* --- 촛대를 비추는 따뜻한 빛 (켜진 초가 많을수록 밝다) --- */
  const light = new THREE.PointLight(0xffa54a, 1.8, 7.0, 2);
  light.position.set(x + (dir > 0 ? -0.55 : 0.55), 1.25, z);
  b.scene.add(light);

  b.anim.push((t, dt) => {
    const now = Date.now();
    let lit = 0;
    for (const unit of units) {
      if (unit.litTs) {
        const p = (now - unit.litTs) / CANDLE_HOUR_MS;
        if (p >= 1) {
          endCandle(unit);
        } else {
          lit += 1;
          const h = setWax(unit, p);
          const flicker = 0.86 + 0.14 * Math.sin(t * 8.2 + unit.seed) + 0.08 * Math.sin(t * 17.3 + unit.seed * 2.1);
          // 마지막 2분 남짓 — 불꽃이 작아지며 조용히 사그라든다
          const fade = p > 0.966 ? Math.max(0, (1 - p) / 0.034) : 1;
          const shrink = 0.55 + 0.45 * fade;
          unit.flame.scale.set(0.105 * (0.9 + 0.16 * flicker) * shrink, 0.235 * flicker * shrink, 1);
          unit.flame.material.opacity = 0.92 * fade;
          unit.glow.material.opacity = (0.28 + 0.16 * flicker) * fade;
          unit.ring.position.y = 0.03 + h * 0.02;
        }
      }
      if (unit.smokeT >= 0) {
        unit.smokeT += dt;
        const k = unit.smokeT / 2.6;
        if (k >= 1) {
          unit.smokeT = -1;
          unit.smoke.visible = false;
        } else {
          unit.smoke.position.y = unit.smokeBaseY + k * 0.42;
          unit.smoke.material.opacity = 0.3 * (1 - k) * (1 - k);
          unit.smoke.scale.setScalar(0.1 + k * 0.3);
        }
      }
    }
    const breathe = 0.86 + 0.14 * Math.sin(t * 3.4) * Math.sin(t * 1.3 + 2);
    light.intensity = (0.7 + Math.min(lit, 12) * 0.32) * breathe;
  });

  return { group, units, spots, light };
}

/* 연못과 시냇물, 그 위의 작은 돌다리 */
function pond(b, s, rand, { x, z, r = 1.6 }) {
  const waterMat = new THREE.MeshStandardMaterial({
    map: repeat(b.T.water, 2.4, 2.4), color: 0xc2dce6, metalness: 0.42, roughness: 0.15,
    transparent: true, opacity: 0.95, envMapIntensity: 1.6, emissive: 0x102b3a, emissiveIntensity: 0.6,
  });
  const bed = new THREE.Mesh(new THREE.CircleGeometry(r + 0.05, 36), b.M.dark(0x18241f));
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(x, 0.02, z);
  bed.receiveShadow = true;
  b.group.add(bed);
  const water = new THREE.Mesh(new THREE.CircleGeometry(r, 36), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(x, 0.055, z);
  b.group.add(water);
  b.anim.push((t) => {
    waterMat.map.offset.set(Math.sin(t * 0.05) * 0.04, t * 0.007);
  });

  const n = 46;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    s.add('pondStone', GEO.pebble, b.M.stone(1, 1, 0x9c9484), {
      x: x + Math.cos(a) * (r + 0.1), y: 0.03, z: z + Math.sin(a) * (r + 0.1),
      s: 0.2 + rand() * 0.1, sy: 0.12 + rand() * 0.06, ry: rand() * TAU, rx: rand() * 0.4,
    });
  }
  // 수련잎과 갈대
  for (let i = 0; i < 5; i += 1) {
    const a = rand() * TAU;
    const rr = r * 0.55 * rand();
    s.add('lilyPad', GEO.disc, b.M.leaf(0x35603c, false), {
      x: x + Math.cos(a) * rr, y: 0.07, z: z + Math.sin(a) * rr, s: 0.2 + rand() * 0.14, sy: 0.2 + rand() * 0.14, rx: -Math.PI / 2, rz: rand() * TAU,
    });
  }
  b.circle(x, z, r + 0.12);
  // 달빛이 물 위에 길게 내려앉는 결 — 잔물결에 끊긴 빛의 길
  const moonPath = new THREE.Mesh(
    new THREE.PlaneGeometry(r * 0.62, r * 1.95),
    new THREE.MeshBasicMaterial({
      map: repeat(b.T.poolCool, 1, 1), color: 0xdfeeff, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  moonPath.rotation.x = -Math.PI / 2;
  moonPath.position.set(x, 0.075, z - r * 0.15);
  moonPath.renderOrder = 2;
  b.group.add(moonPath);
  // 별빛이 물 위에서 잔잔히 흔들리는 점들
  const pondStars = [];
  for (let i = 0; i < 9; i += 1) {
    const star = new THREE.Sprite(new THREE.SpriteMaterial({
      map: b.T.glow, color: 0xdfeaff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5,
    }));
    const a = rand() * TAU;
    const rr = r * (0.25 + rand() * 0.7);
    star.position.set(x + Math.cos(a) * rr, 0.09, z + Math.sin(a) * rr * 0.8);
    star.scale.setScalar(0.14 + rand() * 0.16);
    b.group.add(star);
    pondStars.push({ star, phase: rand() * TAU, base: star.scale.x });
  }
  b.anim.push((t) => {
    waterMat.map.offset.set(Math.sin(t * 0.05) * 0.04, t * 0.007);
    moonPath.material.opacity = 0.3 + 0.12 * (0.5 + 0.5 * Math.sin(t * 0.6));
    moonPath.material.map.offset.set(Math.sin(t * 0.23) * 0.06, t * 0.02);
    for (const { star, phase, base } of pondStars) {
      const k = 0.5 + 0.5 * Math.sin(t * 1.4 + phase);
      star.material.opacity = 0.18 + 0.45 * k;
      star.scale.setScalar(base * (0.8 + 0.4 * k));
    }
  });
  // 달빛이 물 위에 길게 내려앉는 결
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({
    map: b.T.halo, color: 0xdff0ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.32,
  }));
  glint.position.set(x, 0.12, z + 0.2);
  glint.scale.set(r * 1.35, r * 1.05, 1);
  b.group.add(glint);
  b.anim.push((t) => { glint.material.opacity = 0.26 + Math.sin(t * 0.8) * 0.06; });
}

function stoneBridge(b, { x, z, width = 1.5, span = 1.8 }) {
  const stone = b.M.stone(1, 1, 0xb3a894);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  b.group.add(g);
  // 아치
  for (const sx of [-1, 1]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(span / 2, 0.1, 6, 16, Math.PI), stone);
    arch.position.set(sx * width / 2, 0.06, 0);
    arch.rotation.set(0, Math.PI / 2, 0);
    arch.castShadow = true;
    g.add(arch);
  }
  // 상판 — 살짝 솟은 돌판
  const slabs = 7;
  for (let i = 0; i < slabs; i += 1) {
    const t = i / (slabs - 1);
    const zz = -span / 2 + span * t;
    const yy = 0.16 + Math.sin(t * Math.PI) * 0.12;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.09, span / slabs + 0.03), stone);
    slab.position.set(0, yy, zz);
    slab.rotation.x = Math.cos(t * Math.PI) * 0.18;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);
  }
  // 난간
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const t = i / 4;
      const zz = -span / 2 + span * t;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), stone);
      post.position.set(sx * (width / 2 + 0.06), 0.34 + Math.sin(t * Math.PI) * 0.12, zz);
      post.castShadow = true;
      g.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, span + 0.3), stone);
    rail.position.set(sx * (width / 2 + 0.06), 0.5, 0);
    rail.castShadow = true;
    g.add(rail);
  }
}

/* -------------------------------- statues -------------------------------- */

/* ------------------------------- courtyard ------------------------------- */

export function buildCourtyard(scene, M, T) {
  const b = new Builder(scene, M, T);
  const rand = mulberryLocal(2024);

  // ground — 성당 건물 아래까지 깔리지 않게 문턱(z=-9.2)에서 끊는다.
  // (성전 안은 따로 지은 성전 바닥이 이어받는다)
  // 동쪽은 담장(x=12.6)에서 끊는다. 예전에는 20m 더 넓게 깔려 성모동산보다 1m 높은
  // 잔디판이 동산 위에 떠 있었고, 동산에서 돌문을 바라보면 그 판이 화면을 가로질러
  // 진녹색 네모로 보였다.
  b.box(44.6, 0.4, 43.6, M.grass(34, 34, 0xaab899), -9.7, -0.2, 12.6, { cast: false });
  // paved path to the chapel — 문턱 계단 앞(-7.2)에서 멈춘다
  b.box(3.8, 0.06, 22.4, M.cobble(6, 26), 0, 0.02, 4.0, { cast: false });
  b.box(15, 0.06, 6.2, M.cobble(16, 8), 0, 0.02, -5.6, { cast: false });
  // branch to the garden gate
  for (let i = 0; i < 7; i += 1) {
    const t = i / 6;
    const x = 2.4 + t * 8.4;
    const z = 6.5 + Math.sin(t * 2.2) * 2.6 + t * 1.4;
    b.box(2.4, 0.06, 2.4, M.cobble(2, 2), x, 0.02, z, { cast: false, ry: t * 0.7 });
  }

  // chapel facade — a real arched opening cut through the stone wall
  const frontZ = -9.2;
  const facadeMesh = new THREE.Mesh(
    archedWallGeometry(20.4, 11.0, 3.7, 5.9, 0.9),
    M.stoneUv(0.34, 0xcabfae),
  );
  facadeMesh.position.set(0, 0, frontZ - 0.9);
  facadeMesh.castShadow = true;
  facadeMesh.receiveShadow = true;
  b.group.add(facadeMesh);
  // 문 뒤로는 가짜 현관을 두지 않는다 — 문틀 너머로 실제 성전(제대·중앙 통로·장의자)이
  // 그대로 보이도록 성전 안(room 1)을 같은 자리·같은 좌표계에 이어 세웠다.
  // 문턱 돌 받침 — 계단 꼭대기(0.48)와 성전 바닥이 같은 높이로 만난다.
  b.box(4.5, 0.47, 0.5, M.stoneFloor(5, 2, 0xc4baa8), 0, 0.235, frontZ + 0.2, { cast: false });

  /* --- 양여닫이 성당 문 — 따뜻한 호두나무 결에 황동 장식을 두른 대문 ---
   * 성전 안에서 바라볼 때도 까맣게 죽지 않도록 나무가 스스로 은은한
   * 온기를 머금고(emissive), 문 안쪽에는 입구 조명이 따뜻하게 비친다. */
  const leafW = 1.70;
  const leafH = 3.98;
  const leafT = 0.12;
  const doorLeaves = [];
  const doorWoodMat = new THREE.MeshStandardMaterial({
    map: repeat(T.woodPew, 1.1, 2.2), vertexColors: true, roughness: 0.5, metalness: 0.05,
    emissive: 0x2c1a0d, emissiveIntensity: 0.62, envMapIntensity: 0.9,
  });
  const doorBrassMat = new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: 0.92, roughness: 0.3, envMapIntensity: 1.45,
  });

  /** 반원(둥근 아치) 머리를 가진 세로 패널 모양. */
  const lancetOutline = (w, h) => {
    const r = w / 2;
    const s = new THREE.Shape();
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.lineTo(r, h - r);
    s.absarc(0, h - r, r, 0, Math.PI, false);
    s.lineTo(-r, 0);
    return s;
  };

  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    // 문턱 돌(0.48) 위에 문짝이 선다 — 성전 바닥과 같은 높이.
    pivot.position.set(side * (leafW + 0.03), 0.48, frontZ - 0.18);
    b.group.add(pivot);
    const leaf = new THREE.Group();
    leaf.position.set((-side * leafW) / 2, 0, 0);
    pivot.add(leaf);

    const woodParts = [];
    const brassParts = [];
    const put = (list, geo, color, pos, rot) => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(pos[0], pos[1], pos[2]), q, new THREE.Vector3(1, 1, 1));
      list.push({ geo, matrix: m, color });
    };

    // 문짝 몸통 — 판자 세 장을 나무 결이 보이게 세우고, 좌우에 두꺼운 덧기둥
    put(woodParts, new THREE.BoxGeometry(leafW - 0.02, leafH - 0.02, leafT * 0.5), 0x8a6440, [0, leafH / 2, 0]);
    for (const face of [-1, 1]) {
      for (let i = 0; i < 3; i += 1) {
        put(woodParts, new THREE.BoxGeometry(leafW / 3 - 0.016, leafH - 0.08, 0.032), 0xd6a877, [
          -leafW / 2 + (leafW / 3) * (i + 0.5), leafH / 2, face * (leafT / 2 - 0.016),
        ]);
      }
      // 좌우 덧기둥과 위아래 가로대 — 문틀처럼 도드라진다
      for (const sx of [-1, 1]) {
        put(woodParts, new THREE.BoxGeometry(0.15, leafH - 0.06, 0.05), 0xb3825a, [
          sx * (leafW / 2 - 0.075), leafH / 2, face * (leafT / 2 + 0.018),
        ]);
      }
      for (const [ry, rh] of [[0.21, 0.42], [leafH - 0.19, 0.38]]) {
        put(woodParts, new THREE.BoxGeometry(leafW - 0.04, rh, 0.05), 0xb3825a, [0, ry, face * (leafT / 2 + 0.018)]);
      }
      // 세로로 선 세 개의 둥근 아치 패널 — 겹겹이 도드라진 몰딩
      for (const px of [-0.52, 0, 0.52]) {
        const pw = 0.36;
        const ph = 2.72;
        const py = 0.52;
        put(woodParts, new THREE.ExtrudeGeometry(lancetOutline(pw + 0.085, ph + 0.09), {
          depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 12,
        }), 0xd9ad7c, [px, py, face * (leafT / 2 + 0.012)], [0, face > 0 ? 0 : Math.PI, 0]);
        put(woodParts, new THREE.ExtrudeGeometry(lancetOutline(pw + 0.03, ph + 0.03), {
          depth: 0.016, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 12,
        }), 0x93683f, [px, py + 0.02, face * (leafT / 2 + 0.024)], [0, face > 0 ? 0 : Math.PI, 0]);
        put(woodParts, new THREE.ExtrudeGeometry(lancetOutline(pw - 0.04, ph - 0.04), {
          depth: 0.022, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, curveSegments: 12,
        }), 0xc49264, [px, py + 0.06, face * (leafT / 2 + 0.036)], [0, face > 0 ? 0 : Math.PI, 0]);
      }
      // 가운데 패널 위의 황동 십자가 — 문 안쪽·바깥쪽 모두
      put(brassParts, new THREE.CylinderGeometry(0.22, 0.22, 0.012, 26), 0x8a6a30, [0, 2.42, face * (leafT / 2 + 0.052)], [Math.PI / 2, 0, 0]);
      put(brassParts, new THREE.BoxGeometry(0.055, 0.52, 0.02), 0xd8b878, [0, 2.44, face * (leafT / 2 + 0.062)]);
      put(brassParts, new THREE.BoxGeometry(0.30, 0.055, 0.02), 0xd8b878, [0, 2.50, face * (leafT / 2 + 0.062)]);
      // 경첩 띠 — 경첩 쪽은 넓고 끝은 뾰족한 황동 띠 세 줄
      for (const y of [0.78, 1.96, 3.14]) {
        put(brassParts, new THREE.BoxGeometry(leafW - 0.16, 0.115, 0.024), 0xc9a35c, [0, y, face * (leafT / 2 + 0.045)]);
        const tipSide = side > 0 ? -1 : 1;   // 경첩이 있는 바깥쪽
        put(brassParts, new THREE.ConeGeometry(0.085, 0.26, 4), 0xc9a35c, [
          tipSide * (leafW / 2 - 0.16), y, face * (leafT / 2 + 0.045),
        ], [Math.PI / 2, 0, tipSide > 0 ? -Math.PI / 2 : Math.PI / 2]);
        for (let i = 0; i < 6; i += 1) {
          put(brassParts, new THREE.SphereGeometry(0.022, 8, 6), 0xe0be84, [
            -leafW / 2 + 0.16 + (i * (leafW - 0.32)) / 5, y, face * (leafT / 2 + 0.062),
          ]);
        }
      }
      // 아래쪽 차임판과 위쪽 장미 장식
      put(brassParts, new THREE.BoxGeometry(leafW - 0.20, 0.24, 0.016), 0xb8944e, [0, 0.18, face * (leafT / 2 + 0.05)]);
      put(brassParts, new THREE.CylinderGeometry(0.11, 0.11, 0.018, 18), 0xd8b878, [0, leafH - 0.19, face * (leafT / 2 + 0.058)], [Math.PI / 2, 0, 0]);
      put(brassParts, new THREE.TorusGeometry(0.055, 0.012, 6, 16), 0xa88440, [0, leafH - 0.19, face * (leafT / 2 + 0.07)]);

      // 가운데 맞닿는 쪽 문고리 — 안쪽·바깥쪽 모두 같은 자리에 단다.
      // 문짝 로컬 x는 문짝마다 방향이 반대다 — 왼쪽 문짝(side -1)은 +x가, 오른쪽 문짝(side +1)은 -x가
      // 가운데 맞닿는 쪽이다. 두 문고리가 가운데에서 같은 거리에 오도록 side로 부호를 뒤집는다.
      const handleX = -side * (leafW / 2 - 0.26);
      put(brassParts, new THREE.CylinderGeometry(0.075, 0.085, 0.03, 14), 0xb28f48, [handleX, 2.28, face * (leafT / 2 + 0.055)], [Math.PI / 2, 0, 0]);
      put(brassParts, new THREE.TorusGeometry(0.145, 0.024, 8, 20), 0xd8b878, [handleX, 2.16, face * (leafT / 2 + 0.135)]);
      put(brassParts, new THREE.SphereGeometry(0.05, 10, 8), 0xd8b878, [handleX, 2.32, face * (leafT / 2 + 0.05)]);
    }

    // 가운데 맞닿는 자리의 덧대 — 두 짝 사이 틈으로 빛이 새지 않는다
    put(woodParts, new THREE.BoxGeometry(0.07, leafH - 0.06, leafT + 0.055), 0x9a6c42, [-side * (leafW / 2 - 0.02), leafH / 2, 0]);
    put(brassParts, new THREE.BoxGeometry(0.02, leafH - 0.16, 0.024), 0xb28f48, [-side * (leafW / 2 - 0.05), leafH / 2, leafT / 2 + 0.036]);

    const woodMesh = new THREE.Mesh(mergeGeos(woodParts), doorWoodMat);
    woodMesh.castShadow = true;
    woodMesh.receiveShadow = true;
    leaf.add(woodMesh);
    const brassMesh = new THREE.Mesh(mergeGeos(brassParts), doorBrassMat);
    brassMesh.castShadow = true;
    leaf.add(brassMesh);
    doorLeaves.push({ pivot, side });
  }

  // 문을 두른 돌 아치 — 여러 겹의 몰딩과 쐐기돌, 작은 장미들
  b.add(new THREE.TorusGeometry(2.12, 0.085, 8, 32, Math.PI), M.stone(2, 1, 0xcdc1ae), { x: 0, y: 4.05, z: frontZ + 0.06, cast: true });
  b.add(new THREE.TorusGeometry(2.34, 0.055, 8, 32, Math.PI), M.stone(2, 1, 0xbdb19e), { x: 0, y: 4.05, z: frontZ + 0.09, cast: true });
  b.box(0.42, 0.56, 0.34, M.stone(1, 1, 0xd6cab6), 0, 6.34, frontZ + 0.05);
  b.box(0.26, 0.30, 0.40, M.brass(0xb9974f), 0, 6.34, frontZ + 0.06);
  for (let i = 1; i < 6; i += 1) {
    const a = (i / 6) * Math.PI;
    b.add(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 10), M.stone(1, 1, 0xe0d4bf), {
      x: Math.cos(a) * 2.23, y: 4.05 + Math.sin(a) * 2.23, z: frontZ + 0.09, rx: Math.PI / 2,
    });
  }

  // 문 양옆의 청동 벽등 — 바깥에서도 안에서도 따뜻한 점이 된다
  for (const side of [-1, 1]) {
    const lx = side * 2.92;
    const arm = b.box(0.10, 0.10, 0.34, M.brass(0xb28f48), lx, 2.86, frontZ + 0.16);
    arm.castShadow = true;
    b.cyl(0.085, 0.14, 0.34, 6, M.brass(0xc9a562), lx, 2.7, frontZ + 0.34);
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.20, 0.34, 6, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.62, emissive: 0xffb062, emissiveIntensity: 1.4, roughness: 0.3, side: THREE.DoubleSide }),
    );
    lantern.position.set(lx, 2.72, frontZ + 0.36);
    b.group.add(lantern);
    b.add(new THREE.ConeGeometry(0.24, 0.16, 6), M.brass(0xb28f48), { x: lx, y: 2.98, z: frontZ + 0.36 });
    b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 6), M.brass(0xc9a562), { x: lx, y: 2.5, z: frontZ + 0.36 });
    b.flame(lx, 2.76, frontZ + 0.37, { scale: 0.72 });
  }
  // 성전 안쪽 입구를 비추는 따뜻한 빛 — 문 안쪽 면이 까맣게 죽지 않는다
  const doorInsideLight = new THREE.PointLight(0xffc684, 13, 11, 2);
  doorInsideLight.position.set(0, 2.5, frontZ - 2.7);
  scene.add(doorInsideLight);
  b.anim.push((t) => { doorInsideLight.intensity = 12.4 + Math.sin(t * 1.6) * 0.8 + Math.sin(t * 4.1) * 0.3; });

  // 문 위 부채꼴 창 — 문이 열리면 성전 안 빛이 이 창으로 비친다.
  const fan = b.add(
    new THREE.CircleGeometry(1.78, 30, 0, Math.PI),
    M.glass(repeat(T.glassRose, 1, 1), 0.92),
    { x: 0, y: 4.06, z: frontZ - 0.3, cast: false },
  );
  fan.receiveShadow = false;
  for (let i = 1; i < 4; i += 1) {
    const a = (i / 4) * Math.PI;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.045, 0.05), M.iron());
    bar.position.set(Math.cos(a) * 0.85, 4.06 + Math.sin(a) * 0.85, frontZ - 0.25);
    bar.rotation.z = a;
    b.group.add(bar);
  }
  const fanSill = new THREE.Mesh(new THREE.BoxGeometry(3.64, 0.14, 0.28), M.wood(2, 1, 0x8a6242));
  fanSill.position.set(0, 4.02, frontZ - 0.2);
  fanSill.castShadow = true;
  b.group.add(fanSill);

  // 문이 열릴수록 성전 안의 따뜻한 빛이 문턱 밖으로 흘러나온다.
  const spillMat = new THREE.MeshBasicMaterial({
    map: T.poolWarm, color: 0xffc98a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const spill = b.add(new THREE.PlaneGeometry(5.2, 6.6), spillMat, {
    x: 0, y: 0.055, z: frontZ + 2.0, rx: -Math.PI / 2, cast: false, receive: false,
  });
  spill.renderOrder = 3;
  const spillLight = new THREE.PointLight(0xffcf92, 0, 10, 2);
  spillLight.position.set(0, 3.0, frontZ - 2.1);
  scene.add(spillLight);
  // swing: +1이면 성전 안쪽으로, -1이면 마당 바깥쪽으로 문짝이 열린다.
  // 들어올 때는 성전 안으로, 나갈 때는 마당으로 — 걷는 방향 쪽으로 문이 열린다.
  const doors = {
    leaves: doorLeaves, open: 0, target: 0, swing: 1, pendingSwing: 0, maxAngle: 1.58, light: spillLight, lightPower: 22, spill: spillMat,
  };
  b.add(new THREE.TorusGeometry(1.85, 0.2, 8, 30, Math.PI), M.stone(2, 1, 0xc2b6a4), { x: 0, y: 4.05, z: frontZ + 0.02, cast: true });
  // door steps
  for (let i = 0; i < 3; i += 1) {
    b.box(5.0 - i * 0.35, 0.16, 1.2 - i * 0.2, M.stoneFloor(5, 2, 0xbdb3a2), 0, 0.08 + i * 0.16, frontZ + 1.3 - i * 0.3, { cast: false });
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
    b.add(lancetGeometry(1.5, 4.2), M.glass(T.glassLancetFacade, 1.0), { x, y: 4.6, z: frontZ + 0.05, cast: false });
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
  // roof — 문 위 박공과 같은 기울기로 건물 끝까지 이어 덮는다(성전 천장보다 항상 위).
  const roofMat = M.stone(4, 2, 0x53505a, 0.85);
  const roof = b.add(gableGeometry(20.6, 30.6, 10.9, 5.8, 2, 3), roofMat, { z: frontZ - 15.2, cast: true, receive: false });
  roof.material.side = THREE.DoubleSide;
  // side walls of the nave behind the facade — 성전 안 벽 바깥에 두어 안이 가려지지 않게
  for (const side of [-1, 1]) {
    b.box(0.8, 10.4, 30.2, M.stone(3, 2, 0xb7ab9a), side * 10.25, 5.2, frontZ - 14.3);
  }
  b.box(21.4, 10.4, 0.8, M.stone(3, 2, 0xb2a695), 0, 5.2, frontZ - 31.0);
  // bell tower — 성전 안을 가로지르지 않도록 후면(제대 뒤)으로 물렸다.
  const towerZ = frontZ - 31.6;
  b.box(3.2, 13.5, 3.2, M.stone(2, 2, 0xc2b6a4), 0, 6.75, towerZ);
  b.box(3.8, 0.4, 3.8, M.stone(2, 1, 0xb4a897), 0, 13.4, towerZ);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.5, 4.4, 4), M.stone(1, 1, 0x4d4a55, 0.85));
  spire.position.set(0, 15.8, towerZ);
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  b.group.add(spire);
  for (const side of [-1, 1]) {
    b.box(0.5, 0.5, 0.5, M.dark(0x1b1610), side * 1.6, 12.4, towerZ);
  }
  // cross on the spire
  const crossMat = M.brass(0xd8b878);
  b.box(0.12, 1.5, 0.12, crossMat, 0, 18.6, towerZ);
  b.box(0.9, 0.12, 0.12, crossMat, 0, 18.9, towerZ);
  // chapel silhouette obstacles — 문 자리(가운데 3.6m)는 비워 두고 벽만 막는다.
  b.rect(-5.8, frontZ - 0.6, 7.9, 1.4);
  b.rect(5.8, frontZ - 0.6, 7.9, 1.4);
  b.rect(-7.6, frontZ - 5, 3.4, 6);
  b.rect(7.6, frontZ - 5, 3.4, 6);

  // door station — 다가가면 '성당 문 열기'가 뜨고, 누르면 문이 열린다
  b.station('enter', '성당 문 열기', 'doorway', 0, frontZ + 1.65, 3.1, { to: 1, icon: '🚪' });
  b.ring(0, frontZ + 1.6, 0.9, 0xffd79a, 0.32);

  // low stone boundary wall + hedge
  b.box(0.6, 1.0, 25.5, M.stone(6, 1, 0xa89c8b), -12.6, 0.5, 3.0, { cast: true });
  // 동쪽 담장 — 성모동산 계단이 지나는 자리(z 8.2~10.2)는 실제로 열어 둔다.
  b.box(0.6, 1.0, 17.95, M.stone(6, 1, 0xa89c8b), 12.6, 0.5, -0.775, { cast: true });
  b.box(0.6, 1.0, 5.55, M.stone(6, 1, 0xa89c8b), 12.6, 0.5, 12.975, { cast: true });
  // 성당 앞 담장 — 문으로 들어서는 길은 비워 둔다(성전 정문 앞 5m).
  b.box(9.0, 1.0, 0.6, M.stone(6, 1, 0xa89c8b), -8.4, 0.5, -8.2, { cast: true });
  b.box(9.0, 1.0, 0.6, M.stone(6, 1, 0xa89c8b), 8.4, 0.5, -8.2, { cast: true });
  b.box(28.8, 1.0, 0.6, M.stone(6, 1, 0xa89c8b), 0, 0.5, 17.2, { cast: false });
  // garden gate on the east — 문설주는 지나는 길 양옆에 세운다(카메라가 그 사이로 지나간다).
  b.box(0.8, 4.2, 0.8, M.stone(1, 2, 0xb3a794), 12.6, 2.1, 7.95);
  b.box(0.8, 4.2, 0.8, M.stone(1, 2, 0xb3a794), 12.6, 2.1, 10.45);
  b.add(new THREE.TorusGeometry(1.25, 0.18, 8, 24, Math.PI), M.stone(1, 1, 0xb3a794), { x: 12.6, y: 4.2, z: 9.2, ry: Math.PI / 2 });
  // 아치를 장식하는 두 겹 돌 몰딩과 쐬기돌 — 장미 덩굴이 감길 자리를 만든다
  b.add(new THREE.TorusGeometry(1.44, 0.07, 8, 26, Math.PI), M.stone(1, 1, 0xc6bba8), { x: 12.6, y: 4.2, z: 9.2, ry: Math.PI / 2 });
  b.box(0.5, 0.44, 0.62, M.stone(1, 1, 0xd0c5b1), 12.6, 5.58, 9.2);
  // 장미 덩굴과 따뜻한 전구 줄 — 문 안팤에서도 동산으로 가는 길이 반긴다
  gateRoseVine(b, { x: 12.6, z0: 7.95, z1: 10.45, topY: 4.2, radius: 1.3 });
  b.station('garden', '성모동산으로 가기', 'gate', 11.3, 9.4, 2.4, { to: 2, icon: '🌿' });
  b.ring(11.3, 9.4, 0.9, 0xbfe6c0, 0.3);

  // trees, bushes, benches, lamps
  const treeSpots = [[-9.5, 10.5, 1.15], [-10.4, 2.0, 0.95], [-8.6, -3.2, 1.0], [9.0, 14.8, 1.05], [10.3, 1.0, 0.9], [7.2, -5.6, 0.8], [-4.6, 12.8, 0.85], [4.9, 12.9, 0.95]];
  treeSpots.forEach(([x, z, s], i) => tree(b, x, z, s, i * 7));
  // 나무 잎 사이에 숨은 등불 — 가로등이 닿지 않는 자리도 은은하게
  treeSpots.forEach(([tx, tz, ts], ti) => {
    for (let i = 0; i < 3; i += 1) {
      const a = rand() * TAU + ti;
      const rr = (0.55 + rand() * 0.95) * ts;
      b.stringBulbs.push({
        x: tx + Math.cos(a) * rr, y: 2.5 * ts + rand() * 1.0 * ts, z: tz + Math.sin(a) * rr,
        s: 1, color: i % 2 ? 0xffd9a0 : 0xffb871, phase: a * 3 + ti, swing: 0.02,
      });
    }
  });
  for (let i = 0; i < 20; i += 1) {
    let bx = 0;
    let bz = 0;
    // 길과 광장 한가운데에는 덤불을 두지 않는다 — 카메라가 덤불 속에 갇힌다.
    for (let tries = 0; tries < 24; tries += 1) {
      bx = (rand() - 0.5) * 23;
      bz = -3 + (rand() - 0.5) * 23;
      const onPath = Math.abs(bx) < 4.3;
      const onPlaza = Math.abs(bx) < 9.4 && bz > -8.2 && bz < -2.2;
      if (!onPath && !onPlaza) break;
    }
    bush(b, bx, bz, 0.85 + rand() * 0.75, i + 5);
  }
  // 길 양옆에 마주 서는 클래식 가로등 — 마당의 중심 불빛
  lampPost(b, -2.9, 7.2);
  lampPost(b, 2.9, 7.2);
  lampPost(b, -2.9, -1.6);
  lampPost(b, 2.9, -1.6);
  // 담장 안쪽 모서리와 광장 가장자리에도 낮은 가로등 몇 기
  lampPost(b, -10.6, 8.4, 2.7, false);
  lampPost(b, 10.7, 6.0, 2.7, false);
  lampPost(b, -6.4, -7.0, 2.6, false);
  bench(b, -7.4, 4.6, Math.PI / 2 - 0.15, '벤치에 앉기');
  bench(b, 7.6, 5.4, -Math.PI / 2 + 0.1, '벤치에 앉기');
  b.station('bench', '벤치에 앉기', 'seat', -7.4, 4.6, 2.2, { seat: { x: -7.4, z: 4.6, facing: Math.PI / 2 - 0.15 + Math.PI, height: 0.47 } });
  b.station('pray', '마당에서 기도', 'prayer', -7.4, 5.9, 2.4, { prayer: '조용한 기도', icon: '🙏' });

  /* ------------------------- 디테일: 마당 정원 ------------------------- */
  const sc = new Scatter();
  const drand = mulberryLocal(4242);

  // 가든 게이트로 이어지는 오솔길 좌표 (잔디 장식을 피해 가려고 미리 계산)
  const branchPts = [];
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10;
    branchPts.push([2.4 + t * 8.4, 6.5 + Math.sin(t * 2.2) * 2.6 + t * 1.4]);
  }
  const offLawn = (x, z) => {
    if (Math.abs(x) < 2.4) return true;
    if (z > -9.2 && z < -2.2 && Math.abs(x) < 8.0) return true;
    if (x < -8.1 && z < -2.2) return false;
    for (const [bx, bz] of branchPts) if (Math.hypot(x - bx, z - bz) < 1.9) return true;
    return false;
  };

  // 중앙 길 가장자리 조약돌 테두리
  for (let z = -8.3; z <= 14.9; z += 0.34) {
    for (const side of [-1, 1]) {
      sc.add('edgeStone', GEO.pebble, b.M.stone(1, 1, 0xa9a396), {
        x: side * (1.9 + (drand() - 0.5) * 0.07),
        y: 0.035,
        z: z + (drand() - 0.5) * 0.09,
        s: 0.12 + drand() * 0.07,
        sy: 0.08 + drand() * 0.05,
        ry: drand() * TAU,
      });
    }
  }
  // 광장 가장자리 테두리
  for (let x = -7.3; x <= 7.3; x += 0.36) {
    if (Math.abs(x) < 2.1) continue;
    sc.add('edgeStone', GEO.pebble, b.M.stone(1, 1, 0xa9a396), {
      x: x + (drand() - 0.5) * 0.06, y: 0.035, z: -2.48 + (drand() - 0.5) * 0.06,
      s: 0.12 + drand() * 0.07, sy: 0.08 + drand() * 0.05, ry: drand() * TAU,
    });
  }

  // 잔디 풀포기와 들꽃
  grassTufts(b, sc, drand, { x0: -11.4, x1: 11.4, z0: -8.4, z1: 14.8, count: 620, skip: offLawn });
  wildFlowers(b, sc, drand, {
    x0: -11.2, x1: 11.2, z0: -8.2, z1: 14.6, count: 240, skip: offLawn,
    colors: [0xffffff, 0xf4e7a8, 0xedd2dc, 0xdfe5f5],
  });

  // 꽃밭 — 길 양옆과 광장 옆
  flowerBed(b, sc, drand, { x0: -4.6, z0: 0.8, x1: -2.15, z1: 6.4, hydrangeas: 5, seed: 0 });
  flowerBed(b, sc, drand, { x0: 2.15, z0: 0.6, x1: 4.3, z1: 5.4, hydrangeas: 4, seed: 2 });
  flowerBed(b, sc, drand, {
    x0: -11.0, z0: -7.4, x1: -8.3, z1: -2.9, hydrangeas: 4, seed: 1,
    hydColors: [0xd7b6d2, 0xf0ecea, 0x9db4e0],
  });
  flowerBed(b, sc, drand, { x0: 8.3, z0: -6.8, x1: 10.5, z1: -2.9, hydrangeas: 4, seed: 3 });

  // 측백나무 — 성당 파사드 양옆과 담 가까이
  const cypresses = [
    [-10.5, -7.2, 3.9], [10.5, -7.2, 3.6], [-10.9, 0.4, 3.2],
    [10.9, 3.6, 3.4], [-10.3, 13.5, 3.0], [9.9, 13.9, 3.1],
  ];
  cypresses.forEach(([x, z, h], i) => conifer(b, x, z, h, i * 13 + 4));

  // 따뜻한 석등 — 서쪽 벤치 옆과 동쪽 게이트 앞
  stoneLantern(b, -5.7, 3.5, { height: 1.55, withLight: true });
  stoneLantern(b, 10.1, 8.1, { height: 1.4 });
  stoneLantern(b, -3.5, 13.4, { height: 1.3 });

  // 낮은 돌담 위 철제 울타리
  ironFence(b, sc, { x0: -12.6, z0: -7.9, x1: -12.6, z1: 15.2 });
  ironFence(b, sc, { x0: 12.6, z0: -7.9, x1: 12.6, z1: 8.2 });
  ironFence(b, sc, { x0: 12.6, z0: 10.2, x1: 12.6, z1: 15.2 });
  ironFence(b, sc, { x0: -12.2, z0: 17.2, x1: 12.2, z1: 17.2 });

  // 입구 팻말과 장미 아치
  signPost(b, -2.85, 9.2, 0.5);
  roseArch(b, sc, { x: 0, z: 14.4, width: 4.3, height: 2.5 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i += 1) {
      const y = 0.35 + i * 0.3;
      sc.add('roseLeaf', GEO.leaf, b.M.leaf(0x3d5f3a, true), {
        x: side * 2.15 + (drand() - 0.5) * 0.2, y, z: 14.4 + 0.08 + (drand() - 0.5) * 0.12,
        sx: 0.05, sy: 0.16, sz: 0.05, ry: drand() * TAU, rz: (drand() - 0.5) * 1.4,
      });
    }
  }

  // 길가에 늘어선 수국 덤불 — 정원이 비지 않게
  for (const [hx, hz, hs, hc] of [[-3.5, 5.2, 1.1, 0x9db4e0], [3.6, 3.4, 1.0, 0xd7b6d2], [-3.8, 9.6, 1.0, 0xf0ecea], [3.9, 10.6, 1.1, 0x9db4e0], [-10.9, 5.6, 1.2, 0xd7b6d2], [11.6, 13.6, 1.0, 0xf0ecea]]) {
    hydrangea(b, sc, drand, hx, hz, hs, hc);
  }

  sc.flush(b.group, { cast: false, receive: true });

  /* -------------------- 밤의 불빛: 정원등 · 전구 줄 -------------------- */  // 길을 따라 낮게 서는 정원등 — 발밑을 은은하게 데운다.
  for (let z = 13.2; z >= -0.6; z -= 2.3) {
    for (const side of [-1, 1]) bollardLantern(b, side * 2.16, z, { scale: 1 });
  }
  for (const side of [-1, 1]) bollardLantern(b, side * 2.16, -3.2, { scale: 1.05, light: true });
  // 오솔길(게이트로 가는 길) 가장자리
  for (let i = 1; i < 6; i += 1) {
    const t = i / 6;
    const x = 2.4 + t * 8.4;
    const z = 6.5 + Math.sin(t * 2.2) * 2.6 + t * 1.4;
    bollardLantern(b, x + 0.35, z + 1.45, { scale: 0.92 });
  }
  // 성당 앞 광장 가장자리
  for (const x of [-7.4, -4.4, 4.4, 7.4]) bollardLantern(b, x, -2.75, { scale: 1.02 });
  for (const x of [-7.4, 7.4]) bollardLantern(b, x, -7.9, { scale: 0.96 });

  // 가로등 사이를 잇는 따뜻한 전구 줄 — 길 위에 작은 축제처럼
  for (const side of [-1, 1]) {
    stringLights(b, [side * 2.9, 2.62, 7.2], [side * 2.9, 2.62, -1.6], { sag: 0.5, bulbs: 18 });
  }
  // 장미 아치를 감고 내려오는 전구와, 아치에서 나무로 이어지는 줄
  stringLights(b, [-2.05, 2.42, 14.4], [2.05, 2.42, 14.4], { sag: 0.5, bulbs: 16 });
  stringLights(b, [-2.15, 2.3, 14.35], [-4.6, 2.9, 12.8], { sag: 0.35, bulbs: 8 });
  stringLights(b, [2.15, 2.3, 14.35], [4.9, 2.8, 12.9], { sag: 0.35, bulbs: 8 });
  stringLights(b, [-9.5, 3.4, 11.2], [-4.6, 3.0, 12.9], { sag: 0.45, bulbs: 10 });
  stringLights(b, [9.6, 3.3, 12.9], [4.9, 2.9, 13.0], { sag: 0.4, bulbs: 10 });
  // 담장 위 낮은 전구 줄 — 돌담이 어둠에 묻히지 않게
  stringLights(b, [-12.4, 1.75, 1.2], [-12.4, 1.75, 8.6], { sag: 0.28, bulbs: 18 });
  stringLights(b, [12.4, 1.75, 10.6], [12.4, 1.75, 15.0], { sag: 0.22, bulbs: 10 });
  stringLights(b, [-11.9, 1.75, 17.4], [11.9, 1.75, 17.4], { sag: 0.5, bulbs: 30 });

  // 성당 정면 창에서 스며 나오는 빛과 정면·종탑 업라이팅
  wallLantern(b, { x: -2.55, y: 4.35, z: frontZ + 0.3, side: -1 });
  wallLantern(b, { x: 2.55, y: 4.35, z: frontZ + 0.3, side: -1 });
  windowGlow(b, { x: -5.7, y: 6.0, z: frontZ + 0.25, sx: 2.4, sy: 5.4, opacity: 0.3 });
  windowGlow(b, { x: 5.7, y: 6.0, z: frontZ + 0.25, sx: 2.4, sy: 5.4, opacity: 0.3 });
  windowGlow(b, { x: 0, y: 8.45, z: frontZ + 0.28, sx: 4.2, sy: 4.2, opacity: 0.34 });
  upLight(b, { x: 0, y: 0.4, z: frontZ - 28.6, tx: 0, ty: 14.5, tz: frontZ - 31.6, color: 0xffd9a8, intensity: 10, distance: 22, angle: 0.42 });

  flushGlowBits(b);

  // 담장 너머의 밤 풍경 — 산·숲·달·별과 먼 마을 불빛
  buildSurroundings(b, { lawn: { x0: -32, x1: 32, z0: -29, z1: 35 }, inner: 30, seed: 7, moonAz: 0, moonEl: 4.6,
    // 성전 건물이 30m 넘게 길어졌으니 그 뒤편까지, 그리고 동쪽 문 너머 성모동산 자리까지
    // 나무·산을 비워 둔다(성전 안·성모동산으로 비쳐 보이지 않게).
    clearRect: [
      { x0: -13.2, x1: 13.2, z0: -43, z1: -5.6 },
      { x0: 11.6, x1: 46, z0: -2, z1: 22 },
    ] });

  // 흘러가는 꽃잎
  petalDrift(b, { x0: -8, x1: 8, z0: -4, z1: 12, yTop: 4.6, count: 40, color: 0xf4ccd8, size: 0.028 });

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

  scene.background = T.sky;
  scene.fog = new THREE.FogExp2(0x1b2a44, 0.0082);
  scene.environment = T.env;
  scene.environmentIntensity = 0.45;

  const hemiLight = new THREE.HemisphereLight(0x93aede, 0x4a402c, 1.45);
  scene.add(hemiLight);
  const moonLight = new THREE.DirectionalLight(0xc8d5f5, 2.3);
  moonLight.position.set(7, 24, 42);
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
  // 밤 그림자가 새까맣게 떨어지지 않도록 조금 풀어 준다.
  moonLight.shadow.intensity = 0.72;
  scene.add(moonLight);
  const pathLight = new THREE.PointLight(0xffd9ae, 10, 24, 2);
  pathLight.position.set(0, 4.2, 3.0);
  scene.add(pathLight);
  // 입구 아치와 광장을 데우는 낮은 불빛 — 길 전체가 어둡지 않게
  const archLight = new THREE.PointLight(0xffc185, 7, 11, 2);
  archLight.position.set(0, 2.6, 13.6);
  scene.add(archLight);
  b.anim.push((t) => { archLight.intensity = 6.6 + Math.sin(t * 2.3) * 0.3; });
  const fillMoon = new THREE.DirectionalLight(0x8ea6d8, 0.5);
  fillMoon.position.set(-8, 9, -16);
  scene.add(fillMoon);
  const doorLight = new THREE.PointLight(0xffc27a, 22, 14, 2);
  doorLight.position.set(0, 4.6, frontZ + 1.8);
  scene.add(doorLight);
  for (const side of [-1, 1]) {
    const up = new THREE.SpotLight(0xffd7a0, 26, 18, 0.62, 0.72, 1.5);
    up.position.set(side * 4.6, 0.4, frontZ + 2.2);
    up.target.position.set(side * 4.2, 9.0, frontZ);
    scene.add(up);
    scene.add(up.target);
  }
  b.anim.push((t) => {
    doorLight.intensity = doorBase * (1 + Math.sin(t * 2.1) * 0.06);
  });

  // 마당의 빛 분위기 — 방문할 때마다 맑은 저녁·황혼·고요한 밤 중 하나로 바뀐다.
  let doorBase = 13;
  const COURT_MOODS = {
    clear: { exposure: 1.34, fog: 0x1d2d4d, density: 0.0055, hemi: 1.9, moon: 0xe4eeff, moonI: 3.5, path: 10, door: 13, firefly: 0.6 },
    dusk: { exposure: 1.18, fog: 0x362630, density: 0.0095, hemi: 1.32, moon: 0xffc79a, moonI: 1.95, path: 10.5, door: 15, firefly: 1.0 },
    deep: { exposure: 1.0, fog: 0x090f1c, density: 0.0135, hemi: 0.95, moon: 0x93a8d6, moonI: 1.35, path: 7.4, door: 17, firefly: 1.2 },
  };

  return {
    id: 0,
    name: '작은 성당',
    icon: '🏡',
    scene,
    // 세 공간을 하나의 세계 좌표계에 놓는 자리. 마당은 원점 그대로다.
    frame: { x: 0, y: 0, z: 0, ry: 0 },
    bounds: { minX: -12.1, maxX: 12.45, minZ: -9.7, maxZ: 15.1 },
    // 마당 땅 → 문턱 계단(0.48)까지 발높이가 자연스럽게 오른다.
    floorHeight: (x, z) => (z >= -7.3 ? 0.07 : z <= -8.85 ? 0.48 : 0.07 + (Math.min(1.55, -7.3 - z) / 1.55) * 0.41),
    obstacles: b.obstacles,
    camBlocks: b.camBlocks,
    seats: b.seats,
    stations: b.stations,
    flames: b.flames,
    anim: b.anim,
    markers: b.markers,
    doors,
    spawn: { x: 0, z: 10.2, facing: 0 },
    cameraBounds: { minX: -12.4, maxX: 12.4, minZ: -7.9, maxZ: 16.6 },
    // 카메라도 문틈으로 성전 안까지 따라 들어갈 수 있게 열어 둔 통로
    cameraGate: { minX: -1.72, maxX: 1.72, minZ: -14.0, maxZ: -7.0 },
    sky: T.sky,
    exposure: 1.12,
    applyMood(name) {
      const m = COURT_MOODS[name] || COURT_MOODS.dusk;
      scene.fog.color.setHex(m.fog);
      scene.fog.density = m.density;
      hemiLight.intensity = m.hemi;
      moonLight.color.setHex(m.moon);
      moonLight.intensity = m.moonI;
      pathLight.intensity = m.path;
      doorBase = m.door;
      doorLight.intensity = m.door;
      fireflies.material.opacity = 0.9 * m.firefly;
      return m.exposure;
    },
  };
}

/* -------------------------------- interior ------------------------------- */

export function buildInterior(scene, M, T, savedCandles = []) {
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
  // front wall with a real arched entrance — 마당 파사드 바로 안쪽에 겹치게 두어
  // 문틀 너머로 보는 시점과 들어선 뒤의 시점이 같은 자리에서 이어진다.
  const entryWall = new THREE.Mesh(archedWallGeometry(W * 2 + 1.6, wallH, 3.4, 5.6, 0.8), M.stoneUv(0.36, 0xe8e1d3));
  entryWall.position.set(0, 0, Z1 - 0.85);
  entryWall.castShadow = true;
  entryWall.receiveShadow = true;
  b.group.add(entryWall);
  b.add(new THREE.TorusGeometry(1.7, 0.2, 8, 28, Math.PI), M.plaster(2, 2, 0xf6f1e6), { x: 0, y: 3.9, z: Z1 - 0.83 });
  // 문짝은 마당 쪽 실제 문(room 0)이 그대로 쓴다 — 여기에는 겹치는 문을 두지 않는다.
  const doors = {
    leaves: [], open: 0, target: 0, maxAngle: 1.52, light: null, lightPower: 0, spill: null,
  };
  // rose window over the door
  b.add(new THREE.CircleGeometry(1.12, 36), M.glass(repeat(T.glassRose, 1, 1), 1.1), { x: 0, y: 8.3, z: Z1 - 0.72, cast: false });
  b.add(new THREE.TorusGeometry(1.22, 0.12, 8, 30), M.plaster(2, 1, 0xf1ebdd), { x: 0, y: 8.3, z: Z1 - 0.73 });

  // windows + shafts + pools
  const windowZ = [-6.6, -1.6, 3.4, 8.4];
  const shaftColors = [0x8fb7ff, 0xffd79a, 0x9fd6c4, 0xffc2c2];
  const windowStone = M.plaster(1, 1, 0xcfba95);
  // 창 빛의 세기를 분위기에 따라 조절하려고 재질·면을 모아 둔다.
  const pools = [];
  const shaftMats = [];
  const beams = [];
  windowZ.forEach((z, idx) => {
    for (const side of [-1, 1]) {
      buildLancetWindow(b, {
        side, wallX: W, z, y0: 2.45, w: 1.95, h: 6.4, tex: T.glassLancet, stone: windowStone,
      });
      // light pool on the floor
      const pool = b.add(new THREE.PlaneGeometry(4.6, 6.4), new THREE.MeshBasicMaterial({
        map: T.poolWarm, color: shaftColors[idx], transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false,
      }), { x: side * 4.2, y: 0.035, z, rx: -Math.PI / 2, cast: false, receive: false });
      pool.rotation.z = side * 0.25;
      pools.push({ mesh: pool, baseX: side * 4.2, side, baseRot: side * 0.25 });
      // volumetric shaft planes
      const mat = new THREE.MeshBasicMaterial({
        map: T.shaft, color: shaftColors[idx], transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      shaftMats.push(mat);
      for (const spread of [-0.3, 0.3]) {
        const plane = b.add(new THREE.PlaneGeometry(2.1, 8.4), mat, {
          x: side * 5.1, y: 3.7, z: z + Math.sin(spread) * 1.0, rz: -side * 0.62, ry: spread, cast: false, receive: false,
        });
        plane.renderOrder = 2;
      }
    }
  });

  /* --- 창에서 쏟아지는 빛줄기 — 반투명 원뿔로 만든 빛의 기둥 --- */
  const beamTint = [0x5c98ff, 0xffab4e, 0x3fc39c, 0xff8080];
  windowZ.forEach((z, idx) => {
    for (const side of [-1, 1]) {
      beams.push(lightCone(b, {
        x: side * 8.55, y: 5.2, z,
        dir: [-side * 0.42, -1, 0.12],
        len: 7.4, rTop: 0.42, rBot: 1.5, color: beamTint[idx], opacity: 0.085,
      }));
    }
  });
  lightCone(b, { x: 0, y: 8.4, z: -12.9, dir: [0, -1, 0.38], len: 8.0, rTop: 0.8, rBot: 2.2, color: 0x8fd8ff, opacity: 0.07 });

  /* --- 창가를 떠도는 금빛 먼지 --- */
  const moteCount = 130;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = mulberryLocal(808);
  for (let i = 0; i < moteCount; i += 1) {
    const side = i % 2 ? 1 : -1;
    const z = windowZ[((i / 2) | 0) % windowZ.length];
    motePos[i * 3] = side * (4.6 + moteSeed() * 3.6);
    motePos[i * 3 + 1] = 1.0 + moteSeed() * 5.6;
    motePos[i * 3 + 2] = z + (moteSeed() - 0.5) * 2.6;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    size: 0.055, map: T.dust, color: 0xffdba6, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  b.group.add(motes);
  const moteBase = motePos.slice();
  b.anim.push((t) => {
    const arr = motes.geometry.attributes.position.array;
    for (let i = 0; i < moteCount; i += 1) {
      arr[i * 3] = moteBase[i * 3] + Math.sin(t * 0.14 + i * 0.9) * 0.4;
      arr[i * 3 + 1] = moteBase[i * 3 + 1] + Math.sin(t * 0.22 + i * 1.4) * 0.36;
      arr[i * 3 + 2] = moteBase[i * 3 + 2] + Math.cos(t * 0.12 + i * 0.5) * 0.4;
    }
    motes.geometry.attributes.position.needsUpdate = true;
  });

  // white square piers along the nave — 벽에 붙은 기둥처럼 살짝 밖으로 물려
  // 장의자와 기둥 사이에 사람이 걸어 다닐 수 있는 옆 통로를 낸다.
  for (const z of [-9.0, -4.0, 1.0, 6.0, 11.0]) {
    for (const side of [-1, 1]) {
      const x = side * 8.18;
      b.box(0.72, 8.9, 0.72, M.plaster(1, 8, 0xf8f4ea), x, 4.45, z);
      b.box(0.94, 0.22, 0.94, M.plaster(1, 1, 0xf8f4ea), x, 0.11, z);
      b.box(0.88, 0.28, 0.88, M.plaster(1, 1, 0xfbf8f0), x, 8.74, z);
      b.box(1.0, 0.12, 1.0, M.plaster(1, 1, 0xfbf8f0), x, 8.94, z);
      b.circle(x, z, 0.5);
    }
  }

  /* --- 옆 통로 기둥에 거는 십자가의 길 액자 네 점 --- */
  for (const station of WAY_OF_CROSS) {
    const id = `way-${station.num}`;
    const frame = wayOfCrossFrame(b, { side: station.side, z: station.z, num: station.num, roman: station.roman });
    b.tapable(frame, id);
    const sx = station.side * 7.0;
    b.station(id, `제${station.num}처 · 묵상 보기`, 'way', sx, station.z, 2.0, {
      icon: '✝️',
      num: station.num,
      roman: station.roman,
      title: station.title,
      text: station.text,
      frameX: station.side * 7.79,
      frameZ: station.z,
    });
    b.ring(sx, station.z, 0.74, 0xffdca4, 0.26);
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
  // 금빛 촛대 — 발란스 모양으로 깎은 놋쇠 받침
  const candleProfile = [
    [0.0, 0.0], [0.15, 0.0], [0.17, 0.03], [0.12, 0.07], [0.055, 0.1],
    [0.032, 0.2], [0.05, 0.29], [0.032, 0.35], [0.085, 0.41], [0.105, 0.45], [0.06, 0.47],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  for (const x of [-1.35, 1.35]) {
    const stick = new THREE.Mesh(new THREE.LatheGeometry(candleProfile, 18), M.gold());
    stick.position.set(x, 0.61, -12.6);
    stick.castShadow = true;
    b.group.add(stick);
    b.add(new THREE.TorusGeometry(0.075, 0.012, 5, 14), M.gold(), { x, y: 0.78, z: -12.6, rx: Math.PI / 2 });
    b.cyl(0.034, 0.034, 0.34, 8, M.wax(), x, 1.11, -12.6);
    b.flame(x, 1.32, -12.6, { scale: 1.05 });
  }
  // 제대 양끝의 흰 백합 꽃병
  const asc = new Scatter();
  const arand = mulberryLocal(303);
  for (const x of [-1.95, 1.95]) {
    const vaseProfile = [
      [0.0, 0.0], [0.09, 0.0], [0.11, 0.03], [0.08, 0.06], [0.055, 0.14], [0.08, 0.2], [0.1, 0.24], [0.085, 0.26],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const vase = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 16), M.marbleWhite(1, 1));
    vase.position.set(x, 0.61, -12.72);
    vase.castShadow = true;
    b.group.add(vase);
    b.cyl(0.085, 0.085, 0.02, 12, M.water(), x, 0.855, -12.72);
    // 백합과 잎
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU + arand() * 0.4;
      const lean = 0.12 + arand() * 0.18;
      const h = 0.3 + arand() * 0.22;
      asc.add('vaseStem', GEO.leaf, b.M.leaf(0x39592f, false), {
        x: x + Math.cos(a) * 0.02, y: 0.85, z: -12.72 + Math.sin(a) * 0.02,
        sx: 0.012, sy: h, sz: 0.012, rx: Math.cos(a) * lean, rz: -Math.sin(a) * lean,
      });
      lily(b, asc, x + Math.cos(a) * h * lean * 1.1, 0.85 + h * 0.96, -12.72 + Math.sin(a) * h * lean * 1.1, 1.5, i * 5);
      if (i % 2 === 0) {
        asc.add('vaseLeaf', GEO.leaf, b.M.leaf(0x426b36, true), {
          x: x + Math.cos(a) * 0.1, y: 0.9, z: -12.72 + Math.sin(a) * 0.1,
          sx: 0.05, sy: 0.22, sz: 0.03, rx: 0.5, rz: -Math.sin(a) * 0.9 + Math.cos(a) * 0.3, ry: a,
        });
      }
    }
  }
  asc.flush(b.group, { cast: false, receive: false });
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

  /* --- dark hardwood crucifix with a carved corpus on the reredos --- */
  const crucifix = buildCrucifix(T, { z: rerZ + 0.055 });
  b.group.add(crucifix.group);
  // warm sanctuary spot raking across the corpus so the relief reads as sculpture
  const corpusLight = new THREE.SpotLight(0xfff9f0, 9.5, 12, 0.52, 0.9, 1.7);
  corpusLight.position.set(-1.3, 6.05, -11.2);
  corpusLight.target.position.set(0, 2.8, -13.32);
  corpusLight.castShadow = true;
  corpusLight.shadow.mapSize.set(1024, 1024);
  corpusLight.shadow.camera.near = 0.6;
  corpusLight.shadow.camera.far = 12;
  corpusLight.shadow.bias = -0.0012;
  corpusLight.shadow.radius = 2.5;
  scene.add(corpusLight);
  scene.add(corpusLight.target);
  b.anim.push((t) => { corpusLight.intensity = 9.3 + Math.sin(t * 1.7) * 0.2; });
  crucifix.ready.then(() => { window.__CHAPEL_CORPUS_READY__ = true; });
  window.__CHAPEL_CRUCIFIX__ = crucifix;

  /* --- triangular stained glass in the pediment above the reredos --- */
  const winBase = 7.0;
  const winPeak = 11.3;
  const winHalf = 6.85;
  const pediment = new THREE.Mesh(gableWindowGeometry(winHalf, winPeak - winBase), M.glass(T.glassGable, 0.92));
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

  /* --- carved statues in arched niches on either side of the sanctuary --- */
  buildNicheStatue(b, 'madonna', { x: -5.85, z: rerZ + 0.95, facing: 0.42, scale: 1.8 });
  buildNicheStatue(b, 'joseph', { x: 5.85, z: rerZ + 0.95, facing: -0.42, scale: 1.8 });
  b.circle(-5.85, rerZ + 0.85, 0.62);
  b.circle(5.85, rerZ + 0.85, 0.62);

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

  /* --- 제대 옆 독서대와 성체 앞 촛불 --- */
  ambo(b, -3.7, -10.9, 0.12, 0.45);

  // pews
  const pewRows = [-5.9, -4.2, -2.5, 2.3, 4.0, 5.7, 7.4];
  const pewMat = M.wood(3, 1, 0xe0b287);
  const pewDark = M.woodDark(1, 1);
  const isc = new Scatter();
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

      /* --- 장의자 디테일: 푹신한 좌석 쿠션 · 기도서 꽂이 · 조각한 손잡이 --- */
      isc.add('cushion', GEO.bar, b.M.cloth(0x6d2230, 0.95), { x: cx, y: 0.508, z: z + 0.02, sx: 4.5, sy: 0.07, sz: 0.44 });
      isc.add('rackBoard', GEO.bar, pewDark, { x: cx, y: 0.99, z: z + 0.36, sx: 4.2, sy: 0.05, sz: 0.28, rx: -0.55 });
      isc.add('rackLip', GEO.bar, pewDark, { x: cx, y: 1.045, z: z + 0.45, sx: 4.24, sy: 0.06, sz: 0.035, rx: -0.55 });
      for (let bi = 0; bi < 3; bi += 1) {
        isc.add(bi === 1 ? 'bookRed' : 'bookBlue', GEO.bar, b.M.cloth(bi === 1 ? 0x7c2230 : 0x2f3b52, 0.82), {
          x: cx - 1.35 + bi * 1.28, y: 1.035, z: z + 0.345, sx: 0.32, sy: 0.075, sz: 0.23, rx: -0.55, ry: (bi - 1) * 0.07,
        });
      }
      const aisleX = cx - side * 2.38;
      isc.add('pewArm', GEO.bar, pewDark, { x: aisleX, y: 0.7, z: z - 0.02, sx: 0.12, sy: 0.44, sz: 0.66 });
      isc.add('pewArmCap', GEO.bar, M.wood(1, 1, 0xb08355), { x: aisleX, y: 0.94, z: z - 0.02, sx: 0.19, sy: 0.055, sz: 0.74 });
      isc.add('pewArmFoot', GEO.bar, pewDark, { x: aisleX, y: 0.12, z: z - 0.02, sx: 0.16, sy: 0.2, sz: 0.7 });
      // 통로를 향한 사엽 문양
      for (let qi = 0; qi < 4; qi += 1) {
        isc.add('pewRosette', GEO.dot, M.brass(0xc9a35c), {
          x: aisleX - side * 0.075, y: 0.7 + Math.cos(qi * Math.PI / 2) * 0.1, z: z - 0.02 + Math.sin(qi * Math.PI / 2) * 0.13,
          sx: 0.018, sy: 0.062, sz: 0.062,
        });
      }
      isc.add('pewRosette', GEO.dot, M.brass(0xc9a35c), { x: aisleX - side * 0.08, y: 0.7, z: z - 0.02, sx: 0.02, sy: 0.045, sz: 0.045 });

      // face 0 looks toward -z (the altar); hips sit just in front of the backrest.
      const seatZ = z + 0.04;
      b.seat(cx - side * 1.85, seatZ, 0, 0.47, '의자에 앉기');
    }
  }
  isc.flush(b.group, { cast: false, receive: true });
  /* --- 좌우에 한 기씩, 대칭으로 선 럭셔리 봉헌초 촛대 ---
   * 오른쪽은 통로를 향해(-x) 서 있고, 왼쪽은 180° 돌려 마주 본다. 두 촛대는
   * 각각 열두 자리(세 단 × 네 자리)라 모두 스물네 초를 밝힐 수 있다. */
  const savedEntries = (Array.isArray(savedCandles) ? savedCandles : [])
    .map((entry) => (typeof entry === 'number' ? { slot: entry, mine: false } : entry))
    .filter((entry) => entry && typeof entry.slot === 'number');
  const shrineRight = votiveShrine(b, {
    x: 6.05, z: -7.05, dir: 1,
    saved: savedEntries.filter((entry) => entry.slot < 12).map((entry) => ({ ...entry, slot: entry.slot })),
  });
  const shrineLeft = votiveShrine(b, {
    x: -6.05, z: -7.05, dir: -1,
    saved: savedEntries.filter((entry) => entry.slot >= 12 && entry.slot < 24)
      .map((entry) => ({ ...entry, slot: entry.slot - 12 })),
  });
  const candleUnits = [...shrineRight.units, ...shrineLeft.units];
  const candleSpots = candleUnits.map((unit) => ({ ...unit.spot }));

  b.station('candle', '초 봉헌', 'candle', 4.05, -7.05, 2.9, { icon: '🕯️' });
  b.ring(4.05, -7.05, 0.85, 0xffc98a, 0.36);
  b.station('candle-left', '초 봉헌', 'candle', -4.05, -7.05, 2.9, { icon: '🕯️' });
  b.ring(-4.05, -7.05, 0.85, 0xffc98a, 0.36);
  // 촛대는 기단과 헌금함까지 막고, 그 앞 통로는 비워 둔다.
  b.rect(6.05, -7.05, 1.5, 2.1);
  b.rect(-6.05, -7.05, 1.5, 2.1);
  b.candleUnits = candleUnits;
  b.candleSlots = candleSpots;
  b.candleStands = [
    { id: 'candle', x: 6.05, z: -7.05, start: 0, count: 12 },
    { id: 'candle-left', x: -6.05, z: -7.05, start: 12, count: 12 },
  ];

  /* --- 입구 양옆의 황동 벽등과 따뜻한 문간 빛 ---
   * 성전 안에서 문 쪽을 바라볼 때 문틀과 나무 문이 어둠에 잠기지 않도록,
   * 문간에 따뜻한 빛을 두고 양옆에 작은 벽등을 단다. */
  for (const side of [-1, 1]) {
    const lx = side * 2.55;
    b.box(0.09, 0.09, 0.26, M.brass(0xb28f48), lx, 2.72, Z1 - 1.02);
    b.cyl(0.075, 0.12, 0.30, 6, M.brass(0xc9a562), lx, 2.58, Z1 - 1.16);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.30, 6, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xffd9a0, transparent: true, opacity: 0.6, emissive: 0xffb062,
        emissiveIntensity: 1.5, roughness: 0.3, side: THREE.DoubleSide, depthWrite: false,
      }),
    );
    glass.position.set(lx, 2.6, Z1 - 1.18);
    b.group.add(glass);
    b.add(new THREE.ConeGeometry(0.21, 0.14, 6), M.brass(0xb28f48), { x: lx, y: 2.83, z: Z1 - 1.18 });
    b.flame(lx, 2.62, Z1 - 1.24, { scale: 0.66 });
  }
  const entryLight = new THREE.PointLight(0xffc684, 6.5, 7.5, 2);
  entryLight.position.set(0, 2.9, Z1 - 1.7);
  scene.add(entryLight);
  b.anim.push((t) => { entryLight.intensity = 6.1 + Math.sin(t * 1.9) * 0.4; });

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
  const font = holyWaterFont(b, 3.7, 12.2);
  b.tapable(font, 'holy-water');
  b.station('holy-water', '성수 찍고 성호 긋기', 'holywater', 3.7, 11.35, 2.1, { icon: '💧' });
  b.ring(3.7, 11.35, 0.7, 0xbfdcff, 0.24);
  b.station('exit', '마당으로 나가기', 'door', 0, 13.5, 2.0, { to: 0, icon: '🚪' });
  b.ring(0, 13.1, 0.95, 0xffe0a8, 0.3);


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

  const hemi = new THREE.HemisphereLight(0xf2f7ff, 0xd9cbb4, 1.5);
  scene.add(hemi);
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

  // wall sconces — 놋쇠 벽등이 네이브를 따라 이어지다 (기둥 사이나 창과 겹치지 않게)
  for (const z of [-4.5, 1.9, 6.5]) {
    for (const side of [-1, 1]) {
      sconce(b, { side, z, y: 3.55, withLight: z === 1.9 });
    }
  }
  // 황동 촛불 샹들리에 세 기 — 네이브 천장을 따라
  const chandelierZ = [0.6, 5.4, 10.0];
  buildChandeliers(b, chandelierZ.map((z) => ({ z, radius: 1.22 })), wallH + 2.55);
  // 실시간 조명은 기존과 같이 두 기 아래의 따뜻한 점광으로만 남긴다 (모바일 성능)
  for (const z of chandelierZ.slice(0, 2)) {
    const lampLight = new THREE.PointLight(0xffc98a, 10, 12, 2);
    lampLight.position.set(0, 5.3, z);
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

  // 성전 안의 빛 분위기 — 맑은 저녁이면 창빛이 장의자 쪽으로 길게 비친다.
  const INDOOR_MOODS = {
    clear: { exposure: 1.34, fog: 0xe8eef6, density: 0.0065, hemi: 1.85, sun: 2.9, sunTint: 0xfff8ea, pool: 0.44, poolReach: 1.46, shaft: 0.32, beam: 0.13, beamLen: 1.3, altar: 22, window: 17 },
    dusk: { exposure: 1.18, fog: 0xe8d3b4, density: 0.0098, hemi: 1.3, sun: 1.9, sunTint: 0xffd09c, pool: 0.27, poolReach: 1.0, shaft: 0.17, beam: 0.075, beamLen: 1.0, altar: 28, window: 13 },
    deep: { exposure: 0.95, fog: 0x99a2b4, density: 0.0165, hemi: 0.88, sun: 1.0, sunTint: 0xbfd0ef, pool: 0.11, poolReach: 0.7, shaft: 0.075, beam: 0.03, beamLen: 0.72, altar: 34, window: 8 },
  };

  return {
    id: 1,
    name: '성당 안',
    icon: '⛪',
    scene,
    // 마당 문턱(z=-9.2, 바닥 0.48)에 성전 입구 벽(z=14)이 정확히 맞물린다.
    frame: { x: 0, y: 0.48, z: -23.2, ry: 0 },
    bounds: { minX: -8.2, maxX: 8.2, minZ: -13.9, maxZ: 14.4 },
    floorHeight: (x, z) => (z < -9.35 ? 0.45 : z < -8.5 ? 0.45 * (( -8.5 - z) / 0.85) : 0),
    obstacles: b.obstacles,
    camBlocks: b.camBlocks,
    seats: b.seats,
    stations: b.stations,
    flames: b.flames,
    anim: b.anim,
    markers: b.markers,
    doors,
    spawn: { x: 0, z: 12.6, facing: 0 },
    cameraBounds: { minX: -8.3, maxX: 8.3, minZ: -14.4, maxZ: 14.45 },
    // 문을 넘나드는 동안 카메라가 문틈으로 마당까지 나가고 들어올 수 있게
    cameraGate: { minX: -1.7, maxX: 1.7, minZ: 13.6, maxZ: 21.0 },
    sky: T.skyInterior,
    candleSlots: candleSpots,
    candleUnits,
    candleStands: b.candleStands,
    holyWater: { x: 3.7, z: 12.2 },
    tappables: b.tappables,
    wayOfCross: WAY_OF_CROSS,
    exposure: 1.22,
    applyMood(name) {
      const m = INDOOR_MOODS[name] || INDOOR_MOODS.dusk;
      scene.fog.color.setHex(m.fog);
      scene.fog.density = m.density;
      hemi.intensity = m.hemi;
      sun.intensity = m.sun;
      sun.color.setHex(m.sunTint);
      altarSpot.intensity = m.altar;
      if (windowLight) windowLight.intensity = m.window;
      for (const p of pools) {
        p.mesh.material.opacity = m.pool;
        // 창빛 웅덩이가 통로·장의자 쪽으로 길게 눕는다.
        p.mesh.position.x = p.baseX * (1 - (m.poolReach - 1) * 0.42);
        p.mesh.scale.x = m.poolReach;
        p.mesh.rotation.z = p.baseRot * (0.7 + m.poolReach * 0.3);
      }
      for (const mat of shaftMats) mat.opacity = m.shaft;
      for (const beam of beams) {
        beam.material.opacity = m.beam;
        beam.scale.y = m.beamLen;
      }
      return m.exposure;
    },
  };
}

/* --------------------------------- garden -------------------------------- */

export function buildGarden(scene, M, T) {
  const b = new Builder(scene, M, T);
  const rand = mulberryLocal(555);

  b.box(52, 0.4, 37.2, M.grass(34, 34, 0x9aa98c), 0, -0.2, -4.4, { cast: false });
  /* --- 마당에서 내려오는 짧은 계단 ---
   * 이 방은 마당보다 1m 낮게(frame.y) 놓였고, 입구(z 12.2~14.2)에 윗참과 다섯 단을
   * 세워 마당 돌길 끝에서 발을 내려디디면 그대로 성모동산 길이 시작된다. */
  const LAND_TOP = 1.07;      // 이 방의 좌표에서 마당 바닥(월드 0.07)과 같은 높이
  const stairMat = M.stone(3, 2, 0xc6bba8);
  const cheekMat = M.stone(2, 2, 0xb3a794);
  // 윗참 — 문턱 바로 안쪽(z 13.4~14.2)
  b.box(1.6, LAND_TOP, 0.82, stairMat, 0, LAND_TOP / 2, 13.8, { cast: false });
  for (const side of [-1, 1]) {
    b.box(0.18, LAND_TOP + 0.3, 0.82, cheekMat, side * 0.89, (LAND_TOP + 0.3) / 2, 13.8, { cast: false });
  }
  // 다섯 단 — z 13.4에서 12.2까지, 한 단 0.2씩 낮아진다
  for (let i = 0; i < 5; i += 1) {
    const top = LAND_TOP - 0.2 * (i + 1);
    const zc = 13.4 - 0.24 * i - 0.12;
    b.box(1.6, top, 0.245, stairMat, 0, top / 2, zc, { cast: false });
    for (const side of [-1, 1]) {
      b.box(0.18, top + 0.34, 0.245, cheekMat, side * 0.89, (top + 0.34) / 2, zc, { cast: false });
    }
  }
  // 계단 아래 들머리 돌 — 맨 아랫단과 길바닥을 잇는다
  b.box(2.2, 0.06, 0.7, M.cobble(2, 2, 0xd7d0c2), 0, 0.03, 11.85, { cast: false });
  /* --- 마당 쪽 1m 턱의 옹벽 ---
   * 마당은 동산보다 1m 높고, 그 높이 차는 계단 양옆에서 그대로 끊겨 있었다. 계단
   * 위에서 마당 쪽을 돌아보면 바닥이 끝난 자리로 검은 허공이 보여 '절벽'처럼 뚫려
   * 보이던 곳이라, 계단 입구를 비워 둔 채 양옆으로 돌옹벽을 세워 턱을 막는다.
   * 벽 꼭대기는 마당 바닥(1.07)과 같은 높이라 마당에서는 턱으로 보이지 않는다. */
  const bankMat = M.stone(6, 3, 0xa89c8b);
  const bankDepth = 1.4;          // z 13.45~14.85 — 바닥이 끝나는 자리(14.2)를 덮는다
  for (const side of [-1, 1]) {
    b.box(10.42, 1.47, bankDepth, bankMat, side * (0.98 + 10.42 / 2), 0.335, 14.15, { cast: false });
    // 옹벽 앞 낮은 디딤돌 단 — 턱 아래로 시선이 떨어질 때 경계를 잡아 준다
    b.box(10.42, 0.16, 0.5, M.stone(6, 1, 0xbfb3a0), side * (0.98 + 10.42 / 2), 0.08, 13.2, { cast: false });
  }
  // winding path
  for (let i = 0; i < 12; i += 1) {
    const t = i / 11;
    const z = 14 - t * 20;
    const x = Math.sin(t * 3.2) * 1.9;
    b.box(2.6, 0.05, 2.4, M.cobble(2, 2, 0xd7d0c2), x, 0.02, z, { cast: false, ry: Math.sin(t * 3.2) * 0.25 });
  }
  // clearing in front of the grotto
  b.box(11, 0.05, 7, M.cobble(7, 5, 0xcfc8ba), 0, 0.02, -6.2, { cast: false });

  // grotto rocks in an arch — set back behind the Madonna so no boulder
  // leans in front of her face; the mouth of the cave stays open
  const grottoZ = -10.6;
  const rockMat = M.rock(1, 1, 0xa8a196);
  for (let i = 0; i < 30; i += 1) {
    const a = (i / 30) * Math.PI * 1.98 - 0.05;
    const r = 3.3;
    const x = Math.cos(a) * r;
    const y = 0.4 + Math.sin(a) * r;
    if (Math.abs(x) < 1.6 && Math.sin(a) < 0.15) continue;
    const geo = new THREE.DodecahedronGeometry(0.9 + rand() * 0.5, 0);
    const mesh = b.add(geo, rockMat, { x: x, y: Math.max(0.4, y * 0.72), z: grottoZ - 1.35 + (rand() - 0.5) * 0.4, ry: rand() * TAU, cast: true, receive: true });
    mesh.scale.set(1.3 + rand() * 0.6, 1.0 + rand() * 0.5, 1.05 + rand() * 0.35);
  }
  // boulder cluster on top
  for (let i = 0; i < 12; i += 1) {
    const geo = new THREE.DodecahedronGeometry(1.0 + rand() * 0.8, 0);
    b.add(geo, rockMat, {
      x: (rand() - 0.5) * 7.2, y: 3.2 + rand() * 1.6, z: grottoZ - 2.0 + (rand() - 0.5) * 1.4, ry: rand() * TAU,
    }).scale.set(1.4, 0.9, 1.2);
  }
  // cave darkness
  b.box(4.6, 4.0, 1.2, M.dark(0x080a0c), 0, 2.0, grottoZ - 1.6, { cast: false, receive: false });
  b.rect(0, grottoZ - 0.2, 9.0, 2.8);
  // side rocks to block walking through the arch walls
  b.rect(-3.9, grottoZ + 0.4, 3.0, 3.2);
  b.rect(3.9, grottoZ + 0.4, 3.0, 3.2);

  // statue of Mary — the scanned marble Madonna (Bruges Madonna, SMK CC0)
  const grottoStatue = buildGardenStatue(b, { x: 0, z: grottoZ + 0.95 });
  b.circle(0, grottoZ + 0.9, 1.12);
  window.__CHAPEL_GROTTO_STATUE__ = grottoStatue;
  b.station('rosary', '묵주기도', 'rosary', 0, -6.6, 3.2, { prayer: '묵주기도 한 단', icon: '📿' });
  b.ring(0, -6.6, 1.1, 0xc9d8ff, 0.42);

  // votive candles at the grotto — 다단 초 봉헌대와 무릎 꿇는 기도대
  kneeler(b, 0, grottoZ + 2.55, 0);
  votiveStand(b, -2.75, grottoZ + 2.3, 0.18, 3);
  votiveStand(b, 2.75, grottoZ + 2.3, -0.18, 3);
  const candleLight = new THREE.PointLight(0xffa34c, 3.6, 7, 2);
  candleLight.position.set(0, 1.0, grottoZ + 2.4);
  scene.add(candleLight);
  b.anim.push((t) => { candleLight.intensity = 3.3 + Math.sin(t * 2.7) * 0.35 + Math.sin(t * 6.1) * 0.18; });

  // rosary stones in front of the statue
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * TAU;
    b.sphere(0.07, M.marbleWhite(1, 1), Math.cos(a) * 0.85, 0.07, -6.6 + Math.sin(a) * 0.55);
  }

  // path lamps
  lampPost(b, -2.6, 8.5, 2.6);
  lampPost(b, 2.8, 3.0, 2.6);
  lampPost(b, -4.8, -2.4, 2.6);
  lampPost(b, 3.4, 12.4, 2.5, false);
  lampPost(b, -6.9, 6.2, 2.4, false);
  lampPost(b, 5.2, -7.4, 2.4, false);
  // benches looking at the statue (backrest toward the path, gaze toward the grotto)
  const benchA = { x: -4.4, z: -4.2, ry: 0.45 + Math.PI };
  const benchB = { x: 4.6, z: -4.4, ry: -0.5 + Math.PI };
  bench(b, benchA.x, benchA.z, benchA.ry, '의자에 앉기');
  bench(b, benchB.x, benchB.z, benchB.ry, '의자에 앉기');
  b.station('bench', '의자에 앉기', 'seat', benchB.x, benchB.z, 2.0, { seat: { x: benchB.x, z: benchB.z, facing: benchB.ry + Math.PI, height: 0.47 } });
  b.station('walk', '산책길에서 묵상', 'prayer', 6.6, 5.2, 2.6, { prayer: '산책길에서 묵상', icon: '🌾' });
  b.ring(6.6, 5.2, 0.9, 0xd8e4c0, 0.3);
  b.station('exit', '마당으로 돌아가기', 'door', 0, 12.95, 2.2, { to: 0, icon: '🚪' });
  b.ring(0, 11.4, 0.95, 0xffe0a8, 0.3);

  // trees, bushes, flowers
  const spots = [[-7.6, 8.6, 1.2], [-9.2, 1.4, 1.0], [-7.2, -6.4, 0.95], [8.0, 9.4, 1.1], [9.4, 2.2, 0.9], [7.6, -7.2, 1.0], [-10.6, -2.4, 0.85], [10.6, 12.2, 0.9]];
  spots.forEach(([x, z, s], i) => tree(b, x, z, s, i * 11 + 2));
  // 동산 나무에도 작은 등불을 숨겨 둔다
  spots.forEach(([tx, tz, ts], ti) => {
    for (let i = 0; i < 3; i += 1) {
      const a = rand() * TAU + ti * 1.7;
      const rr = (0.6 + rand() * 0.9) * ts;
      b.stringBulbs.push({
        x: tx + Math.cos(a) * rr, y: 2.4 * ts + rand() * 1.1 * ts, z: tz + Math.sin(a) * rr,
        s: 1, color: i % 2 ? 0xffddb0 : 0xffbf80, phase: a * 2.4 + ti, swing: 0.02,
      });
    }
  });
  for (let i = 0; i < 16; i += 1) {
    const bx = (rand() - 0.5) * 26;
    const bz = -8 + (rand() - 0.5) * 30;
    const pathHere = Math.sin(Math.max(0, Math.min(1, (14 - bz) / 20)) * 3.2) * 1.9;
    if (bz < -3.5 && Math.abs(bx) < 4.2) continue;
    if (Math.abs(bx - pathHere) < 2.7) continue;
    // 계단 아래 들머리는 비워 둔다 — 계단 위에서도 길과 성모상이 보이도록
    if (bz > 9.0 && Math.abs(bx) < 3.4) continue;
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

  /* ------------------------- 디테일: 성모동산 ------------------------- */
  const gs = new Scatter();
  const grand = mulberryLocal(919);

  // 동굴을 감싼 백합·장미 꽃밭
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const bx = side * (2.0 + grand() * 2.6);
      const bz = grottoZ + 1.4 + grand() * 2.1;
      // 잎 더미
      for (let k = 0; k < 7; k += 1) {
        gs.add('grottoLeaf', GEO.leaf, b.M.leaf([0x35552f, 0x3f6338, 0x2c4728][k % 3], true), {
          x: bx + (grand() - 0.5) * 0.5, y: 0, z: bz + (grand() - 0.5) * 0.5,
          sx: 0.14, sy: 0.26 + grand() * 0.24, sz: 0.09, ry: grand() * TAU, rz: (grand() - 0.5) * 1.1,
        });
      }
      // 백합 — 줄기 끝에 흰 꽃
      for (let k = 0; k < 4; k += 1) {
        const lx = bx + (grand() - 0.5) * 0.55;
        const lz = bz + (grand() - 0.5) * 0.55;
        const h = 0.42 + grand() * 0.3;
        gs.add('lilyStem', GEO.leaf, b.M.leaf(0x3d6335, false), {
          x: lx, y: 0, z: lz, sx: 0.012, sy: h, sz: 0.012, rz: (grand() - 0.5) * 0.35, ry: grand() * TAU,
        });
        lily(b, gs, lx + (grand() - 0.5) * 0.06, h * 0.97, lz + (grand() - 0.5) * 0.06, 1.35, i * 7 + k);
      }
      // 장미 한 두 송이
      if (i % 2 === 0) {
        rose(b, gs, grand, bx + (grand() - 0.5) * 0.4, 0.3 + grand() * 0.12, bz + (grand() - 0.5) * 0.4, 1.5, grand() < 0.5 ? 0xc4576d : 0xe3a3b4);
      }
    }
  }

  // 바위에 내려앉은 이끼와 바위틈 풀
  mossPatches(gs, b, grand, { cx: 0, cy: 1.6, cz: grottoZ - 1.35, spread: 3.0, count: 70, radius: 0.42 });
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 1.98 - 0.05;
    if (Math.abs(Math.cos(a) * 3.3) < 1.6) continue;
    gs.add('rockTuft', GEO.tuft, b.M.leaf([0x3f5c33, 0x4b6b3c][i % 2], true), {
      x: Math.cos(a) * (3.0 + grand() * 0.5),
      y: Math.max(0.2, Math.sin(a) * 3.3 * 0.72 - 0.1),
      z: grottoZ - 1.1 + (grand() - 0.5) * 0.4,
      sx: 0.14, sy: 0.2 + grand() * 0.16, sz: 0.14, rz: (grand() - 0.5) * 0.5,
    });
  }

  // 동굴 아치에서 내려오는 덩굴
  for (let i = 0; i < 16; i += 1) {
    const a = 0.25 + (i / 15) * (Math.PI - 0.5);
    const ax = Math.cos(a) * 3.05;
    const ay = 0.6 + Math.sin(a) * 3.05;
    const drop = 0.5 + grand() * 1.2;
    for (let k = 0; k < 4; k += 1) {
      gs.add('vineSeg', GEO.bar, b.M.leaf(0x2f4b2c, true), {
        x: ax + (grand() - 0.5) * 0.12, y: ay - k * (drop / 4) - drop / 8, z: grottoZ - 0.75 + (grand() - 0.5) * 0.2,
        sx: 0.022, sy: drop / 4, sz: 0.022, rz: (grand() - 0.5) * 0.25,
      });
    }
    if (i % 2 === 0) {
      for (let k = 0; k < 3; k += 1) {
        gs.add('vineLeaf', GEO.leaf, b.M.leaf(0x3c5c33, true), {
          x: ax + (grand() - 0.5) * 0.22, y: ay - (k + 0.5) * (drop / 3.4), z: grottoZ - 0.7 + (grand() - 0.5) * 0.22,
          sx: 0.05, sy: 0.14, sz: 0.05, ry: grand() * TAU, rz: (grand() - 0.5) * 1.5,
        });
      }
    }
  }

  // 연못과 시냇물, 그 위의 돌다리
  pond(b, gs, grand, { x: -5.8, z: 4.6, r: 1.6 });
  const streamMat = new THREE.MeshStandardMaterial({
    map: repeat(b.T.water, 1.1, 3.0), color: 0xc2dce6, metalness: 0.42, roughness: 0.16, transparent: true, opacity: 0.92,
    envMapIntensity: 1.5, emissive: 0x102b3a, emissiveIntensity: 0.5,
  });
  const stream = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 3.2), streamMat);
  stream.rotation.x = -Math.PI / 2;
  stream.position.set(-5.8, 0.048, 7.85);
  b.group.add(stream);
  b.anim.push((t) => { streamMat.map.offset.set(0, -t * 0.05); });
  for (let t = 0; t < 3.2; t += 0.28) {
    for (const sx of [-1, 1]) {
      gs.add('streamStone', GEO.pebble, b.M.stone(1, 1, 0x9f9787), {
        x: -5.8 + sx * (0.58 + grand() * 0.07), y: 0.03, z: 6.3 + t,
        s: 0.14 + grand() * 0.08, sy: 0.1, ry: grand() * TAU,
      });
    }
  }
  for (let i = 0; i < 14; i += 1) {
    const z = 6.4 + grand() * 2.9;
    const sx = i % 2 ? 1 : -1;
    gs.add('reed', GEO.leaf, b.M.leaf(0x4a6a3a, true), {
      x: -5.8 + sx * (0.5 + grand() * 0.2), y: 0, z,
      sx: 0.018, sy: 0.5 + grand() * 0.35, sz: 0.018, rz: (grand() - 0.5) * 0.3, ry: grand() * TAU,
    });
  }
  stoneBridge(b, { x: -5.8, z: 6.4, width: 1.4, span: 1.9 });
  b.rect(-5.8, 7.9, 1.5, 3.2);

  // 오솔길 가장자리 돌 테두리
  for (let i = 0; i <= 30; i += 1) {
    const t = i / 30;
    const z = 14 - t * 19.4;
    const px = Math.sin(t * 3.2) * 1.9;
    for (const side of [-1, 1]) {
      if (z < -2.6) continue;
      gs.add('pathEdge', GEO.pebble, b.M.stone(1, 1, 0xa9a396), {
        x: px + side * (1.34 + (grand() - 0.5) * 0.08), y: 0.03, z: z + (grand() - 0.5) * 0.1,
        s: 0.11 + grand() * 0.06, sy: 0.08, ry: grand() * TAU,
      });
    }
  }

  // 잔디 풀포기와 들꽃
  const pathX = (z) => {
    const t = Math.max(0, Math.min(1, (14 - z) / 20));
    return Math.sin(t * 3.2) * 1.9;
  };
  const openLawn = (x, z) => {
    if (z < -2.6) return true;
    if (Math.abs(x - pathX(z)) < 1.75) return true;
    return false;
  };
  grassTufts(b, gs, grand, { x0: -11.2, x1: 11.2, z0: -8.6, z1: 14.6, count: 560, skip: openLawn });
  wildFlowers(b, gs, grand, {
    x0: -11.0, x1: 11.0, z0: -8.4, z1: 14.4, count: 210, skip: openLawn,
    colors: [0xffffff, 0xf6e9ac, 0xe6c6d6],
  });

  // 오솔길에 늘어선 수국 — 동산길도 꽃으로 채운다
  for (const [hx, hz, hs, hc] of [[-3.4, 10.2, 1.1, 0x9db4e0], [3.5, 6.2, 1.0, 0xd7b6d2], [-3.7, 1.2, 1.05, 0xf0ecea], [4.0, -2.4, 1.0, 0x9db4e0], [6.4, 10.6, 1.1, 0xd7b6d2]]) {
    hydrangea(b, gs, grand, hx, hz, hs, hc);
  }

  gs.flush(b.group, { cast: false, receive: true });

  /* -------------------- 성모동산의 밤 불빛 -------------------- */
  // 오솔길을 따라 낮게 서는 정원등
  const gpX = (z) => {
    const t = Math.max(0, Math.min(1, (14 - z) / 20));
    return Math.sin(t * 3.2) * 1.9;
  };
  for (let z = 12.6; z >= -1.4; z -= 2.2) {
    for (const side of [-1, 1]) bollardLantern(b, gpX(z) + side * 2.05, z, { scale: 0.98 });
  }
  for (const side of [-1, 1]) bollardLantern(b, side * 4.6, -4.9, { scale: 1.05, light: true });
  // 연못 둘레
  for (const [bx, bz] of [[-7.6, 4.9], [-4.0, 4.2], [-7.1, 2.9]]) bollardLantern(b, bx, bz, { scale: 0.92 });

  // 나무와 나무 사이를 잇는 전구 줄 — 길 위로 따뜻한 지붕
  stringLights(b, [-7.6, 4.3, 8.9], [8.0, 4.1, 9.6], { sag: 1.2, bulbs: 30 });
  stringLights(b, [-9.2, 4.2, 1.6], [9.4, 4.0, 2.4], { sag: 1.2, bulbs: 32 });
  stringLights(b, [-7.2, 4.2, -6.2], [7.6, 4.0, -7.0], { sag: 0.7, bulbs: 26 });
  stringLights(b, [-2.6, 3.3, 8.5], [2.8, 3.2, 3.0], { sag: 0.45, bulbs: 14 });
  // 동굴 어귀를 감은 전구 화환 — 성모상 위로 둥글게
  stringLights(b, [-3.35, 0.75, grottoZ - 0.7], [3.35, 0.75, grottoZ - 0.7], { sag: -2.55, bulbs: 20 });
  // 동굴 좌우 바위에서 초봉헌대까지 이어지는 줄
  stringLights(b, [-3.3, 1.5, grottoZ + 0.2], [-2.75, 1.35, grottoZ + 2.3], { sag: 0.3, bulbs: 8 });
  stringLights(b, [3.3, 1.5, grottoZ + 0.2], [2.75, 1.35, grottoZ + 2.3], { sag: 0.3, bulbs: 8 });
  // 담장 너머로 나가는 줄은 없다 — 숲 가장자리 나무에서 나무로만
  stringLights(b, [-10.6, 2.9, -2.0], [-7.2, 2.7, -6.4], { sag: 0.5, bulbs: 10 });
  stringLights(b, [10.6, 2.9, 12.0], [8.0, 2.9, 9.4], { sag: 0.45, bulbs: 10 });

  // 성모상 뒤로 번지는 은은한 빛무리와 동굴 안 간접 조명
  const statueHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.halo, color: 0xffe0b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.4,
  }));
  statueHalo.position.set(0, 2.1, grottoZ - 0.55);
  statueHalo.scale.set(4.4, 4.4, 1);
  statueHalo.renderOrder = 3;
  b.group.add(statueHalo);
  upLight(b, { x: -2.2, y: 0.35, z: grottoZ + 1.9, tx: 0, ty: 2.5, tz: grottoZ + 0.9, color: 0xffcf96, intensity: 7.5, distance: 11, angle: 0.38 });
  upLight(b, { x: 2.2, y: 0.35, z: grottoZ + 1.9, tx: 0, ty: 2.5, tz: grottoZ + 0.9, color: 0xffcf96, intensity: 7.5, distance: 11, angle: 0.38 });

  // 연못 물빛 — 물 아래 불빛과 수면에 번지는 따뜻한 반사
  const pondGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 4.6),
    new THREE.MeshBasicMaterial({
      map: T.poolCool, color: 0xa8d8f0, transparent: true, opacity: 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  pondGlow.rotation.x = -Math.PI / 2;
  pondGlow.position.set(-5.8, 0.062, 4.6);
  pondGlow.renderOrder = 2;
  b.group.add(pondGlow);
  const pondLight = new THREE.PointLight(0x9fd4f2, 3.2, 7, 2);
  pondLight.position.set(-5.8, 0.55, 4.6);
  scene.add(pondLight);
  b.anim.push((t) => {
    pondGlow.material.opacity = 0.26 + Math.sin(t * 1.1) * 0.05 + Math.sin(t * 2.7) * 0.02;
    pondLight.intensity = 3.0 + Math.sin(t * 1.7) * 0.35;
    statueHalo.material.opacity = 0.36 + Math.sin(t * 0.9) * 0.05;
  });

  flushGlowBits(b);

  // 담장 너머의 밤 풍경 — 성모동산을 감싸는 산과 숲
  buildSurroundings(b, { lawn: { x0: -26, x1: 26, z0: -23, z1: 29 }, inner: 26, seed: 19, moonAz: 0, moonEl: 4.6, treeDensity: 0.95,
    // 계단 너머 마당·성전 자리에는 숲을 세우지 않는다.
    clearRect: [{ x0: -15, x1: 15, z0: 9.5, z1: 52 }] });

  petalDrift(b, { x0: -4, x1: 4, z0: -8.5, z1: -3, yTop: 3.4, count: 26, color: 0xf7f1e2, seed: 19 });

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
  scene.fog = new THREE.FogExp2(0x172338, 0.0105);
  scene.environment = T.env;
  scene.environmentIntensity = 0.4;
  const hemi = new THREE.HemisphereLight(0x9db6d8, 0x40392a, 1.3);
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(0xbed0ee, 2.1);
  moonLight.position.set(7, 22, 40);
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
  // 밤 그림자가 새까맣게 떨어지지 않도록 조금 풀어 준다.
  moonLight.shadow.intensity = 0.72;
  scene.add(moonLight);
  const statueSpot = new THREE.SpotLight(0xffe9c6, 15, 18, 0.46, 0.82, 1.4);
  statueSpot.position.set(0, 5.4, -5.4);
  statueSpot.target.position.set(0, 1.5, -9.8);
  scene.add(statueSpot);
  scene.add(statueSpot.target);
  // soft warm fill so the white robe and pale mantle stay readable at night
  const statueFill = new THREE.PointLight(0xffeed2, 5.2, 7.5, 2);
  statueFill.position.set(0, 1.7, grottoZ + 2.6);
  scene.add(statueFill);
  b.anim.push((t) => { statueFill.intensity = statueFillBase + Math.sin(t * 1.4) * 0.2; });

  // 성모동산의 빛 분위기 — 달빛 · 노을 · 깊은 밤
  let statueFillBase = 4.0;
  const GARDEN_MOODS = {
    clear: { exposure: 1.3, fog: 0x1b2a48, density: 0.0072, hemi: 1.55, moon: 0xdce8ff, moonI: 3.3, spot: 15, fill: 3.4, firefly: 0.7 },
    dusk: { exposure: 1.14, fog: 0x322434, density: 0.0108, hemi: 1.15, moon: 0xffcfa0, moonI: 1.9, spot: 17, fill: 3.8, firefly: 1.0 },
    deep: { exposure: 0.96, fog: 0x080e1a, density: 0.0145, hemi: 0.86, moon: 0x8fa4d2, moonI: 1.32, spot: 20, fill: 3.0, firefly: 1.2 },
  };

  return {
    id: 2,
    name: '성모동산',
    icon: '🌿',
    scene,
    // 마당 동쪽 문(z=9.2, x=12.4) 너머 1m 낮은 자리에 놓인다. 계단이 그 높이를 잇는다.
    frame: { x: 26.6, y: -1.0, z: 9.2, ry: -Math.PI / 2 },
    bounds: { minX: -11.4, maxX: 11.4, minZ: -7.0, maxZ: 14.8 },
    floorHeight: (x, z) => (z >= 13.4 ? 1.07 : z >= 12.2 ? 1.07 - ((13.4 - z) / 1.2) : 0.07),
    obstacles: b.obstacles,
    camBlocks: b.camBlocks,
    seats: b.seats,
    stations: b.stations,
    flames: b.flames,
    anim: b.anim,
    markers: b.markers,
    spawn: { x: 0, z: 11.4, facing: 0 },
    cameraBounds: { minX: -12.5, maxX: 12.5, minZ: -8.5, maxZ: 15.0 },
    // 카메라가 문을 빠져나가는 동안 계단 위쪽 마당까지 볼 수 있게
    cameraGate: { minX: -0.95, maxX: 0.95, minZ: 11.5, maxZ: 19.5 },
    sky: T.sky,
    exposure: 1.02,
    applyMood(name) {
      const m = GARDEN_MOODS[name] || GARDEN_MOODS.dusk;
      scene.fog.color.setHex(m.fog);
      scene.fog.density = m.density;
      hemi.intensity = m.hemi;
      moonLight.color.setHex(m.moon);
      moonLight.intensity = m.moonI;
      statueSpot.intensity = m.spot;
      statueFillBase = m.fill;
      statueFill.intensity = m.fill;
      fireflies.material.opacity = 0.85 * m.firefly;
      return m.exposure;
    },
  };
}
