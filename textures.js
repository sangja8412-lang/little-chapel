import THREE from './three-loader.js?v=261201121643';

/* ------------------------------------------------------------------ *
 *  작은 성당 — procedural canvas textures (no external image files)
 * ------------------------------------------------------------------ */

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Tileable multi-octave value noise, returned as a flat Float32Array. */
function noiseField(size, octaves, seed) {
  const rand = mulberry32(seed);
  const out = new Float32Array(size * size);
  let cells = 4;
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o += 1) {
    const grid = new Float32Array((cells + 1) * (cells + 1));
    for (let i = 0; i < grid.length; i += 1) grid[i] = rand();
    const step = cells / size;
    for (let y = 0; y < size; y += 1) {
      const fy = y * step;
      const y0 = fy | 0;
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const r0 = y0 * (cells + 1);
      const r1 = (y0 + 1) * (cells + 1);
      for (let x = 0; x < size; x += 1) {
        const fx = x * step;
        const x0 = fx | 0;
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const a = grid[r0 + x0];
        const b = grid[r0 + x0 + 1];
        const c = grid[r1 + x0];
        const d = grid[r1 + x0 + 1];
        out[y * size + x] += amp * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
      }
    }
    total += amp;
    cells *= 2;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i += 1) out[i] /= total;
  return out;
}

