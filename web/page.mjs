import { openRoom } from "./viewer.mjs";
import { words, bird, fromFile, example, PAD } from "./pictures.mjs";
import { CITIES, byZone, moment, clock, wayOf } from "./places.mjs";
import { Plate, light as sunlit, paper } from "./engrave.mjs";
import { figures } from "./figures.mjs";

const $ = (id) => document.getElementById(id);
const canvasBox = $("view");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const start = byZone();
/// Everything that makes a design. The link holds it too.
const wish = { kind: "words", text: "HELLO\nSUN", lat: start.latitude, lon: start.longitude, zone: start.zone, date: today(), facing: start.latitude > 0 ? 180 : 0, first: null, wide: 2.8, high: 2.2, sill: 0.4, away: 3.8, drawings: null };
let order = 0;
let room = null, scene = null, light = null, time = 720, playing = 0, still = false;

// ---------------------------------------------------------------- what the sun draws

const blank = () => new Uint8Array(PAD.w * PAD.h);
let frames = [example()], frame = 0;

/// Pictures and how many minutes lie between them.
function pictures() {
  if (wish.kind === "bird") return { ...bird(12, 2), step: 5, pitch: 0.016 };
  if (wish.kind === "clock") return { clock: true, w: 0, step: 10, pitch: 0.02 };
  if (wish.kind === "draw") return { ...PAD, pictures: frames, step: frames.length > 4 ? 6 : frames.length > 2 ? 15 : 30, pitch: 0.016 };
  const list = wish.text.split("\n").map((t) => t.trim()).filter(Boolean).slice(0, 8);
  return { ...words(list.length ? list : ["?"]), step: list.length > 5 ? 30 : 60, pitch: 0.016 };
}

const GRID = 10;
/// Where the sun can put a picture of this shape, every ten minutes of the day.
const lookThrough = (shape) => room.day({ latitude: wish.lat, longitude: wish.lon, facing: wish.facing, from: moment(wish.date, 0, wish.zone), step: GRID, n: 1440 / GRID, shape });

/// The start for which the smallest of `n` pictures is largest.
function bestStart(n, step) {
  let best = null, most = 0;
  for (let i = 0; i < light.length; i++) {
    let least = Infinity;
    for (let k = 0; k < n && least > most; k++) { const at = light[Math.round(i + (k * step) / GRID)]; least = at?.on && at.on === light[i].on ? Math.min(least, at.good) : 0; }
    // Of equally good starts the one closest to noon.
    if (least > most * 1.01) { most = least; best = i * GRID; }
  }
  return best;
}

function design() {
  let p = pictures(), first = wish.first;
  light = lookThrough(p.clock ? 2.4 : p.w / p.h);
  if (p.clock) {
    // As many pictures as there is wall and light for, and never more than a screen can keep apart.
    const good = light.map((d, i) => ({ ...d, at: i * GRID })).filter((d) => d.on && d.on !== "floor");
    let run = [], best = [];
    for (const d of good) { run = run.length && run.at(-1).on === d.on && d.at - run.at(-1).at === GRID ? [...run, d] : [d]; if (run.length > best.length) best = run; }
    for (const most of [36, 28, 22, 16, 10]) {
      const extra = Math.max(0, best.length - most), some = best.slice(Math.floor(extra / 2), best.length - Math.ceil(extra / 2));
      if (some.length && hang({ ...words(some.map((d) => clock(d.at))), step: 10, pitch: 0.024 }, some[0].at, 10)) return true;
    }
    return fail();
  }
  let step = p.step;
  if (first === null) for (; (first = bestStart(p.pictures.length, step)) === null && step > 5; step /= 2);
  return first !== null && hang(p, first, step) ? true : fail();
}

/// Works out the screen and hangs it up. False if there is none.
function hang(p, first, step) {
  const times = p.pictures.map((_, i) => first + i * step);
  const ask = { latitude: wish.lat, longitude: wish.lon, facing: wish.facing, moments: times.map((t) => moment(wish.date, t, wish.zone)), w: p.w, h: p.h, pictures: p.pictures, row: 0.008, scatter: wish.kind === "words" || (wish.kind === "draw" && p.pictures.length < 5) };
  if (![p.pitch, 0.024, 0.032].some((pitch) => room.design({ ...ask, pitch }))) return false;
  scene = { ...p, times, facts: room.facts() };
  $("note").textContent = "";
  $("span").textContent = `from ${clock(times[0])} to ${clock(times.at(-1))}.`;
  $("build").disabled = $("build-too").disabled = $("kit").disabled = false;
  drawDay();
  return true;
}

