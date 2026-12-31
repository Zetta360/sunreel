// The three figures under the room. Each one can be dragged. They only move while they are in sight.
import { Plate, paper, light, putSun, stamp } from "./engrave.mjs";
import { words, bird } from "./pictures.mjs";
import { clock, moment } from "./places.mjs";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const between = (v, a, b) => Math.max(a, Math.min(b, v));

/// Keeps a figure drawn. `draw(plate, t)` gets the seconds it has been moving by itself.
function figure(name, draw, take) {
  const canvas = $(name), plate = new Plate(canvas), button = document.querySelector(`[data-play=${name}]`);
  let seen = false, moving = !calm.matches, t = 0, last = 0, asked = 0;
  const say = () => { if (button) button.textContent = moving ? "pause" : "play"; };
  const frame = (now) => {
    asked = 0;
    if (!seen) return;
    if (moving) t += Math.min(0.05, (now - last) / 1000);
    last = now;
    plate.fit();
    draw(plate, t);
    if (moving) again();
  };
  const again = () => { if (!asked && seen) asked = requestAnimationFrame(frame); };
  const start = (on) => { moving = on; last = performance.now(); say(); again(); };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = performance.now(); again(); }, { rootMargin: "80px" }).observe(canvas);
  new ResizeObserver(again).observe(canvas);
  if (button) button.onclick = () => start(!moving);
  if (take) {
    let held = false;
    const at = (e) => { const b = canvas.getBoundingClientRect(); take(between((e.clientX - b.left) / b.width, 0, 1), between((e.clientY - b.top) / b.height, 0, 1)); start(false); };
    canvas.addEventListener("pointerdown", (e) => { held = true; canvas.setPointerCapture(e.pointerId); at(e); });
    canvas.addEventListener("pointermove", (e) => { if (held || e.pointerType === "mouse") at(e); });
    canvas.addEventListener("pointerup", () => (held = false));
    canvas.addEventListener("pointercancel", () => (held = false));
    canvas.addEventListener("keydown", (e) => {
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (way) { e.preventDefault(); take(null, null, way); start(false); }
    });
  }
  say();
  return { again, moves: () => moving };
}

// ---------------------------------------------------------------- 1. two sheets, cut open and seen from the side

const LETTERS = "SOLAR";
function twoSheets() {
  const set = words([...LETTERS]), stamps = set.pictures.map((p) => stamp(p, set.w, set.h, 1));
  const n = LETTERS.length;
  let hand = null;
  figure("cut", (plate, t) => {
    const { w, h } = plate, g = plate.clear(), tight = w < 330;
    // How high the sun stands, from 0 to 1.
    const at = (0.5 - 0.5 * Math.cos(t * 0.26)) * (n - 1), low = Math.floor(at), part = at - low;
    // By itself it rests a little at each letter.
    const s = hand ?? (low + part * part * part * (part * (6 * part - 15) + 10)) / (n - 1);
    const pitch = Math.round(h / (tight ? 6 : 7)), strip = pitch / n, gap = pitch * 1.1, slit = strip;
    const x0 = Math.round(w * (tight ? 0.4 : 0.43)), x1 = Math.round(x0 + gap), wall = Math.round(w * (tight ? 0.68 : 0.69)), r = Math.round(between(h * 0.19, 20, 62));
    // The light of one slit goes over one pitch of the inner sheet, from the first strip to the last. It never bends.
    const drop = ((n - 1) / 2 - s * (n - 1)) * strip, slope = drop / gap, mid = h * 0.5;
    const sx = Math.round(r * (tight ? 1.1 : 1.35)), sy = mid - (x0 - sx) * slope;
    const beam = (xa, ya, xb, thick, tone) => { g.fillStyle = light(tone); g.beginPath(); g.moveTo(xa, ya); g.lineTo(xb, ya + (xb - xa) * slope); g.lineTo(xb, ya + (xb - xa) * slope + thick); g.lineTo(xa, ya + thick); g.fill(); };
    // The sun is so far away that all of its light comes in side by side.
    const open = Array(n).fill(0), first = -4, last = Math.ceil(h / pitch) + 4;
    for (let i = first; i <= last; i++) { beam(0, i * pitch - x0 * slope, x0, slit, 0.3); beam(0, i * pitch + slit - x0 * slope, x0, pitch - slit, 0.09); }
    g.globalCompositeOperation = "source-over"; g.fillStyle = "#000"; g.beginPath(); g.arc(sx, sy, r * 1.32, 0, 7); g.fill(); g.globalCompositeOperation = "lighter";
    putSun(g, sx, sy, r);
    for (let i = first; i <= last; i++) {
      const y = i * pitch, a = y + drop, b = a + slit;
      beam(x0 + 3, y, x1, slit, 0.66);
      // Which strips of the inner sheet it meets. The middle strip lies right behind the slit.
      for (let k = 0; k < n; k++) {
        const top = y + ((n - 1) / 2 - k) * strip, from = Math.max(a, top), to = Math.min(b, top + strip);
        if (to <= from) continue;
        if (i === 1) open[k] += (to - from) / slit;
        beam(x1 + 3, from, wall, to - from, 0.42);
      }
    }
    // Both sheets.
    g.globalCompositeOperation = "source-over";
    for (let i = first; i <= last; i++) {
      const y = i * pitch;
      g.fillStyle = paper(0.86); g.fillRect(x0 - 1, y + slit, 5, pitch - slit);
      for (let k = 0; k < n; k++) { g.fillStyle = open[k] > 0.02 ? light(0.35 + 0.65 * open[k]) : paper(k % 2 ? 0.34 : 0.6); g.fillRect(x1 - 1, y + ((n - 1) / 2 - k) * strip + 0.5, 6, Math.max(1, strip - 1)); }
    }
    g.fillStyle = paper(0.5); g.fillRect(wall, 0, 1, h);
    // The wall, turned towards us.
    const room = w - wall - 4, size = Math.min(room * 1.02, h * 0.9), high = (size * set.h) / set.w;
    g.fillStyle = "#000"; g.fillRect(wall + 1, 0, w - wall, h);
    g.globalCompositeOperation = "lighter"; g.imageSmoothingEnabled = true;
    open.forEach((v, k) => { if (v > 0.02) { g.globalAlpha = Math.min(1, v); g.filter = "none"; g.drawImage(stamps[k], wall + 2 + (room - size) / 2, mid - high / 2, size, high); } });
    g.globalAlpha = 1;
    plate.print();
    const most = open.indexOf(Math.max(...open));
    document.querySelectorAll("#cut-word span").forEach((e, k) => e.classList.toggle("on", k === most));
  }, (x, y, way) => { hand = way ? between((hand ?? 0.5) + (way[0] + way[1]) * 0.04, 0, 1) : between((y - 0.14) / 0.72, 0, 1); });
  $("cut-word").replaceChildren(...[...LETTERS].map((c) => Object.assign(document.createElement("span"), { textContent: c })));
}

