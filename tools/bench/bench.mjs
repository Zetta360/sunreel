// Measures a room and leaves the numbers in window.result, for tools/measure.mjs.
// ?room=living|reading &backend=webgpu|webgl2 &w=1600&h=1000 (size on the page) &scale=2 (drawn larger, then shrunk)
// &hour=15 &from=9 (goes there from another hour first, and the picture has to be the same as without)
// &pace=0.01 (hours that go by in each picture) &frames=200 (as fast as it goes) &live=240 (as the screen shows them)
import { fetchLight, openRoom } from "../web/viewer.mjs";

const rooms = {
  living: { which: 0, from: 8, to: 19, eye: [4.625, 1.55, 3.925], at: [1.925, 0.85, 0.975], fov: 58 },
  reading: { which: 1, from: 7, to: 18, eye: [5.6, 1.6, 1.2], at: [1.6, 0.9, 3.4], fov: 62 },
};
const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? Number(q.get(k)) : d);
window.result = { state: "loading", errors: [] };
const fail = (m) => window.result.errors.push(String(m));
addEventListener("error", (e) => fail(e.message));
addEventListener("unhandledrejection", (e) => fail(e.reason?.stack || e.reason));

const name = q.get("room") || "living", room = rooms[name];
const w = num("w", 1600), h = num("h", 1000), scale = num("scale", 1);
const canvas = document.getElementById("room");
canvas.style.width = `${w}px`;
canvas.style.height = `${h}px`;
const light = await fetchLight(`../web/${name}.bin.gz`);
const t0 = performance.now();
const view = await openRoom({ canvas, which: room.which, light, width: Math.round(w * scale), height: Math.round(h * scale), backend: q.get("backend") || "auto", onError: fail, onLost: () => fail("lost") });
let hour = num("hour", 15);
const pace = num("pace", 0);
// A slow swing around the still camera.
const draw = (n) => {
  const k = Math.sin(n * 0.02);
  if (n) hour = room.from + ((hour - room.from + pace) % (room.to - room.from));
  view.draw({ eye: [room.eye[0] - 0.35 * k, room.eye[1], room.eye[2] + 0.2 * k], at: [room.at[0] + 0.3 * k, room.at[1], room.at[2]], fov: room.fov, hour });
};
const shown = () => new Promise(requestAnimationFrame);
if (q.has("from")) {
  const to = hour, from = num("from", 0);
  for (let n = 0; n < 60; n++) { hour = from + ((to - from) * n) / 60; draw(0); await shown(); }
  hour = to;
}
draw(0);
await shown();
const out = { backend: view.backend, w: w * scale, h: h * scale, openMs: performance.now() - t0 };
const frames = num("frames", 0);
if (frames) {
  // What the program itself needs, without the graphics chip.
  const all = [], loads = [];
  for (let n = 1; n <= frames; n++) {
    const before = Math.floor(hour), a = performance.now();
    draw(n);
    (Math.floor(hour) === before ? all : loads).push(performance.now() - a);
    if (n % 4 === 0) await shown();
  }
  const middle = (x) => x.sort((a, b) => a - b)[x.length >> 1];
  // Pictures at which the light of another hour had to be loaded count apart.
  Object.assign(out, { programMs: middle(all), hourMs: middle(loads), hours: loads.map(Math.round).join(" ") });
}
const live = num("live", 0);
if (live) {
  const gaps = [];
  let last = await shown();
  for (let n = 1; n <= live + 30; n++) { draw(n); const t = await shown(); if (n > 30) gaps.push(t - last); last = t; }
  gaps.sort((a, b) => a - b);
  Object.assign(out, { fps: 1000 / (gaps.reduce((a, b) => a + b, 0) / live), gapWorstMs: gaps[live - 1], late: gaps.filter((g) => g > 25).length });
}
Object.assign(window.result, out, { state: "done" });
