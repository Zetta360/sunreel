// Everything the sun can draw: words, a clock, a bird and drawings. White is light. Each picture is one byte per pixel.

const FACE = '"Avenir Next", "Arial Rounded MT Bold", "Segoe UI", system-ui, sans-serif';

function paint(w, h, draw) {
  const c = new OffscreenCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  g.fillStyle = g.strokeStyle = "#fff";
  draw(g);
  return grey(g, w, h);
}

function grey(g, w, h) {
  const d = g.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  return out;
}

/// All words in one size, so that they belong together.
export function words(list) {
  const g = new OffscreenCanvas(8, 8).getContext("2d");
  g.font = `800 100px ${FACE}`;
  const wide = Math.max(...list.map((t) => g.measureText(t).width));
  const h = 96, w = Math.round(h * Math.min(Math.max((wide + 24) / 100, 1), 5));
  const size = Math.min(h, (w - 8) / wide * 100);
  return { w, h, pictures: list.map((t) => paint(w, h, (g) => {
    g.font = `800 ${size}px ${FACE}`; g.textAlign = "center"; g.textBaseline = "alphabetic";
    const m = g.measureText(t), tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const fit = Math.min(1, (h - 6) / tall);
    g.translate(w / 2, h / 2); g.scale(fit, fit);
    g.fillText(t, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  })) };
}

/// A bird that beats its wings, seen from the side, `beats` times in `n` pictures.
export function bird(n, beats) {
  const w = 192, h = 128;
  const wing = (g, lift, back, long) => {
    const ex = -4 - back * 14, ey = -lift * 34, tx = ex - 20 - long * 10, ty = ey - lift * 20 + (1 - Math.abs(lift)) * 7;
    g.beginPath(); g.moveTo(19, -2);
    g.quadraticCurveTo(14, ey * 0.75, ex + 8, ey - 5);
    g.quadraticCurveTo(ex - 8, ey - 6 - lift * 4, tx, ty);
    g.quadraticCurveTo(ex - 6, ey * 0.72 + 8, -14, 5);
    g.closePath(); g.fill();
  };
  return { w, h, pictures: Array.from({ length: n }, (_, k) => {
    const a = (k / n) * beats * 2 * Math.PI, lift = Math.cos(a);
    return paint(w, h, (g) => {
      g.translate(w / 2 + 4, h / 2 + 4 + lift * 7); g.scale(1.42, 1.42);
      g.beginPath(); g.moveTo(47, -3); g.quadraticCurveTo(38, -13, 27, -8); g.quadraticCurveTo(4, -10, -22, 0);
      g.lineTo(-49, -4); g.lineTo(-42, 3); g.lineTo(-48, 10); g.quadraticCurveTo(-16, 13, 12, 9); g.quadraticCurveTo(32, 6, 37, -1); g.closePath(); g.fill();
      wing(g, lift, 0.2, 1); g.translate(5, 0); wing(g, lift * 0.86 + 0.1, -0.5, 0.7);
    });
  }) };
}

export const PAD = { w: 192, h: 128 };

/// What the pad starts with: a small sun.
export const example = () => paint(PAD.w, PAD.h, (g) => {
  g.translate(PAD.w / 2, PAD.h / 2); g.lineWidth = 10; g.lineCap = "round";
  g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill();
  for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(38, 0); g.lineTo(52, 0); g.stroke(); }
});

/// A picture from a file, fitted into the pad. What there is less of becomes the light.
export async function fromFile(file) {
  const img = await createImageBitmap(file), { w, h } = PAD, c = new OffscreenCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
  const s = Math.min((w - 8) / img.width, (h - 8) / img.height);
  g.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
  img.close();
  const p = grey(g, w, h);
  const turn = p.reduce((a, b) => a + b, 0) / p.length > 127;
  // A clear edge between light and dark is what a sheet can hold.
  for (let i = 0; i < p.length; i++) p[i] = Math.min(255, Math.max(0, ((turn ? 255 - p[i] : p[i]) - 128) * 4 + 128));
  return p;
}
