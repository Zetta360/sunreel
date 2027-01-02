// Tries to break the package, as tools/js.sh has made it: node js/fuzz.mjs [seconds] [seed]
//
// First wrong, extreme and random input. Every call has to give an answer without holes, or an error that starts with "sunreel: "
// and says what is wrong. Then laws that hold for every right answer, whatever was asked. The same seed tries the same things.
import { design, sunAt, sunHours, sunOn, sunReaches, sunTimes, sunVector, sunWhen, testKit } from "../build/js/index.js";

const seconds = Number(process.argv[2] ?? 20), first = Number(process.argv[3] ?? 1), DAY = 864e5, FROM = Date.UTC(1950, 0, 1), TO = Date.UTC(2100, 0, 1);
let state = first;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647, upTo = (n) => Math.floor(random() * n), pick = (list) => list[upTo(list.length)];
const many = (most, one) => Array.from({ length: upTo(most + 1) }, one);

// ---------------------------------------------------------------- input

const WRONG = [undefined, null, NaN, Infinity, -Infinity, 1e300, -1, 361, "", "12", true, [], {}, () => 1, Symbol("x"), 10n, new Date(NaN)];
const or = (chance, make) => (random() < chance ? pick(WRONG) : make());
const from = (least, most) => or(0.04, () => pick([least, most, least + random() * (most - least), least + random() * (most - least)]));
const date = () => or(0.04, () => new Date(pick([FROM, TO - 1, 0, 8.64e15, FROM + random() * (TO - FROM), FROM + random() * (TO - FROM)])));
const place = () => or(0.03, () => ({ latitude: from(-90, 90), longitude: from(-180, 180) }));
/// An object in which some of the options are missing.
const some = (options) => or(0.02, () => Object.fromEntries(Object.entries(options).filter(() => random() < 0.8).map(([k, make]) => [k, make()])));
const spot = () => pick([0, from(-50, 50), from(-50, 50)]);
const houses = () => or(0.04, () => many(4, () => or(0.03, () => ({ height: from(-5, 50), corners: or(0.03, () => many(6, () => ({ east: spot(), north: spot() }))) }))));
const skyline = () => or(0.04, () => many(6, () => or(0.03, () => ({ azimuth: from(0, 360), height: from(0, 90) }))));
const image = (width = 1 + upTo(60), height = 1 + upTo(60)) => or(0.02, () => ({ width, height, data: or(0.02, () => Uint8Array.from({ length: width * height * pick([1, 1, 4]) }, () => pick([0, 255]))) }));
const window = () => some({ width: () => from(0.3, 10), height: () => from(0.3, 6), sill: () => from(0, 5), facing: () => from(0, 360) });
const room = () => some({ depth: () => from(1, 12), width: () => from(1, 20), height: () => from(1, 12) });
const good = () => ({ place: { latitude: 30 + random() * 25, longitude: 20 + random() * 10 }, window: { width: 0.9 + random(), height: 0.9 + random() * 0.8, facing: 150 + random() * 60 } });

const CALLS = {
  sunAt: () => [date(), place(), or(0.3, () => ({ air: pick([true, false]) }))],
  sunTimes: () => [date(), place()],
  sunWhen: () => [some({ from: date, hours: () => from(0, 200), [pick(["height", "azimuth"])]: () => from(-90, 360) }), place()],
  sunReaches: () => [some({ from: date, hours: () => from(0, 200), facing: () => from(0, 360), tilt: () => from(0, 180), skyline, houses }), place()],
  sunOn: () => [some({ height: () => from(-90, 91), azimuth: () => from(0, 360) }), some({ facing: () => from(0, 360), tilt: () => from(0, 180) })],
  sunVector: () => [some({ height: () => from(-90, 91), azimuth: () => from(0, 360) })],
  sunHours: () => [or(0.03, () => ({ place: place(), window: window(), room: room(), from: date(), hours: from(0, 48), every: from(10, 240) }))],
  design: () => {
    const w = 8 + upTo(40), h = 8 + upTo(40), pictures = or(0.03, () => many(3, () => or(0.02, () => ({ at: or(0.1, () => new Date(Date.UTC(2027, upTo(12), 1 + upTo(28), 6 + upTo(10)))), image: image(w, h) }))));
    return [{ ...(random() < 0.8 ? good() : { place: place(), window: window() }), pictures, ...some({ room, pitch: () => from(0.01, 0.05), row: () => from(0.004, 0.02), gap: () => [from(0.005, 0.05), from(0.05, 0.2)], scatter: () => pick([true, false]) }) }];
  },
  testKit: () => { const w = 2 + upTo(40), h = 2 + upTo(40); return [image(w, h), random() < 0.9 ? image(w, h) : image()]; },
};
const functions = { design, sunAt, sunHours, sunOn, sunReaches, sunTimes, sunVector, sunWhen, testKit };

