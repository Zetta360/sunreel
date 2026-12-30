import { fetchLight, openRoom } from "./viewer.mjs";

// The same order as in `rooms.at`. Sizes in metres, times in minutes. `angle` is where you stand at the start, in
// degrees from east over south, and `tiny` a very small picture for while the room loads.
const rooms = {
  living: {
    which: 0, wide: 5.15, deep: 4.15, high: 2.7, from: 8 * 60, to: 19 * 60, time: 16.5 * 60, angle: 42, eye: 1.55,
    name: "Living room with a sofa, a table and an orange armchair", spots: "150,371", triangles: "72,476", suns: 6,
    tiny: "data:image/jpeg;base64,/9j//gAPTGF2YzYzLjEuMTAxAP/bAEMACAwMDgwOEBAQEBAQExITFBQUExMTExQUFBUVFRkZGRUVFRQUFRUYGBkZGxwbGhoZGhwcHh4eJCQiIioqKzMzPv/EAIIAAAIDAQAAAAAAAAAAAAAAAAYEAgUHAwEAAwEBAQAAAAAAAAAAAAAABAMBAgUAEAACAQMCBAUCBwEAAAAAAAABAgMRAAQhMQVBEmFRMnGBoSI0E/DB0bFDkXMRAAIBBAAGAQUBAQAAAAAAAAECABEDITESQWEygQQicqFCE1Ezwf/AABEIABkAKAMBEgACEgADEgD/2gAMAwEAAhEDEQA/ADCGKWQEpy7/AL3HFyFi6qmlaeN8xEdtcus1ZuBK1hrMq7mbttmpSdpVmiWrKKbV0/S18vOjaPoFSagjTwry1PO4wdRkS3bysKSqVbRkt2mU1MgCWFbHIuIZCr0tjOxXzU77aat/oFq3HItVBjNQVrlDQjI3LxhdCvFY5JREyPGxFaNy9dj8WMY5wFhoibbcehF5+KY0LshLEqaGiMdfCtKXnuSwkmmbT6pWIJLjdyPTYWPSsb9sfwQqk9rnX/k0mKrtRmJ/Pa+cHmsS2P2GhMvr9xjn+IwJbuoZ4bcPWglRlatRIGNPcChHzYt/YPezgqLgjzE3O4QBi55wkdphTk4UwmbIUDKgI06HIYCnMoQSQdierwtjhPll9VulSh4lyOhOJn8W8RA4XHC2D1AzNNsTKeIyQSZZkgMikL0n8UioI3AKgVHcitr8U+/y/wDtJ/NiXLxc1FaeJg7M63rerbRfmuSdgnAhtr/NPpEqZo1ZWVPpNdDvrzPvU3Ib3VdganI5iYMS9leHAFeRhM//2Q==",
  },
  reading: {
    which: 1, wide: 6, deep: 5, high: 3, from: 7 * 60, to: 18 * 60, time: 12.5 * 60, angle: -28, eye: 1.6,
    name: "Reading room with two green armchairs and bookshelves", spots: "168,027", triangles: "89,696", suns: 11,
    tiny: "data:image/jpeg;base64,/9j//gAPTGF2YzYzLjEuMTAxAP/bAEMACAwMDgwOEBAQEBAQExITFBQUExMTExQUFBUVFRkZGRUVFRQUFRUYGBkZGxwbGhoZGhwcHh4eJCQiIioqKzMzPv/EAHwAAAMBAQEAAAAAAAAAAAAAAAQGAgMFBwEBAQEBAQEAAAAAAAAAAAAAAwIEAQAFEAACAAQEAwUJAQEAAAAAAAABAhEDAAQhMRJBUQUTNHGBYbGyodFCcnPwMlIUIhEAAgIDAQEAAwEAAAAAAAAAAQACEQMhMRJBImEygf/AABEIABkAKAMBEgACEgADEgD/2gAMAwEAAhEDEQA/AHOVZCZLV1cqSOHwhWtvP0ywvCNAMXoAgtwlUXxlRYnooCrOMxpYg5WOBwjA7GiDOSRduzMFx384H8FZgCTQ216EZkn9r28oyiK7pBjrBwhDDOuU17KtpzdQOutsCUIwJwJjCAo+sQr0S01OVAR3bU0AZmFed82nK13OIaI1LA7fqu+VXT2xbFrAGl2gCc4+NL3J4FCeLn3CuUpEW57an1c+XT2vH6bTjbof5xLHgTkI+NL1nk1BG538DWHhdBiI92W8nxL5s3+K9aVLGnQqkMf+mOpQYkkwj3AULz/t7fak+wKoRA204smSQJAoBPJ/X+PM6j3k9VmMzRixMT8uQ4ih7TtA+k+oozjiD6rahUjllP8AE8Rx9LneBTNbSMsD5nesXzPefWsB0dMv1o2Rtv4xJc27h0222PEVJpY5DEopygJKv//Z",
  },
};

