import { ChapelWorld } from './world.js?v=261203113039';
import { ChapelAudio } from './audio.js?v=261203113039';

/* ------------------------------------------------------------------ *
 *  작은 성당 — app logic: walking, sitting, praying, offering, UI
 * ------------------------------------------------------------------ */

const $ = (selector) => document.querySelector(selector);
window.__CHAPEL_ERRORS__ = [];
window.addEventListener('error', (event) => window.__CHAPEL_ERRORS__.push(String(event.message || event.error)));
window.addEventListener('unhandledrejection', (event) => window.__CHAPEL_ERRORS__.push(String(event.reason)));

const PRAYER_TEXT = '주님, 이 고요한 시간에 제 마음을 열어 주시고, 오늘 만나는 이들을 사랑으로 대하게 해 주소서. 아멘.';
const RECORD_KEY = 'chapel-prayers';
const CANDLE_KEY = 'chapel-candles';
const CANDLE_LIMIT = 24;
const CANDLE_LIFE_MS = 60 * 60 * 1000;   // 초 하나는 한 시간 동안 타오른다
const ROSARY_BEADS = 10;
const BOW_LEN = 1.45;        // seconds a single bead's bow takes to rise and settle
const ROSARY_CAM = 1;        // the rosary camera settles to a wider 3/4 view

/* --------------------------------- records -------------------------------- */

let prayers = [];
try {
  const parsed = JSON.parse(localStorage.getItem(RECORD_KEY) || '[]');
  if (Array.isArray(parsed)) prayers = parsed;
} catch (error) {
  prayers = [];
}
const candleCount = Math.min(12, prayers.filter((entry) => entry && entry.label === '기도 초 봉헌').length);

function savePrayer(label) {
  prayers.unshift({ label, date: new Date().toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }) });
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify(prayers));
    return true;
  } catch (error) {
    return false;
  }
}

/* ------------------------- 내가 봉헌한 초 (다음 방문) ------------------------- */

/** 저장해 둔 초 목록. 없으면 예전 기도 기록에서 한 번 옮겨 온다. */
function readCandles() {
  let list = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(CANDLE_KEY) || 'null');
    if (Array.isArray(parsed)) list = parsed;
  } catch (error) {
    list = [];
  }
  if (!list.length && candleCount) {
    for (let i = 0; i < candleCount; i += 1) {
      const record = prayers[i] || {};
      list.push({ slot: i, mine: true, label: '', date: record.date || '', ts: Date.now() - (candleCount - i) * 1000 });
    }
  }
  const cutoff = Date.now() - CANDLE_LIFE_MS;
  const seen = new Set();
  const out = [];
  for (const entry of [...list].sort((a, b) => (b.ts || 0) - (a.ts || 0))) {
    if (!entry || typeof entry.slot !== 'number') continue;
    if (entry.slot < 0 || entry.slot >= CANDLE_LIMIT) continue;
    if (!entry.ts || entry.ts < cutoff) continue;
    if (seen.has(entry.slot)) continue;
    seen.add(entry.slot);
    out.push(entry);
    if (out.length >= CANDLE_LIMIT) break;
  }
  return out;
}

let myCandles = readCandles();

/** 한 시간이 지나 꺼진 초는 목록에서도 지운다. */
function pruneCandles() {
  const cutoff = Date.now() - CANDLE_LIFE_MS;
  const alive = myCandles.filter((entry) => entry && entry.ts && entry.ts >= cutoff);
  if (alive.length === myCandles.length) return false;
  myCandles = alive;
  writeCandles();
  return true;
}

/** 남은 시간 — '약 42분 남음'. */
function candleRemain(entry) {
  if (!entry || !entry.ts) return '';
  const left = entry.ts + CANDLE_LIFE_MS - Date.now();
  if (left <= 0) return '꺼짐';
  const mins = Math.max(1, Math.round(left / 60000));
  return mins >= 60 ? '한 시간 더' : `약 ${mins}분 남음`;
}

function writeCandles() {
  try {
    localStorage.setItem(CANDLE_KEY, JSON.stringify(myCandles));
  } catch (error) {
    /* 저장이 막혀도 이번 방문의 불빛은 그대로 */
  }
}

/* ---------------------------------- state --------------------------------- */

const S = {
  room: 0,
  x: 0,
  z: 12.6,
  facing: 0,
  camYaw: 0,
  camTilt: 0,
  path: [],
  pathGoal: null,     // 지금 향해 가는 자리(막히면 여기로 다시 계획한다)
  pathTries: 0,       // 같은 목적지로 다시 계획한 횟수
  wpBest: Infinity,   // 지금 향하는 지점까지 남은 거리 중 가장 짧은 값
  wpTimer: 0,         // 다가서지 못한 채 흐른 시간(초)
  steerSide: 1,       // 막혔을 때 비켜설 쪽(좌/우)
  walking: false,
  moving: false,
  sit: 0,
  sitTarget: 0,
  sitOn: false,
  seat: null,
  seatFacing: 0,
  seatFrom: { x: 0, z: 0 },
  seatTo: { x: 0, z: 0 },
  praying: false,
  pray: 0,
  prayTarget: 0,
  prayLabel: '',
  camPray: 0,
  rosaryOpen: false,
  rosaryBeads: 0,
  rosaryDone: false,
  rosaryHold: 0,
  rosaryCam: 0,
  bowTime: 9,
  bow: 0,
  wave: 0,
  reach: 0,
  reachTarget: 0,
  pending: null,
  stallTime: 0,       // 자동 이동이 장애물에 걸려 제자리인 시간(초)
  journey: null,      // 다른 공간까지 걸어가는 긴 동선 (문·아치를 거쳐 이어진다)
  nearStation: null,
  transitioning: false,
  sheetOpen: false,
  stepTimer: 0,
  lastDrag: 0,
  doorCooldown: 0,
  firstMove: true,
  // 성당 정문을 직접 열고 들어가는 동선
  doorPhase: '',      // '' | 'open' | 'walk'
  doorClock: 0,
  doorCam: 0,         // 문을 여닫는 동안 카메라가 물러섰다가 따라오는 정도
  passCam: 0,         // 문턱을 지나는 동안 카메라가 문틈을 따라 붙는 정도
  exitPhase: '',      // '' | 'approach' | 'open' | 'walk'
  cross: null,        // 문턱·계단을 넘는 짧은 구간 { target, speed, done }
  doorLift: 0,        // (예전 문턱 연출 — 이제 발높이는 각 공간의 floorHeight가 맡는다)
  exitOpening: false,
  // 성수대 · 성호 긋기
  blessing: false,
  blessClock: 0,
  bless: 0,
  dip: 0,
  blessCam: 0,
  dipped: false,
  turned: false,
  // 십자가의 길 묵상
  medi: 0,
  mediTarget: 0,
  mediStation: null,
  mediHidden: {},
  mediLock: 0,
};

const stick = { x: 0, y: 0, mag: 0 };
const audio = new ChapelAudio();
let world = null;
let live = null;
let lastPeers = new Set();
let peersReady = false;
let lastArrivalToast = 0;
let liveBadgeSig = '';
let candleGreeted = false;
let mood = 'dusk';

/* --------------------------------- helpers -------------------------------- */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t);
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/* ------------------------------ 빛 분위기 ------------------------------ */
// 방문할 때마다 조금씩 다른 빛이 성당을 채운다. 시간대에 맞추되 이따금
// 다른 빛을 만나도록 섞어, 같은 공간이라도 매번 다르게 보이게 한다.
const MOOD_TEXT = {
  clear: '오늘은 맑은 달빛 — 창빛이 장의자까지 길게 비쳐요.',
  dusk: '오늘은 황혼의 빛 — 스테인드글라스가 금빛으로 물들었어요.',
  deep: '오늘은 고요한 밤 — 촛불만이 성전을 밝혀요.',
};

function pickMood() {
  const hour = new Date().getHours();
  const base = hour >= 5 && hour < 10 ? 'clear' : hour >= 16 && hour < 20 ? 'dusk' : 'deep';
  if (Math.random() < 0.45) {
    const others = ['clear', 'dusk', 'deep'].filter((name) => name !== base);
    return others[Math.floor(Math.random() * others.length)];
  }
  return base;
}

/** A bead's bow: ease down, hold a moment, lift back to the resting pose. */
function bowCurve(t) {
  if (t >= BOW_LEN) return 0;
  const u = t / BOW_LEN;
  if (u < 0.3) return ease(u / 0.3);
  if (u < 0.62) return 1;
  return 1 - ease((u - 0.62) / 0.38);
}

function toast(message, ms = 2200) {
  const el = $('#toast');
  el.textContent = message;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('on'));
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    el.classList.remove('on');
    setTimeout(() => { el.hidden = true; }, 260);
  }, ms);
}

/* ------------------------------- pathfinding ------------------------------ */
// 자동 이동의 길 찾기. 예전에는 칸(0.34m)이 굵고 몸 반경이 0.30m로 커서, 눈에
// 보이는 덤불·가로등 사이의 틈이 칸 격자에서 통째로 막혔다. 또 목적 칸을 찾을 때
// 가장 가까운 칸이 아니라 처음 만난 빈 칸을 골라 장애물 너머로 튀기도 했다.
// 이제는 눈에 보이는 몸 폭에 맞춘 반경으로 0.22m 격자를 미리 만들어 두고,
// 가장 가까운 빈 칸으로 붙인 뒤(장애물에서 조금 떨어진 길을 선호), 목적지까지
// 곧게 보이면 그대로 직선으로 걷는다. 길을 따라 걷다가 막히면 옆으로 비켜서고,
// 그래도 제자리면 그 자리에서 다시 계획한다.

const BODY_R = 0.22;        // 캐릭터 몸 반경(어깨 폭 0.44m) — 충돌·길찾기 기준
const NAV_CELL = 0.22;      // 길찾기 격자 한 칸
const DOOR_PASS = { x0: -1.75, x1: 1.75, z: -8.4 };   // 마당 정문 문틈

function walkableIn(roomIndex, x, z, radius = BODY_R, doorRule = true) {
  const room = world.rooms[roomIndex];
  if (!room) return false;
  const b = room.bounds;
  if (x < b.minX + radius || x > b.maxX - radius || z < b.minZ + radius || z > b.maxZ - radius) return false;
  // 성당 벽·동산 담장 바깥으로는 걸어가지 않는다 — 그 너머로 걸어가면 공간이
  // 잘못 바뀌어(문이 아닌 곳에서 성전 안·동산 좌표로) 벽을 뚫고 서 있게 된다.
  if (roomIndex === 0) {
    if (z < -9.05 && (x < -1.55 || x > 1.55)) return false;      // 성당 파사드 양옆
    if (x > 11.9 && (z < 7.7 || z > 10.7)) return false;         // 동산 돌문 밖 담장
  }
  // 문이 닫혀 있으면 문틈으로는 지나갈 수 없다(마당 쪽 정문).
  if (doorRule && roomIndex === 0 && world.rooms[0].doors.open < 0.55
    && x > DOOR_PASS.x0 && x < DOOR_PASS.x1 && z < DOOR_PASS.z) return false;
  const obstacles = room.obstacles;
  for (let i = 0; i < obstacles.length; i += 1) {
    const o = obstacles[i];
    if (o.type === 'rect') {
      if (Math.abs(x - o.x) < o.w / 2 + radius && Math.abs(z - o.z) < o.d / 2 + radius) return false;
    } else if (Math.hypot(x - o.x, z - o.z) < o.r + radius) {
      return false;
    }
  }
  return true;
}

function walkable(x, z) {
  return walkableIn(S.room, x, z);
}

/** Nearest point the character can actually stand and walk from. */
function clearSpot(x, z) {
  if (walkable(x, z)) return { x, z };
  for (let r = 0.08; r <= 3.2; r += 0.08) {
    const steps = Math.max(16, Math.round(r * 48));
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (walkable(px, pz)) return { x: px, z: pz };
    }
  }
  return null;
}

/** 두 점 사이를 몸 반경을 지키며 곧게 걸을 수 있는지(살짝 여유를 두고 본다). */
function clearLine(ax, az, bx, bz, roomIndex = S.room) {
  const length = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(length / 0.1));
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    if (!walkableIn(roomIndex, ax + (bx - ax) * t, az + (bz - az) * t, BODY_R + 0.02, false)) return false;
  }
  return true;
}