/// Where in an answer something is not a number or not a date.
function hole(v, path = "") {
  if (typeof v === "number") return Number.isFinite(v) ? null : `${path} is ${v}`;
  if (v instanceof Date) return Number.isNaN(+v) ? `${path} is no date` : null;
  if (v === undefined) return `${path || "the answer"} is undefined`;
  if (v === null || typeof v !== "object" || ArrayBuffer.isView(v)) return null;
  for (const [k, x] of Object.entries(v)) { const found = hole(x, `${path}.${k}`); if (found) return found; }
  return null;
}

// ---------------------------------------------------------------- laws

const near = (a, b, within, what) => { if (!(Math.abs(a - b) <= within)) throw new Error(`${what}: ${a} and ${b}`); };
const anyPlace = () => ({ latitude: pick([90, -90, 0, random() * 180 - 90, random() * 180 - 90]), longitude: pick([180, -180, 0, random() * 360 - 180, random() * 360 - 180]) });
const anyDay = () => new Date(FROM + 2 * DAY + random() * (TO - FROM - 4 * DAY));
/// How far apart two places in the sky are, in degrees.
const apart = (a, b) => { const p = sunVector(a), q = sunVector(b); return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) * 180 / Math.PI; };

const LAWS = {
  "the sun does not depend on what was asked before": () => {
    const asked = Array.from({ length: 30 }, () => [anyDay(), anyPlace()]), then = asked.map((x) => sunAt(...x));
    for (let i = 0; i < 60; i++) { const k = upTo(30); near(apart(sunAt(...asked[k]), then[k]), 0, 1e-5, "the same question twice"); }
    const day = anyDay(), latitude = random() * 178 - 89;
    near(apart(sunAt(day, { latitude, longitude: 180 }), sunAt(day, { latitude, longitude: -180 })), 0, 1e-5, "180 degrees east and west");
  },
  "at every time the sun is as high as its name says": () => {
    const day = anyDay(), at = anyPlace(), t = sunTimes(day, at);
    for (const [k, high] of Object.entries({ nightEnds: -18, dawn: -6, rise: -50 / 60, goldEnds: 6, goldStarts: 6, set: -50 / 60, dusk: -6, nightStarts: -18 })) if (t[k]) near(sunAt(t[k], at, { air: false }).height, high, 1e-4, k);
    for (const x of sunWhen({ from: day, height: 10 }, at)) near(x.height, 10, 1e-4, "sunWhen");
  },
  "the sun reaches a window when a ray from there gets past the houses, and a day in two parts is the whole day": () => {
    // Boxes around the spot, from west to east and from south to north. None of them holds the spot itself.
    const boxes = many(4, () => { const x = random() * 80 - 40, y = random() * 80 - 40; return { x, y, u: x + 1 + random() * 20, v: y + 1 + random() * 20, height: random() * 30 }; }).filter((b) => !(b.x < 2 && b.u > -2 && b.y < 2 && b.v > -2));
    const houses = boxes.map(({ x, y, u, v, height }) => { const c = [{ east: x, north: y }, { east: u, north: y }, { east: u, north: v }, { east: x, north: v }]; return { height, corners: random() < 0.5 ? c : c.reverse() }; });
    const at = { latitude: random() * 130 - 65, longitude: random() * 360 - 180 }, start = anyDay(), facing = pick([undefined, 0, random() * 360]), cut = random() * 24;
    const ask = (more) => sunReaches({ from: start, facing, houses, ...more }, at), day = ask({});
    near(day.hours, ask({ hours: cut }).hours + ask({ from: new Date(+start + cut * 36e5), hours: 24 - cut }).hours, 0.05, "a day in two parts");
    const ray = (time) => {
      const sun = sunAt(new Date(time), at), { x, y, z } = sunVector(sun);
      if (y <= 0 || (facing !== undefined && sunOn(sun, { facing }).angle >= 90)) return false;
      // Where the ray is inside a box on the map: from the last side that it comes in by to the first that it leaves by.
      return !boxes.some((b) => { const east = [b.x / x, b.u / x].sort((p, q) => p - q), north = [b.y / -z, b.v / -z].sort((p, q) => p - q), into = Math.max(east[0], north[0]); return into > 0 && into < Math.min(east[1], north[1]) && into * y < b.height; });
    };
    for (let i = 0; i < 20; i++) {
      // Not close to a change, because a gap that the sun passes in less than a minute can be missed.
      const time = +start + random() * DAY, is = ray(time), says = day.times.some((t) => time >= +t.from && time <= +t.to);
      if (is !== says && ray(time - 70000) === is && ray(time + 70000) === is) throw new Error(`a ray says ${is} at ${new Date(time).toISOString()}`);
    }
  },
  "what sunHours finds can be built, and draws light": () => {
    const where = good(), times = sunHours({ ...where, from: new Date(Date.UTC(2027, upTo(12), 1 + upTo(28))), every: 60, shape: 32 / 24 });
    if (!times.length) return;
    const { at, on } = pick(times), data = new Uint8Array(32 * 24).fill(255, 200, 500), screen = design({ ...where, pictures: [{ at, image: { width: 32, height: 24, data } }] });
    if (!(screen.gap > 0 && screen.slit > 0 && screen.slit < screen.pitch)) throw new Error("sizes that cannot be built");
    if (screen.pictures[0].on !== on) throw new Error(`sunHours says ${on}, and design draws on the ${screen.pictures[0].on}`);
    if (!screen.light(at, { on }).data.some((v) => v > 0)) throw new Error("no light at its own time");
    const pdf = new TextDecoder("latin1").decode(screen.inner.pdf());
    if (!pdf.startsWith("%PDF-") || !pdf.trimEnd().endsWith("%%EOF")) throw new Error("a PDF without an end");
  },
};