// ---------------------------------------------------------------- 2. all pictures in one sheet

function oneSheet(page) {
  const film = bird(12, 1), birds = film.pictures;
  // Where birds fly: the middle in parts of the width and height, the size, and how far ahead the wings are.
  const flock = [[0.47, 0.52, 0.98, 0], [0.2, 0.3, 0.5, 4], [0.75, 0.24, 0.44, 7], [0.8, 0.7, 0.62, 2], [0.13, 0.76, 0.42, 9], [0.33, 0.14, 0.25, 5], [0.62, 0.9, 0.26, 10], [0.93, 0.36, 0.3, 3], [0.05, 0.42, 0.24, 8], [0.95, 0.88, 0.24, 6]];
  let which = "birds", hand = null, cache = null;
  const layers = (plate) => {
    const { w, h } = plate, scene = page.scene, own = which === "yours" && scene, key = `${w} ${h} ${which} ${own ? page.turn : 0}`;
    if (cache?.key === key) return cache;
    const list = own ? scene.pictures : birds, n = list.length, paints = Array.from({ length: n }, (_, k) => {
      const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d", { willReadFrequently: true });
      g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "lighter";
      const put = (p, pw, ph, x, y, size) => g.drawImage(stamp(p, pw, ph, 1), x - (size * pw) / ph / 2, y - size / 2, (size * pw) / ph, size);
      if (own) put(list[k], scene.w, scene.h, w / 2, h / 2, Math.min(h * 0.8, (w * 0.9 * scene.h) / scene.w));
      else for (const [x, y, size, ahead] of w < 420 ? flock.slice(0, 3) : flock) put(birds[(k + ahead) % n], film.w, film.h, x * w, (w < 420 && size > 0.9 ? 0.62 : y) * h, size * Math.min(h * 0.92, w * 0.5));
      return g.getImageData(0, 0, w, h).data;
    });
    // Strip beside strip: that is the inner sheet.
    const sheet = new Uint8Array(w * h), wide = Math.max(1, Math.round(12 / n));
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) sheet[i] = paints[((x / wide) | 0) % n][i * 4 + 1];
    return (cache = { key, n, wide, paints, sheet, own });
  };
  const fig = figure("lens", (plate, t) => {
    const { w, h } = plate, { n, wide, paints, sheet, own } = layers(plate), g = plate.clear();
    const [px, py] = hand ?? [0.5 + 0.4 * Math.sin(t * 0.33), 0.5 + 0.16 * Math.sin(t * 0.71)];
    const cx = px * w, cy = py * h, r = Math.min(h * 0.44, w * 0.34), k = own ? Math.min(n - 1, Math.floor(px * n)) : Math.floor(px * n * 4) % n;
    const d = g.getImageData(0, 0, w, h), out = d.data, now = paints[k];
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const q = own ? ((x - cx) / (w * 0.42)) ** 4 : ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
      if (q >= 1) { out[i * 4] = sheet[i] * 0.5 + 5; continue; }
      const mine = ((x / wide) | 0) % n === k;
      // At the rim the bare slits, further in what the size of the sun makes of them.
      if (q > 0.76) out[i * 4 + 1] = mine ? 70 + now[i * 4 + 1] * 0.7 : 0;
      else out[i * 4 + 1] = now[i * 4 + 1] * 0.98 + 13;
    }
    g.putImageData(d, 0, 0);
    plate.print();
    $("lens-now").textContent = `picture ${k + 1} of ${n}`;
  }, (x, y, way) => { const old = hand ?? [0.5, 0.5]; hand = way ? [between(old[0] + way[0] / 48, 0, 1), between(old[1] + way[1] * 0.06, 0, 1)] : [x, y]; });
  document.querySelectorAll("[name=sheet]").forEach((e) => (e.onchange = () => { which = e.value; $("lens-what").textContent = which === "yours" ? "the pictures you chose above, woven into one sheet." : "twelve pictures of a wing beat in one sheet."; fig.again(); }));
  return () => { if (which === "yours") fig.again(); };
}