const $ = (id) => document.getElementById(id);
const stage = $("stage"), message = $("message"), clock = $("clock"), time = $("time"), play = $("play"), onlyLight = $("only-light");
const asked = new URLSearchParams(location.search);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

let name = asked.get("room") in rooms ? asked.get("room") : "living";
let view = null;
// Where you are, and where you are going.
const now = { angle: 0, eye: 0, fov: 60, minute: 0 };
const goal = { ...now };
let playing = false;

/// Eye and target. You walk along the walls, half a metre away from them, and look across the room.
function camera(room) {
  const a = (now.angle * Math.PI) / 180, x = Math.cos(a), z = Math.sin(a);
  const w = room.wide / 2 - 0.5, d = room.deep / 2 - 0.5;
  const far = (Math.abs(x / w) ** 8 + Math.abs(z / d) ** 8) ** (-1 / 8);
  const cx = room.wide / 2, cz = room.deep / 2;
  const aspect = stage.clientWidth / stage.clientHeight;
  // A narrow screen sees less to the sides, so it gets more height instead.
  const fov = Math.max(now.fov, Math.min(88, (2 * Math.atan(Math.tan((now.fov * Math.PI) / 360) / aspect) * 180) / Math.PI));
  return { eye: [cx + x * far, now.eye, cz + z * far], at: [cx - x * 0.7, 0.85, cz - z * 0.7], fov };
}

// How many pixels to draw. More than the screen has makes smoother edges, fewer keep slow devices quick.
const sizes = [6_400_000, 4_200_000, 2_600_000, 1_600_000, 1_000_000, 600_000];
let size = matchMedia("(pointer: coarse)").matches ? 2 : 0;
function pixels() {
  const w = stage.clientWidth, h = stage.clientHeight;
  const k = Math.min(Math.max(2, devicePixelRatio), Math.sqrt(sizes[size] / (w * h)), 4096 / w, 4096 / h);
  return [Math.max(4, Math.round(w * k)), Math.max(4, Math.round(h * k))];
}

// Pictures are only drawn while something changes.
let waiting = 0, last = 0;
let gaps = [];
function wake() { if (!waiting && view) { last = 0; gaps = []; waiting = requestAnimationFrame(step); } }
function step(t) {
  waiting = 0;
  if (!view) return;
  const room = rooms[name];
  const gap = last ? t - last : 16;
  if (last) watch(gap);
  last = t;
  if (playing) {
    // The whole day in 40 seconds.
    goal.minute = Math.min(room.to, goal.minute + ((room.to - room.from) * Math.min(gap, 100)) / 40_000);
    now.minute = goal.minute;
    showTime();
    if (goal.minute >= room.to) setPlaying(false);
  }
  const pull = calm.matches ? 1 : 1 - Math.exp(-gap / 90);
  let moving = playing;
  for (const [k, near] of [["angle", 0.02], ["eye", 0.001], ["fov", 0.02], ["minute", 0.05]]) {
    const way = goal[k] - now[k];
    if (Math.abs(way) < near) { now[k] = goal[k]; continue; }
    now[k] += way * pull;
    moving = true;
  }
  try {
    view.draw({ ...camera(room), hour: now.minute / 60, mode: onlyLight.checked ? 3 : 2 });
  } catch (x) {
    stopped(x);
    return;
  }
  if (moving) waiting = requestAnimationFrame(step);
}

