/* ------------------------------------------------------------------ *
 *  작은 성당 — 말없이 함께 머무는 실시간 접속
 *
 *  No sign-up, no nickname box, no chat. A visitor is given a quiet Korean
 *  name when they arrive and is only ever seen walking, sitting, praying,
 *  offering a candle or bowing in greeting. Presence lives in a Firebase
 *  Realtime Database on the free Spark plan; nothing else is stored, and a
 *  visitor's place in the chapel is removed the moment they leave.
 * ------------------------------------------------------------------ */

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAGpy_dxNeLMh2tUDCT6-sxjhaz32r1hbQ',
  authDomain: 'little-chapel-live.firebaseapp.com',
  databaseURL: 'https://little-chapel-live-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'little-chapel-live',
  storageBucket: 'little-chapel-live.firebasestorage.app',
  messagingSenderId: '821099455414',
  appId: '1:821099455414:web:52ae39ebdab0827a4e9717',
};

/* -------------------------------- names -------------------------------- */

const NAMES = [
  '고요한 촛불', '작은 묵주', '별빛 기도', '따뜻한 등불', '새벽 종소리',
  '잔잔한 물결', '조용한 발걸음', '은은한 향기', '맑은 성수', '하얀 장미',
  '푸른 저녁', '달빛 그림자', '낮은 기도', '이슬 맺힌 새벽', '산들바람',
  '나지막한 종소리', '오래된 묵주', '한적한 마당', '첫 촛불', '작은 등불',
  '고요한 성전', '별 헤는 밤', '따스한 햇살', '저녁 노을', '창가의 빛',
  '조용한 순례자', '묵상하는 이', '잠시 머무는 이', '작은 순례자', '저녁 기도',
  '아침 종소리', '빗소리 듣는 이', '마음의 등불', '조용한 촛대', '성모동산의 바람',
  '푸른 성전', '하얀 촛불', '은빛 종소리', '작은 향', '고요한 물가',
  '별빛 아래', '따뜻한 마음', '한 알의 묵주', '늦은 저녁', '새벽 첫 기도',
  '잔잔한 종소리', '작은 기도', '밤의 등불', '고요한 성모님', '느린 발걸음',
  '조용한 구름', '한낮의 침묵', '하늘을 보는 이', '석양의 촛불', '겨울 성전',
];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const randomName = () => pick(NAMES);

/* ------------------------------ identity ------------------------------- */

const ID_KEY = 'chapel-visitor-v1';

function randomId() {
  try {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  } catch (error) { /* fall through */ }
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
}

function hashSeed(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return hash;
}

/**
 * A visitor's name lives as long as the tab does: refreshing keeps the same
 * name, and a second tab is simply another person who walked in.
 */
function identity() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(ID_KEY) || 'null');
    if (saved && saved.id && saved.name) return saved;
  } catch (error) { /* fall through */ }
  const id = randomId();
  const next = { id, name: randomName(), seed: hashSeed(id) % 8 };
  try { sessionStorage.setItem(ID_KEY, JSON.stringify(next)); } catch (error) { /* private mode */ }
  return next;
}

/* -------------------------------- client ------------------------------- */

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));

export class ChapelLive {
  constructor({ onPeers, onGreet, onStatus } = {}) {
    this.identity = identity();
    this.id = this.identity.id;
    this.name = this.identity.name;
    this.seed = this.identity.seed;
    this.onPeers = onPeers || (() => {});
    this.onGreet = onGreet || (() => {});
    this.onStatus = onStatus || (() => {});
    this.peers = [];
    this.room = null;
    this.ready = false;
    this.connected = false;
    this.sig = '';
    this.lastSend = 0;
    this.lastGreet = 0;
    this.writing = false;
    this.seenWave = new Map();
    this.pose = { x: 0, z: 0, facing: 0, sit: 0, pray: 0, rosary: 0, reach: 0, walking: false, beads: 0 };
  }

  path(room = this.room) {
    return `chapel/rooms/${room}/u`;
  }

  /** Load the SDK only once the chapel itself is standing. */
  async start(room) {
    this.room = room;
    try {
      const [appMod, dbMod] = await Promise.all([
        import('./vendor/firebase/firebase-app.js'),
        import('./vendor/firebase/firebase-database.js'),
      ]);
      this.dbMod = dbMod;
      const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
      this.db = dbMod.getDatabase(app);
      this.ready = true;
      dbMod.onValue(dbMod.ref(this.db, '.info/connected'), (snap) => {
        this.connected = snap.val() === true;
        if (this.connected) {
          this.arm();
          this.flush(true);
          this.onStatus('online');
        } else {
          this.onStatus('offline');
        }
      });
      this.listen();
    } catch (error) {
      this.ready = false;
      this.onStatus('error');
      console.warn('[chapel] 함께 머물기 연결에 실패했어요.', error);
    }
  }