/* 한 공간의 길찾기 격자 — 처음 쓸 때 한 번만 만든다. */
const navGrids = [];
function navGrid(roomIndex) {
  const cached = navGrids[roomIndex];
  const room = world.rooms[roomIndex];
  if (cached && cached.obstacles === room.obstacles) return cached;
  const b = room.bounds;
  const cell = NAV_CELL;
  const cols = Math.max(3, Math.ceil((b.maxX - b.minX) / cell));
  const rows = Math.max(3, Math.ceil((b.maxZ - b.minZ) / cell));
  const blocked = new Uint8Array(cols * rows);
  const clearance = new Float32Array(cols * rows);
  const px = (cx) => b.minX + (cx + 0.5) * cell;
  const pz = (cz) => b.minZ + (cz + 0.5) * cell;
  for (let cz = 0; cz < rows; cz += 1) {
    for (let cx = 0; cx < cols; cx += 1) {
      const x = px(cx);
      const z = pz(cz);
      const index = cz * cols + cx;
      // 문 여닫힘은 걷는 순간의 문제라 계획에서는 빼 둔다(문턱 앞까지만 계획한다).
      blocked[index] = walkableIn(roomIndex, x, z, BODY_R, false) ? 0 : 1;
      let near = Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z);
      for (let i = 0; i < room.obstacles.length; i += 1) {
        const o = room.obstacles[i];
        let d;
        if (o.type === 'rect') {
          const dx = Math.max(Math.abs(x - o.x) - o.w / 2, 0);
          const dz = Math.max(Math.abs(z - o.z) - o.d / 2, 0);
          d = Math.hypot(dx, dz);
        } else {
          d = Math.max(0, Math.hypot(x - o.x, z - o.z) - o.r);
        }
        if (d < near) near = d;
      }
      clearance[index] = near;
    }
  }
  const grid = {
    obstacles: room.obstacles,
    cols,
    rows,
    cell,
    blocked,
    clearance,
    point: (cx, cz) => ({ x: px(cx), z: pz(cz) }),
    cellOf: (x, z) => ({
      cx: clamp(Math.floor((x - b.minX) / cell), 0, cols - 1),
      cz: clamp(Math.floor((z - b.minZ) / cell), 0, rows - 1),
    }),
    /** 막힌 칸에서 가장 가까운 빈 칸 — 고리마다 실제 거리를 재어 가장 가까운 것을 고른다. */
    nearestFree(cx, cz, maxRing = 24) {
      if (cx < 0 || cz < 0 || cx >= cols || cz >= rows) return null;
      if (!blocked[cz * cols + cx]) return { cx, cz };
      for (let ring = 1; ring <= maxRing; ring += 1) {
        let best = null;
        let bestD = Infinity;
        for (let dz = -ring; dz <= ring; dz += 1) {
          for (let dx = -ring; dx <= ring; dx += 1) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
            const nx = cx + dx;
            const nz = cz + dz;
            if (nx < 0 || nz < 0 || nx >= cols || nz >= rows) continue;
            if (blocked[nz * cols + nx]) continue;
            const d = dx * dx + dz * dz;
            if (d < bestD) { bestD = d; best = { cx: nx, cz: nz }; }
          }
        }
        if (best) return best;
      }
      return null;
    },
  };
  navGrids[roomIndex] = grid;
  return grid;
}

function findPath(fromX, fromZ, toX, toZ) {
  // 눈으로 보이는 곳이면 곧장 걷는다 — 격자에 갇히지 않는다.
  if (walkableIn(S.room, toX, toZ, BODY_R, false) && clearLine(fromX, fromZ, toX, toZ)) {
    return [{ x: toX, z: toZ }];
  }
  const grid = navGrid(S.room);
  const { cols, rows, blocked, clearance } = grid;
  const from = grid.cellOf(fromX, fromZ);
  const to = grid.cellOf(toX, toZ);
  const start = grid.nearestFree(from.cx, from.cz, 14);
  const goal = grid.nearestFree(to.cx, to.cz, 60);
  if (!start || !goal) return null;
  if (start.cx === goal.cx && start.cz === goal.cz) return [{ x: toX, z: toZ }];
  const key = (cx, cz) => cz * cols + cx;
  const free = (cx, cz) => cx >= 0 && cz >= 0 && cx < cols && cz < rows && !blocked[cz * cols + cx];
  const weight = (cx, cz) => {
    // 장애물에 바짝 붙은 칸은 비싸게 — 넓은 길이 있으면 그리로 돌아가게
    const c = clearance[cz * cols + cx];
    return 1 + 1.8 * clamp((0.7 - c) / 0.7, 0, 1);
  };
  const gScore = new Float32Array(cols * rows).fill(Infinity);
  const cameFrom = new Int32Array(cols * rows).fill(-1);
  const closed = new Uint8Array(cols * rows);
  const startKey = key(start.cx, start.cz);
  const goalKey = key(goal.cx, goal.cz);
  gScore[startKey] = 0;
  const open = [{ k: startKey, f: 0 }];
  const push = (node) => {
    open.push(node);
    let i = open.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (open[parent].f <= open[i].f) break;
      [open[parent], open[i]] = [open[i], open[parent]];
      i = parent;
    }
  };
  const pop = () => {
    const top = open[0];
    const last = open.pop();
    if (open.length && last) {
      open[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let small = i;
        if (l < open.length && open[l].f < open[small].f) small = l;
        if (r < open.length && open[r].f < open[small].f) small = r;
        if (small === i) break;
        [open[small], open[i]] = [open[i], open[small]];
        i = small;
      }
    }
    return top;
  };
  const h = (cx, cz) => {
    const dx = Math.abs(cx - goal.cx);
    const dz = Math.abs(cz - goal.cz);
    return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
  };
  let guard = 0;
  let reached = startKey === goalKey;
  while (open.length && guard < 60000) {
    guard += 1;
    const { k } = pop();
    if (k === goalKey) { reached = true; break; }
    if (closed[k]) continue;
    closed[k] = 1;
    const cx = k % cols;
    const cz = (k - cx) / cols;
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dz) continue;
        const nx = cx + dx;
        const nz = cz + dz;
        if (!free(nx, nz)) continue;
        // 대각선은 모서리를 스치지 않을 때만 (기둥 사이로 몸이 끼지 않게)
        if (dx && dz && (!free(cx + dx, cz) || !free(cx, cz + dz))) continue;
        const nk = key(nx, nz);
        const g = gScore[k] + (dx && dz ? Math.SQRT2 : 1) * weight(nx, nz);
        if (g < gScore[nk]) {
          gScore[nk] = g;
          cameFrom[nk] = k;
          push({ k: nk, f: g + h(nx, nz) });
        }
      }
    }
  }
  if (!reached) return null;
  const points = [];
  let current = goalKey;
  let safety = 0;
  while (current !== -1 && safety < 8000) {
    const cx = current % cols;
    const cz = (current - cx) / cols;
    points.push(grid.point(cx, cz));
    current = cameFrom[current];
    safety += 1;
  }
  points.reverse();
  if (!points.length) return null;
  // 보이는 만큼 곧게 당긴다(몸 반경을 지키며) — 사람이 걷는 것처럼 완만하게.
  const out = [];
  let anchor = { x: fromX, z: fromZ };
  let i = 0;
  while (i < points.length) {
    let far = i;
    for (let j = points.length - 1; j >= i; j -= 1) {
      if (clearLine(anchor.x, anchor.z, points[j].x, points[j].z)) { far = j; break; }
    }
    out.push(points[far]);
    anchor = points[far];
    i = far + 1;
  }
  // 마지막은 실제 목적지로 — 격자 칸 가운데가 아니라 누른 자리까지.
  const last = out[out.length - 1];
  if (walkableIn(S.room, toX, toZ, BODY_R, false) && clearLine(last.x, last.z, toX, toZ)) {
    out.push({ x: toX, z: toZ });
  }
  // 지금 발이 막힌 자리(장의자 끝에 바짝 붙은 등)에 서 있으면, 먼저 빈 자리로 비켜서게 한다.
  if (!walkableIn(S.room, fromX, fromZ, BODY_R, true)) {
    const step = clearSpot(fromX, fromZ);
    if (step) out.unshift(step);
  }
  return out;
}

function walkTo(point) {
  const path = findPath(S.x, S.z, point.x, point.z);
  if (!path || !path.length) {
    toast('그쪽으로는 걸어갈 수 없어요.');
    return false;
  }
  S.path = path;
  S.pathGoal = { x: point.x, z: point.z };
  S.pathTries = 0;
  S.stallTime = 0;
  S.wpBest = Infinity;
  S.wpTimer = 0;
  S.steerSide = 1;
  S.sitTarget = 0;
  S.sitOn = false;
  return true;
}

/** 길을 따라 걷기 — 곧은 걸음이 막히면 옆으로 비켜서며 돌아간다. */
const STEER_STEPS = [0, 0.38, 0.78, 1.2, 1.65, 2.1];
function steerStep(dx, dz, step) {
  for (const spread of STEER_STEPS) {
    for (const side of spread === 0 ? [1] : [S.steerSide, -S.steerSide]) {
      const a = spread * side;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const nx = dx * c - dz * s;
      const nz = dx * s + dz * c;
      for (const k of [1, 0.55, 0.28]) {
        const tx = S.x + nx * step * k;
        const tz = S.z + nz * step * k;
        if (walkable(tx, tz)) {
          S.x = tx;
          S.z = tz;
          if (spread > 0) S.steerSide = side;   // 막힌 쪽을 기억해 같은 방향으로 비켜선다
          return { x: nx, z: nz };
        }
      }
    }
  }
  return null;
}

/** 자동 이동이 마지막 한 걸음에서 막혔을 때 — 가까우면 그 자리에서 하려던 일을 마친다. */
function finishFromHere(stuck) {
  if (!stuck || stuck.journey) return false;
  const near = (station, limit) => station && dist(S.x, S.z, station.x, station.z) <= limit;
  if (stuck.type === 'seat' && stuck.seat) { sitAt(stuck.seat); return true; }
  if (stuck.type === 'candle') {
    const station = candleStation();
    if (station && near(station, 3.4)) {
      S.facing = Math.atan2(-(station.x - S.x), -(station.z - S.z));
      openCandleSheet();
      return true;
    }
  }
  if (stuck.type === 'pray' && near(stuck.station, 3.4)) {
    S.facing = Math.atan2(-(stuck.station.x - S.x), -(stuck.station.z - S.z));
    startPrayer(stuck.station.prayer || '조용한 기도');
    return true;
  }
  if (stuck.type === 'rosary' && near(stationById('rosary'), 3.6)) { openRosary(); return true; }
  if (stuck.type === 'way' && near(stuck.station, 3.4)) { openMeditation(stuck.station); return true; }
  return false;
}

/* ------------------------ 여러 공간을 잇는 걸음 ------------------------ */
// 마당에서 초를 밝히거나 앉으려면 성당 문까지 걸어가 문을 열고 들어가야
// 하고, 성모동산과 성당 안도 마당을 거쳐 이어진다. 세 공간은 문·계단 자리에서
// 실제로 맞물려 있으므로, 문턱을 넘는 구간만 세계 좌표의 직선을 따라 걸어서
// 지나간다(화면이 가라앉는 컷 없이 그대로 이어진다).

const DOOR_WORLD_Z = -9.2;      // 성당 문턱(세계 좌표)
const GATE_WORLD_X = 12.15;     // 성모동산 계단 어귀(세계 좌표)
const CHAPEL_IN_WORLD_Z = -15.0; // 성전 안으로 몇 걸음 들어선 자리(카메라까지 문 안으로 들어오게)
const YARD_OUT_WORLD_Z = -5.9;   // 문 밖으로 나선 자리
const GARDEN_FOOT_WORLD_X = 14.6; // 계단을 다 내려선 자리
const YARD_GATE_WORLD_X = 10.4;   // 계단을 다 올라온 자리

const DOOR_APPROACH = { x: 0, z: -7.35 };   // 마당 쪽 정문 앞
const CHAPEL_DOORSPOT = { x: 0, z: 13.5 };  // 성전 안 문 앞
const GATE_APPROACH = { x: 11.0, z: 9.2 };  // 마당 쪽 동산 문 앞
const GARDEN_DOORSPOT = { x: 0, z: 13.2 };  // 성모동산 계단 위