function fail() {
  const sun = light.some((d) => d.on);
  $("note").textContent = sun ? "The sun cannot draw that many pictures at that time. Take fewer, or let the page find the best time under “Your window”." : `On this day the sun does not reach far enough into a window that looks ${wayOf(wish.facing)}. Turn the window or choose another day.`;
  $("build").disabled = $("build-too").disabled = $("kit").disabled = true;
  drawDay();
  return false;
}

// ---------------------------------------------------------------- the day at the bottom

const range = () => {
  const up = light.map((d, i) => (d.high > -2 ? i * GRID : null)).filter((x) => x !== null);
  return up.length ? [Math.max(0, up[0] - 10), Math.min(1439, up.at(-1) + 10)] : [0, 1439];
};
const thumb = (p, w, h) => {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d"), d = g.createImageData(w, h);
  for (let i = 0; i < p.length; i++) { d.data[i * 4] = p[i]; d.data[i * 4 + 1] = p[i] * 0.69; d.data[i * 4 + 2] = p[i] * 0.13; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0);
  return c;
};

const arc = new Plate($("arc"));
function drawDay() {
  const [a, b] = range(), t = $("time");
  t.min = a; t.max = b;
  const marks = $("marks");
  marks.replaceChildren();
  const wideOne = scene ? (26 * scene.w) / scene.h + 6 : 0, many = scene && (scene.times.length > 6 || wideOne > marks.clientWidth / 2 || (scene.times.length > 1 && ((scene.times[1] - scene.times[0]) / (b - a)) * marks.clientWidth < wideOne));
  scene?.times.forEach((at, i) => {
    const m = document.createElement("button");
    m.type = "button"; m.style.left = many ? `${((at - a) / (b - a)) * 100}%` : `clamp(${wideOne / 2}px, ${((at - a) / (b - a)) * 100}%, 100% - ${wideOne / 2}px)`; m.title = clock(at); m.setAttribute("aria-label", `Go to ${clock(at)}`);
    if (many) m.className = "small"; else m.append(thumb(scene.pictures[i], scene.w, scene.h));
    m.onclick = () => { stop(); go(at); };
    marks.append(m);
  });
  // The height of the sun as grain: dense where it draws on a wall, thin where only on the floor or not at all.
  arc.fit();
  const g = arc.clear(), w = arc.w, h = arc.h - Math.round(13 / arc.grainSize), top = Math.max(20, ...light.map((d) => d.high));
  for (let x = 0; x < w; x++) {
    const d = light[Math.round((a + ((b - a) * x) / w) / GRID)];
    if (!d || d.high <= 0) continue;
    const up = (d.high / top) * (h - 4), wall = d.on && d.on !== "floor";
    for (let y = 0; y < up; y += 2) { g.fillStyle = wall ? sunlit(0.1 + 0.42 * (y / up) ** 1.6) : paper(0.05 + 0.2 * (y / up) ** 2); g.fillRect(x, h - y - 2, 1, 2); }
    g.fillStyle = wall ? sunlit(1) : paper(0.55); g.fillRect(x, Math.round(h - up), 1, 1);
  }
  arc.print();
}

function go(minutes, passes = 6) {
  const [a, b] = range();
  time = Math.min(b, Math.max(a, minutes));
  $("time").value = time;
  $("now").textContent = clock(time);
  if (follows && !turned && scene) stand();
  want(passes);
}