  /** Tell the server to clear my place if this tab disappears without a word. */
  arm() {
    if (!this.dbMod || !this.db) return;
    const { ref, onDisconnect } = this.dbMod;
    if (this.disconnectHook) {
      try { this.disconnectHook.cancel(); } catch (error) { /* already gone */ }
      this.disconnectHook = null;
    }
    const me = ref(this.db, `${this.path()}/${this.id}`);
    onDisconnect(me).remove().then((hook) => { this.disconnectHook = hook; }).catch(() => {});
  }

  listen() {
    if (!this.dbMod || !this.db) return;
    const { ref, onValue } = this.dbMod;
    if (this.offRoom) this.offRoom();
    this.offRoom = onValue(ref(this.db, this.path()), (snap) => this.handle(snap));
  }

  handle(snap) {
    const value = snap.val() || {};
    const peers = [];
    for (const [id, entry] of Object.entries(value)) {
      if (id === this.id || !entry || typeof entry !== 'object') continue;
      const name = String(entry.n || '지나가는 이').slice(0, 24);
      const wave = Number(entry.wv) || 0;
      const known = this.seenWave.get(id);
      if (known !== undefined && wave > known) this.onGreet({ id, name });
      this.seenWave.set(id, wave);
      peers.push({
        id,
        name,
        seed: Number(entry.c) || 0,
        x: Number(entry.x) || 0,
        z: Number(entry.z) || 0,
        facing: Number(entry.f) || 0,
        sit: clamp01(entry.s),
        pray: clamp01(entry.p),
        rosary: clamp01(entry.o),
        reach: clamp01(entry.h),
        walking: entry.w === 1,
        beads: Number(entry.bd) || 0,
      });
    }
    for (const id of [...this.seenWave.keys()]) {
      if (!(id in value)) this.seenWave.delete(id);
    }
    this.peers = peers;
    this.onPeers(peers);
  }

  /** Called every frame; only a few writes a second reach the network. */
  send(pose) {
    Object.assign(this.pose, pose);
    if (!this.ready) return;
    const sit = clamp01(pose.sit);
    const pray = clamp01(pose.pray);
    const rosary = clamp01(pose.rosary);
    const reach = clamp01(pose.reach);
    const sig = [
      Math.round(pose.x * 20), Math.round(pose.z * 20), Math.round((pose.facing || 0) * 12),
      Math.round(sit * 8), Math.round(pray * 8), Math.round(rosary * 8), Math.round(reach * 8),
      pose.walking ? 1 : 0, pose.beads || 0,
    ].join('|');
    const now = performance.now();
    const changed = sig !== this.sig;
    if (!changed && now - this.lastSend < 20000) return;
    if (changed && now - this.lastSend < 130) return;
    this.sig = sig;
    this.lastSend = now;
    this.flush();
  }

  flush(force = false) {
    if (!this.ready || !this.dbMod || !this.db) return;
    if (!this.connected && !force) return;
    if (this.writing) return;
    const pose = this.pose;
    this.writing = true;
    this.dbMod.set(this.dbMod.ref(this.db, `${this.path()}/${this.id}`), {
      n: this.name,
      c: this.seed,
      x: round2(pose.x),
      z: round2(pose.z),
      f: round2(pose.facing),
      s: clamp01(pose.sit),
      p: clamp01(pose.pray),
      o: clamp01(pose.rosary),
      h: clamp01(pose.reach),
      w: pose.walking ? 1 : 0,
      bd: pose.beads || 0,
      t: Date.now(),
    }).catch(() => {}).then(() => { this.writing = false; });
  }

  /** One quiet bow of the head toward whoever is standing nearby. */
  greet() {
    if (!this.ready || !this.dbMod || !this.db) return false;
    const now = performance.now();
    if (now - this.lastGreet < 5000) return false;
    this.lastGreet = now;
    const { ref, update } = this.dbMod;
    update(ref(this.db, `${this.path()}/${this.id}`), { wv: Date.now() }).catch(() => {});
    return true;
  }

  /** Walked through a door: my place follows me into the next room. */
  setRoom(room) {
    if (!this.ready || room === this.room) return;
    const { ref, remove } = this.dbMod;
    const oldRoom = this.room;
    this.room = room;
    this.seenWave.clear();
    this.peers = [];
    this.onPeers([]);
    if (this.disconnectHook) {
      try { this.disconnectHook.cancel(); } catch (error) { /* already gone */ }
      this.disconnectHook = null;
    }
    remove(ref(this.db, `${this.path(oldRoom)}/${this.id}`)).catch(() => {});
    this.listen();
    this.sig = '';
    this.arm();
    this.flush(true);
  }

  count() {
    return this.peers.length + 1;
  }
}

export function startLive(handlers) {
  const live = new ChapelLive(handlers);
  return live;
}

/** 이 탭의 방문자 이름표(연결이 안 되어도 같은 별명을 쓴다). */
export function localIdentity() {
  return identity();
}