/** 지금 공간에서 목적 공간으로 가는 첫 구간. 같은 공간이면 null. */
function journeyStep(from, to) {
  if (from === to) return null;
  if (from === 0 && to === 1) return { walk: DOOR_APPROACH, act: 'chapel-door' };
  if (from === 1 && to === 0) return { walk: CHAPEL_DOORSPOT, act: 'leave-chapel' };
  if (from === 0 && to === 2) return { walk: GATE_APPROACH, act: 'gate-down' };
  if (from === 2 && to === 0) return { walk: GARDEN_DOORSPOT, act: 'gate-up' };
  if (from === 1 && to === 2) return journeyStep(1, 0);   // 성당 → 마당 → 성모동산
  if (from === 2 && to === 1) return journeyStep(2, 0);   // 성모동산 → 마당 → 성당 문
  return null;
}

/** 목적 공간까지 걸어간 뒤 거기서 할 일(then)을 이어서 한다. */
function beginJourney(target, then, label) {
  S.journey = { target, then, label };
  S.pending = null;
  S.path = [];
  return stepJourney();
}

function stepJourney() {
  const journey = S.journey;
  if (!journey) return false;
  if (S.room === journey.target) {
    const then = journey.then;
    S.journey = null;
    if (then) then();
    return true;
  }
  // 문을 열고 들어가거나 문턱·계단을 건너는 중이면 그 연출이 끝난 뒤에 이어 간다.
  // (예전에는 이때 길을 새로 잡아 문턱 걱삼과 서로 밀당해 제자리에서 느리게 기었다.)
  if (S.doorPhase || S.exitPhase || S.cross) {
    S.pending = null;
    S.path = [];
    return true;
  }
  const step = journeyStep(S.room, journey.target);
  if (!step) { S.journey = null; return false; }
  S.pending = { type: journey.label || 'journey', journey: true, step };
  if (!walkTo(step.walk)) {
    // 길이 없으면(이름표 바깥 등 예외) 예전처럼 곱게 넘어간다.
    S.pending = null;
    enterRoom(journey.target, null, journey.then);
    S.journey = null;
  }
  return true;
}

/** 걸어 도착한 구간의 문을 열거나 다음 공간으로 넘어간다. */
function runJourneyStep(step) {
  if (!step) return;
  if (step.act === 'chapel-door') { beginDoorSequence(); return; }
  if (step.act === 'leave-chapel') { openAndWalkOut(); return; }
  if (step.act === 'gate-down') { startCross({ x: GARDEN_FOOT_WORLD_X, z: 9.2 }, 1.6); return; }
  if (step.act === 'gate-up') { startCross({ x: YARD_GATE_WORLD_X, z: 9.2 }, 1.55); return; }
}

/* ---------------------------- 자동 이동 멈추기 ---------------------------- */

/** 지금 자동으로 걸어가고 있는 행동의 종류 (앉기·기도·초·묵주·성수·묵상). */
function autoWalkType() {
  if (S.pending && S.path.length) return S.pending.type;
  // 공간을 넘어가는 중에는 길이 비어 있어도 가던 목적을 알려 준다.
  if (S.journey) return S.journey.label || 'journey';
  if (S.cross && S.journey) return S.journey.label || 'journey';
  return '';
}

/** 같은 버튼을 한 번 더 누르면 걸음을 멈추고 그 자리에 선다. */
function stopAutoWalk(message) {
  if (!S.pending && !S.path.length && !S.journey && !S.cross && !S.doorPhase && !S.exitPhase) return false;
  S.pending = null;
  S.journey = null;
  S.path = [];
  S.pathGoal = null;
  S.wpTimer = 0;
  S.wpBest = Infinity;
  S.cross = null;
  S.walking = false;
  S.stepTimer = 0.4;
  if (S.doorPhase) cancelDoorSequence();
  S.exitPhase = '';
  updateActionBar();
  if (message) toast(message, 1900);
  return true;
}

/* -------------------------------- stations -------------------------------- */

function roomData() {
  return world.rooms[S.room];
}

function stationById(id) {
  return roomData().stations.find((station) => station.id === id) || null;
}

/** 두 촛대 중 지금 서 있는 자리에 가까운 쪽. */
function candleStation() {
  const list = roomData().stations.filter((station) => station.kind === 'candle');
  if (!list.length) return null;
  return list.sort((a, b) => dist(S.x, S.z, a.x, a.z) - dist(S.x, S.z, b.x, b.z))[0];
}

function nearestStation(radiusOverride) {
  let best = null;
  let bestDistance = Infinity;
  for (const station of roomData().stations) {
    if (station.kind === 'door' && (S.sit > 0.2 || S.cross)) continue;
    const d = dist(S.x, S.z, station.x, station.z);
    const limit = radiusOverride || station.radius;
    if (d < limit && d < bestDistance) { best = station; bestDistance = d; }
  }
  return best;
}

/** 앉았을 때는 '이 자리에서 기도'를 한 번의 탭으로 내민다. */
function seatedStation() {
  if (!S.sitOn || S.sit < 0.6 || S.praying) return null;
  return {
    id: 'seat-pray', label: '이 자리에서 기도', kind: 'seatpray', x: S.x, z: S.z, radius: 99, icon: '🙏',
  };
}

function seatApproach(seat) {
  const forward = { x: -Math.sin(seat.facing), z: -Math.cos(seat.facing) };
  if (S.room === 1) {
    const aisle = { x: Math.sign(seat.x || 1) * 0.95, z: seat.z };
    return clearSpot(aisle.x, aisle.z) || aisle;
  }
  // Step out in front of the seat until the spot is clear of the bench box.
  for (let d = 1.0; d <= 2.6; d += 0.12) {
    const x = seat.x + forward.x * d;
    const z = seat.z + forward.z * d;
    if (walkable(x, z)) return { x, z };
  }
  return clearSpot(seat.x + forward.x * 1.15, seat.z + forward.z * 1.15)
    || { x: seat.x + forward.x * 1.15, z: seat.z + forward.z * 1.15 };
}

function nearestSeat() {
  let best = null;
  let bestDistance = Infinity;
  for (const seat of roomData().seats) {
    const d = dist(S.x, S.z, seat.x, seat.z);
    if (d < bestDistance) { best = seat; bestDistance = d; }
  }
  return best;
}

/* --------------------------------- actions -------------------------------- */

function sitAt(seat) {
  S.pending = null;
  S.path = [];
  S.seat = seat;
  S.seatFacing = seat.facing;
  S.seatFrom = { x: S.x, z: S.z };
  S.seatTo = { x: seat.x, z: seat.z };
  S.sitTarget = 1;
  S.sitOn = true;
  S.facing = seat.facing;
  S.camYaw = seat.facing;
  audio.chime();
  updateActionBar();
}

function standUp() {
  if (!S.seat && !S.sitOn) return;
  const seat = S.seat;
  const spot = seat ? seatApproach(seat) : clearSpot(S.x, S.z);
  S.path = [];
  S.pending = null;
  if (spot) {
    S.seatTo = { x: S.x, z: S.z };
    S.seatFrom = { x: spot.x, z: spot.z };
  }
  if (seat) S.facing = seat.facing;
  S.sitTarget = 0;
  S.sitOn = false;
  S.seat = null;
  audio.chime();
  updateActionBar();
}

function requestSit() {
  if (autoWalkType() === 'seat') { stopAutoWalk('앉으러 가던 길을 멈췄어요.'); return; }
  if (S.praying) stopPrayer(false);
  closeRosary(true);
  if (S.sitOn || S.sit > 0.35) { standUp(); return; }
  // 마당이나 성모동산에서 '앉기'를 누르면 성당 정문까지 걸어가 문을 열고
  // 들어가 장의자에 앉는다(그 공간 가까이의 벤치는 칩으로 앉을 수 있다).
  if (S.room !== 1) {
    toast('성당 안 장의자까지 걸어갑니다.', 2600);
    beginJourney(1, () => requestSit(), 'seat');
    return;
  }
  const seat = nearestSeat();
  if (!seat) { toast('가까이에 앉을 자리가 없어요.'); return; }
  const approach = seatApproach(seat);
  if (dist(S.x, S.z, approach.x, approach.z) < 0.55) {
    sitAt(seat);
  } else {
    S.pending = { type: 'seat', seat };
    if (!walkTo(approach)) S.pending = null;
  }
}

function startPrayer(label) {
  if (S.praying) return;
  closeRosary(true);
  S.praying = true;
  S.prayLabel = label || '조용한 기도';
  S.prayTarget = 1;
  // prayer mode has its own camera; settle the gaze back to the resting framing
  S.camTilt = 0;
  const card = $('#prayerCard');
  $('#prayerText').textContent = PRAYER_TEXT;
  card.hidden = false;
  requestAnimationFrame(() => card.classList.add('on'));
  audio.bell(1, 0.15);
  updateActionBar();
}

function stopPrayer(save = true) {
  if (!S.praying) return;
  S.praying = false;
  S.prayTarget = 0;
  const card = $('#prayerCard');
  card.classList.remove('on');
  setTimeout(() => { if (!S.praying) card.hidden = true; }, 460);
  if (save) {
    savePrayer(S.prayLabel);
    updateBadge();
    toast('기도를 마음에 담았어요.');
    audio.bell(1.5, 0.09);
  }
  updateActionBar();
}

function requestPray() {
  if (S.praying) { stopPrayer(true); return; }
  if (S.pending && S.pending.type === 'pray') { stopAutoWalk('기도하러 가던 길을 멈췄어요.'); return; }
  if (S.sitOn) { startPrayer('앉아서 기도'); return; }
  const station = roomData().stations
    .filter((item) => item.kind === 'prayer')
    .sort((a, b) => dist(S.x, S.z, a.x, a.z) - dist(S.x, S.z, b.x, b.z))[0];
  if (!station) { startPrayer('조용한 기도'); return; }
  if (dist(S.x, S.z, station.x, station.z) < 2.6) {
    S.facing = Math.atan2(-(station.x - S.x), -(station.z - S.z));
    startPrayer(station.prayer || '조용한 기도');
  } else {
    S.pending = { type: 'pray', station };
    if (!walkTo(station)) S.pending = null;
  }
}

function requestCandle() {
  if (S.pending && S.pending.type === 'candle') { stopAutoWalk('초 봉헌하러 가던 길을 멈췄어요.'); return; }
  closeRosary(true);
  if (S.room !== 1) {
    // 다른 공간에 있어도 촛대까지 걸어서 간다 — 마당에서는 문을 열고 들어간다.
    toast('촛대까지 걸어갑니다.', 2600);
    beginJourney(1, () => requestCandle(), 'candle');
    return;
  }
  const station = candleStation();
  if (!station) { openCandleSheet(); return; }
  if (dist(S.x, S.z, station.x, station.z) < 2.5) {
    S.facing = Math.atan2(-(station.x - S.x), -(station.z - S.z));
    openCandleSheet();
  } else {
    S.pending = { type: 'candle', station };
    if (!walkTo(station)) S.pending = null;
  }
}

function openCandleSheet() {
  pruneCandles();
  const past = myCandles.slice(0, 3)
    .map((entry) => `<div class="record"><span>${escapeHtml(entry.date || '지금')}</span><span>${escapeHtml(entry.label || '촛불 하나')}<em class="candle-left-time">${escapeHtml(candleRemain(entry))}</em></span></div>`)
    .join('');
  openSheet({
    title: '초 봉헌',
    html: `<p class="sheet-lead">기억하고 싶은 사람이나 마음에 품은 지향을 떠올리며 초를 밝혀 보세요.<br>새 초는 한 시간 동안 서서히 타오르다 조용히 꺼집니다.</p>${
      past ? `<p class="sheet-lead candle-past">지금도 타오르고 있는 내 초</p>${past}` : ''
    }<input id="candleIntention" class="candle-input" maxlength="24" placeholder="지향 (선택) · 예: 가족의 건강" autocomplete="off">`,
    actions: [
      { label: '초 밝히기', primary: true, onClick: lightCandle },
      { label: '조금 더 머물기', onClick: () => {} },
    ],
  });
}