/// Plays fast where nothing happens and lingers where the sun draws.
function play() {
  const [a, b] = range(), t = scene.times, step = t.length > 1 ? t[1] - t[0] : 60, film = step < 30;
  const from = Math.max(a, t[0] - (film ? 20 : 45)), to = Math.min(b, t.at(-1) + (wish.kind === "clock" ? 0 : film ? 20 : 45));
  if (time >= to - 1 || time < from) go(from, 8);
  $("play").className = "on"; $("play").ariaLabel = "Pause";
  let last = performance.now();
  const id = (playing = Math.random());
  const tick = (now) => {
    if (playing !== id) return;
    if (!seen) { last = now; return void requestAnimationFrame(tick); }
    const s = Math.min(0.05, (now - last) / 1000);
    last = now;
    const off = Math.min(...t.map((x) => Math.abs(x - time)));
    const speed = film ? (step * 5) * (0.35 + 1.3 * Math.min(1, off / step * 2)) : 1.5 + 26 * Math.min(1, (off / 14) ** 2);
    if (time >= to) return stop();
    go(time + s * speed, 2);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function stop() { playing = 0; $("play").className = ""; $("play").ariaLabel = "Play the day"; }

// ---------------------------------------------------------------- looking around

const look = { eye: [0.8, 1.4, 4.6], yaw: 0, pitch: 0, fov: 62 };
/// True once the visitor chose where to look: from then on a new word does not move the view.
let turned = false;
/// True if the pictures lie too far apart to show all, so the view goes along with the time.
let follows = false;
const small = matchMedia("(max-width: 820px)");
/// The size of the canvas, and the part of it that nothing covers.
const box = () => ({ w: canvasBox.clientWidth, h: canvasBox.clientHeight });
function free() {
  const { w, h } = box(), at = canvasBox.getBoundingClientRect(), panel = $("maker").getBoundingClientRect();
  if (small.matches) return { left: 14, right: w - 14, top: 44, bottom: h - 14 };
  return { left: panel.right - at.left + 36, right: w - 40, top: 76, bottom: h - 150 };
}
/// Stands where both the beam and the picture can be seen.
function stand() {
  turned = follows = false;
  const deep = Math.max(wish.wide + 2.4, 5.2), all = scene?.facts.places ?? [], n = Math.max(1, all.length);
  const at = all.length ? ["x", "y", "z"].map((k) => all.reduce((s, p) => s + p[k], 0) / n) : [wish.away, 1.1, deep / 2];
  const side = all.length && all[0].on !== "back";
  look.eye = [wish.away * (side ? 0.6 : 0.2), 1.45, at[2] < deep * 0.62 ? deep - 0.55 : 0.55];
  const d = at.map((v, i) => v - look.eye[i]);
  look.yaw = Math.atan2(d[0], -d[2]); look.pitch = Math.atan2(d[1] * 0.5, Math.hypot(d[0], d[2]));
  look.fov = 60;
  if (!all.length) return;
  const { yaw, pitch } = look;
  // On a small screen each picture gets all the room, and the view goes from one to the next.
  if (fit(all) && (!small.matches || all.length === 1 || look.fov <= WIDE)) return;
  Object.assign(look, { yaw, pitch }); follows = true;
  fit([placeNow()]);
}
/// Where the picture of this minute is, on its way from one place to the next.
function placeNow() {
  const t = scene.times, all = scene.facts.places, k = Math.max(0, t.findLastIndex((at) => at <= time)), p = all[k], q = all[k + 1];
  if (!q || time <= t[k]) return p;
  const f = (time - t[k]) / (t[k + 1] - t[k]);
  if (p.on !== q.on) return f < 0.5 ? p : q;
  return { on: p.on, ...Object.fromEntries(["x", "y", "z", "halfW", "halfH"].map((n) => [n, p[n] + (q[n] - p[n]) * f])) };
}
/// Turns and widens the view until these places fit into the free part. False if they are too far apart.
const WIDE = 52, MOST = 84;
function fit(all) {
  const corners = all.flatMap((p) => [-1, 1].flatMap((a) => [-1, 1].map((b) =>
    p.on === "floor" ? [p.x + b * p.halfH, p.y, p.z + a * p.halfW] : p.on === "back" ? [p.x, p.y + b * p.halfH, p.z + a * p.halfW] : [p.x + a * p.halfW, p.y + b * p.halfH, p.z])));
  const { left, right, top, bottom } = free(), { w, h } = box();
  // Each step puts the middle where it belongs; turning changes the outline a little, so a few steps are needed.
  let need = 0;
  for (let i = 0; i < 12; i++) {
    const cy = Math.cos(look.yaw), sy = Math.sin(look.yaw), cp = Math.cos(look.pitch), sp = Math.sin(look.pitch);
    const seen = corners.map((c) => {
      const [x, y, z] = c.map((v, k) => v - look.eye[k]), ahead = x * sy - z * cy, depth = Math.max(0.1, ahead * cp + y * sp);
      return [(x * cy + z * sy) / depth, (y * cp - ahead * sp) / depth];
    });
    const [x0, x1, y0, y1] = [0, 1].flatMap((k) => [Math.min(...seen.map((q) => q[k])), Math.max(...seen.map((q) => q[k]))]);
    need = (Math.atan(h / 2 / Math.min((right - left) / (x1 - x0), (bottom - top) / (y1 - y0))) * 360) / Math.PI;
    look.fov = Math.max(WIDE, Math.min(MOST, need));
    const scale = h / 2 / Math.tan((look.fov * Math.PI) / 360);
    look.yaw += Math.atan((x0 + x1) / 2) - Math.atan(((left + right) / 2 - w / 2) / scale);
    look.pitch += Math.atan((y0 + y1) / 2) - Math.atan((h / 2 - (top + bottom) / 2) / scale);
  }
  return need <= MOST;
}
const target = () => { const c = Math.cos(look.pitch); return [look.eye[0] + Math.sin(look.yaw) * c, look.eye[1] + Math.sin(look.pitch), look.eye[2] - Math.cos(look.yaw) * c]; };
const turn = (x, y) => { turned = true; look.yaw += x; look.pitch = Math.max(-1.2, Math.min(1.2, look.pitch + y)); want(0); };
const fingers = new Map();
canvasBox.onpointerdown = (e) => { canvasBox.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); };
canvasBox.onpointermove = (e) => {
  const p = fingers.get(e.pointerId);
  if (!p) return;
  const k = (look.fov / box().h) * (Math.PI / 180);
  if (fingers.size === 1) turn(-(e.clientX - p[0]) * k, (e.clientY - p[1]) * k);
  else { const o = [...fingers].find(([id]) => id !== e.pointerId)[1], was = Math.hypot(p[0] - o[0], p[1] - o[1]), is = Math.hypot(e.clientX - o[0], e.clientY - o[1]); zoom(was / Math.max(is, 1)); }
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
};
canvasBox.onpointerup = canvasBox.onpointercancel = (e) => fingers.delete(e.pointerId);
const zoom = (by) => { turned = true; look.fov = Math.max(18, Math.min(88, look.fov * by)); want(0); };
// The page scrolls, so the wheel only zooms with a pinch or the control key.
canvasBox.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
canvasBox.onkeydown = (e) => {
  const way = { ArrowLeft: [-0.06, 0], ArrowRight: [0.06, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
  if (way) { e.preventDefault(); turn(...way); } else if (e.key === "+" || e.key === "-") zoom(e.key === "+" ? 0.92 : 1.08);
};

// ---------------------------------------------------------------- drawing the room

let asked = 0, passes = 0, rest = 0;
/// Nothing is drawn while the room is out of sight.
let seen = true;
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) want(0); }).observe(canvasBox);
/// Draws soon. After the sun moved, the light needs a few more frames to settle.
function want(more) {
  passes = Math.max(passes, more);
  if (more) rest = 24;
  if (!asked && !still) asked = requestAnimationFrame(frameNow);
}
function frameNow() {
  asked = 0;
  if (!room || !seen) return;
  const n = passes || (rest ? 1 : 0);
  passes = 0;
  if (rest) rest--;
  try { room.draw({ eye: look.eye, at: target(), fov: look.fov, date: moment0 + time * 60000, passes: n, haze: +$("haze").value }); } catch (x) { return broken(x); }
  if (rest) want(0);
}
let moment0 = 0;

