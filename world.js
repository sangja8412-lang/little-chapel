import THREE from './three-loader.js?v=261130184239';
import { createMaterials, buildCourtyard, buildInterior, buildGarden } from './rooms.js?v=261130184239';
import { createTextures } from './textures.js?v=261130184239';

/* ------------------------------------------------------------------ *
 *  작은 성당 — WebGL world, character rig and cinematic camera
 * ------------------------------------------------------------------ */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BOW_LEN = 1.45; // one rosary bead's bow, rise and settle
const smooth = (t) => t * t * (3 - 2 * t);

/** A bead's bow: ease down, hold a moment, lift back to the resting pose. */
function bowCurve(t) {
  if (t >= BOW_LEN) return 0;
  const u = t / BOW_LEN;
  if (u < 0.3) return smooth(u / 0.3);
  if (u < 0.62) return 1;
  return 1 - smooth((u - 0.62) / 0.38);
}

/* ------------------------------- character ------------------------------- */

function buildCharacter(T, options = {}) {
  const palette = Object.assign({
    coat: 0x3f6480,
    sleeve: 0x33546b,
    coatDark: 0x28404f,
    trouser: 0x39424f,
    skin: 0xefcba7,
    hair: 0x2f2420,
    scarf: 0xe4d3b2,
    shoe: 0x3a2d24,
    eye: 0x241b18,
    simple: false,
    light: true,
    cast: true,
  }, options);
  const simple = palette.simple;
  const mats = {
    coat: new THREE.MeshStandardMaterial({ color: palette.coat, roughness: 0.8 }),
    sleeve: new THREE.MeshStandardMaterial({ color: palette.sleeve, roughness: 0.84 }),
    coatDark: new THREE.MeshStandardMaterial({ color: palette.coatDark, roughness: 0.85 }),
    trouser: new THREE.MeshStandardMaterial({ color: palette.trouser, roughness: 0.88 }),
    skin: new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.7 }),
    hair: new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.82 }),
    scarf: new THREE.MeshStandardMaterial({ color: palette.scarf, roughness: 0.92 }),
    shoe: new THREE.MeshStandardMaterial({ color: palette.shoe, roughness: 0.7 }),
    eye: new THREE.MeshStandardMaterial({ color: palette.eye, roughness: 0.4 }),
  };
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({ map: T.shadow, transparent: true, opacity: 0.38, depthWrite: false, color: 0x000000 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.renderOrder = 1;
  root.add(shadow);

  const hips = new THREE.Group();
  hips.position.y = 0.9;
  rig.add(hips);

  const spine = new THREE.Group();
  hips.add(spine);

  // One smooth coat body: flared hem, soft waist, chest, gently sloping shoulders.
  const coatProfile = [
    [0.0, -0.04], [0.156, -0.04], [0.172, -0.005], [0.174, 0.05],
    [0.166, 0.11], [0.157, 0.16], [0.155, 0.21], [0.160, 0.27],
    [0.169, 0.33], [0.174, 0.38], [0.170, 0.425], [0.154, 0.462],
    [0.116, 0.487], [0.066, 0.499], [0.0, 0.502],
  ];
  const torso = new THREE.Mesh(
    new THREE.LatheGeometry(coatProfile.map(([r, y]) => new THREE.Vector2(r, y)), 28),
    mats.coat,
  );
  torso.scale.set(1.15, 1, 0.88);
  torso.castShadow = true;
  torso.receiveShadow = true;
  spine.add(torso);

  // soft ribbed hem (no hard ring edge)
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.013, 8, 30), mats.coatDark);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = -0.028;
  hem.scale.set(1.15, 0.88, 1);
  spine.add(hem);

  // crew neckline: a thin edging so the neck reads as skin, not as a collar
  const neckline = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.011, 8, 26), mats.coatDark);
  neckline.rotation.x = Math.PI / 2;
  neckline.position.y = 0.498;
  spine.add(neckline);

  // rounded shoulder yoke blending torso into the arms
  for (const side of [-1, 1]) {
    const yoke = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), mats.coat);
    yoke.scale.set(1.32, 0.72, 0.95);
    yoke.position.set(side * 0.108, 0.432, 0);
    yoke.castShadow = true;
    spine.add(yoke);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.108, 14), mats.skin);
  neck.position.y = 0.552;
  neck.castShadow = true;
  spine.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.605;
  spine.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 14), mats.skin);
  head.scale.set(0.95, 1.04, 0.95);
  head.position.y = 0.125;
  head.castShadow = true;
  headPivot.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.44), mats.hair);
  hair.position.y = 0.145;
  hair.scale.set(0.98, 1.06, 1.0);
  hair.castShadow = true;
  headPivot.add(hair);
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.2), mats.hair);
  fringe.position.set(0, 0.145, -0.02);
  fringe.rotation.x = -0.5;
  headPivot.add(fringe);

  // A visitor's face is only read from afar, so their character skips the
  // tiny features that cost draw calls without ever showing.
  if (!simple) {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), mats.skin);
    nose.position.set(0, 0.112, -0.128);
    nose.scale.set(1, 0.85, 0.8);
    headPivot.add(nose);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 12, Math.PI), mats.eye);
    smile.position.set(0, 0.085, -0.122);
    smile.rotation.set(0.15, 0, Math.PI);
    headPivot.add(smile);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), mats.skin);
      ear.position.set(side * 0.125, 0.12, 0);
      headPivot.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), mats.eye);
      eye.position.set(side * 0.047, 0.135, -0.116);
      eye.scale.set(1, 1.15, 0.6);
      headPivot.add(eye);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.01), mats.hair);
      brow.position.set(side * 0.047, 0.163, -0.116);
      headPivot.add(brow);
    }
  }

  const arms = {};
  const legs = {};
  for (const side of [-1, 1]) {
    const key = side < 0 ? 'L' : 'R';
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.196, 0.418, 0);
    spine.add(shoulder);
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), mats.sleeve);
    deltoid.scale.set(1, 0.96, 1);
    deltoid.position.y = -0.012;
    deltoid.castShadow = true;
    shoulder.add(deltoid);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.2, 6, 12), mats.sleeve);
    upper.position.y = -0.132;
    upper.castShadow = true;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.272;
    shoulder.add(elbow);
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.051, 12, 10), mats.sleeve);
    elbowJoint.position.y = 0.004;
    elbowJoint.castShadow = true;
    elbow.add(elbowJoint);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.18, 6, 12), mats.sleeve);
    fore.position.y = -0.118;
    fore.castShadow = true;
    elbow.add(fore);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.011, 8, 20), mats.coatDark);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.238;
    elbow.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mats.skin);
    hand.position.y = -0.275;
    hand.scale.set(0.85, 1.15, 0.7);
    hand.castShadow = true;
    elbow.add(hand);
    arms[key] = { shoulder, elbow, hand };

    const hip = new THREE.Group();
    hip.position.set(side * 0.085, 0, 0);
    hips.add(hip);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.28, 6, 12), mats.trouser);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    hip.add(knee);
    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.063, 12, 10), mats.trouser);
    kneeJoint.position.y = 0.0;
    kneeJoint.castShadow = true;
    knee.add(kneeJoint);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.3, 6, 12), mats.trouser);
    shin.position.y = -0.19;
    shin.castShadow = true;
    knee.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.082, 0.235), mats.shoe);
    shoe.position.set(0, -0.401, -0.045);
    shoe.castShadow = true;
    knee.add(shoe);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.053, 10, 8), mats.shoe);
    toe.scale.set(1, 0.72, 1.2);
    toe.position.set(0, -0.406, -0.158);
    knee.add(toe);
    legs[key] = { hip, knee, shoe };
  }

  if (palette.light) {
    const fill = new THREE.PointLight(0xffe6c4, 3.4, 5.2, 2);
    fill.position.set(0, 2.4, 0.6);
    root.add(fill);
  }
  if (!palette.cast) {
    // A crowd of characters does not each need to be drawn into the shadow map.
    root.traverse((node) => { if (node.isMesh && node !== shadow) node.castShadow = false; });
  }

  return { root, rig, hips, spine, torso, headPivot, arms, legs, shadow, mats };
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