function lightCandle() {
  const station = candleStation();
  const input = $('#candleIntention');
  const intention = input && input.value ? input.value.trim().slice(0, 24) : '';
  if (station) S.facing = Math.atan2(-(station.x - S.x), -(station.z - S.z));
  S.reachTarget = 1;
  audio.chime();
  setTimeout(() => {
    pruneCandles();
    let slot = world.nextCandleSlot(S.x, S.z);
    if (slot === null) {
      // 자리가 다 찼으면 가장 오래된 내 초를 이어 받는다.
      const oldest = myCandles[myCandles.length - 1];
      slot = oldest ? oldest.slot : 0;
      myCandles = myCandles.filter((entry) => entry.slot !== slot);
      world.lightCandleSlot(slot, { mine: true });
    } else {
      world.lightCandleSlot(slot, { mine: true });
    }
    const now = Date.now();
    myCandles.unshift({
      slot,
      mine: true,
      label: intention,
      date: new Date(now).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }),
      ts: now,
    });
    myCandles = myCandles.slice(0, CANDLE_LIMIT);
    writeCandles();
    audio.candle();
    audio.bell(2.0, 0.09);
    savePrayer('기도 초 봉헌');
    updateBadge();
    toast(intention ? `초를 밝혔어요 — ${intention}` : '초를 밝혔어요. 한 시간 동안 그 마음이 머물러 있기를.', 3000);
    setTimeout(() => { S.reachTarget = 0; }, 1100);
  }, 700);
}

function requestRosary() {
  if (S.rosaryOpen) { closeRosary(); return; }
  if (S.pending && S.pending.type === 'rosary') { stopAutoWalk('묵주기도하러 가던 길을 멈췄어요.'); return; }
  if (S.room !== 2) {
    // 성당 안에서도 마당을 거쳐 성모동산까지 걸어간다.
    toast('성모동산까지 걸어갑니다.', 2600);
    beginJourney(2, () => requestRosary(), 'rosary');
    return;
  }
  if (S.praying) stopPrayer(false);
  const station = stationById('rosary');
  if (dist(S.x, S.z, station.x, station.z) < 3.0) {
    openRosary();
  } else {
    S.pending = { type: 'rosary', station };
    if (!walkTo(station)) S.pending = null;
  }
}

/* --------------------------- 함께 머무는 이들 --------------------------- */

const ROOM_WORDS = ['마당', '성당 안', '성모동산'];
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (ch) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[ch]));

/** The little flame badge in the corner: how many are in this space with me. */
function updateLiveBadge() {
  if (!live) return;
  const btn = $('#liveBtn');
  const others = live.peers.length;
  const count = others + 1;
  const sig = String(others);
  if (sig === liveBadgeSig && !btn.hidden) return;
  liveBadgeSig = sig;
  $('#liveCount').textContent = count > 1 ? `함께 ${count}명` : '혼자 머무는 중';
  btn.classList.toggle('crowded', others > 0);
  btn.setAttribute('aria-label', count > 1 ? `지금 ${count}명이 함께 머물고 있어요` : '지금은 혼자 머물고 있어요');
  if (btn.hidden) {
    btn.hidden = false;
    requestAnimationFrame(() => btn.classList.add('on'));
  }
  const greet = $('#greetBtn');
  if (others === 0) {
    greet.classList.remove('on', 'ring');
    greet.hidden = true;
  } else {
    greet.hidden = false;
    requestAnimationFrame(() => {
      greet.classList.add('on');
      greet.classList.add('ring');
    });
  }
}

function handlePeers(peers) {
  const known = new Set(lastPeers);
  lastPeers = new Set(peers.map((peer) => peer.id));
  updateLiveBadge();
  if (!peersReady) {
    peersReady = true;
    if (peers.length) toast(`지금 ${peers.length + 1}명이 이 공간에 함께 머물고 있어요.`, 3800);
    return;
  }
  const arrivals = peers.filter((peer) => !known.has(peer.id));
  const now = Date.now();
  if (arrivals.length && now - lastArrivalToast > 6000) {
    lastArrivalToast = now;
    toast(`${arrivals[0].name}님이 함께 머물기 시작했어요.`, 3000);
  }
}

function handleGreet({ id, name }) {
  if (world) world.waveFrom(id);
  toast(`${name}님이 고개 숙여 인사했어요.`, 2800);
  if (audio.enabled) audio.chime();
}

function greetSomeone() {
  if (!live) return;
  if (!live.peers.length) {
    toast('지금은 혼자라 인사할 사람이 없어요.');
    return;
  }
  if (!live.greet()) return;
  S.wave = 1;
  if (audio.enabled) audio.bell(0.86, 0.07);
  toast('조용히 고개 숙여 인사했어요.', 2200);
}

function openVisitors() {
  if (!live) return;
  const others = live.peers;
  const rows = [`<div class="person me"><span>${escapeHtml(live.name)} (나)</span><small>${ROOM_WORDS[S.room]}</small></div>`];
  others.forEach((peer) => {
    const doing = peer.pray > 0.5 || peer.rosary > 0.5
      ? '기도 중'
      : peer.sit > 0.5 ? '앉아 있음' : peer.walking ? '걷는 중' : '머무는 중';
    rows.push(`<div class="person"><span>${escapeHtml(peer.name)}</span><small>${doing}</small></div>`);
  });
  openSheet({
    title: `지금 함께 ${others.length + 1}명`,
    html: `<p class="sheet-lead">말을 걸지 않아도, 같은 자리에 머무는 것만으로 함께 기도하는 셈이에요.</p>${rows.join('')}`,
    actions: [{ label: '닫기', primary: true }],
  });
}

/* ------------------------------- rosary -------------------------------- */

const ROSARY_GUIDE = {
  idle: '성호경을 바치고, 첫 알을 마음에 올려 보세요.',
  bead: '성모송을 바치며 한 알씩 넘겨 보세요.',
  done: '영광송을 바치며 잠시 머물러 보세요.',
};

function openRosary() {
  if (S.rosaryOpen) return;
  if (S.sheetOpen) closeSheet(true);
  if (S.praying) stopPrayer(false);
  // stand facing the Madonna in the grotto (a seated prayer keeps its own seat direction)
  if (!S.sitOn) {
    const statue = { x: 0, z: -9.65 };
    S.facing = Math.atan2(-(statue.x - S.x), -(statue.z - S.z));
  }
  S.path = [];
  S.pending = null;
  S.rosaryOpen = true;
  S.rosaryBeads = 0;
  S.rosaryDone = false;
  S.bowTime = BOW_LEN;
  S.camTilt = 0;
  $('#app').classList.add('is-rosary');
  renderRosary();
  const panel = $('#rosaryPanel');
  panel.hidden = false;
  requestAnimationFrame(() => panel.classList.add('on'));
  audio.chime();
  updateActionBar();
}

function closeRosary(silent = false) {
  if (!S.rosaryOpen) return;
  S.rosaryOpen = false;
  const panel = $('#rosaryPanel');
  panel.classList.remove('on');
  $('#app').classList.remove('is-rosary');
  setTimeout(() => { if (!S.rosaryOpen) panel.hidden = true; }, 320);
  if (!silent && S.rosaryBeads > 0 && !S.rosaryDone) toast('묵주기도를 잠시 접어두었어요. 언제든 다시 이어서 바칠 수 있어요.');
  updateActionBar();
}

/** One bead: the character bows, a golden ring spreads, a soft bead sounds. */
function advanceRosary() {
  if (!S.rosaryOpen) return;
  if (S.rosaryDone) {
    // start another decade
    S.rosaryBeads = 0;
    S.rosaryDone = false;
    renderRosary();
    audio.chime();
    return;
  }
  S.rosaryBeads = Math.min(ROSARY_BEADS, S.rosaryBeads + 1);
  const n = S.rosaryBeads;
  S.bowTime = 0;
  const size = 1.7 + n * 0.09;
  if (world) {
    world.ripple(S.x, S.z, { size, strength: 0.9, life: 1.7 });
    world.beadGlow(S.x, S.z, 1);
  }
  audio.bead(n);
  if (n >= ROSARY_BEADS) completeRosary();
  renderRosary();
}

function completeRosary() {
  S.rosaryDone = true;
  if (world) world.bloom(S.x, S.z);
  audio.rosaryChord();
  savePrayer('묵주기도 한 단');
  updateBadge();
  toast('한 단을 마쳤어요. 그 빛이 마음에 머물기를.', 3200);
}

function buildRosaryBeads() {
  const host = $('#rosaryBeads');
  host.innerHTML = '';
  for (let i = 0; i < ROSARY_BEADS; i += 1) {
    const bead = document.createElement('span');
    bead.className = 'bead';
    host.appendChild(bead);
  }
  renderRosary();
}

function renderRosary() {
  const beads = document.querySelectorAll('#rosaryBeads .bead');
  beads.forEach((bead, i) => {
    bead.classList.toggle('lit', i < S.rosaryBeads);
    bead.classList.toggle('now', !S.rosaryDone && i === S.rosaryBeads);
  });
  $('#rosaryCount').textContent = `${S.rosaryBeads} / ${ROSARY_BEADS}`;
  $('#rosaryGuide').textContent = S.rosaryDone
    ? ROSARY_GUIDE.done
    : S.rosaryBeads === 0 ? ROSARY_GUIDE.idle : ROSARY_GUIDE.bead;
  $('#rosaryNext').textContent = S.rosaryDone
    ? '한 단 더 바치기'
    : S.rosaryBeads === 0 ? '첫 알 바치기' : '한 알 바치기';
  $('#rosaryPanel').classList.toggle('done', S.rosaryDone);
  $('#rosaryHint').hidden = audio.enabled;
}

function openConfession() {
  openSheet({
    title: '고해소',
    body: '고해소는 사제에게 고해성사를 받는 곳이에요. 여기에서는 실제 성사를 받기 전에 양심을 돌아보며 준비할 수 있어요.',
    actions: [
      { label: '양심 성찰', primary: true, onClick: () => openSheet({
        title: '양심 성찰',
        body: '최근에 사랑과 배려를 실천했던 순간을 떠올려 보세요.\n말이나 행동으로 누군가에게 상처를 주었나요?\n용서를 청하거나 바로잡을 수 있는 일이 무엇인지 조용히 생각해 보세요.\n\n성찰의 내용은 어디에도 저장되지 않습니다.\n실제 고해성사는 성당에서 사제에게 받으실 수 있어요.',
        actions: [{ label: '마음에 담기', primary: true }],
      }) },
      { label: '닫기' },
    ],
  });
}

/* ---------------------------- 성수대 · 성호 긋기 ---------------------------- */

const BLESS_LEN = 6.7;   // 성수에 손을 담그고 성호를 긋는 데 걸리는 시간(초)

function requestHolyWater(station) {
  if (S.room !== 1 || S.transitioning) return;
  const target = station || stationById('holy-water');
  if (!target) return;
  if (S.blessing) { endBlessing(false); return; }
  if (S.pending && S.pending.type === 'holywater') { stopAutoWalk('성수대 쪽으로 가던 길을 멈췄어요.'); return; }
  if (S.praying) stopPrayer(false);
  closeRosary(true);
  if (S.sitOn || S.sit > 0.2) standUp();
  if (dist(S.x, S.z, target.x, target.z) < 1.5) { beginBlessing(); return; }
  S.pending = { type: 'holywater', station: target };
  if (!walkTo(target)) {
    S.pending = null;
    toast('성수대 앞으로 걸어갈 수 없어요.');
  }
}

function beginBlessing() {
  S.pending = null;
  S.path = [];
  if (S.mediStation) closeMeditation();
  const font = (world.rooms[1] && world.rooms[1].holyWater) || { x: 3.7, z: 12.2 };
  S.blessing = true;
  S.blessClock = 0;
  S.bless = 0;
  S.dip = 0;
  S.dipped = false;
  S.facing = Math.atan2(-(font.x - S.x), -(font.z - S.z));
  // 성수대 쪽을 켜다가, 성호를 그을 때는 성전을 바라보도록 돌아선다(updateRitual).
  S.camYaw = S.facing + 0.55;
  S.camTilt = 0;
  S.turned = false;
  audio.chime();
  updateActionBar();
}

function endBlessing(save = true) {
  if (!S.blessing) return;
  S.blessing = false;
  S.blessClock = 0;
  S.dip = 0;
  S.bless = 0;
  S.dipped = false;
  updateActionBar();
  if (save) {
    savePrayer('성수 찍고 성호경');
    updateBadge();
    audio.bell(1.2, 0.09);
    toast('성호를 그었어요. 오늘 걸음에 주님의 도우심이 있기를.', 3200);
  }
}