/// Draws fewer pixels if the device cannot keep up. Half of the last pictures have to be late, so that one slow picture
/// does not count. If even the fewest pixels do not help, something else sets the pace (an iPad that saves power shows 30
/// pictures a second), and the page goes back to the good picture for good.
let first = null, settled = false;
function watch(gap) {
  if (settled) return;
  gaps.push(gap);
  if (gaps.length < 24) return;
  const middle = gaps.sort((a, b) => a - b)[12];
  gaps = [];
  if (middle < 24) return;
  if (size === sizes.length - 1) {
    settled = true;
    if (!first || middle < first.middle * 0.85) return;
    size = first.size;
  } else {
    first ??= { size, middle };
    size += middle > 48 && size < sizes.length - 2 ? 2 : 1;
  }
  view.resize(...pixels());
  facts();
}

const two = (x) => String(x).padStart(2, "0");
function showTime() {
  const m = Math.round(goal.minute), text = `${Math.floor(m / 60)}:${two(m % 60)}`;
  time.value = m;
  time.setAttribute("aria-valuetext", text);
  clock.value = text;
}
function setPlaying(on) {
  if (on && goal.minute >= rooms[name].to - 1) now.minute = goal.minute = rooms[name].from;
  playing = on;
  play.setAttribute("aria-pressed", on);
  if (on) wake();
}

function facts() {
  const room = rooms[name], [w, h] = pixels();
  const list = [["Spots with light", room.spots], ["Triangles", room.triangles], ["Hours with sun in a window", room.suns], ["Picture", `${w} \u00d7 ${h}`], ["Drawn with", view?.backend === "webgpu" ? "WebGPU" : "WebGL 2"]];
  $("facts").replaceChildren(...list.flatMap(([k, v]) => [Object.assign(document.createElement("dt"), { textContent: k }), Object.assign(document.createElement("dd"), { textContent: v })]));
}

function say(text, button) {
  message.replaceChildren(text);
  if (button) message.append(Object.assign(document.createElement("button"), { type: "button", textContent: button[0], onclick: button[1] }));
}
/// The graphics chip gave up. That happens when a tablet needs the memory for something else.
function stopped(x) {
  if (x) console.error(x);
  if (!view) return;
  const v = view;
  view = null;
  setPlaying(false);
  v.close();
  say("The picture stopped.", ["Show it again", () => show(name, { ...goal })]);
}
function backdrop(src, blurred) {
  const img = Object.assign(new Image(), { src, alt: "", className: blurred ? "blur" : "" });
  stage.prepend(img);
  return img;
}