function fitCanvas() {
  const { w, h } = box(), r = Math.min(devicePixelRatio, 2, Math.sqrt(3.2e6 / Math.max(1, w * h)));
  return [Math.max(64, Math.round(w * r)), Math.max(64, Math.round(h * r))];
}
let turnOf = 0;
/// Builds the room anew, after the window changed or the graphics chip gave up.
async function build(keepView) {
  const mine = ++turnOf;
  room?.close(); room = null;
  const [width, height] = fitCanvas();
  const made = await openRoom({ canvas: canvasBox, width, height, size: [wish.wide, wish.high, wish.sill, wish.away], order, backend: new URLSearchParams(location.search).get("backend") ?? "auto", onLost: () => build(true).catch(broken) });
  if (mine !== turnOf) return made.close();
  room = made;
  await renew(keepView);
}
/// A new design in the same room.
async function renew(keepView) {
  if (!room) return;
  moment0 = moment(wish.date, 0, wish.zone).getTime();
  describe();
  if (design()) {
    // The armchair must not stand in the light.
    const deep = Math.max(wish.wide + 2.4, 5.2), near = scene.facts.places.some((p) => p.on === "right" || (p.on !== "left" && p.z + p.halfW > deep - 1.3)), far = scene.facts.places.some((p) => p.on === "left" || (p.on !== "right" && p.z - p.halfW < 1.3));
    const want = near && far ? 2 : near ? 1 : far ? 0 : order;
    if (want !== order) { order = want; return build(keepView); }
    if (!keepView || !turned) stand();
    tell();
  }
  // A new design shows itself: the sun goes to the picture closest to where it was.
  go(scene ? scene.times.reduce((p, t) => (Math.abs(t - time) < Math.abs(p - time) ? t : p)) : time, 24);
  remember();
}
let soon = 0;
const later = (keepView = true) => { clearTimeout(soon); soon = setTimeout(() => renew(keepView), 160); };
function broken(x) { console.error(x); $("note").textContent = "The room could not be drawn on this device. It needs WebGPU or WebGL 2."; $("build").disabled = $("build-too").disabled = $("kit").disabled = $("play").disabled = true; }
new ResizeObserver(() => { if (!room || !scene) return; room.resize(...fitCanvas()); if (!turned) stand(); drawDay(); want(0); }).observe(canvasBox);