function updateRitual(dt) {
  if (S.blessing) {
    S.blessClock += dt;
    const t = S.blessClock;
    const dipIn = ease(clamp(t / 0.62, 0, 1));
    const dipOut = t < 1.05 ? 0 : ease(clamp((t - 1.05) / 0.5, 0, 1));
    S.dip = clamp(dipIn - dipOut, 0, 1);
    if (!S.dipped && t >= 0.58) {
      S.dipped = true;
      const font = (world.rooms[1] && world.rooms[1].holyWater) || { x: S.x, z: S.z };
      audio.water();
      world.waterDip(font.x, font.z);
      const forward = { x: -Math.sin(S.facing), z: -Math.cos(S.facing) };
      world.waterDrops(S.x + forward.x * 0.26, 0.84, S.z + forward.z * 0.26, { count: 8, spread: 0.12, up: 0.28 });
    }
    S.bless = clamp((t - 1.62) / 5.0, 0, 1);
    // 손을 물에서 덜 때 몸을 돌려 성전을 보고 성호를 긋는다.
    if (!S.turned && t >= 1.12) {
      S.turned = true;
      const font = (world.rooms[1] && world.rooms[1].holyWater) || { x: S.x, z: S.z };
      S.facing = Math.atan2(-(S.x - font.x), -(S.z - font.z));
    }
    S.blessCam += ((t > 0.1 ? 1 : 0) - S.blessCam) * Math.min(1, dt * 2.6);
    if (t >= BLESS_LEN) endBlessing(true);
  } else {
    S.dip = Math.max(0, S.dip - dt * 4);
    if (S.bless) S.bless = 0;
    S.blessCam += (0 - S.blessCam) * Math.min(1, dt * 2.6);
  }
}

/* ---------------------------- 십자가의 길 묵상 ---------------------------- */

const MEDI_NEAR = 1.8;

function wayStationNear(limit = MEDI_NEAR) {
  let best = null;
  let bestDistance = limit;
  for (const station of roomData().stations) {
    if (station.kind !== 'way') continue;
    const d = dist(S.x, S.z, station.x, station.z);
    if (d < bestDistance) { best = station; bestDistance = d; }
  }
  return best;
}

function requestWay(station) {
  if (!station) return;
  if (S.pending && S.pending.type === 'way' && S.pending.station.id === station.id) {
    stopAutoWalk('묵상하러 가던 길을 멈췄어요.');
    return;
  }
  if (dist(S.x, S.z, station.x, station.z) < 1.9) { openMeditation(station); return; }
  S.pending = { type: 'way', station };
  if (!walkTo(station)) { S.pending = null; toast('그 액자 앞으로 걸어갈 수 없어요.'); }
}

function openMeditation(station) {
  if (!station) return;
  if (S.mediStation && S.mediStation.id === station.id) return;
  S.pending = null;
  S.path = [];
  if (S.sheetOpen) closeSheet(true);
  if (S.praying) stopPrayer(false);
  closeRosary(true);
  if (S.sitOn) standUp();
  S.mediStation = station;
  S.mediTarget = 1;
  S.mediLock = performance.now() + 1200;
  S.facing = Math.atan2(-(station.frameX - S.x), -(station.frameZ - S.z));
  // 통로가 좁아서, 카메라는 성전 안쪽(제대 쪽)으로 비켜 서서 액자와 함께 바라본다.
  S.camYaw = S.facing + (station.frameX > 0 ? 0.4 : -0.4);
  S.camTilt = 0.02;
  $('#mediTitle').textContent = `제${station.num}처 · ${station.title}`;
  $('#mediText').textContent = station.text || '';
  const card = $('#mediCard');
  card.hidden = false;
  requestAnimationFrame(() => card.classList.add('on'));
  $('#app').classList.add('is-medi');
  if (audio.enabled) audio.bell(1.05, 0.07);
}

function closeMeditation(instant = false) {
  if (S.mediStation) S.mediHidden[S.mediStation.id] = true;
  S.mediStation = null;
  S.mediTarget = 0;
  const card = $('#mediCard');
  card.classList.remove('on');
  $('#app').classList.remove('is-medi');
  if (instant) card.hidden = true;
  else setTimeout(() => { if (!S.mediTarget) card.hidden = true; }, 460);
}

function updateMeditation(dt) {
  S.medi += (S.mediTarget - S.medi) * Math.min(1, dt * 3);
  const near = wayStationNear();
  if (S.mediStation) {
    if (dist(S.x, S.z, S.mediStation.x, S.mediStation.z) > 2.5) closeMeditation();
  } else if (near && !S.mediHidden[near.id] && !S.sheetOpen && !S.praying && !S.rosaryOpen
    && !S.blessing && !S.transitioning && !S.doorPhase && !S.pending && S.sit < 0.6
    && performance.now() > S.mediLock) {
    // 옆 통로를 걷다 액자 곁에 다가가면 글이 조용히 떠오른다.
    openMeditation(near);
  }
  if (!near && Object.keys(S.mediHidden).length) S.mediHidden = {};
}

function triggerStation(station) {
  if (!station) return;
  if (S.sheetOpen) return;
  if (station.kind === 'doorway') { requestEnterChapel(station); return; }
  if (station.kind === 'gate') { beginGateWalk(); return; }
  if (station.kind === 'door') {
    // 성전 안에서는 문이 먼저 열리고 문밖으로 걸어 나간다.
    if (S.room === 1) { beginExitSequence(); return; }
    if (S.room === 2) { beginGardenExit(); return; }
    return;
  }
  if (station.kind === 'seatpray') {
    startPrayer('앉아서 기도');
    return;
  }
  if (station.kind === 'seat') {
    if (dist(S.x, S.z, station.seat.x, station.seat.z) < 1.4) sitAt(station.seat);
    else {
      S.pending = { type: 'seat', seat: station.seat };
      if (!walkTo(seatApproach(station.seat))) S.pending = null;
    }
    return;
  }
  if (station.kind === 'prayer') {
    if (dist(S.x, S.z, station.x, station.z) < 2.6) {
      S.facing = Math.atan2(-(station.x - S.x), -(station.z - S.z));
      startPrayer(station.prayer || '조용한 기도');
    } else {
      S.pending = { type: 'pray', station };
      if (!walkTo(station)) S.pending = null;
    }
    return;
  }
  if (station.kind === 'candle') requestCandle();
  if (station.kind === 'rosary') requestRosary();
  if (station.kind === 'confession') openConfession();
  if (station.kind === 'holywater') requestHolyWater(station);
  if (station.kind === 'way') requestWay(station);
}

function finishPending() {
  const pending = S.pending;
  if (!pending) return;
  S.pending = null;
  if (pending.journey) { runJourneyStep(pending.step); return; }
  if (pending.type === 'door') { beginDoorSequence(); return; }
  if (pending.type === 'exit') { openAndWalkOut(); return; }
  if (pending.type === 'gate') { startCross({ x: GARDEN_FOOT_WORLD_X, z: 9.2 }, 1.6); return; }
  if (pending.type === 'gate-out') { startCross({ x: YARD_GATE_WORLD_X, z: 9.2 }, 1.55); return; }
  if (pending.type === 'seat') { sitAt(pending.seat); return; }
  if (pending.type === 'pray') {
    const station = pending.station;
    S.facing = Math.atan2(-(station.x - S.x), -(station.z - S.z));
    startPrayer(station.prayer || '조용한 기도');
    return;
  }
  if (pending.type === 'candle') openCandleSheet();
  if (pending.type === 'rosary') openRosary();
  if (pending.type === 'holywater') beginBlessing();
  if (pending.type === 'way') openMeditation(pending.station);
}

/* ------------------------------ 성당 문 열기 ------------------------------ */

/** 마당 정문 가까이서 '성당 문 열기'를 눌렀을 때 — 문 앞으로 걸어가 문을 연다. */
function requestEnterChapel(station) {
  if (S.transitioning || S.doorPhase) return;
  if (S.pending && S.pending.type === 'door') { stopAutoWalk('문으로 가던 길을 멈췄어요.'); return; }
  if (S.praying) stopPrayer(false);
  closeRosary(true);
  closeSheet(true);
  if (S.sitOn || S.sit > 0.2) standUp();
  if (dist(S.x, S.z, DOOR_APPROACH.x, DOOR_APPROACH.z) > 0.6) {
    S.pending = { type: 'door', station };
    if (!walkTo(DOOR_APPROACH)) {
      S.pending = null;
      toast('문 앞으로 걸어갈 수 없어요.');
    }
    return;
  }
  beginDoorSequence();
}

/**
 * 양쪽 문이 묵직하게 열리고(들어올 때는 성전 안쪽으로), 열리는 만큼 문 너머 성전 안이 넓게 보인다.
 * 그다음 문턱을 넘어 중앙 통로로 몇 걸음 들어간다 — 화면이 가라앉지 않고 카메라도
 * 문틈을 따라 함께 들어온다.
 */
function beginDoorSequence() {
  if (S.doorPhase || S.cross) return;
  S.pending = null;
  S.path = [];
  S.journeyStepWalk = false;
  S.doorPhase = 'open';
  S.doorClock = 0;
  S.facing = 0;
  S.camYaw = 0;
  S.camTilt = 0;
  world.setDoor('chapel', 1, 'in');
  audio.door(true);
  updateActionBar();
}

function cancelDoorSequence() {
  if (!S.doorPhase) return;
  S.doorPhase = '';
  S.doorClock = 0;
  world.setDoor('chapel', 0);
  updateActionBar();
}

/** 성당 안으로 문턱을 넘어 몇 걸음 들어간 뒤 — 등 뒤에서 문이 닫힌다. */
function arriveInside() {
  S.doorPhase = '';
  S.cross = null;
  S.camYaw = 0;
  seedFrontPew();
  setTimeout(() => {
    if (S.room !== 1) return;
    world.setDoor('chapel', 0);
    audio.door(false);
  }, 2400);
  // 촛대·장의자까지 이어서 걸어가던 길이 있으면 그대로 잇는다.
  if (S.journey) setTimeout(() => stepJourney(), 340);
  updateActionBar();
}

/** 성전 안에서 문을 열고 밖으로 걸어 나간다. */
function beginExitSequence() {
  if (S.doorPhase || S.cross || S.exitPhase) return;
  if (S.praying) stopPrayer(false);
  closeRosary(true);
  closeSheet(true);
  if (S.sitOn || S.sit > 0.2) standUp();
  if (dist(S.x, S.z, CHAPEL_DOORSPOT.x, CHAPEL_DOORSPOT.z) > 0.9) {
    S.exitPhase = 'approach';
    S.pending = { type: 'exit' };
    if (!walkTo(CHAPEL_DOORSPOT)) { S.exitPhase = ''; S.pending = null; openAndWalkOut(); }
    return;
  }
  openAndWalkOut();
}

/** 문짝이 먼저 열리고, 문밖으로 걸어 나간다. */
function openAndWalkOut() {
  if (S.doorPhase) return;
  S.pending = null;
  S.path = [];
  S.exitPhase = 'open';
  S.doorClock = 0;
  S.facing = Math.PI;
  S.camYaw = Math.PI;
  S.camTilt = 0;
  world.setDoor('chapel', 1, 'out');
  audio.door(true);
  updateActionBar();
}

/** 문 밖으로 나선 뒤 — 마당에 서서 성모동산 쪽으로 걸어 방향을 틀어 둔다. */
function arriveOutside() {
  S.exitPhase = '';
  S.cross = null;
  updateActionBar();
  // 성전 안으로 들어갔을 때처럼, 문 밖으로 다 나온 뒤에는 등 뒤에서 문이 닫힌다.
  setTimeout(() => {
    if (S.room !== 0) return;
    world.setDoor('chapel', 0);
    audio.door(false);
  }, 2400);
  if (S.journey) { setTimeout(() => stepJourney(), 300); return; }
  if (S.room !== 0) return;
  const spot = { x: 1.6, z: 1.0 };
  S.pending = { type: 'exitwalk' };
  if (!walkTo(spot)) S.pending = null;
}

/* --------------------- 문턱을 넘는 짧은 구간 (세계 좌표) --------------------- */

/** 문·계단을 지나는 동안은 방 경계 대신 두 공간에 걸친 직선을 따라 걸어간다. */
function startCross(target, speed = 1.5, done = null) {
  S.pending = null;
  S.path = [];
  S.doorPhase = '';
  S.exitPhase = '';
  S.cross = { target, speed, done, clock: 0 };
}