// ---------------------------------------------------------------- 3. the sun at the same time of every day

/// Where the sun stands, in degrees. The same short formula that the program uses, for drawing only.
export function sunAt(date, lat, lon) {
  const rad = Math.PI / 180, d = (+date - Date.UTC(2000, 0, 1, 12)) / 864e5, mean = 280.46 + 0.9856474 * d, a = (357.528 + 0.9856003 * d) * rad;
  const l = (mean + 1.915 * Math.sin(a) + 0.02 * Math.sin(2 * a)) * rad, e = 23.439 * rad, ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(e) * Math.sin(l));
  const hour = (280.46062 + 360.98564737 * d + lon) * rad - ra, f = lat * rad;
  const high = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(hour));
  const from = Math.atan2(-Math.sin(hour) * Math.cos(dec), Math.cos(f) * Math.sin(dec) - Math.sin(f) * Math.cos(dec) * Math.cos(hour));
  return { high: high / rad, from: ((from / rad) % 360 + 360) % 360 };
}

function theYear(page) {
  const slide = $("year"), DAY = 864e5;
  let year = [];
  const fig = figure("eight", (plate) => {
    const { w, h } = plate, g = plate.clear();
    if (year.length) {
      const now = +slide.value, tight = w < 330, r = Math.round(between(h * 0.075, 11, 24)), floor = h - Math.round(h * 0.09), today = year[now];
      const top = Math.max(30, ...page.sky.map((q) => q.high)) + 6, k = (floor - 4) / top, wide = tight ? 100 : 128, px = (q) => w / 2 + (q.side / wide) * (w / 2), py = (q) => floor - q.high * k;
      // Heights every ten degrees, and the ground.
      for (let high = 10; high < top; high += 10) for (let x = 0; x < w; x += 8) { g.fillStyle = paper(0.4); g.fillRect(x, Math.round(floor - high * k), 1, 1); }
      for (let x = 0; x < w; x++) { const up = 3 + 3 * Math.sin(x * 0.021) + 2 * Math.sin(x * 0.057 + 1); g.fillStyle = paper(0.3); g.fillRect(x, floor + 3 - up * 0.6, 1, h); }
      // Every hour of the day has its own eight.
      for (const q of page.sky) if (q.high > 0) { g.fillStyle = paper(0.95); g.fillRect(Math.round(px(q)), Math.round(py(q)), 1, 1); }
      // The way of the sun through the chosen day.
      for (let m = -720; m <= 720; m += 3) { const q = page.sunOn(now, m); if (q.high > 0) { g.fillStyle = light(0.62); g.fillRect(Math.round(px(q)), Math.round(py(q)), 1, 1); } }
      if (today.high > -2) {
        const x = px(today), y = py(today);
        g.globalCompositeOperation = "source-over"; g.fillStyle = "#000"; g.beginPath(); g.arc(x, y, r * 1.25, 0, 7); g.fill(); g.globalCompositeOperation = "lighter";
        putSun(g, x, y, r);
      }
      g.globalCompositeOperation = "source-over";
      year.forEach((q, i) => {
        if (q.high <= 0) return;
        const inside = Math.hypot(px(q) - px(today), py(q) - py(today)) < r;
        g.fillStyle = inside ? "#000" : q.back > 0 ? light(1) : paper(1);
        const s = q.back > 0 ? 2.6 : i % 4 ? 0 : 1.4;
        if (s) { g.beginPath(); g.arc(px(q), py(q), inside ? 1.1 : s, 0, 7); g.fill(); }
      });
    }
    plate.print();
  });
  const tell = () => {
    const i = +slide.value, q = year[i];
    if (!q) return;
    const day = new Date(q.at).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    const cm = Math.round(Math.abs(q.higher) * 100), min = Math.round(q.later);
    $("eight-day").textContent = day.toLowerCase();
    $("eight-says").textContent = q.high <= 0 ? "the sun is not up at this hour." : i === 0 ? `the day it is made for. the sun stands ${Math.round(q.high)}° high.`
      : q.back <= 0 ? `the picture does not come. the sun stands ${Math.round(q.high)}° high, ${Math.abs(q.high - year[0].high) < 3 ? "but at another side" : q.high > year[0].high ? "too high" : "too low"}.`
      : `the picture comes ${min ? `${Math.abs(min)} minutes ${min > 0 ? "later" : "earlier"}` : "at the same time"}, ${cm ? `${cm} cm ${q.higher > 0 ? "higher" : "lower"}` : "at the same height"}, ${q.back > 0.985 ? "whole" : `${Math.round(q.back * 100)} % of it`}.`;
  };
  slide.oninput = () => { tell(); fig.again(); };
  /// Reads the year again after a new design.
  return () => {
    if (!page.scene) return;
    const { wish, room } = page, at = page.at0 + page.scene.times[0] * 60000;
    page.sunOn = (i, minutes = 0) => { const s = sunAt(at + i * DAY + minutes * 60000, wish.lat, wish.lon); return { high: s.high, side: ((s.from - wish.facing + 540) % 360) - 180 }; };
    page.sky = Array.from({ length: 23 * 92 }, (_, i) => page.sunOn((i % 92) * 4, (Math.floor(i / 92) - 11) * 60)).filter((q, i) => q.high > 0 && Math.floor(i / 92) !== 11);
    year = Array.from({ length: 365 }, (_, i) => { const back = i ? room.again(0, i) : { later: 0, higher: 0, whole: 1 }; return { ...page.sunOn(i), at: at + i * DAY, back: back?.whole ?? 0, later: back?.later ?? 0, higher: back?.higher ?? 0 }; });
    $("eight-time").textContent = clock((at - moment(wish.date, 0, wish.zone)) / 60000);
    const good = year.filter((q) => q.back > 0.8).length;
    $("eight-good").textContent = `${good} days a year`;
    tell(); fig.again();
  };
}