/// Tells the rest of the page about a new design.
function tell() {
  const f = scene.facts, mm = (x, n) => `${(x * 1000).toFixed(n)} mm`;
  document.querySelectorAll(".gap").forEach((e) => (e.textContent = mm(f.gap, 1)));
  document.querySelectorAll(".slit").forEach((e) => (e.textContent = mm(f.slit, 2)));
  document.querySelectorAll(".pitch").forEach((e) => (e.textContent = mm(f.pitch, 0)));
  document.querySelectorAll(".when").forEach((e) => (e.textContent = clock(scene.times[0])));
  page.turn++;
  refresh();
}
const page = { get room() { return room; }, get scene() { return scene; }, get wish() { return wish; }, get at0() { return moment0; }, turn: 0 };
const refresh = figures(page);

// ---------------------------------------------------------------- the panel

function describe() {
  const city = CITIES.find((c) => Math.abs(c.latitude - wish.lat) < 0.02 && Math.abs(c.longitude - wish.lon) < 0.02);
  const day = new Date(wish.date + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  $("place-now").textContent = `${city?.name ?? `${wish.lat}, ${wish.lon}`}, ${day}. the window looks ${wayOf(wish.facing)}.`.toLowerCase();
  $("city").value = city?.name ?? "";
  $("lat").value = wish.lat; $("lon").value = wish.lon; $("date").value = wish.date; $("facing").value = wish.facing; $("way").textContent = wayOf(wish.facing);
  for (const k of ["wide", "high", "sill", "away"]) $(k).value = wish[k];
  $("text").value = wish.text;
  document.querySelector(`[name=kind][value=${wish.kind}]`).checked = true;
  document.querySelectorAll("[data-for]").forEach((e) => (e.hidden = e.dataset.for !== wish.kind));
}
$("city").append(new Option("Another place", ""), ...CITIES.map((c) => new Option(c.name, c.name)));
/// Is this a day of the calendar that the sun is known for? There is no 31 February.
const isDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d) && d >= $("date").min && d <= $("date").max && new Date(Date.parse(d) || 0).toISOString().startsWith(d);
document.querySelectorAll("[name=kind]").forEach((e) => (e.onchange = () => { wish.kind = e.value; wish.first = null; stop(); renew(false).then(() => { go(scene.times[0]); if (wish.kind === "bird" || wish.kind === "clock") play(); }); }));
$("text").oninput = () => { wish.text = $("text").value; stop(); later(); };
$("city").onchange = () => { const c = CITIES.find((x) => x.name === $("city").value); if (c) { Object.assign(wish, { lat: c.latitude, lon: c.longitude, zone: c.zone, first: null }); later(false); } };
const number = (id, key) => ($(id).onchange = () => { const e = $(id), v = Math.min(+e.max, Math.max(+e.min, +e.value)); if (Number.isFinite(v) && e.value !== "") { wish[key] = v; wish.first = null; return true; } e.value = wish[key]; });
for (const [id, key] of [["lat", "lat"], ["lon", "lon"]]) { number(id, key); const f = $(id).onchange; $(id).onchange = () => f() && later(false); }
for (const id of ["wide", "high", "sill", "away"]) { number(id, id); const f = $(id).onchange; $(id).onchange = () => f() && build(false).catch(broken); }
$("date").onchange = () => { if (isDay($("date").value)) { wish.date = $("date").value; wish.first = null; later(false); } };
// Only when the field is left: on the way to 2027 there is a year 2, 20 and 202.
$("date").onblur = () => { $("date").value = wish.date; };
$("facing").oninput = () => { wish.facing = +$("facing").value; wish.first = null; $("way").textContent = wayOf(wish.facing); later(false); };
$("first").onchange = () => { const [h, m] = $("first").value.split(":").map(Number); if (Number.isFinite(h)) { wish.first = h * 60 + m; later(false); } };
$("auto").onclick = () => { wish.first = null; renew(false).then(() => scene && go(scene.times[0])); };
$("haze").oninput = () => want(0);
$("time").oninput = () => { stop(); go(+$("time").value, 3); };
$("play").onclick = () => (playing ? stop() : scene && play());