function finishCross() {
  const cross = S.cross;
  S.cross = null;
  updateActionBar();
  if (cross && cross.done) { cross.done(); return; }
  if (S.journey) setTimeout(() => stepJourney(), 300);
}

/** 마당 쪽 동산 문 앞으로 걸어가 계단을 내려간다. */
function beginGateWalk() {
  if (S.cross || S.transitioning) return;
  if (S.praying) stopPrayer(false);
  closeRosary(true);
  closeSheet(true);
  if (S.sitOn || S.sit > 0.2) standUp();
  if (dist(S.x, S.z, GATE_APPROACH.x, GATE_APPROACH.z) > 0.7) {
    S.pending = { type: 'gate' };
    if (!walkTo(GATE_APPROACH)) { S.pending = null; toast('동산 문 앞으로 걸어갈 수 없어요.'); }
    return;
  }
  startCross({ x: GARDEN_FOOT_WORLD_X, z: 9.2 }, 1.6);
}

/** 성모동산에서 계단을 올라 마당으로 나온다. */
function beginGardenExit() {
  if (S.cross || S.transitioning) return;
  if (S.praying) stopPrayer(false);
  closeRosary(true);
  closeSheet(true);
  if (S.sitOn || S.sit > 0.2) standUp();
  if (dist(S.x, S.z, GARDEN_DOORSPOT.x, GARDEN_DOORSPOT.z) > 0.9) {
    S.pending = { type: 'gate-out' };
    if (!walkTo(GARDEN_DOORSPOT)) { S.pending = null; startCross({ x: YARD_GATE_WORLD_X, z: 9.2 }, 1.55); }
    return;
  }
  startCross({ x: YARD_GATE_WORLD_X, z: 9.2 }, 1.55);
}

function seedFrontPew() {
  if (S.room !== 1) return;
  const room = roomData();
  if (room.stations.some((station) => station.id === 'front-pew')) return;
  let best = null;
  let bestDistance = Infinity;
  for (const seat of room.seats) {
    const d = dist(S.x, S.z, seat.x, seat.z);
    if (d < bestDistance) { bestDistance = d; best = seat; }
  }
  if (!best) return;
  room.stations.push({
    id: 'front-pew', label: '앞쪽 장의자에 앉기', kind: 'seat', x: best.x, z: best.z, radius: 5.5, seat: best, icon: '🪑',
  });
  toast('앞쪽 장의자에 앉아 기도해 보세요.', 3400);
}

/* ---------------------------------- rooms --------------------------------- */

function entryPoint(index) {
  const from = S.room;
  if (index === 0) {
    if (from === 1) return { x: 0, z: -4.6, facing: Math.PI };
    if (from === 2) return { x: 10.4, z: 9.0, facing: 1.4 };
    return { x: 0, z: 12.6, facing: 0 };
  }
  if (index === 1) return { x: 0, z: 9.6, facing: 0 };
  return { x: 0, z: 11.4, facing: 0 };
}

function enterRoom(index, point, done) {
  if (S.transitioning) return;
  if (index === S.room) { if (done) done(); return; }
  S.transitioning = true;
  closeSheet(true);
  closeRosary(true);
  if (S.mediStation) closeMeditation(true);
  if (S.praying) stopPrayer(false);
  S.sitOn = false;
  S.sit = 0;
  S.sitTarget = 0;
  S.seat = null;
  updateActionBar();
  const spawn = point || entryPoint(index);
  $('#fade').classList.add('on');
  setTimeout(() => {
    S.room = index;
    world.setRoom(index);
    // 문 상태도 함께 맞춘다. 성당 안으로 들어올 때는 문이 열린 채 시작한다.
    S.doorPhase = '';
    S.doorClock = 0;
    S.doorCam = 0;
    S.exitPhase = '';
    S.cross = null;
    S.doorLift = 0;
    S.exitOpening = false;
    world.setDoor('chapel', 0);
    if (live) live.setRoom(index);
    S.x = spawn.x;
    S.z = spawn.z;
    S.facing = spawn.facing;
    S.camYaw = spawn.facing;
    S.camTilt = 0;
    S.path = [];
    S.pending = null;
    S.reach = 0;
    S.reachTarget = 0;
    S.doorCooldown = 0.9;
    S.nearStation = null;
    world.snapCamera(S.x, S.z, S.facing);
    updateSpaceLabel();
    // 공간이 바뀐다 — 발걸음 소리의 결이 달라진다(빗소리·바람 베드는 제거됨).
    audio.setSpace(index);
    audio.bell(index === 1 ? 1 : 0.82, 0.12);
    // 지난 방문에 켜 둔 초가 아직 타오르고 있으면 조용히 알려 준다.
    if (index === 1 && !candleGreeted) {
      pruneCandles();
      if (myCandles.length) {
        candleGreeted = true;
        setTimeout(() => {
          if (S.room === 1) toast(`지난번에 밝힌 초가 아직 타오르고 있어요 — ${candleRemain(myCandles[0])}.`, 3600);
        }, 1500);
      }
    }
    setTimeout(() => {
      $('#fade').classList.remove('on');
      S.transitioning = false;
      updateActionBar();
      if (done) done();
      // 공간을 넘어가던 중이면, 여기서부터 다시 목적지까지 걸어간다.
      if (S.journey) setTimeout(() => stepJourney(), 420);
    }, 240);
  }, 330);
}

function updateSpaceLabel() {
  const room = world.rooms[S.room];
  $('#spaceIcon').textContent = room.icon;
  $('#spaceName').textContent = room.name;
}

/* ---------------------------------- sheets -------------------------------- */

function openSheet({ title, body, html, actions = [] }) {
  const backdrop = $('#sheetBackdrop');
  $('#sheetTitle').textContent = title || '';
  const bodyEl = $('#sheetBody');
  bodyEl.innerHTML = '';
  if (html) bodyEl.innerHTML = html;
  else bodyEl.textContent = body || '';
  const actionEl = $('#sheetActions');
  actionEl.innerHTML = '';
  const list = actions.length ? actions : [{ label: '닫기' }];
  list.forEach((action) => {
    const button = document.createElement('button');
    button.textContent = action.label;
    button.className = action.primary ? 'primary' : 'ghost';
    button.addEventListener('click', () => {
      closeSheet();
      if (action.onClick) setTimeout(() => action.onClick(), 60);
    });
    actionEl.appendChild(button);
  });
  backdrop.hidden = false;
  S.sheetOpen = true;
  requestAnimationFrame(() => backdrop.classList.add('on'));
}

function closeSheet(instant = false) {
  const backdrop = $('#sheetBackdrop');
  if (!S.sheetOpen && backdrop.hidden) return;
  S.sheetOpen = false;
  backdrop.classList.remove('on');
  if (instant) {
    backdrop.hidden = true;
  } else {
    setTimeout(() => { if (!S.sheetOpen) backdrop.hidden = true; }, 260);
  }
}

function openSpaceMenu() {
  const items = world.rooms.map((room, index) => `
    <button class="space-item ${index === S.room ? 'current' : ''}" data-room="${index}">
      <span class="space-ico">${room.icon}</span>
      <span class="space-txt"><strong>${room.name}</strong><small>${['마당과 입구 정원', '제대와 스테인드글라스', '성모님의 동굴'][index]}</small></span>
      ${index === S.room ? '<span class="now">지금</span>' : ''}
    </button>`).join('');
  openSheet({
    title: '어디로 걸어갈까요',
    html: `<div class="space-list">${items}</div><small class="sheet-foot"><a href="privacy.html" target="_blank" rel="noopener">개인정보처리방침</a></small>`,
    actions: [{ label: '닫기' }],
  });
  document.querySelectorAll('.space-item').forEach((button) => {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.room);
      closeSheet();
      // 공간 메뉴로 곧바로 옮겨갈 때는 가던 걸음과 목적을 함께 접는다.
      S.journey = null;
      S.pending = null;
      S.path = [];
      setTimeout(() => enterRoom(index), 80);
    });
  });
}

function openRecords() {
  const entries = prayers.slice(0, 15);
  const html = entries.length
    ? entries.map((entry) => `<div class="record"><span>${entry.date || ''}</span><span>${entry.label || ''}</span></div>`).join('')
    : '<div class="empty">아직 남긴 기도가 없어요.<br>제대 앞에서, 또는 의자에 앉아 기도해 보세요.</div>';
  openSheet({
    title: `기도 기록 · ${prayers.length}`,
    html,
    actions: [{ label: '닫기', primary: true }],
  });
}

function updateBadge() {
  $('#recordBadge').textContent = String(prayers.length);
}

/* ------------------------------- action bar ------------------------------- */

function applySoundButton(on) {
  const button = $('#soundBtn');
  button.setAttribute('aria-pressed', on ? 'true' : 'false');
  button.textContent = on ? '🔈' : '🔇';
  button.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
}

function updateActionBar() {
  const bar = $('#actionBar');
  const pray = bar.querySelector('[data-action="pray"]');
  const sit = bar.querySelector('[data-action="sit"]');
  const candle = bar.querySelector('[data-action="candle"]');
  const rosary = bar.querySelector('[data-action="rosary"]');
  // 지금 자동으로 걸어가고 있는 행동의 버튼은 '멈추기'로 바뀐다.
  const going = autoWalkType();
  pray.classList.toggle('active', S.praying || going === 'pray');
  pray.classList.toggle('going', going === 'pray');
  pray.querySelector('.lbl').textContent = S.praying ? '기도 마치기' : going === 'pray' ? '멈추기' : '기도';
  pray.disabled = S.transitioning;
  sit.querySelector('.lbl').textContent = S.sitOn ? '일어나기' : going === 'seat' ? '멈추기' : '앉기';
  sit.classList.toggle('active', S.sitOn || going === 'seat');
  sit.classList.toggle('going', going === 'seat');
  sit.disabled = S.transitioning;
  candle.disabled = S.transitioning;
  rosary.disabled = S.transitioning;
  candle.classList.toggle('active', S.room === 1 || going === 'candle');
  candle.classList.toggle('going', going === 'candle');
  candle.querySelector('.lbl').textContent = going === 'candle' ? '멈추기' : '초 봉헌';
  rosary.classList.toggle('active', S.rosaryOpen || S.room === 2 || going === 'rosary');
  rosary.classList.toggle('going', going === 'rosary');
  rosary.querySelector('.lbl').textContent = S.rosaryOpen ? '묵주 마치기' : going === 'rosary' ? '멈추기' : '묵주기도';
}

/* -------------------------------- joystick -------------------------------- */

function setupJoystick() {
  const pad = $('#joystick');
  const knob = $('#stick');
  let active = null;
  const radius = 34;
  const reset = () => {
    stick.x = 0; stick.y = 0; stick.mag = 0;
    knob.style.transform = 'translate(0px, 0px)';
    active = null;
  };
  const move = (event) => {
    if (active === null || event.pointerId !== active) return;
    const rect = pad.getBoundingClientRect();
    let dx = event.clientX - (rect.left + rect.width / 2);
    let dy = event.clientY - (rect.top + rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > radius) { dx = (dx / len) * radius; dy = (dy / len) * radius; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    stick.x = dx / radius;
    stick.y = dy / radius;
    stick.mag = Math.min(1, len / radius);
    if (stick.mag > 0.15) S.lastDrag = performance.now();
  };
  pad.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    active = event.pointerId;
    pad.setPointerCapture(event.pointerId);
    move(event);
  });
  pad.addEventListener('pointermove', move);
  pad.addEventListener('pointerup', reset);
  pad.addEventListener('pointercancel', reset);
  pad.addEventListener('lostpointercapture', reset);
}

/* ------------------------------- canvas drag ------------------------------ */

function setupCanvas() {
  const canvas = $('#scene');
  let gesture = null;
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: S.camYaw, tilt: S.camTilt, dragged: false };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (Math.abs(dx) > 7 || Math.abs(dy) > 7) gesture.dragged = true;
    if (gesture.dragged) {
      S.camYaw = gesture.yaw - dx * 0.0065;
      // drag down to raise the eyes toward the pediment window, up to look down
      S.camTilt = clamp(gesture.tilt + dy * 0.0038, -0.18, 0.8);
      S.lastDrag = performance.now();
    }
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const wasDrag = gesture.dragged;
    gesture = null;
    if (wasDrag) return;
    if (S.transitioning || S.praying || S.sheetOpen || S.rosaryOpen) return;
    if (S.blessing) { endBlessing(false); }
    if (S.sitOn) standUp();
    // 성수대·십자가의 길 액자를 직접 눌렀으면 그곳으로 안내한다.
    const tapped = world.pickStation(event.clientX, event.clientY);
    if (tapped) {
      const station = stationById(tapped);
      if (station) { triggerStation(station); return; }
    }
    const point = world.screenToGround(event.clientX, event.clientY);
    if (!point) return;
    S.pending = null;
    S.journey = null;
    if (!walkTo(point)) return;
    if (S.firstMove) { S.firstMove = false; }
  });
  canvas.addEventListener('pointercancel', () => { gesture = null; });
}