/* ----------------------------- visitor labels ---------------------------- */

/** Visitors wear a slightly different colour so the crowd reads as people. */
const VISITOR_COATS = [
  [0x6a7f9c, 0x5b7089, 0x4a5c72],
  [0x8c7a63, 0x7b6a55, 0x635545],
  [0x6f8a76, 0x5f7865, 0x4d6354],
  [0x8a6f86, 0x776074, 0x5f4c5c],
  [0x9a7f6a, 0x876d5a, 0x6d5746],
  [0x5f7f8c, 0x526f7b, 0x405862],
  [0x7d6f8f, 0x6c5f7d, 0x554b63],
  [0x8f6d69, 0x7c5e5a, 0x634b48],
];

export function visitorPalette(seed = 0) {
  const [coat, sleeve, coatDark] = VISITOR_COATS[Math.abs(seed) % VISITOR_COATS.length];
  return {
    coat,
    sleeve,
    coatDark,
    trouser: 0x39424f,
    hair: seed % 3 === 0 ? 0x3b2c24 : seed % 3 === 1 ? 0x2f2420 : 0x413229,
    scarf: seed % 2 ? 0xe4d3b2 : 0xd8c6a6,
  };
}

/** A soft glass pill with the visitor's nickname, drawn once into a sprite. */
function makeNameLabel(text) {
  const scale = 2;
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
  texture.anisotropy = 4;
  const material = new THREE.SpriteMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false, opacity: 0,
  });
  const sprite = new THREE.Sprite(material);
  const h = 0.185;
  sprite.scale.set(h * (width / height), h, 1);
  sprite.renderOrder = 4;
  return sprite;
}