// ----------------------------------------------------------------

const failed = new Map(), tried = {}, each = seconds * 1000 / (Object.keys(CALLS).length + Object.keys(LAWS).length);
const note = (what, before) => { if (!failed.has(what)) failed.set(what, before); };
const shown = (args) => JSON.stringify(args, (_, v) => (typeof v === "bigint" || typeof v === "symbol" || typeof v === "function" || (typeof v === "number" && !Number.isFinite(v)) ? String(v) : ArrayBuffer.isView(v) ? `${v.length} bytes` : v));
function during(name, step) {
  let n = 0;
  // Each part starts with the seed, so that a failure comes back also if the computer is slower.
  state = first;
  for (const until = Date.now() + each; Date.now() < until; n++) step();
  tried[name] = n;
}
for (const [name, make] of Object.entries(CALLS)) during(name, () => {
  const args = make();
  try { const found = hole(functions[name](...args)); if (found) note(`${name}: ${found}`, shown(args)); }
  catch (x) { if (!x?.message?.startsWith("sunreel: ")) note(`${name}: ${x?.name}: ${x?.message}`, shown(args)); }
});
for (const [name, law] of Object.entries(LAWS)) during(name, () => { const before = state; try { law(); } catch (x) { note(`${name}: ${x.message}`, `seed ${before}`); } });

for (const [name, n] of Object.entries(tried)) console.log(`${String(n).padStart(9)}  ${name}`);
for (const [what, args] of [...failed].slice(0, 20)) console.log(`FAILED  ${what}\n        ${args?.slice(0, 600)}`);
console.log(failed.size ? `${failed.size} ways to break it, seed ${first}` : `nothing broke, seed ${first}`);
process.exitCode = failed.size ? 1 : 0;