/* --------------------------------- keyboard ------------------------------- */

function setupKeyboard() {
  const keys = new Set();
  const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { closeSheet(); closeRosary(); return; }
    if (S.rosaryOpen && (event.code === 'Space' || event.code === 'Enter' || event.code === 'NumpadEnter')) {
      event.preventDefault();
      advanceRosary();
      return;
    }
    const dir = map[event.code];
    if (!dir) return;
    event.preventDefault();
    keys.add(dir);
    const x = Number(keys.has('right')) - Number(keys.has('left'));
    const y = Number(keys.has('down')) - Number(keys.has('up'));
    stick.x = x * 0.8;
    stick.y = y * 0.8;
    stick.mag = Math.hypot(stick.x, stick.y);
    S.path = [];
    S.lastDrag = performance.now();
  });
  window.addEventListener('keyup', (event) => {
    const dir = map[event.code];
    if (!dir) return;
    keys.delete(dir);
    if (!keys.size) { stick.x = 0; stick.y = 0; stick.mag = 0; }
  });
}

/* --------------------------------- update --------------------------------- */

let last = performance.now();

function update(dt) {
  S.doorCooldown = Math.max(0, S.doorCooldown - dt);
  const beforeX = S.x;
  const beforeZ = S.z;
  let moved = false;

  const canMove = !S.praying && !S.sheetOpen && !S.rosaryOpen && !S.transitioning && !S.blessing && S.sit < 0.15;

  // 문을 열고 들어가는 짧은 연출은 조이스틱을 잡으면 바로 물러난다.
  if (S.doorPhase && stick.mag > 0.12) cancelDoorSequence();
  if (S.cross && stick.mag > 0.12) { S.cross = null; updateActionBar(); }
  if (S.exitPhase && stick.mag > 0.12) { S.exitPhase = ''; }
  // 성호를 긋다가도 조이스틱을 잡으면 조용히 멈춘다.
  if (S.blessing && stick.mag > 0.12) endBlessing(false);

  // Safety net: never let the character stay wedged inside a bench or pew box.
  if (S.sitOn === false && S.sit < 0.05 && !S.transitioning && !S.doorPhase && !S.cross && !walkable(S.x, S.z)) {
    const spot = clearSpot(S.x, S.z);
    if (spot) { S.x = spot.x; S.z = spot.z; }
  }

  if (canMove && stick.mag > 0.12) {
    S.path = [];
    S.pending = null;
    S.journey = null;
    const forward = -stick.y;
    const side = stick.x;
    const fx = -Math.sin(S.camYaw);
    const fz = -Math.cos(S.camYaw);
    const rx = Math.cos(S.camYaw);
    const rz = -Math.sin(S.camYaw);
    let dx = fx * forward + rx * side;
    let dz = fz * forward + rz * side;
    const len = Math.hypot(dx, dz);
    if (len > 0.001) {
      dx /= len;
      dz /= len;
      const speed = 2.3 * clamp(stick.mag, 0.3, 1);
      tryMove(dx * speed * dt, dz * speed * dt);
      S.facing = Math.atan2(-dx, -dz);
      moved = true;
    }
  } else if (canMove && S.path.length && !S.cross) {
    const point = S.path[0];
    let dx = point.x - S.x;
    let dz = point.z - S.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.15) {
      S.path.shift();
      S.wpBest = Infinity;
      S.wpTimer = 0;
    } else {
      dx /= length;
      dz /= length;
      const got = steerStep(dx, dz, 1.95 * dt);
      if (got) {
        S.facing = Math.atan2(-got.x, -got.z);
        moved = true;
      }
      // 다음 지점에 다가서고 있는지 — 제자리에서 맴돌면 다시 계획한다.
      const left = Math.hypot(point.x - S.x, point.z - S.z);
      if (left < S.wpBest - 0.025) {
        S.wpBest = left;
        S.wpTimer = 0;
      } else {
        S.wpTimer += dt;
      }
    }
  }

  // 성당 문을 열고 문턱을 넘는 연출 — 이 짧은 동안은 이 동선을 따른다.
  if (S.doorPhase) {
    if (S.doorPhase === 'open') {
      S.doorClock += dt;
      // 문짝이 충분히 열려 성전 안이 보이면 그때 걸음을 뗀다.
      if (S.doorClock > 1.05) {
        S.doorPhase = 'walk';
        S.doorClock = 0;
        S.cross = { target: { x: 0, z: CHAPEL_IN_WORLD_Z }, speed: 1.62, done: arriveInside, clock: 0 };
      }
    }
  } else if (S.exitPhase) {
    S.doorClock += dt;
    if (S.exitPhase === 'approach') {
      S.exitPhase = '';
    } else if (S.exitPhase === 'open') {
      // 문이 열리는 것을 보고 나서 걸어 나간다.
      if (S.doorClock > 0.95) {
        S.exitPhase = 'walk';
        S.doorClock = 0;
        startCross({ x: 0, z: YARD_OUT_WORLD_Z }, 1.5, arriveOutside);
      }
    }
  }

  // 문턱·계단을 넘는 짧은 구간 — 두 공간에 걸친 직선을 따라 걸어간다.
  if (S.cross) {
    const local = world.toLocal(S.room, S.cross.target.x, S.cross.target.z);
    const dx = local.x - S.x;
    const dz = local.z - S.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.06) {
      finishCross();
    } else {
      const step = Math.min(length, S.cross.speed * dt);
      const nx = dx / length;
      const nz = dz / length;
      S.x += nx * step;
      S.z += nz * step;
      S.facing = Math.atan2(-nx, -nz);
      moved = true;
      S.stepTimer += dt;
      if (S.stepTimer > 0.52) { S.stepTimer = 0; audio.step(S.room); }
    }
  }

  // 문턱·계단 자리를 지나면 공간이 바뀐다 — 화면을 가라앉히지 않고 그대로 잇는다.
  if (!S.transitioning) {
    const next = zoneTarget();
    if (next >= 0 && next !== S.room) switchRoomTo(next);
  }


  if (moved) {
    S.stepTimer += dt;
    if (S.stepTimer > 0.52) { S.stepTimer = 0; audio.step(S.room); }
  } else {
    S.stepTimer = 0.4;
  }

  // sitting / standing glide
  if (S.sitOn || S.sit > 0.001) {
    S.sit += (S.sitTarget - S.sit) * Math.min(1, dt * 4.2);
    const e = ease(clamp(S.sit, 0, 1));
    S.x = S.seatFrom.x + (S.seatTo.x - S.seatFrom.x) * e;
    S.z = S.seatFrom.z + (S.seatTo.z - S.seatFrom.z) * e;
    let turn = S.seatFacing - S.facing;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    S.facing += turn * Math.min(1, dt * 6);
    if (!S.sitOn && S.sit < 0.02) S.sit = 0;
  }
  S.pray += (S.prayTarget - S.pray) * Math.min(1, dt * 3.2);
  S.reach += (S.reachTarget - S.reach) * Math.min(1, dt * 3.6);
  S.camPray += ((S.praying ? 1 : 0) - S.camPray) * Math.min(1, dt * 1.9);
  // rosary: hands fold and stay folded, the head bows once per bead
  S.rosaryHold += ((S.rosaryOpen ? 1 : 0) - S.rosaryHold) * Math.min(1, dt * 3.4);
  S.bowTime = Math.min(BOW_LEN + 1, S.bowTime + dt);
  S.rosaryCam += ((S.rosaryOpen ? ROSARY_CAM : 0) - S.rosaryCam) * Math.min(1, dt * 2.2);
  S.wave = Math.max(0, S.wave - dt * 0.7);
  const bow = bowCurve(S.bowTime);
  S.bow = bow;

  // 문을 여닫는 동안만 카메라가 물러서서 문 너머를 넓게 담고, 걸음을 떼면 따라온다.
  const wantDoorCam = (S.doorPhase === 'open' || S.exitPhase === 'open') ? 1 : 0;
  S.doorCam += (wantDoorCam - S.doorCam) * Math.min(1, dt * (wantDoorCam ? 2.8 : 1.4));
  // 문턱 가까이에서는 카메라도 문틈을 따라 함께 지나가게 한다.
  const wpos = world.toWorld(S.room, S.x, S.z);
  // 성당 문턱뿐 아니라 성모동산 계단 어귀에서도 카메라가 가까이 붙어 함께 넘어간다
  // — 6.4m 뒤에 늘어지면 마당 턱·옹벽이 캐릭터 아랫몰을 가렸다.
  const nearGate = Math.abs(wpos.x - GATE_WORLD_X) < 3.0 && Math.abs(wpos.z - 9.2) < 3.0;
  const wantPass = (Math.abs(wpos.z - DOOR_WORLD_Z) < 3.2 || nearGate) ? 1 : 0;
  S.passCam += (wantPass - S.passCam) * Math.min(1, dt * (wantPass ? 3.4 : 1.6));

  // camera gently settles behind the walking direction
  if (moved && performance.now() - S.lastDrag > 2400) {
    let delta = S.facing - S.camYaw;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    S.camYaw += delta * Math.min(1, dt * 0.9);
  }

  // 앉으러 가는 길: 장의자 끝에 거의 다 왔으면 남은 몇 걸음을 기다리지 않고
  // 곧바로 그 자리에서 좌석으로 미끄러져 앉는다(장의자에 막혀 서 있는 일 방지).
  if (S.pending && S.pending.type === 'seat' && canMove) {
    const seat = S.pending.seat;
    if (seat && dist(S.x, S.z, seat.x, seat.z) < 1.05) {
      S.path = [];
      sitAt(seat);
    }
  }

  // 자동으로 걸어가는 중에 다음 지점에 다가서지 못하면(장애물에 걸려 맴돌면)
  // 먼저 그 자리에서 같은 목적지로 다시 계획해 보고, 그래도 안 되면 가까운
  // 목적지(촛대·장의자·동산)는 그 자리에서 마무리하고, 아니면 멈춘다.
  if (canMove && S.pending && S.path.length) {
    if (S.wpTimer > 0.75) {
      const stuck = S.pending;
      S.wpTimer = 0;
      S.wpBest = Infinity;
      const goal = S.pathGoal;
      if (goal && S.pathTries < 2) {
        S.pathTries += 1;
        const tries = S.pathTries;
        S.steerSide = -S.steerSide;
        if (walkTo(goal)) {
          S.pending = stuck;
          S.pathTries = tries;     // walkTo가 횟수를 되돌리지 않게 (무한 재계획 방지)
        }
      }
      if (!S.path.length) {
        if (stuck.type === 'seat' && stuck.seat) { sitAt(stuck.seat); }
        else if (!finishFromHere(stuck)) {
          S.pending = null;
          S.path = [];
          S.journey = null;
          S.pathGoal = null;
          updateActionBar();
          toast('앞이 막혀 여기서 멈췄어요.', 2000);
        }
      }
    }
  } else {
    S.wpTimer = 0;
  }

  // pending interaction when the route is finished
  if (!S.path.length) S.pathGoal = null;
  if (!S.path.length && S.pending && canMove) finishPending();

  // 성수 손 담그기·성호 긋기, 그리고 십자가의 길 묵상
  updateRitual(dt);
  updateMeditation(dt);

  // stations
  // 앉아 있으면 '이 자리에서 기도'가 가장 가까운 안내가 된다.
  S.nearStation = seatedStation() || nearestStation();
  // 마당에서 문 앞까지 걸어 들어가면 정문이 스스로 열린다(성전 안·계단 문은 안내 칩으로).
  // 자동으로 걸어가는 중(초 봉헌·앉기 등)에는 끼어들지 않는다 — 가던 길이
  // 문에서 끊겨 목적지까지 못 가는 일이 있었다.
  if (S.nearStation && S.nearStation.kind === 'doorway' && canMove && S.doorCooldown <= 0
    && !S.pending && !S.journey
    && !S.cross && !S.exitPhase && !S.doorPhase) {
    const d = dist(S.x, S.z, S.nearStation.x, S.nearStation.z);
    if (d < 0.75) triggerStation(S.nearStation);
  }
  updateHud();
  S.walking = moved;
  if (Math.abs(S.x - beforeX) + Math.abs(S.z - beforeZ) < 0.0002) S.walking = false;
}