// ---------------------------------------------------------------- the end of the day

function sunset() {
  figure("set", (plate, t) => {
    const { w, h } = plate, g = plate.clear(), r = Math.round(Math.min(h * 0.42, w * 0.3)), sea = Math.round(h * 0.68), x = w / 2;
    putSun(g, x, sea - r * 0.1, r);
    g.globalCompositeOperation = "source-over"; g.fillStyle = "#000"; g.fillRect(0, sea, w, h); g.globalCompositeOperation = "lighter";
    for (let y = sea; y < h; y++) {
      const f = (y - sea) / (h - sea), half = r * (0.98 - 0.5 * f);
      for (let q = -half; q < half; q += 1) { const v = 0.5 + 0.5 * Math.sin(q * 0.09 * (1.4 - f) + y * 1.9 + t * 0.9) * Math.sin(y * 0.8 - t * 1.3 + q * 0.021); if (v > 0.42 + 0.3 * f) { g.fillStyle = light((1 - f * 0.75) * v * (1 - Math.abs(q / half) ** 3)); g.fillRect(x + q, y, 1, 1); } }
    }
    // The sea: lines that lie further apart the nearer they are, and thin out to the sides.
    for (let y = sea, k = 1; y < h; y += k, k += 1) for (let q = (y * 13) % 7, n = 0; q < w; n++) { const v = Math.abs(Math.sin(n * 12.9898 + y * 78.233) * 43758.5453) % 1, away = Math.abs(q - x) / (w / 2), long = 3 + Math.round(v * (4 + k * 3)); if (v > 0.12 + away * 0.6 + ((y - sea) / (h - sea)) * 0.2) { g.fillStyle = paper(1); for (let m = 0; m < long; m += 2) g.fillRect(q + m, y, 1, 1); } q += long + 3 + k; }
    plate.print();
  });
}

/// Starts all of them. `page` gives them the room and the design of the moment. Call the answer after every new design.
export function figures(page) {
  twoSheets();
  sunset();
  const sheet = oneSheet(page), year = theYear(page);
  return () => { sheet(); year(); };
}