/* ------------------------------------------------------------------ world */

export class ChapelWorld {
  constructor(canvas, options = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
      buildInterior(new THREE.Scene(), this.M, T, options.candles || 0),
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
    this.roomIndex = 0;
    this.scene = null;
    this.room = null;
    this.candleCount = Math.min(12, options.candles || 0);
    this.time = 0;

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
    this.glow.position.set(0, 0.55, 0);
    this.fx.add(this.glow);

    this.resize();
    this.setRoom(0, true);
  }

  setRoom(index, instant = false) {
    if (this.room) this.room.scene.remove(this.character.root);
    if (this.room) this.room.scene.remove(this.fx);
    if (this.room) this.room.scene.remove(this.remoteGroup);
    this.roomIndex = index;
    this.room = this.rooms[index];
    this.scene = this.room.scene;
    this.clearFx();
    this.clearRemotes();
    this.scene.add(this.character.root);
    this.scene.add(this.fx);
    this.scene.add(this.remoteGroup);
    this.renderer.toneMappingExposure = this.room.exposure;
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
    label.position.set(0, 1.92, 0);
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
      sim: { x, z, facing, sit: 0, pray: 0, rosary: 0, reach: 0, wave: 0 },
      want: { x, z, facing, sit: 0, pray: 0, rosary: 0, reach: 0 },
      speed: 0,
      walking: false,
      wave: 0,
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
    for (const peer of peers) {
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
        bow,
        wave: remote.wave,
      }, remote.walkPhase);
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
    if (peers.length < this.remotes.size) {
      for (const [id, remote] of this.remotes) {
        if (this.time - remote.seen > 0.9) this.removeRemote(id);
      }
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
    this.glow.position.set(x, this.fxFloor(x, z) + 0.55, z);
    this.glow.intensity = Math.max(this.glow.intensity, 2.4 * strength);
  }