const lights = {};
const lightOf = (n) => (lights[n] ??= fetchLight(`./${n}.bin.gz`).catch((x) => { delete lights[n]; throw x; }));
let turn = 0;
/// `place` is where to stand and at what time, for a room that was open before.
async function show(next, place) {
  const mine = ++turn, room = rooms[next], before = name;
  setPlaying(false);
  stage.ariaBusy = "true";
  say("Loading the light");
  if (!view) backdrop(room.tiny, true);
  let made = null;
  try {
    const light = await lightOf(next);
    if (mine !== turn) return;
    const canvas = document.createElement("canvas");
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `${room.name}. Use the arrow keys to walk around.`);
    const [width, height] = pixels();
    made = await openRoom({ canvas, which: room.which, light, width, height, backend: asked.get("backend") || "auto", onLost: () => stopped(new Error("The graphics chip was lost")) });
    if (mine !== turn) { made.close(); return; }
    name = next;
    Object.assign(goal, place ?? { angle: room.angle, eye: room.eye, fov: 58, minute: clamp(startAt ?? room.time, room.from, room.to) });
    Object.assign(now, goal);
    startAt = null;
    time.min = room.from;
    time.max = room.to;
    time.style.setProperty("--sky", sky(room));
    showTime();
    // The first picture before anybody sees the canvas.
    stage.append(canvas);
    made.draw({ ...camera(room), hour: now.minute / 60, mode: onlyLight.checked ? 3 : 2 });
    const old = view;
    view = made;
    for (const one of document.querySelectorAll("#rooms input")) one.checked = one.value === name;
    say("");
    facts();
    steer(canvas);
    stage.ariaBusy = "false";
    wake();
    requestAnimationFrame(async () => {
      canvas.classList.add("ready");
      // What was there before stays until the new picture covers all of it, however long that takes.
      await Promise.allSettled(canvas.getAnimations().map((x) => x.finished));
      old?.close();
      if (view === made) for (const x of [...stage.children]) if (x !== canvas) x.remove();
    });
  } catch (x) {
    if (mine !== turn) return;
    console.error(x);
    made?.close();
    made?.canvas.remove();
    name = before;
    for (const one of document.querySelectorAll("#rooms input")) one.checked = one.value === name;
    const cannot = /WebGPU|WebGL2/.test(x.message);
    if (cannot && !view) backdrop("./living-room.jpg", false);
    say(cannot ? "This browser cannot draw the room. It needs WebGPU or WebGL 2." : "The room could not be loaded.", ["Try again", () => show(next, place)]);
  }
}
let startAt = asked.has("time") ? Number(asked.get("time").split(":")[0]) * 60 + Number(asked.get("time").split(":")[1] || 0) || null : null;

/// Colours of the sky over the day for the slider.
function sky(room) {
  const noon = (12 * 60 - room.from) / (room.to - room.from);
  return `linear-gradient(90deg, #d99a6c, #cfe0ea ${Math.round(noon * 45)}%, #bcd6ea ${Math.round(noon * 100)}%, #f2dcae ${Math.round(100 - (1 - noon) * 45)}%, #d9713f)`;
}

function turnBy(angle, up) {
  goal.angle += angle;
  goal.eye = clamp(goal.eye + up, 1.2, rooms[name].high - 0.3);
  wake();
}
function zoomBy(k) { goal.fov = clamp(goal.fov * k, 30, 75); wake(); }
function steer(canvas) {
  const fingers = new Map();
  const apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const before = fingers.size === 2 ? apart() : 0;
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    f.x = e.clientX;
    f.y = e.clientY;
    if (fingers.size === 1) turnBy(-dx * 0.22, dy * 0.004);
    else if (before) zoomBy(before / Math.max(apart(), 1));
  });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, (e) => fingers.delete(e.pointerId));
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoomBy(Math.exp(clamp(e.deltaY, -80, 80) * 0.0025)); }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const go = { ArrowLeft: () => turnBy(-8, 0), ArrowRight: () => turnBy(8, 0), ArrowUp: () => turnBy(0, 0.12), ArrowDown: () => turnBy(0, -0.12), "+": () => zoomBy(0.92), "=": () => zoomBy(0.92), "-": () => zoomBy(1.08) }[e.key];
    if (!go || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    go();
  });
}

time.addEventListener("input", () => { setPlaying(false); goal.minute = Number(time.value); showTime(); wake(); });
play.addEventListener("click", () => setPlaying(!playing));
onlyLight.addEventListener("change", wake);
$("rooms").addEventListener("change", (e) => show(e.target.value));
$("about-open").addEventListener("click", () => $("about").showModal());
// A click beside the window closes it.
$("about").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
let settle = 0;
new ResizeObserver(() => {
  clearTimeout(settle);
  settle = setTimeout(() => { if (view) { view.resize(...pixels()); facts(); wake(); } }, 120);
}).observe(stage);

show(name);