/** 지금 세계 좌표가 다른 공간으로 넘어갔는지 본다 — 문턱·계단 너머면 그 방 번호. */
function zoneTarget() {
  if (!world) return -1;
  const w = world.toWorld(S.room, S.x, S.z);
  // 문·계단 자리를 지날 때만 공간이 바뀌도록 폭을 좌힌다(벽 너머로 미끄러지는 것 방지).
  const inDoorWide = Math.abs(w.x) < 1.9;
  const inGateWide = w.z > 7.7 && w.z < 10.7;
  if (S.room === 1) return (inDoorWide && w.z > DOOR_WORLD_Z) ? 0 : -1;
  if (S.room === 2) return (inGateWide && w.x < GATE_WORLD_X) ? 0 : -1;
  if (inDoorWide && w.z < DOOR_WORLD_Z) return 1;
  if (inGateWide && w.x > GATE_WORLD_X) return 2;
  return -1;
}

/**
 * 문턱을 걸어 넘어 공간이 바뀔 때 — 화면을 가라앉히지 않고 좌표만 갈아 끼운다.
 * 카메라는 세계 좌표 자세를 그대로 이어받으므로 시점이 튀지 않는다.
 */
function switchRoomTo(index) {
  if (index === S.room || S.transitioning) return;
  const from = S.room;
  const w = world.toWorld(from, S.x, S.z);
  const p = world.toLocal(index, w.x, w.z);
  const dRy = world.frameOf(index).ry - world.frameOf(from).ry;
  S.room = index;
  world.setRoom(index, false, true);
  S.x = p.x;
  S.z = p.z;
  S.facing -= dRy;
  S.camYaw -= dRy;
  S.path = [];
  S.nearStation = null;
  S.doorCooldown = 0.35;
  updateSpaceLabel();
  updateActionBar();
  if (live) live.setRoom(index);
  audio.setSpace(index);
  audio.step(index);
  if (index === 1 && !candleGreeted) {
    pruneCandles();
    if (myCandles.length) {
      candleGreeted = true;
      setTimeout(() => {
        if (S.room === 1) toast(`지난번에 밝힌 초가 아직 타오르고 있어요 — ${candleRemain(myCandles[0])}.`, 3600);
      }, 1200);
    }
  }
}

function tryMove(dx, dz) {
  if (walkable(S.x + dx, S.z + dz)) { S.x += dx; S.z += dz; return; }
  if (walkable(S.x + dx, S.z)) { S.x += dx; return; }
  if (walkable(S.x, S.z + dz)) { S.z += dz; }
}

let lastHud = '';
let lastOverlay = '';
function updateHud() {
  const chip = $('#chip');
  const station = S.nearStation;
  const showChip = Boolean(station) && !S.sheetOpen && !S.transitioning && !S.praying && !S.rosaryOpen
    && !S.doorPhase && !S.blessing && S.medi < 0.25 && (S.sit < 0.6 || station.kind === 'seatpray');
  const overlay = `${S.praying}|${S.sheetOpen}|${S.rosaryOpen}|${S.blessing}`;
  if (overlay !== lastOverlay) {
    lastOverlay = overlay;
    const app = $('#app');
    app.classList.toggle('is-praying', S.praying);
    app.classList.toggle('is-sheet', S.sheetOpen);
    app.classList.toggle('is-blessing', S.blessing);
  }
  const going = autoWalkType();
  const signature = `${showChip}|${station ? station.id : ''}|${going}`;
  if (signature !== lastHud) {
    lastHud = signature;
    if (station) {
      $('#chipIcon').textContent = station.icon || (station.kind === 'seat' ? '🪑' : station.kind === 'confession' ? '🕊️' : '🙏');
      $('#chipLabel').textContent = station.label;
    }
    chip.hidden = !showChip;
    requestAnimationFrame(() => chip.classList.toggle('on', showChip));
    updateActionBar();
  }
}

/* ---------------------------------- boot ---------------------------------- */

let candlePruneClock = 0;

function boot() {
  const canvas = $('#scene');
  canvas.width = Math.floor(window.innerWidth * Math.min(window.devicePixelRatio || 1, 2));
  canvas.height = Math.floor(window.innerHeight * Math.min(window.devicePixelRatio || 1, 2));

  world = new ChapelWorld(canvas, { candles: myCandles.map((entry) => ({ slot: entry.slot, mine: true, ts: entry.ts })) });
  // 오늘의 빛 — 방문할 때마다 맑은 달빛·황혼·고요한 밤 중 하나로 성전이 물든다.
  mood = pickMood();
  world.setMood(mood);
  audio.setSpace(0);
  const spawn = world.rooms[0].spawn;
  S.x = spawn.x;
  S.z = spawn.z;
  S.facing = spawn.facing;
  S.camYaw = spawn.facing;
  world.snapCamera(S.x, S.z, S.facing);
  updateSpaceLabel();
  updateBadge();
  updateActionBar();

  setupJoystick();
  setupCanvas();
  setupKeyboard();
  // Create the audio context on the first real touch (silent) so a later enable is instant
  // and allowed by iOS, without taking over the phone's audio session before the user asks.
  const primeOnce = () => { audio.prime(); };
  window.addEventListener('pointerdown', primeOnce, { capture: true, once: true, passive: true });
  window.addEventListener('touchstart', primeOnce, { capture: true, once: true, passive: true });

  $('#spaceBtn').addEventListener('click', openSpaceMenu);
  $('#recordBtn').addEventListener('click', openRecords);
  $('#soundBtn').addEventListener('click', () => {
    const on = !audio.enabled;
    if (on) {
      // iOS Safari: the context must be created/resumed inside this gesture,
      // so unlock() is the very first thing the handler does, before any await.
      audio.unlock();
      audio.setEnabled(true);
    } else {
      audio.setEnabled(false);
    }
    applySoundButton(on);
    if (on) {
      toast('성당의 울림과 종소리를 켰어요. 아이폰 무음 모드가 꺼져 있는지 확인해 주세요.', 4200);
    } else {
      toast('소리를 껐어요.');
    }
  });
  $('#chip').addEventListener('click', () => triggerStation(S.nearStation));
  $('#mediClose').addEventListener('click', () => closeMeditation());
  buildRosaryBeads();
  $('#rosaryNext').addEventListener('click', advanceRosary);
  $('#rosaryClose').addEventListener('click', closeRosary);
  $('#sheetBackdrop').addEventListener('click', (event) => {
    if (event.target === $('#sheetBackdrop')) closeSheet();
  });
  document.querySelectorAll('#actionBar [data-action]').forEach((button) => {
    button.addEventListener('click', () => {
      if (S.transitioning) return;
      if (S.blessing) endBlessing(false);
      const action = button.dataset.action;
      if (action === 'pray') {
        if (S.praying) { stopPrayer(true); return; }
        if (S.sheetOpen) return;
        requestPray();
      }
      if (action === 'sit') { if (!S.sheetOpen) requestSit(); }
      if (action === 'candle') { if (!S.sheetOpen) requestCandle(); }
      if (action === 'rosary') { if (!S.sheetOpen) requestRosary(); }
    });
  });

  window.addEventListener('resize', () => { world.resize(); });
  window.addEventListener('orientationchange', () => setTimeout(() => world.resize(), 250));
  document.addEventListener('visibilitychange', () => { last = performance.now(); });

  const worldPayload = () => ({
    x: S.x,
    z: S.z,
    facing: S.facing,
    walking: S.walking,
    sit: clamp(S.sit, 0, 1),
    pray: clamp(S.pray, 0, 1),
    rosary: clamp(S.rosaryHold, 0, 1),
    bow: S.bow,
    wave: S.wave,
    reach: clamp(S.reach, 0, 1),
    dip: clamp(S.dip, 0, 1),
    bless: clamp(S.bless, 0, 1),
    medi: clamp(S.medi, 0, 1),
    camYaw: S.camYaw,
    camTilt: S.camTilt,
    prayCam: S.camPray,
    rosaryCam: S.rosaryCam,
    blessCam: S.blessCam,
    lift: 0,
    doorCam: S.doorCam,
    passCam: S.passCam,
    guide: S.path,
    peers: live ? live.peers : null,
  });

  requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    update(dt);
    if (live) {
      live.send({
        x: S.x,
        z: S.z,
        facing: S.facing,
        sit: clamp(S.sit, 0, 1),
        pray: clamp(S.pray, 0, 1),
        rosary: clamp(S.rosaryHold, 0, 1),
        reach: clamp(S.reach, 0, 1),
        walking: S.walking,
        beads: S.rosaryBeads,
        dip: clamp(S.dip, 0, 1),
        bless: clamp(S.bless, 0, 1),
        medi: clamp(S.medi, 0, 1),
      });
    }
    world.update(dt, worldPayload());
    // 한 시간이 지나 꺼진 초는 목록에서도 조용히 지운다.
    candlePruneClock += dt;
    if (candlePruneClock > 15) { candlePruneClock = 0; if (pruneCandles()) updateBadge(); }
    requestAnimationFrame(frame);
  });

  setTimeout(() => {
    $('#loading').classList.add('off');
    setTimeout(() => toast('바닥을 탭하면 걸어가고, 좌우로 끌면 둘러보고 위아래로 끌면 올려다볼 수 있어요.', 4200), 900);
    setTimeout(() => toast(MOOD_TEXT[mood] || '', 3400), 5600);
  }, 650);

  window.__chapel = {
    state: S,
    world,
    walkTo,
    walkable,
    walkableIn,
    findPath,
    navGrid,
    clearSpot,
    enterRoom,
    beginJourney,
    stepJourney,
    requestEnterChapel,
    beginDoorSequence,
    beginExitSequence,
    beginGateWalk,
    beginGardenExit,
    triggerStation,
    zoneTarget,
    switchRoomTo,
    /** 시험용: 화면을 그리지 않고 시뮬레이션만 진행한다(마지막에 한 번만 그릴 수 있다). */
    advance(seconds, step = 1 / 60, draw = false) {
      let left = Math.max(0, seconds);
      while (left > 0.0001) {
        const dt = Math.min(step, left);
        update(dt);
        world.update(dt, worldPayload(), false);
        left -= dt;
      }
      if (draw) world.update(1 / 60, worldPayload(), true);
    },
    mood: () => (world && world.mood) || mood,
    setMood: (name) => world.setMood(name),
    requestSit,
    requestPray,
    requestCandle,
    requestHolyWater,
    requestWay,
    beginBlessing,
    endBlessing,
    openMeditation,
    closeMeditation,
    wayStationNear,
    stopAutoWalk,
    openRosary,
    advanceRosary,
    closeRosary,
    renderRosary,
    sitAt,
    nearestStation,
    prayers: () => prayers,
    candles: () => myCandles,
    audio,
  };

  // 함께 머무는 이들 — the chapel stands on its own even if this never connects.
  import('./multiplayer.js?v=261203113039').then(({ startLive, localIdentity }) => {
    // 내 이름표: 이 탭의 별명을 머리 위에 띄운다.
    try { world.setLocalName(localIdentity().name); } catch (error) { /* 이름표는 있어도 좋고 없어도 좋다 */ }
    live = startLive({
      onPeers: handlePeers,
      onGreet: handleGreet,
      onStatus: (status) => {
        if (status !== 'error') return;
        $('#liveBtn').hidden = true;
        $('#greetBtn').hidden = true;
      },
    });
    window.__chapel.live = live;
    $('#liveBtn').addEventListener('click', openVisitors);
    $('#greetBtn').addEventListener('click', greetSomeone);
    live.start(S.room);
  }).catch(() => {});
}

try {
  boot();
} catch (error) {
  window.__CHAPEL_ERRORS__.push(String(error && error.stack ? error.stack : error));
  const note = document.createElement('div');
  note.className = 'error-note';
  note.innerHTML = '작은 성당을 여는 데 문제가 생겼어요.<br>브라우저를 새로 고쳐 다시 시도해 주세요.';
  document.body.appendChild(note);
  console.error(error);
}