// ---------------------------------------------------------------- the drawing pad

const pad = $("pad"), ink = pad.getContext("2d", { willReadFrequently: true });
function showPad() {
  const d = ink.createImageData(PAD.w, PAD.h), before = frames[frame - 1];
  // The picture before shines through, as on tracing paper.
  for (let i = 0; i < frames[frame].length; i++) { const v = frames[frame][i], o = before ? before[i] * 0.22 : 0; d.data.set([Math.max(v, o), Math.max(v * 0.69, o * 0.6), Math.max(v * 0.13, o * 0.5), 255], i * 4); }
  ink.putImageData(d, 0, 0);
  $("frames").replaceChildren(...frames.map((f, i) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-pressed", i === frame); b.setAttribute("aria-label", `Picture ${i + 1}`); b.append(thumb(f, PAD.w, PAD.h)); b.onclick = () => { frame = i; showPad(); if (scene?.times[i] !== undefined) go(scene.times[i]); }; return b; }));
  $("drop").disabled = frames.length < 2; $("add").disabled = frames.length >= 12;
}
function dab(x0, y0, x1, y1, off) {
  const f = frames[frame], r = 5.5, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1;
  for (let i = 0; i <= n; i++) {
    const cx = x0 + ((x1 - x0) * i) / n, cy = y0 + ((y1 - y0) * i) / n;
    for (let y = Math.max(0, Math.floor(cy - r - 1)); y < Math.min(PAD.h, cy + r + 2); y++) for (let x = Math.max(0, Math.floor(cx - r - 1)); x < Math.min(PAD.w, cx + r + 2); x++) {
      const v = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy))) * 255, at = y * PAD.w + x;
      f[at] = off ? Math.min(f[at], 255 - v) : Math.max(f[at], v);
    }
  }
}
let stroke = null;
const onPad = (e) => { const b = pad.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * PAD.w, ((e.clientY - b.top) / b.height) * PAD.h]; };
pad.onpointerdown = (e) => { pad.setPointerCapture(e.pointerId); stop(); stroke = onPad(e); dab(...stroke, ...stroke, e.button === 2 || e.shiftKey); showPad(); };
pad.onpointermove = (e) => { if (!stroke) return; const p = onPad(e); dab(...stroke, ...p, e.buttons === 2 || e.shiftKey); stroke = p; showPad(); };
pad.onpointerup = pad.onpointercancel = () => { if (stroke) { stroke = null; later(); } };
pad.oncontextmenu = (e) => e.preventDefault();
$("add").onclick = () => { frames.splice(++frame, 0, blank()); showPad(); later(); };
$("wipe").onclick = () => { frames[frame] = blank(); showPad(); later(); };
$("drop").onclick = () => { frames.splice(frame, 1); frame = Math.max(0, frame - 1); showPad(); later(); };
$("file").onchange = async () => { const f = $("file").files[0]; $("file").value = ""; if (!f) return; try { frames[frame] = await fromFile(f); showPad(); later(); } catch { $("note").textContent = "This file is not a picture that the browser can read."; } };

