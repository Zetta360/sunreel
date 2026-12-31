// Prints drawings as grain, like an engraving. A plate has three inks. What is drawn in red becomes paper white, green
// becomes sunlight and blue becomes blood. Brightness becomes the density of the grain.

export const paper = (v) => `rgb(${Math.round(v * 255)} 0 0)`;
export const light = (v) => `rgb(0 ${Math.round(v * 255)} 0)`;
const INKS = [[233, 228, 218], [255, 176, 32], [226, 38, 62]];

// An ordered pattern with a hint of engraved lines in it.
const SIDE = 8;
const grain = (() => {
  const bits = (x, y) => { let v = 0; for (let k = 0; k < 3; k++) v |= ((((x ^ y) >> k) & 1) << (5 - 2 * k)) | (((y >> k) & 1) << (4 - 2 * k)); return v; };
  return Uint8Array.from({ length: SIDE * SIDE }, (_, i) => { const x = i % SIDE, y = (i / SIDE) | 0; return 6 + ((bits(x, y) + 0.5) / 64) * 205 + (y % 4 === 3 ? 38 : 0); });
})();

/// A canvas that prints grain. `g` is what to draw on, in grains and not in pixels.
export class Plate {
  constructor(canvas) {
    this.canvas = canvas;
    this.out = canvas.getContext("2d");
    this.g = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    this.fit();
  }
  /// Takes the size of the element. True if that changed.
  fit() {
    const dpr = devicePixelRatio || 1, px = Math.max(1, Math.round(1.5 * dpr)), box = this.canvas.getBoundingClientRect();
    const w = Math.max(8, Math.floor((box.width * dpr) / px)), h = Math.max(8, Math.floor((box.height * dpr) / px));
    this.grainSize = px / dpr;
    if (w === this.w && h === this.h) return false;
    this.w = this.canvas.width = this.g.canvas.width = w;
    this.h = this.canvas.height = this.g.canvas.height = h;
    this.page = this.out.createImageData(w, h);
    return true;
  }
  clear() {
    const g = this.g;
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(0, 0, this.w, this.h);
    g.globalCompositeOperation = "lighter";
    return g;
  }
  print() {
    const { w, h } = this, from = this.g.getImageData(0, 0, w, h).data, to = this.page.data;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const a = from[i], b = from[i + 1], c = from[i + 2], ink = b >= a && b >= c ? 1 : a >= c ? 0 : 2;
      if (from[i + ink] > grain[(y & 7) * SIDE + (x & 7)]) { const q = INKS[ink]; to[i] = q[0]; to[i + 1] = q[1]; to[i + 2] = q[2]; to[i + 3] = 255; } else to[i + 3] = 0;
    }
    this.out.putImageData(this.page, 0, 0);
  }
}

// Soft noise that is the same on every visit.
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

/// How far it is from here to the border of a grain of the sun: 0 on the border.
function cell(x, y) {
  const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9;
  for (let n = j - 1; n <= j + 1; n++) for (let m = i - 1; m <= i + 1; m++) { const d = Math.hypot(m + hash(m, n) - x, n + hash(n + 31, m + 17) - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return b - a;
}

const suns = new Map();
/// The sun with its grains, a few spots and rays around it, `r` grains large.
export function sun(r) {
  r = Math.round(r);
  if (suns.has(r)) return suns.get(r);
  const out = Math.ceil(r * 2.1), c = Object.assign(document.createElement("canvas"), { width: out * 2, height: out * 2 }), g = c.getContext("2d"), d = g.createImageData(out * 2, out * 2);
  const spots = [[0.28, -0.2, 0.09], [0.4, -0.12, 0.05], [-0.36, 0.3, 0.07], [-0.1, -0.52, 0.04]];
  for (let y = 0; y < out * 2; y++) for (let x = 0; x < out * 2; x++) {
    const u = (x - out + 0.5) / r, v = (y - out + 0.5) / r, q = Math.hypot(u, v), i = (y * out * 2 + x) * 4;
    d.data[i + 3] = 255;
    if (q < 1) {
      const high = Math.sqrt(1 - q * q), s = 1 + (1 - high) * 0.9, m = Math.max(5, r / 9), cells = Math.min(1, cell(u * s * m + 40, v * s * m + 40) * 3.2), fine = noise(u * s * 3 + 7, v * s * 3 + 2);
      let t = 0.24 + 0.72 * high ** 0.8 - 0.46 * (1 - cells) * (0.35 + 0.65 * high) + 0.34 * (fine - 0.5);
      for (const [a, b, z] of spots) { const e = Math.hypot(u - a, v - b) / z + 0.5 * (noise(u * 30, v * 30) - 0.5); t -= Math.max(0, Math.min(0.95, 1.9 - e * 1.5)); }
      d.data[i + 1] = Math.max(0, Math.min(1, t)) * 255;
    } else {
      const a = Math.atan2(v, u), ray = 0.45 + 0.9 * noise(Math.cos(a) * 5 + 20, Math.sin(a) * 5 + 20) * noise(Math.cos(a) * 13 + 5, Math.sin(a) * 13 + 5) * 2;
      d.data[i + 1] = Math.max(0, q < 1 + 2.2 / r ? 0 : (r < 30 ? 0.16 : 0.36) * Math.exp(-(q - 1) * 2.7) * ray - 0.025) * 255 * Math.min(1, (2.1 - q) * 2);
    }
  }
  g.putImageData(d, 0, 0);
  const made = { image: c, reach: out };
  suns.set(r, made);
  return made;
}
export const putSun = (g, x, y, r) => { const s = sun(r); g.drawImage(s.image, Math.round(x - s.reach), Math.round(y - s.reach)); };

/// A picture of one byte per pixel as an image of one ink.
export function stamp(p, w, h, ink) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d"), d = g.createImageData(w, h);
  for (let i = 0; i < p.length; i++) { d.data[i * 4 + ink] = p[i]; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0);
  return c;
}