function toTexture(cnv, { srgb = true, repeat = [1, 1] } = {}) {
  const tex = new THREE.CanvasTexture(cnv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* --------------------------------- stone --------------------------------- */

function stone() {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const n1 = noiseField(S, 4, 91);
  const n2 = noiseField(S, 3, 177);
  const rand = mulberry32(31);
  const img = ctx.createImageData(S, S);
  const bump = canvas(S, S);
  const bctx = bump.getContext('2d');
  const bimg = bctx.createImageData(S, S);
  const rows = 9;
  const cols = 6;
  const bh = S / rows;
  const bw = S / cols;
  const shades = new Float32Array(rows * cols);
  for (let i = 0; i < shades.length; i += 1) shades[i] = 0.86 + rand() * 0.26;
  for (let y = 0; y < S; y += 1) {
    const brow = (y / bh) | 0;
    const offset = (brow % 2) * bw * 0.5;
    const ly = y - brow * bh;
    for (let x = 0; x < S; x += 1) {
      const xx = (x + offset) % S;
      const bcol = (xx / bw) | 0;
      const lx = xx - bcol * bw;
      const edge = Math.min(lx, ly, bw - lx, bh - ly);
      const mortar = edge < 3.2;
      const i = (y * S + x) * 4;
      let v = 0.5 + n1[y * S + x] * 0.3 + n2[y * S + x] * 0.18;
      v *= shades[(brow % rows) * cols + (bcol % cols)];
      if (mortar) v *= 0.58;
      else v *= 0.9 + 0.14 * Math.min(1, edge / 8);
      const grain = 0.94 + rand() * 0.12;
      img.data[i] = Math.min(255, v * 255 * 1.12 * grain);
      img.data[i + 1] = Math.min(255, v * 255 * 1.03 * grain);
      img.data[i + 2] = Math.min(255, v * 255 * 0.93 * grain);
      img.data[i + 3] = 255;
      const b = mortar ? 40 + v * 60 : 110 + v * 120 + Math.min(28, edge * 3);
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = b;
      bimg.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  return { map: c, bump };
}

/* --------------------------------- marble -------------------------------- */

function marble(seed = 12, base = [232, 225, 212], vein = [120, 116, 112]) {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const n1 = noiseField(S, 5, seed);
  const n2 = noiseField(S, 4, seed + 5);
  const n3 = noiseField(S, 3, seed + 9);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const k = y * S + x;
      const cloud = 0.9 + n1[k] * 0.16;
      const warp = n2[k];
      const ridge = Math.abs(Math.sin((x * 0.014 + y * 0.006 + warp * 4.2) * 3.0 + n3[k] * 2.2));
      const veinAmt = Math.pow(1 - Math.min(1, ridge), 14) * 0.85 + Math.pow(1 - Math.min(1, Math.abs(n2[k] - 0.5) * 5), 18) * 0.35;
      const i = k * 4;
      img.data[i] = base[0] * cloud * (1 - veinAmt) + vein[0] * veinAmt;
      img.data[i + 1] = base[1] * cloud * (1 - veinAmt) + vein[1] * veinAmt;
      img.data[i + 2] = base[2] * cloud * (1 - veinAmt) + vein[2] * veinAmt;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* ---------------------------------- wood --------------------------------- */

function wood(seed, base, plankRows = 0) {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const n1 = noiseField(S, 4, seed);
  const n2 = noiseField(S, 3, seed + 3);
  const rand = mulberry32(seed + 11);
  const img = ctx.createImageData(S, S);
  const rowShade = new Float32Array(16);
  for (let i = 0; i < rowShade.length; i += 1) rowShade[i] = 0.88 + rand() * 0.24;
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const k = y * S + x;
      const warp = n1[k] * 3.4 + n2[k] * 1.2;
      let grain = 0.86 + 0.2 * Math.sin((y * 0.16 + warp * 7) + Math.sin(x * 0.012) * 2.2);
      grain *= 0.93 + 0.14 * n2[k];
      let shade = 1;
      if (plankRows) {
        const row = (y / (S / plankRows)) | 0;
        const ly = y - row * (S / plankRows);
        shade = rowShade[row % rowShade.length];
        if (ly < 2.4) grain *= 0.55;
        else grain *= 0.96 + 0.08 * Math.min(1, ly / 10);
      }
      const v = grain * shade;
      const i = k * 4;
      img.data[i] = Math.min(255, base[0] * v);
      img.data[i + 1] = Math.min(255, base[1] * v);
      img.data[i + 2] = Math.min(255, base[2] * v);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // a few knots
  for (let i = 0; i < 5; i += 1) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 4 + rand() * 7;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(58,36,22,.75)');
    g.addColorStop(0.6, 'rgba(86,55,32,.35)');
    g.addColorStop(1, 'rgba(86,55,32,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/* -------------------------------- cobbles -------------------------------- */

function cobbles() {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rand = mulberry32(44);
  ctx.fillStyle = '#3c3a36';
  ctx.fillRect(0, 0, S, S);
  const cellSize = 62;
  for (let gy = -1; gy < S / cellSize + 1; gy += 1) {
    for (let gx = -1; gx < S / cellSize + 1; gx += 1) {
      const cx = gx * cellSize + cellSize * 0.5 + (rand() - 0.5) * 12;
      const cy = gy * cellSize + cellSize * 0.5 + (rand() - 0.5) * 12;
      const rx = cellSize * (0.42 + rand() * 0.1);
      const ry = cellSize * (0.36 + rand() * 0.12);
      const tone = 108 + rand() * 46;
      ctx.beginPath();
      const pts = 8;
      for (let p = 0; p < pts; p += 1) {
        const a = (p / pts) * Math.PI * 2;
        const wobble = 0.82 + rand() * 0.3;
        const px = cx + Math.cos(a) * rx * wobble;
        const py = cy + Math.sin(a) * ry * wobble;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      grad.addColorStop(0, `rgb(${tone + 18},${tone + 14},${tone + 8})`);
      grad.addColorStop(1, `rgb(${tone - 18},${tone - 20},${tone - 22})`);
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }
  const n = noiseField(S, 4, 71);
  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i += 1) {
    const v = 0.78 + n[i] * 0.44;
    img.data[i * 4] *= v;
    img.data[i * 4 + 1] *= v;
    img.data[i * 4 + 2] *= v;
  }
  ctx.putImageData(img, 0, 0);
  // moss in the joints
  for (let i = 0; i < 130; i += 1) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = `rgba(${52 + rand() * 30},${70 + rand() * 34},${40 + rand() * 20},${0.15 + rand() * 0.3})`;
    ctx.beginPath();
    ctx.arc(x, y, 1 + rand() * 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/* --------------------------------- grass --------------------------------- */

function grass() {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rand = mulberry32(88);
  ctx.fillStyle = '#3f5a34';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i += 1) {
    const x = rand() * S;
    const y = rand() * S;
    const len = 3 + rand() * 10;
    const g = 70 + rand() * 60;
    ctx.strokeStyle = `rgba(${28 + rand() * 26},${g},${34 + rand() * 24},${0.28 + rand() * 0.45})`;
    ctx.lineWidth = 1 + rand();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 4, y - len);
    ctx.stroke();
  }
  const n = noiseField(S, 4, 93);
  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i += 1) {
    const v = 0.7 + n[i] * 0.55;
    img.data[i * 4] *= v * 1.02;
    img.data[i * 4 + 1] *= 0.98 + n[i] * 0.3;
    img.data[i * 4 + 2] *= v * 0.92;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* -------------------------------- plaster -------------------------------- */

function plaster() {
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const n = noiseField(S, 5, 123);
  const img = ctx.createImageData(S, S);
  for (let i = 0; i < S * S; i += 1) {
    const v = 0.72 + n[i] * 0.4;
    img.data[i * 4] = 206 * v;
    img.data[i * 4 + 1] = 194 * v;
    img.data[i * 4 + 2] = 172 * v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* ---------------------------------- rock --------------------------------- */

function rock() {
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const n = noiseField(S, 5, 201);
  const n2 = noiseField(S, 4, 209);
  const img = ctx.createImageData(S, S);
  for (let i = 0; i < S * S; i += 1) {
    const v = 0.45 + n[i] * 0.6;
    const crust = Math.pow(1 - Math.min(1, Math.abs(n2[i] - 0.5) * 4), 9) * 0.5;
    img.data[i * 4] = 150 * v * (1 - crust) + 60 * crust;
    img.data[i * 4 + 1] = 142 * v * (1 - crust) + 58 * crust;
    img.data[i * 4 + 2] = 126 * v * (1 - crust) + 54 * crust;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* --------------------------------- fabric -------------------------------- */

function fabric(base = [238, 232, 218]) {
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const weave = 0.93 + 0.05 * Math.sin(x * 1.9) + 0.05 * Math.sin(y * 1.9);
      const i = (y * S + x) * 4;
      img.data[i] = base[0] * weave;
      img.data[i + 1] = base[1] * weave;
      img.data[i + 2] = base[2] * weave;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(186,150,88,.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, S - 36, S - 36);
  ctx.strokeStyle = 'rgba(186,150,88,.32)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(26, 26, S - 52, S - 52);
  return c;
}

/* --------------------------------- carpet -------------------------------- */

function carpet() {
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rand = mulberry32(303);
  ctx.fillStyle = '#6b1f24';
  ctx.fillRect(0, 0, S, S);
  const n = noiseField(S, 4, 311);
  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i += 1) {
    const v = 0.72 + n[i] * 0.5;
    img.data[i * 4] *= v;
    img.data[i * 4 + 1] *= v;
    img.data[i * 4 + 2] *= v;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(206,170,96,.8)';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, S - 20, S - 20);
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, S - 40, S - 40);
  for (let i = 0; i < 40; i += 1) {
    const x = 26 + rand() * (S - 52);
    const y = 26 + rand() * (S - 52);
    ctx.fillStyle = 'rgba(206,170,96,.24)';
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + rand() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/* ------------------------------ stained glass ---------------------------- */

const GLASS = ['#1b3f86', '#7d1a2b', '#c39a38', '#1c6a4f', '#4a2a78', '#b4602a', '#2b5f9e', '#8d2f6b'];

function lancetGlass() {
  const W = 192;
  const H = 384;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const rand = mulberry32(17);
  ctx.fillStyle = '#0e1520';
  ctx.fillRect(0, 0, W, H);
  // lead lattice of small diamonds
  const dw = 32;
  const dh = 44;
  for (let y = -dh; y < H + dh; y += dh) {
    for (let x = -dw; x < W + dw; x += dw) {
      const cx = x + dw / 2 + ((y / dh) % 2 ? dw / 2 : 0);
      const cy = y + dh / 2;
      const color = GLASS[(rand() * GLASS.length) | 0];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, cy - dh * 0.42);
      ctx.lineTo(cx + dw * 0.40, cy);
      ctx.lineTo(cx, cy + dh * 0.42);
      ctx.lineTo(cx - dw * 0.40, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,12,18,.9)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  }
  // central medallion
  const cx = W / 2;
  const cy = H * 0.46;
  const r = 52;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
  grad.addColorStop(0, '#f0d489');
  grad.addColorStop(0.55, '#b8892f');
  grad.addColorStop(1, '#5f3d18');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0b0f15';
  ctx.lineWidth = 5;
  ctx.stroke();
  // cross motif
  ctx.fillStyle = '#3a1c12';
  ctx.fillRect(cx - 4, cy - 30, 8, 54);
  ctx.fillRect(cx - 22, cy - 12, 44, 8);
  // border bands
  ctx.strokeStyle = '#0b0f15';
  ctx.lineWidth = 12;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.strokeStyle = 'rgba(196,158,74,.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  return c;
}

function roseGlass() {
  const S = 384;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rand = mulberry32(55);
  ctx.fillStyle = '#0e1520';
  ctx.fillRect(0, 0, S, S);
  const cx = S / 2;
  const cy = S / 2;
  const rings = [
    { r0: 30, r1: 78, petals: 8 },
    { r0: 82, r1: 132, petals: 12 },
    { r0: 136, r1: 180, petals: 16 },
  ];
  for (const ring of rings) {
    for (let p = 0; p < ring.petals; p += 1) {
      const a0 = (p / ring.petals) * Math.PI * 2;
      const a1 = ((p + 1) / ring.petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ring.r1, a0, a1);
      ctx.arc(cx, cy, ring.r0, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = GLASS[(rand() * GLASS.length) | 0];
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,12,18,.92)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#e2b558';
  ctx.fill();
  ctx.strokeStyle = '#0b0f15';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#0b0f15';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 182, 0, Math.PI * 2);
  ctx.stroke();
  return c;
}

/* ------------------------------ apse glazing ------------------------------ */

function apseWindow() {
  const W = 512;
  const H = 768;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const rand = mulberry32(91);

  // deep blue field
  const field = ctx.createLinearGradient(0, 0, 0, H);
  field.addColorStop(0, '#1b4382');
  field.addColorStop(0.55, '#122a56');
  field.addColorStop(1, '#0e2044');
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, W, H);

  // diamond lattice of blue panes
  const dw = 62;
  const dh = 76;
  const blues = ['#1b4382', '#255091', '#16386c', '#1f477f'];
  for (let row = 0; row * dh < H + dh; row += 1) {
    for (let col = -1; col * dw < W + dw; col += 1) {
      const px = col * dw + (row % 2 ? dw / 2 : 0) + dw / 2;
      const py = row * dh + dh / 2;
      ctx.beginPath();
      ctx.moveTo(px, py - dh * 0.46);
      ctx.lineTo(px + dw * 0.44, py);
      ctx.lineTo(px, py + dh * 0.46);
      ctx.lineTo(px - dw * 0.44, py);
      ctx.closePath();
      ctx.fillStyle = blues[(row * 3 + col) % blues.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,12,18,.8)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // rays of golden light from the medallion
  const cx = W / 2;
  const cy = H * 0.4;
  const reach = Math.hypot(W, H);
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const half = i % 2 ? 0.028 : 0.05;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - 0.012) * 108, cy + Math.sin(a - 0.012) * 108);
    ctx.lineTo(cx + Math.cos(a - half) * reach, cy + Math.sin(a - half) * reach);
    ctx.lineTo(cx + Math.cos(a + half) * reach, cy + Math.sin(a + half) * reach);
    ctx.lineTo(cx + Math.cos(a + 0.012) * 108, cy + Math.sin(a + 0.012) * 108);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? 'rgba(236,203,124,.42)' : 'rgba(246,224,170,.22)';
    ctx.fill();
  }

  // ring of jewels
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const jx = cx + Math.cos(a) * 150;
    const jy = cy + Math.sin(a) * 150;
    ctx.beginPath();
    ctx.arc(jx, jy, 13, 0, Math.PI * 2);
    ctx.fillStyle = ['#8e1f2c', '#1c6a4f', '#c39a38', '#4a2a78'][i % 4];
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0b0f15';
    ctx.stroke();
  }

  // golden medallion with a cross
  const med = 104;
  const g = ctx.createRadialGradient(cx, cy - 20, 6, cx, cy, med);
  g.addColorStop(0, '#fff6d8');
  g.addColorStop(0.38, '#f5d78f');
  g.addColorStop(0.78, '#c99233');
  g.addColorStop(1, '#6b4715');
  ctx.beginPath();
  ctx.arc(cx, cy, med, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0b0f15';
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,242,204,.6)';
  ctx.beginPath();
  ctx.arc(cx, cy, med - 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#63301a';
  ctx.fillRect(cx - 9, cy - 62, 18, 120);
  ctx.fillRect(cx - 46, cy - 24, 92, 18);
  ctx.fillStyle = 'rgba(255,240,196,.9)';
  ctx.fillRect(cx - 3, cy - 58, 6, 112);
  ctx.fillRect(cx - 42, cy - 20, 84, 6);

  // border bands
  ctx.strokeStyle = '#0b0f15';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, W - 18, H - 18);
  ctx.strokeStyle = '#c8a244';
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  for (let i = 0; i < 24; i += 1) {
    const y = 38 + i * 30;
    for (const x of [36, W - 36]) {
      if (y > H - 30) continue;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? '#8e1f2c' : '#1c6a4f';
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,12,18,.9)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // sparkle so the glass reads as lit
  for (let i = 0; i < 120; i += 1) {
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 1 + rand() * 2.4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,246,214,${0.12 + rand() * 0.3})`;
    ctx.fill();
  }
  return c;
}

/* --------------------------------- sprites -------------------------------- */

function radialSprite(inner, mid, outer, size = 64, power = 2) {
  const c = canvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function flameSprite() {
  const W = 64;
  const H = 96;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(W / 2, H * 0.66, 1, W / 2, H * 0.6, H * 0.5);
  g.addColorStop(0, '#fffbe8');
  g.addColorStop(0.22, '#ffe39a');
  g.addColorStop(0.5, 'rgba(255,168,60,.85)');
  g.addColorStop(1, 'rgba(255,120,20,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(W / 2, 2);
  ctx.bezierCurveTo(W * 0.92, H * 0.42, W * 0.84, H * 0.95, W / 2, H * 0.98);
  ctx.bezierCurveTo(W * 0.16, H * 0.95, W * 0.08, H * 0.42, W / 2, 2);
  ctx.fill();
  return c;
}

/* ----------------------------------- sky ---------------------------------- */

function shaftTexture() {
  const W = 128;
  const H = 256;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y += 1) {
    const along = 1 - y / H;
    const lengthFade = Math.pow(along, 1.6) * Math.min(1, (1 - along) * 8 + 0.25);
    for (let x = 0; x < W; x += 1) {
      const t = (x / W) * 2 - 1;
      const across = Math.exp(-t * t * 3.4);
      const a = Math.max(0, Math.min(1, lengthFade * across));
      const i = (y * W + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 244;
      img.data[i + 2] = 218;
      img.data[i + 3] = a * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function poolTexture(color = '255,220,170') {
  const S = 128;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0, `rgba(${color},.85)`);
  g.addColorStop(0.45, `rgba(${color},.35)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return c;
}

function altarpiece() {
  const W = 256;
  const H = 384;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#3a2a16');
  bg.addColorStop(0.45, '#6b4a22');
  bg.addColorStop(1, '#2a1c0e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // radiant halo behind the cross
  const cx = W / 2;
  const cy = H * 0.42;
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, W * 0.62);
  glow.addColorStop(0, 'rgba(255,226,160,.95)');
  glow.addColorStop(0.28, 'rgba(240,190,110,.5)');
  glow.addColorStop(1, 'rgba(90,60,20,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  // rays
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 24; i += 1) {
    ctx.rotate((Math.PI * 2) / 24);
    ctx.fillStyle = 'rgba(255,220,150,.10)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-6, -H * 0.5);
    ctx.lineTo(6, -H * 0.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // cross
  ctx.fillStyle = '#c9a24a';
  ctx.fillRect(cx - 7, cy - 60, 14, 120);
  ctx.fillRect(cx - 36, cy - 30, 72, 12);
  ctx.strokeStyle = 'rgba(60,38,12,.8)';
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - 7, cy - 60, 14, 120);
  ctx.strokeRect(cx - 36, cy - 30, 72, 12);
  // lower band of small figures (soft silhouettes)
  for (let i = 0; i < 5; i += 1) {
    const x = W * (0.16 + i * 0.17);
    const y = H * 0.78;
    ctx.fillStyle = 'rgba(38,26,14,.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, 13, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 34, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // border
  ctx.strokeStyle = 'rgba(200,160,80,.75)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  return c;
}

function skyTexture(dusk = true) {
  const W = 1024;
  const H = 512;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (dusk) {
    g.addColorStop(0, '#070d21');
    g.addColorStop(0.34, '#152449');
    g.addColorStop(0.58, '#3a4874');
    g.addColorStop(0.72, '#8a7288');
    g.addColorStop(0.82, '#c89073');
    g.addColorStop(1, '#1b1d2a');
  } else {
    g.addColorStop(0, '#0a1024');
    g.addColorStop(0.5, '#1d2f52');
    g.addColorStop(1, '#0c1524');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const rand = mulberry32(9);
  for (let i = 0; i < 420; i += 1) {
    const x = rand() * W;
    const y = rand() * H * 0.55;
    const a = rand() * 0.8;
    ctx.fillStyle = `rgba(255,246,224,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, rand() < 0.9 ? 0.7 : 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // soft clouds
  for (let i = 0; i < 22; i += 1) {
    const x = rand() * W;
    const y = H * (0.42 + rand() * 0.2);
    const rx = 60 + rand() * 170;
    const ry = 8 + rand() * 20;
    const cg = ctx.createRadialGradient(x, y, 1, x, y, rx);
    cg.addColorStop(0, `rgba(${190 + rand() * 40},${160 + rand() * 40},${150 + rand() * 50},.12)`);
    cg.addColorStop(1, 'rgba(160,150,160,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/* Warm wood with a diagonally slatted diamond lattice, as on the pediment reredos. */
function reredosWood() {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  ctx.drawImage(wood(47, [156, 100, 64]), 0, 0);
  // soften the grain so the slat lattice reads clearly from across the nave
  ctx.fillStyle = 'rgba(158,102,62,.42)';
  ctx.fillRect(0, 0, S, S);
  const img = ctx.getImageData(0, 0, S, S);
  const P = 128;
  const groove = 6;
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const s1 = (x + y) % P;
      const s2 = (((x - y) % P) + P) % P;
      let shade = 1;
      if (s1 < groove || s2 < groove) shade = 0.5;
      else if (s1 < groove + 4 || s2 < groove + 4) shade = 1.24;
      else if (s1 > P - 4 || s2 > P - 4) shade = 1.12;
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, img.data[i] * shade);
      img.data[i + 1] = Math.min(255, img.data[i + 1] * shade);
      img.data[i + 2] = Math.min(255, img.data[i + 2] * shade);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* Airy teal-cyan and gold stained glass for the pediment window. */
function gableGlass() {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rand = mulberry32(203);
  const palette = ['#1f7fa8', '#2aa6b8', '#5fc7c9', '#9fdedb', '#e0c05c', '#c19a34', '#3a62ad', '#6fc0e0', '#ecdfb0', '#256f80', '#3fb0a8'];
  const field = ctx.createLinearGradient(0, 0, 0, S);
  field.addColorStop(0, '#6fc8dc');
  field.addColorStop(0.55, '#46aabf');
  field.addColorStop(1, '#256d88');
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, S, S);
  // diamond panes
  const dw = 64;
  const dh = 84;
  for (let y = -dh; y < S + dh; y += dh) {
    for (let x = -dw; x < S + dw; x += dw) {
      const cx = x + dw / 2 + ((Math.round(y / dh)) % 2 ? dw / 2 : 0);
      const cy = y + dh / 2;
      const color = palette[(rand() * palette.length) | 0];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, cy - dh * 0.44);
      ctx.lineTo(cx + dw * 0.42, cy);
      ctx.lineTo(cx, cy + dh * 0.44);
      ctx.lineTo(cx - dw * 0.42, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(12,26,34,.55)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }
  // soft rosette medallions of gold light
  for (const [cx, cy, r] of [[150, 200, 58], [366, 168, 46], [256, 372, 64]]) {
    for (let p = 0; p < 8; p += 1) {
      const a0 = (p / 8) * Math.PI * 2;
      const a1 = ((p + 1) / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = p % 2 ? 'rgba(246,232,178,.85)' : 'rgba(232,200,110,.7)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,40,46,.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,246,214,.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,46,.6)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  return c;
}

function environmentTexture() {
  const W = 512;
  const H = 256;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b2536');
  g.addColorStop(0.5, '#5b5347');
  g.addColorStop(0.68, '#a3846a');
  g.addColorStop(1, '#22262e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // warm window bands around the horizon
  for (let i = 0; i < 7; i += 1) {
    const x = (i / 7) * W + 22;
    const grad = ctx.createLinearGradient(x, 0, x + 36, 0);
    grad.addColorStop(0, 'rgba(255,214,150,0)');
    grad.addColorStop(0.5, 'rgba(255,206,138,.75)');
    grad.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, H * 0.42, 36, H * 0.3);
  }
  return c;
}

/* ------------------------------- detail pass ----------------------------- */

/* 마당 연못 — 달빛이 잔잔하게 흔들리는 물결. repeat로 이어 붙여도 티가 적게. */
function waterSurface() {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rand = mulberry32(311);
  const g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, '#173442');
  g.addColorStop(0.45, '#1f4553');
  g.addColorStop(1, '#112a35');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // 잔물결 고리
  for (let i = 0; i < 120; i += 1) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 8 + rand() * 58;
    ctx.strokeStyle = `rgba(${168 + rand() * 60},${208 + rand() * 40},${224 + rand() * 30},${0.04 + rand() * 0.12})`;
    ctx.lineWidth = 1 + rand() * 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.28 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 달빛 반짝임
  for (let i = 0; i < 340; i += 1) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = `rgba(226,244,255,${0.05 + rand() * 0.22})`;
    ctx.fillRect(x, y, 1 + rand() * 3, 1);
  }
  return c;
}

/* 입구 나무 안내판 — 판에 새긴 듯한 글씨. */
function signBoard() {
  const W = 512;
  const H = 320;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  ctx.drawImage(wood(61, [148, 104, 66]), 0, 0, W, H);
  ctx.fillStyle = 'rgba(255,233,196,.26)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(56,34,18,.12)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(66,40,22,.9)';
  ctx.lineWidth = 12;
  ctx.strokeRect(16, 16, W - 32, H - 32);
  ctx.strokeStyle = 'rgba(238,214,168,.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  const font = (size, weight = 700) => `${weight} ${size}px "Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font(92);
  ctx.fillStyle = 'rgba(255,240,208,.45)';
  ctx.fillText('작은 성당', W / 2, 118 + 3);
  ctx.fillStyle = '#3b2311';
  ctx.fillText('작은 성당', W / 2, 118);
  ctx.font = font(35, 500);
  ctx.fillStyle = 'rgba(255,242,214,.35)';
  ctx.fillText('걸어서 만나는 기도의 공간', W / 2, 212 + 2);
  ctx.fillStyle = 'rgba(58,34,18,.92)';
  ctx.fillText('걸어서 만나는 기도의 공간', W / 2, 212);
  // 작은 십자 표식
  ctx.fillStyle = 'rgba(243,226,186,.5)';
  ctx.fillRect(W / 2 - 3, 244, 6, 34);
  ctx.fillRect(W / 2 - 17, 254, 34, 6);
  return c;
}

/* 이끼·풀숲 바닥 — 화단 테두리와 바위 위에 얹는 초록. */
function mossGround() {
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rand = mulberry32(404);
  ctx.fillStyle = '#3c5330';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i += 1) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 1 + rand() * 4;
    const v = rand();
    ctx.fillStyle = `rgba(${52 + v * 54},${84 + v * 62},${40 + v * 40},${0.18 + rand() * 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const n = noiseField(S, 4, 517);
  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i += 1) {
    const v = 0.7 + n[i] * 0.6;
    img.data[i * 4] *= v;
    img.data[i * 4 + 1] *= 0.9 + n[i] * 0.4;
    img.data[i * 4 + 2] *= v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* --------------------------------- export -------------------------------- */

export function createTextures(renderer) {
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  const stoneMaps = stone();
  const make = (cnv, srgb = true) => {
    const tex = toTexture(cnv, { srgb });
    tex.anisotropy = maxAniso;
    return tex;
  };
  // 고딕 스테인드글라스 도안은 그림 파일로 얹고, 불러오기 전·실패 시에는
  // 절차적 텍스처를 그대로 쓴다. (텍스처 객체를 그대로 두고 image만 교체해야
  // repeat() 복제본에도 반영된다 — 그래서 유리에는 repeat()를 쓰지 않는다.)
  const glassPlate = (url, fallbackCanvas) => {
    const tex = new THREE.Texture(fallbackCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { tex.image = img; tex.needsUpdate = true; };
    img.onerror = () => { /* 절차적 텍스처 유지 */ };
    img.src = url;
    return tex;
  };
  const T = {
    stone: make(stoneMaps.map),
    stoneBump: make(stoneMaps.bump, false),
    marble: make(marble()),
    marbleWhite: make(marble(77, [244, 241, 234], [150, 148, 146])),
    woodPew: make(wood(21, [128, 86, 55])),
    woodFloor: make(wood(33, [122, 88, 60], 6)),
    woodDark: make(wood(35, [86, 62, 44])),
    cobble: make(cobbles()),
    grass: make(grass()),
    plaster: make(plaster()),
    rock: make(rock()),
    fabric: make(fabric()),
    carpet: make(carpet()),
    glassLancet: glassPlate('assets/glass-lancet-2.jpg', lancetGlass()),
    glassLancetFacade: glassPlate('assets/glass-lancet-facade-2.jpg', lancetGlass()),
    glassApse: make(apseWindow()),
    altarpiece: make(altarpiece()),
    glassRose: make(roseGlass()),
    glassGable: glassPlate('assets/glass-gable.jpg', gableGlass()),
    reredosWood: make(reredosWood()),
    flame: make(flameSprite()),
    dust: make(radialSprite('rgba(255,248,225,.95)', 'rgba(255,238,196,.32)', 'rgba(255,238,196,0)')),
    glow: make(radialSprite('rgba(255,226,168,.9)', 'rgba(255,198,120,.30)', 'rgba(255,190,110,0)')),
    halo: make(radialSprite('rgba(255,240,200,.85)', 'rgba(255,214,150,.25)', 'rgba(255,214,150,0)', 128)),
    shaft: make(shaftTexture()),
    poolWarm: make(poolTexture('255,214,150')),
    poolCool: make(poolTexture('150,190,255')),
    shadow: make(radialSprite('rgba(8,10,16,.55)', 'rgba(8,10,16,.28)', 'rgba(8,10,16,0)', 128)),
    sky: make(skyTexture(true)),
    skyInterior: make(skyTexture(false)),
    env: make(environmentTexture()),
    water: make(waterSurface()),
    signBoard: make(signBoard()),
    moss: make(mossGround()),
  };
  T.env.mapping = THREE.EquirectangularReflectionMapping;
  T.sky.mapping = THREE.EquirectangularReflectionMapping;
  T.skyInterior.mapping = THREE.EquirectangularReflectionMapping;
  return T;
}

/** Clone a texture with its own repeat (the image data is shared). */
export function repeat(texture, x, y) {
  const tex = texture.clone();
  tex.needsUpdate = true;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(x, y);
  return tex;
}