  /** The tenth bead: three widening rings, a rising halo and gold sparks. */
  bloom(x, z) {
    const floor = this.fxFloor(x, z);
    this.ripple(x, z, { size: 3.8, strength: 1.0, life: 2.2 });
    this.ripple(x, z, { size: 5.4, strength: 0.7, delay: 0.16, life: 2.5 });
    this.ripple(x, z, { size: 6.8, strength: 0.45, delay: 0.34, life: 2.8 });
    this.glow.position.set(x, floor + 0.95, z);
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
    halo.position.set(x, floor + 1.0, z);
    halo.scale.set(1.1, 1.1, 1);
    this.puff(halo, 3.1, (t) => {
      const e = 1 - Math.pow(1 - t, 2.2);
      const s = 1.1 + 4.6 * e;
      halo.scale.set(s, s, 1);
      halo.position.y = floor + 1.0 + e * 1.15;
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

  addCandle() {
    const room = this.rooms[1];
    if (!room.candleSlots) return false;
    const spot = room.candleSlots[this.candleCount];
    if (!spot) return false;
    const group = new THREE.Group();
    group.position.set(spot.x, spot.y + 0.06, spot.z);
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.13, 8), this.M.wax(0xf3e3c6));
    wax.position.y = 0;
    group.add(wax);
    room.scene.add(group);
    // reuse the builder's flame creation through a tiny local helper
    const mat = new THREE.SpriteMaterial({
      map: this.T.flame, color: 0xffc06a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(spot.x, spot.y + 0.16, spot.z);
    sprite.scale.set(0.095, 0.18, 1);
    room.scene.add(sprite);
    room.flames.push({ sprite, light: null, seed: Math.random() * 100, base: sprite.scale.clone(), lightBase: 0 });
    this.candleCount += 1;
    return true;
  }

  updateCharacter(dt, state) {
    const c = this.character;
    const floorY = this.room.floorHeight ? this.room.floorHeight(state.x, state.z) : 0;
    c.root.position.set(state.x, floorY, state.z);
    // facing
    let target = state.facing;
    let delta = target - c.root.rotation.y;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    c.root.rotation.y += delta * Math.min(1, dt * 9);

    this.walkPhase = (this.walkPhase || 0) + dt * (state.walking ? 7.2 : 0);
    this.poseRig(c, state, this.walkPhase);
  }

  /**
   * The body language shared by my own character and everyone else's: walking,
   * sitting, praying, folding hands for the rosary, reaching for a candle,
   * bowing over a bead and raising a hand in greeting.
   */
  poseRig(c, state, phase) {
    const walk = state.walking ? 1 : 0;
    const sit = state.sit || 0;
    const pray = state.pray || 0;
    const rosary = state.rosary || 0;
    const bow = state.bow || 0;
    const reach = state.reach || 0;
    const wave = state.wave || 0;
    const devot = Math.min(1, pray + rosary);
    const breath = Math.sin(this.time * 1.6) * 0.5 + 0.5;

    const swing = Math.sin(phase) * 0.62 * walk * (1 - sit);
    const swing2 = Math.sin(phase + Math.PI) * 0.62 * walk * (1 - sit);

    c.hips.position.y = THREE.MathUtils.lerp(0.9, 0.5, sit) + Math.sin(phase * 2) * 0.018 * walk * (1 - sit);
    c.spine.rotation.x = -0.03 + sit * 0.03 - pray * 0.03 - rosary * 0.02 - bow * 0.13;
    c.spine.rotation.y = Math.sin(phase) * 0.06 * walk * (1 - sit) + rosary * Math.sin(this.time * 0.9) * 0.022;
    // Each rosary bead: a small bow of the head, then the head lifts again.
    c.headPivot.rotation.x = pray * 0.3 - rosary * 0.05 - bow * 0.44 + Math.sin(this.time * 1.1) * 0.012;
    c.headPivot.rotation.y = Math.sin(this.time * 0.4) * 0.05 * (1 - devot);

    for (const [key, sign] of [['L', 1], ['R', -1]]) {
      const leg = c.legs[key];
      const base = sign > 0 ? swing : swing2;
      const hipX = base * (1 - sit) + sit * 1.45;
      const kneeX = -(Math.max(0, -base) * 0.9) * (1 - sit) - sit * 1.42;
      leg.hip.rotation.x = hipX;
      leg.knee.rotation.x = kneeX;
      leg.hip.rotation.z = sign * 0.02 * (1 - sit);
      leg.shoe.rotation.x = -kneeX * 0.18;

      const arm = c.arms[key];
      const armSwing = (sign > 0 ? swing2 : swing) * 0.75 * (1 - sit);
      // rosary keeps the hands gently folded in front of the chest
      const lift = pray * 0.85 + rosary * 0.66;
      const clasp = pray * 0.55 + rosary * 0.46;
      // a greeting is one hand raised, palm out, with a small wave
      const greet = key === 'R' ? wave : 0;
      arm.shoulder.rotation.x = armSwing + lift + reach * (key === 'R' ? 0.95 : 0.05) + greet * 0.42;
      arm.shoulder.rotation.z = sign * (0.04 + clasp + sit * 0.04) + greet * (1.62 + Math.sin(this.time * 9) * 0.12);
      arm.elbow.rotation.x = 0.08 - Math.max(0, armSwing) * 0.25 + pray * 1.8 + rosary * 1.55 + bow * 0.14
        - reach * (key === 'R' ? -0.15 : 0) + greet * 0.5;
      arm.elbow.rotation.y = sign * clasp * -0.26;
      arm.hand.rotation.x = devot * 0.25 + bow * 0.2;
      arm.hand.rotation.z = greet * Math.sin(this.time * 9) * 0.3;
    }
    c.torso.scale.y = 1 + breath * 0.012 + devot * 0.01;
    c.shadow.material.opacity = 0.55 - sit * 0.05;
    c.shadow.position.y = 0.02;
  }

  snapCamera(x, z, facing) {
    const floor = this.room.floorHeight ? this.room.floorHeight(x, z) : 0;
    const dist = 5.6;
    const pitch = 0.3;
    this.cameraPos.set(
      x + Math.sin(facing) * dist * Math.cos(pitch),
      floor + 1.12 + Math.sin(pitch) * dist + 0.15,
      z + Math.cos(facing) * dist * Math.cos(pitch),
    );
    this.lookTarget.set(x, floor + 1.12, z);
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.lookTarget);
  }

  updateCamera(dt, state) {
    const yaw = state.camYaw;
    const prayCam = state.prayCam || 0;
    const rosaryCam = state.rosaryCam || 0;
    const tilt = state.camTilt || 0;
    // The rosary keeps a wider, slightly higher view so the hands and the gold
    // ring on the stone around the feet stay in frame above the panel.
    const dist = THREE.MathUtils.lerp(THREE.MathUtils.lerp(4.9, 2.9, prayCam), 4.05, rosaryCam);
    const pitch = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.3, 0.1, prayCam), 0.44, rosaryCam);
    const eyeY = THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.12, 1.18, prayCam), 1.28, rosaryCam);
    const floorY = this.room.floorHeight ? this.room.floorHeight(state.x, state.z) : 0;
    // Tilting raises the gaze without lifting the camera, so the ceiling and the
    // pediment window come into view while walking through the nave.
    const lookY = eyeY + tilt * 2.4 - rosaryCam * 0.5;
    const target = new THREE.Vector3(state.x, floorY + lookY, state.z);
    const camYaw = state.camYaw + prayCam * 2.15 + rosaryCam * 2.15;
    const desired = new THREE.Vector3(
      target.x + Math.sin(camYaw) * dist * Math.cos(pitch),
      floorY + eyeY + Math.sin(pitch) * dist + 0.15,
      target.z + Math.cos(camYaw) * dist * Math.cos(pitch),
    );
    if ((state.sit || 0) > 0.4 && prayCam > 0.01) {
      // seated prayer: look from just behind the pew so the pose and the altar beyond both read
      const aisle = new THREE.Vector3((state.x || 0) * 0.6, target.y + 0.85, state.z + 2.15);
      desired.lerp(aisle, prayCam);
      target.y -= prayCam * 0.12;
    }
    const b = this.room.cameraBounds;
    if (b) {
      desired.x = clamp(desired.x, b.minX, b.maxX);
      desired.z = clamp(desired.z, b.minZ, b.maxZ);
    }
    const floor = this.room.floorHeight ? this.room.floorHeight(desired.x, desired.z) : 0;
    desired.y = Math.max(desired.y, floor + 0.75);
    const k = 1 - Math.exp(-6.5 * dt);
    this.cameraPos.lerp(desired, k);
    this.lookTarget.lerp(target, 1 - Math.exp(-8 * dt));
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.lookTarget);
  }

  update(dt, state) {
    this.time += dt;
    this.updateCharacter(dt, state);
    this.updateCamera(dt, state);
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
    this.renderer.render(this.scene, this.camera);
  }
}