// ---------------------------------------------------------------- the sheets

// The film waits behind one button. At its end the button is back.
const film = $("film"), roll = $("roll");
const waiting = (on) => { film.controls = !on; roll.hidden = !on; };
waiting(true);
// With a keyboard the player takes over from the button. A finger or a mouse needs no frame around it.
roll.onclick = (e) => { waiting(false); if (!e.detail) film.focus({ preventScroll: true }); film.play().catch(() => {}); };
film.onended = () => { film.load(); waiting(true); };
$("film-link").onclick = (e) => { e.preventDefault(); stop(); film.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); roll.onclick(e); };
$("build-too").onclick = () => $("build").click();
$("build").onclick = () => {
  stop();
  const f = room.facts(), mm = (x, n = 1) => `${(x * 1000).toFixed(n)} mm`;
  $("sizes").textContent = `Each ${Math.round((wish.wide - 0.1) * 100)} × ${Math.round((wish.high - 0.1) * 100)} cm, ${mm(f.gap)} apart. The outer one has a slit of ${mm(f.slit, 2)} every ${mm(f.pitch, 0)}. The pictures are ${Math.round(f.places[0].halfW * 200)} cm wide on the ${{ back: "wall opposite the window", left: "left wall", right: "right wall", floor: "floor" }[f.places[0].on]}.`;
  document.querySelector(".half").textContent = mm(f.slit / 2, 2);
  document.querySelector(".slip").textContent = ((n) => `${n} minute${n > 1 ? "s" : ""}`)(Math.max(1, Math.round(f.stay / 2)));
  // The same light falls through the same slits again after one pitch.
  const back = (f.stay * f.pitch) / f.slit / 60;
  $("back").textContent = back < 12 ? `On the same day the pictures come again about ${back.toFixed(back < 3 ? 1 : 0)} hours earlier and later, if the sun still reaches the window. Then they lie elsewhere and are partly cut off.` : "";
  $("again").replaceChildren(...[1, 7, 14, 30].map((n) => {
    const a = room.again(0, n), tr = document.createElement("tr"), cells = a ? [`${n} ${n > 1 ? "days" : "day"}`, clock(((moment0 + scene.times[0] * 60000 + n * 864e5 + a.later * 60000 - moment(addDays(wish.date, n), 0, wish.zone).getTime()) / 60000)), Math.abs(a.higher) < 0.005 ? "same" : `${Math.round(Math.abs(a.higher) * 100)} cm ${a.higher > 0 ? "higher" : "lower"}`, `${Math.round(a.whole * 100)} %`] : [`${n} days`, "not on this day", "", ""];
    tr.append(...cells.map((t) => Object.assign(document.createElement("td"), { textContent: t })));
    return tr;
  }));
  $("sheets").showModal();
  detail(f);
};
const addDays = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

/// Holes of a sheet from its SVG, as [x, y, x1, y1] in millimetres from the top left.
const holes = (svg) => [...svg.slice(svg.lastIndexOf('d="')).matchAll(/M([\d.]+) ([\d.]+)H([\d.]+)V([\d.]+)/g)].map((m) => m.slice(1).map(Number));
function detail(f) {
  const c = $("detail"), r = devicePixelRatio, w = (c.width = c.clientWidth * r), h = (c.height = c.clientHeight * r), g = c.getContext("2d");
  const read = (i) => holes(new TextDecoder().decode(room.sheet(i, 0))), inner = read(1), outer = read(0);
  $("count").textContent = (inner.length + outer.length).toLocaleString("en");
  // Around the middle of the first picture's holes, 240 mm wide.
  const x0 = inner.reduce((s, q) => s + q[0], 0) / inner.length - 120, k = w / 240, y0 = inner.reduce((s, q) => s + q[1], 0) / inner.length - h / k / 2;
  const put = (list, colour) => { g.fillStyle = colour; for (const [a, b, e, d] of list) if (e > x0 && a < x0 + 240 && d > y0 && b < y0 + h / k) g.fillRect((a - x0) * k, (b - y0) * k, (e - a) * k, (d - b) * k); };
  put(outer, "#e9e4da52"); put(inner, "#ffb020");
}
document.querySelectorAll("[data-sheet]").forEach((b) => (b.onclick = () => {
  const kind = +b.dataset.kind;
  save(room.sheet(+b.dataset.sheet, kind), ["image/svg+xml", "application/dxf", "application/pdf"][kind], `sunreel-${+b.dataset.sheet ? "inner" : "outer"}.${["svg", "dxf", "pdf"][kind]}`);
}));
$("kit").onclick = $("kit-too").onclick = () => {
  // Two neighbours of the bird look almost the same. Its fourth picture has the wings on the other side.
  const { pictures: all, w, h } = scene, other = all[wish.kind === "bird" ? 3 : 1] ?? new Uint8Array(w * h);
  save(room.kit(all[0], other, w, h), "application/pdf", "sunreel-test-kit.pdf");
};
function save(bytes, type, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---------------------------------------------------------------- the link

const packed = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new S("deflate-raw"))).arrayBuffer());
let link = 0;
/// Keeps the design in the address of the page, so that it can be shared.
async function remember() {
  const mine = ++link, q = new URLSearchParams();
  for (const k of ["kind", "text", "lat", "lon", "zone", "date", "facing", "first", "wide", "high", "sill", "away"]) if (wish[k] !== null && (k !== "text" || wish.kind === "words")) q.set(k, wish[k]);
  if (wish.kind === "draw") {
    const bits = new Uint8Array((frames.length * PAD.w * PAD.h) / 8);
    frames.forEach((f, n) => f.forEach((v, i) => { if (v > 127) bits[(n * f.length + i) >> 3] |= 1 << (i & 7); }));
    q.set("film", btoa(String.fromCharCode(...(await packed(bits, CompressionStream)))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", ""));
  }
  if (mine === link) history.replaceState(null, "", "#" + q);
}
async function recall() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (!q.size) return;
  if (["words", "draw", "clock", "bird"].includes(q.get("kind"))) wish.kind = q.get("kind");
  if (q.get("text")) wish.text = q.get("text").slice(0, 120);
  for (const k of ["lat", "lon", "facing", "wide", "high", "sill", "away"]) { const e = $(k), v = parseFloat(q.get(k)); if (Number.isFinite(v)) wish[k] = Math.min(+e.max, Math.max(+e.min, v)); }
  if (isDay(q.get("date"))) wish.date = q.get("date");
  if (/^\d{1,4}$/.test(q.get("first")) && +q.get("first") < 1440) wish.first = +q.get("first");
  try { new Intl.DateTimeFormat("en", { timeZone: q.get("zone") }); if (q.get("zone")) wish.zone = q.get("zone"); } catch {}
  if (q.get("film")) try {
    const bits = await packed(Uint8Array.from(atob(q.get("film").replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)), DecompressionStream);
    const size = (PAD.w * PAD.h) / 8, n = Math.min(12, Math.floor(bits.length / size));
    if (n) frames = Array.from({ length: n }, (_, k) => Uint8Array.from({ length: PAD.w * PAD.h }, (_, i) => ((bits[k * size + (i >> 3)] >> (i & 7)) & 1) * 255));
  } catch {}
}

const shared = location.hash.length > 1;
await recall();
showPad();
try {
  await build(false);
  if (scene) go(scene.times[0], 40);
  // The first visit starts with the day going by.
  if (scene && !shared && !matchMedia("(prefers-reduced-motion: reduce)").matches) play();
  // For the film of the page: draws exactly one picture of one moment.
  window.sunreel = { room: () => room, scene: () => scene, look, wish, go, stop, renew, hold: (on) => (still = on), shot: (m, more = {}) => { time = m; room.draw({ eye: look.eye, at: target(), fov: look.fov, date: moment0 + m * 60000, passes: 24, haze: +$("haze").value, ...more }); return room.facts().change; } };
  window.result = { state: "done", backend: room.backend, times: scene?.times, facts: scene?.facts };
} catch (x) { broken(x); window.result = { state: "done", failed: String(x) }; }
