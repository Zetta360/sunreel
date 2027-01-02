// Tests the package as it is published: tools/js.sh, then node --test js/test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { design, sunAt, sunHours, sunOn, sunReaches, sunTimes, sunVector, sunWhen, testKit } from "../build/js/index.js";

const place = { latitude: 44.43, longitude: 26.1 }, window = { width: 1.4, height: 1.3, facing: 225 };
const picture = (width, height, on) => ({ width, height, data: Uint8Array.from({ length: width * height }, (_, i) => (on((i % width) / width, Math.floor(i / width) / height) ? 255 : 0)) });
// Not the same from any side, so that a mirrored one is noticed.
const F = picture(96, 96, (x, y) => (x > 0.2 && x < 0.42 && y > 0.1 && y < 0.9) || (x >= 0.42 && x < 0.85 && y > 0.1 && y < 0.3) || (x >= 0.42 && x < 0.68 && y > 0.45 && y < 0.62));
const ring = picture(96, 96, (x, y) => Math.abs(Math.hypot(x - 0.5, y - 0.5) - 0.31) < 0.11);
const first = new Date("2027-01-15T15:45+02:00"), later = new Date("2027-01-15T16:30+02:00");
const two = () => design({ place, window, pictures: [{ at: first, image: F }, { at: later, image: ring }] });

function likeness(a, b) {
  const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length, ma = mean(a), mb = mean(b);
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { ab += (a[i] - ma) * (b[i] - mb); aa += (a[i] - ma) ** 2; bb += (b[i] - mb) ** 2; }
  return ab / Math.sqrt(aa * bb);
}

/// The holes of an SVG as dots of 0.05 x 0.4 mm. Knows nothing but the file.
function holes(svg) {
  const [, wide, high] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number), w = Math.ceil(wide * 20), h = Math.ceil(high * 2.5), on = new Uint8Array(w * h);
  const path = svg.match(/<path d="([^"]*)"\/><\/g>/)[1];
  let count = 0;
  for (const [, x0, y0, x1, y1] of path.matchAll(/M([\d.]+) ([\d.]+)H([\d.]+)V([\d.]+)H[\d.]+Z/g)) {
    for (let y = Math.round(y0 * 2.5); y < Math.round(y1 * 2.5); y++) on.fill(1, y * w + Math.round(x0 * 20), y * w + Math.round(x1 * 20));
    count++;
  }
  return { wide, high, count, open: (x, y) => x >= 0 && y >= 0 && x < wide && y < high && on[Math.floor(y * 2.5) * w + Math.floor(x * 20)] === 1 };
}

/// Shoots rays from the wall opposite the window to random points of the sun, through the holes of both files.
/// `mark` is a part of the picture from its top left. Written from the geometry alone, without a look at the program.
function rays(screen, outer, inner, at, spot, n = 26, tries = 500) {
  const sun = sunAt(at, place), rad = Math.PI / 180, out = [];
  let seed = 1; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    // On the wall, as someone in the room sees it. The sheets are seen from outside, and that is the same way round.
    const z = spot.middle.z + ((i + 0.5) / n - 0.5) * spot.width, y = spot.middle.y + (0.5 - (j + 0.5) / n) * spot.height;
    let got = 0;
    for (let k = 0; k < tries; k++) {
      const r = Math.sqrt(random()) * 0.2665, t = random() * 2 * Math.PI, high = (sun.height + r * Math.sin(t)) * rad, side = (sun.azimuth + r * Math.cos(t) / Math.cos(sun.height * rad) - window.facing) * rad;
      // For each metre towards the window: how far up, and how far to the left for a sun on the left of the room.
      const up = Math.tan(high) / Math.cos(side), aside = -Math.tan(side);
      const through = (away) => [(z + aside * away - (roomWide - window.width) / 2) * 1000, (0.9 + window.height - (y + up * away)) * 1000];
      if (inner.open(...through(spot.middle.x)) && outer.open(...through(spot.middle.x + screen.gap))) got++;
    }
    out.push(got);
  }
  return out;
}
const roomWide = 5.2;
const sample = (image, n = 26) => Array.from({ length: n * n }, (_, i) => {
  // As blurred as the disc of the sun makes it.
  let s = 0, c = 0; const x = ((i % n) + 0.5) / n * image.width, y = (Math.floor(i / n) + 0.5) / n * image.height;
  for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const u = Math.floor(x + a), v = Math.floor(y + b); if (u >= 0 && v >= 0 && u < image.width && v < image.height) { s += image.data[v * image.width + u]; c++; } }
  return s / c;
});
const mirrored = (image) => ({ ...image, data: image.data.map((_, i) => image.data[Math.floor(i / image.width) * image.width + image.width - 1 - (i % image.width)]) });

test("the sun stands where references say", () => {
  // The worked example of NREL's solar position algorithm.
  const s = sunAt(new Date("2003-10-17T12:30:30-07:00"), { latitude: 39.742476, longitude: -105.1786 });
  assert.ok(Math.abs(s.height - 39.88838) < 0.03 && Math.abs(s.azimuth - 194.34024) < 0.03, JSON.stringify(s));
  // Overhead at the equator at noon of an equinox, and due north in the south.
  assert.ok(sunAt(new Date("2027-03-20T12:07:30Z"), { latitude: 0, longitude: 0 }).height > 89);
  const sydney = sunAt(new Date("2027-06-21T12:00+10:00"), { latitude: -33.87, longitude: 151.21 });
  assert.ok(Math.min(sydney.azimuth, 360 - sydney.azimuth) < 3 && Math.abs(sydney.height - 32.7) < 0.3, JSON.stringify(sydney));
});

// From NASA's Horizons: moment, latitude, longitude, azimuth and height with refraction.
const NASA = [
  ["1975-01-30T12:00Z", 14.353, 50.033, 236.59979, 33.86627],
  ["1978-05-01T04:29Z", 13.949, 47.308, 80.19382, 27.58756],
  ["1980-07-04T23:54Z", -51.761, 131.857, 45.64979, 3.46692],
  ["1985-03-13T12:25Z", -63.457, -2.016, 357.87365, 29.38450],
  ["1989-08-05T07:23Z", -46.344, 21.167, 48.24613, 12.61243],
  ["1991-02-20T08:40Z", 6.7, 16.474, 115.51605, 49.15813],
  ["1994-03-30T04:01Z", 49.002, 165.299, 234.58825, 31.08654],
  ["1997-07-08T02:24Z", 23.817, 82.677, 77.76016, 32.97021],
  ["2000-08-11T03:24Z", 23.817, 82.677, 91.83581, 44.52046],
  ["2006-01-14T13:17Z", 14.493, -41.716, 145.29905, 46.79138],
  ["2010-05-27T10:09Z", 34.372, 22.808, 163.00838, 76.42462],
  ["2012-03-13T13:01Z", -68.422, -88.211, 77.23668, 7.92988],
  ["2014-08-20T19:05Z", -68.422, -88.211, 343.01246, 8.47372],
  ["2019-01-12T08:45Z", 27.882, -6.831, 125.46079, 15.55787],
  ["2023-10-07T00:33Z", -31.922, 106.552, 79.27966, 26.33712],
  ["2027-06-10T00:53Z", -7.721, -125.404, 296.90448, 16.86127],
  ["2029-12-17T19:59Z", 22.155, -69.609, 230.65398, 22.67349],
  ["2032-10-05T22:02Z", -7.721, -125.404, 273.41769, 62.01084],
  ["2035-10-15T05:22Z", 62.257, 127.986, 212.89925, 15.14825],
  ["2038-11-30T21:30Z", -1.665, -115.259, 233.25000, 54.54132],
  ["2043-04-15T04:32Z", 10.951, 77.527, 88.82100, 56.05194],
  ["2046-07-03T06:30Z", -12.967, 126.616, 310.18337, 34.67368],
  ["2048-10-30T15:52Z", -45.302, -58.165, 352.64065, 58.66908],
  ["2054-10-17T23:56Z", 16.959, 131.672, 117.11364, 37.66829],
];
const apart = (a, b) => { const r = Math.PI / 180, v = ([az, h]) => [Math.cos(h * r) * Math.sin(az * r), Math.cos(h * r) * Math.cos(az * r), Math.sin(h * r)], p = v(a), q = v(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / r; };

test("the sun stands within a thousandth of a degree of where NASA says", () => {
  for (const [at, latitude, longitude, azimuth, height] of NASA) {
    const s = sunAt(new Date(at), { latitude, longitude }), off = apart([s.azimuth, s.height], [azimuth, height]);
    assert.ok(off < 0.0004, `${at}: ${off}`);
  }
  // At the poles themselves every direction is south or north, but the height is still a number that makes sense.
  for (const latitude of [90, -90]) { const s = sunAt(new Date("2027-06-21T12:00Z"), { latitude, longitude: 0 }); assert.ok(Math.abs(Math.abs(s.height) - 23.44) < 0.05 && s.azimuth >= 0 && s.azimuth < 360, JSON.stringify(s)); }
});

/// How far apart in degrees two answers of `sunAt` are.
const between = (a, b) => apart([a.azimuth, a.height], [b.azimuth, b.height]);

test("the sun is the one of the full calculation in Blood", async () => {
  const { BYTES } = await import("../build/js/wasm.js"), e = new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(BYTES, "base64")), {}).exports;
  e.__wasm_call_ctors?.();
  const out = e.blood_alloc(16, 16) >>> 0, first = Date.UTC(1950, 0, 1), step = 1.37 * 864e5;
  const check = (sunAt, i) => {
    const at = new Date(first + i * step), latitude = (i * 37) % 179 - 89, longitude = (i * 101) % 360 - 180;
    assert.equal(e.sunreel_sun((at - Date.UTC(2000, 0, 1, 12)) / 864e5, latitude, longitude, out, 2), 1);
    const [height, azimuth] = new Float64Array(e.memory.buffer, out, 2), off = between(sunAt(at, { latitude, longitude }), { height, azimuth });
    // Around 1 January 1972 UTC itself has a small step, and a curve goes through its middle.
    assert.ok(off < (Math.abs(at - Date.UTC(1972, 0, 1)) < 9 * 864e5 ? 0.0005 : 0.00002), `${at.toISOString()} ${latitude} ${longitude}: ${off}`);
  };
  // Every other day of all 150 years, from the curves.
  for (let i = 0; i < 39900; i++) check(sunAt, i);
  // The first 32 answers come without them, so for these it takes new copies.
  for (let copy = 0; copy < 60; copy++) { const { sunAt: fresh } = await import(`../build/js/sun.js?copy${copy}`); for (let k = 0; k < 32; k++) check(fresh, (copy * 32 + k) * 20 + copy % 20); }
});

test("the sun is the same whatever was asked before", async () => {
  // The first answers come without a curve, and later ones from more and more curves.
  const days = Array.from({ length: 150 }, (_, i) => new Date(Date.UTC(1950 + (i * 67) % 150, i % 12, 3, i % 24)));
  const { sunAt: fresh } = await import("../build/js/sun.js?fresh");
  for (const round of [0, 1]) for (const at of days) assert.ok(between(fresh(at, place), sunAt(at, place)) < 0.00002, `${round} ${at.toISOString()}`);
  // Straight above, at the poles and at the edge of the map there is still a number.
  for (const latitude of [-90, -23.4, 0, 23.4, 90]) for (const longitude of [-180, 0, 180]) for (let h = 0; h < 48; h++) {
    const s = sunAt(new Date(Date.UTC(2027, 5, 21) + h * 18e5), { latitude, longitude });
    assert.ok(Math.abs(s.height) <= 90.01 && s.azimuth >= 0 && s.azimuth < 360, JSON.stringify([latitude, longitude, h, s]));
  }
});

test("the sun sets and rises without a jump", () => {
  for (const latitude of [0, 44.43, -60]) for (let t = Date.UTC(2027, 5, 21), before; t < Date.UTC(2027, 5, 22); t += 10000) {
    const { height } = sunAt(new Date(t), { latitude, longitude: 26.1 });
    // It turns 0.042 degrees in ten seconds, and the air adds up to a third.
    if (before !== undefined) assert.ok(Math.abs(height - before) < 0.06, `${new Date(t).toISOString()}: ${before} to ${height}`);
    before = height;
  }
});

test("the sun goes on where WebAssembly is blocked, as by a strict Content Security Policy", async () => {
  const { Module } = WebAssembly, days = Array.from({ length: 200 }, (_, i) => new Date(Date.UTC(1990, 0, 1 + i * 47, 9)));
  let found;
  try {
    WebAssembly.Module = function () { throw new WebAssembly.CompileError("blocked"); };
    const blocked = await import("../build/js/sun.js?blocked");
    found = days.map((at) => blocked.sunAt(at, place));
  } finally { WebAssembly.Module = Module; }
  days.forEach((at, i) => { const sun = sunAt(at, place); assert.ok(Math.abs(found[i].height - sun.height) < 0.00002 && Math.abs(found[i].azimuth - sun.azimuth) < 0.00002, at.toISOString()); });
});

test("the sun goes on evenly from one curve to the next and through a leap second", () => {
  // 8 days share a curve. The first one starts on 29 December 1949 at noon.
  const step = 8 * 864e5, borders = Array.from({ length: 6800 }, (_, i) => Date.UTC(1949, 11, 29, 12) + (i + 1) * step);
  for (const t of [...borders.filter((_, i) => i % 7 === 0), Date.UTC(2017, 0, 1), Date.UTC(1972, 6, 1)]) {
    const [a, b, c] = [-60000, 0, 60000].map((d) => { const s = sunAt(new Date(t + d), place); return [s.azimuth, s.height]; });
    // A second of UTC is 0.004 degrees of turning, and nothing else may jump.
    assert.ok(Math.abs(apart(a, b) - apart(b, c)) < (t % 864e5 ? 0.0002 : 0.0045), new Date(t).toISOString());
  }
  for (const wrong of [Date.UTC(1949, 11, 31), Date.UTC(2100, 0, 1), NaN]) assert.throws(() => sunAt(new Date(wrong), place), /sunreel: at must/);
  assert.throws(() => sunAt(first, { latitude: 91, longitude: 0 }), /place.latitude/);
  assert.throws(() => sunAt(first), /place.latitude/);
});

// For these moments NASA's Horizons gives a sun without air at -6, -5/6, 6, due south or north, -5/6 and -18 degrees, each to
// 0.0001 degrees. That is 0.05 seconds or less.
const DAYS = [
  ["2027-06-21T10:00Z", 44.43, 26.1, "2027-06-21T01:54:13.788Z", "2027-06-21T02:31:03.445Z", "2027-06-21T03:15:44.405Z", "2027-06-21T10:17:21.329Z", "2027-06-21T18:03:39.413Z", "2027-06-21T20:32:16.865Z"],
  ["2025-09-22T02:00Z", -33.87, 151.21, "2025-09-21T19:20:07.807Z", "2025-09-21T19:45:00.799Z", "2025-09-21T20:17:56.014Z", "2025-09-22T01:47:56.706Z", "2025-09-22T07:51:24.202Z", "2025-09-22T09:14:47.871Z"],
  ["1999-08-11T11:00Z", 48.2, 16.37, "1999-08-11T03:07:21.738Z", "1999-08-11T03:42:29.407Z", "1999-08-11T04:26:20.241Z", "1999-08-11T10:59:45.930Z", "1999-08-11T18:16:07.269Z", "1999-08-11T20:26:24.328Z"],
  ["2024-02-29T13:30Z", 64.15, -21.94, "2024-02-29T07:49:02.810Z", "2024-02-29T08:37:15.201Z", "2024-02-29T09:45:52.253Z", "2024-02-29T13:40:08.453Z", "2024-02-29T18:44:24.697Z", "2024-02-29T21:25:03.246Z"],
  ["1976-10-02T17:00Z", 40.71, -74.01, "1976-10-02T10:26:26.341Z", "1976-10-02T10:53:44.711Z", "1976-10-02T11:30:07.845Z", "1976-10-02T16:45:15.647Z", "1976-10-02T22:36:07.468Z", "1976-10-03T00:06:59.597Z"],
];
test("the sun rises and sets when NASA's data says so", () => {
  for (const [day, latitude, longitude, ...times] of DAYS) {
    const t = sunTimes(new Date(day), { latitude, longitude });
    ["dawn", "rise", "goldEnds", "noon", "set", "nightStarts"].forEach((name, i) => assert.ok(Math.abs(t[name] - new Date(times[i])) < 100, `${day} ${name}: ${t[name].toISOString()}, not ${times[i]}`));
  }
  // The day is the same for every moment in it, and the times are in order.
  const at = (hour) => sunTimes(new Date(Date.UTC(2027, 5, 20, 22, 30) + hour * 3600000), place), noon = at(12);
  for (const hour of [0.5, 6, 23]) assert.ok(Math.abs(at(hour).rise - noon.rise) <= 1);
  const order = ["nightEnds", "dawn", "rise", "goldEnds", "noon", "goldStarts", "set", "dusk", "nightStarts"].map((name) => +noon[name]);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(Math.abs(noon.daylight - (noon.set - noon.rise) / 3600000) < 1e-5 && Math.abs(noon.highest - 69.0128) < 0.001);
});

test("near the poles the sun can stay up or down", () => {
  const tromso = { latitude: 69.65, longitude: 18.96 }, summer = sunTimes(new Date("2027-06-21T11:00Z"), tromso), winter = sunTimes(new Date("2027-12-21T11:00Z"), tromso);
  assert.deepEqual([summer.rise, summer.set, summer.dusk, summer.daylight], [null, null, null, 24]);
  assert.deepEqual([winter.rise, winter.set, winter.goldEnds, winter.daylight], [null, null, null, 0]);
  // As the Naval Observatory of the USA has it: 08:31 and 12:53.
  assert.ok(Math.abs(winter.dawn - new Date("2027-12-21T08:31Z")) < 31000 && Math.abs(winter.dusk - new Date("2027-12-21T12:53Z")) < 31000);
  // At the pole it rises once a year, and not at any time of the day.
  const pole = sunTimes(new Date("2027-03-18T12:00Z"), { latitude: 89.99, longitude: 0 });
  assert.ok(pole.rise && !pole.set && pole.daylight > 0 && pole.daylight < 24);
  assert.ok(sunTimes(new Date("2027-06-21T12:00Z"), { latitude: 90, longitude: 0 }).daylight === 24);
});

test("at every time the sun is as high as it should be, all over the world", () => {
  let seed = 3; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647, levels = { nightEnds: -18, dawn: -6, rise: -50 / 60, goldEnds: 6, goldStarts: 6, set: -50 / 60, dusk: -6, nightStarts: -18 };
  for (let i = 0; i < 2000; i++) {
    const p = { latitude: random() * 180 - 90, longitude: random() * 360 - 180 }, day = new Date(Date.UTC(1950, 0, 3) + random() * 149.9 * 365.25 * 864e5), t = sunTimes(day, p), what = `${day.toISOString()} ${JSON.stringify(p)}`, high = (at) => sunAt(at, p, { air: false }).height;
    assert.ok(Math.abs(t.noon - day) < 12.01 * 3600000, what);
    for (const [name, level] of Object.entries(levels)) {
      if (t[name]) assert.ok(Math.abs(high(t[name]) - level) < 0.0003, `${what} ${name}`);
      // Not there only if the sun does not get that far, or does not get away from there.
      else if (Math.abs(p.latitude) < 88) assert.ok(high(t.noon) < level + 0.01 || high(new Date(+t.noon + 12 * 3600000)) > level - 0.5 || high(new Date(+t.noon - 12 * 3600000)) > level - 0.5, `${what} no ${name}`);
    }
  }
});

test("the sun is found at a height and in a direction", () => {
  const from = new Date("2027-06-21T00:00+03:00"), high = sunWhen({ from, height: 30 }, place), west = sunWhen({ from, azimuth: 270 }, place);
  assert.equal(high.length, 2);
  for (const s of high) assert.ok(Math.abs(s.height - 30) < 0.0001 && Math.abs(sunAt(s.at, place).height - 30) < 0.0001);
  // Due west once a day, and not when it is due east.
  assert.equal(west.length, 1);
  assert.ok(Math.abs(west[0].azimuth - 270) < 0.0001 && west[0].at > high[0].at);
  // As often as with a look at every half minute, also where the sun only just gets there.
  const top = sunTimes(new Date("2027-06-21T10:00Z"), place).highest;
  assert.equal(sunWhen({ from, height: top - 0.00001 }, place).length, 2);
  assert.equal(sunWhen({ from, height: top + 0.00001 }, place).length, 0);
  let seed = 9; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) {
    const p = { latitude: random() * 178 - 89, longitude: random() * 360 - 180 }, at = new Date(Date.UTC(1950, 0, 1) + random() * 149.9 * 365.25 * 864e5), up = i % 2, value = up ? random() * 100 - 40 : random() * 360;
    const off = (t) => { const s = sunAt(new Date(t), p); return up ? s.height - value : ((s.azimuth - value + 540) % 360) - 180; };
    let count = 0; for (let t = +at, a = off(t); t < +at + 864e5; t += 30000) { const b = off(t + 30000); if (a < 0 !== b < 0 && Math.abs(a - b) < 180) count++; a = b; }
    assert.equal(sunWhen({ from: at, [up ? "height" : "azimuth"]: value }, p).length, count, `${at.toISOString()} ${JSON.stringify(p)} ${up ? "height" : "azimuth"} ${value}`);
  }
  // A whole year, and not past the end of what is known.
  assert.equal(sunWhen({ from: new Date("2027-01-01T00:00Z"), hours: 8760, azimuth: 180 }, place).length, 365);
  assert.ok(sunWhen({ from: new Date("2099-12-31T00:00Z"), hours: 48, height: 10 }, place).every(({ at }) => at < new Date("2100-01-01T00:00Z")));
  assert.throws(() => sunWhen({ from }, place), /either a height or an azimuth/);
  assert.throws(() => sunWhen({ from, height: 1, azimuth: 1 }, place), /either a height or an azimuth/);
  assert.throws(() => sunWhen({ from, height: 1, hours: 9000 }, place), /hours must be a number from 0 to 8784/);
});

test("the sun reaches an open spot from horizon to horizon, and a window only from the front", () => {
  const from = new Date("2027-06-21T00:00+03:00"), open = sunReaches({ from }, place), up = sunWhen({ from, height: 0 }, place);
  assert.equal(open.times.length, 1);
  assert.ok(Math.abs(open.times[0].from - up[0].at) < 2 && Math.abs(open.times[0].to - up[1].at) < 2);
  assert.ok(Math.abs(open.hours - (up[1].at - up[0].at) / 3600000) < 1e-5);
  // A window to the south has sun from due east to due west, and one to the north in the morning and in the evening.
  const east = sunWhen({ from, azimuth: 90 }, place)[0].at, west = sunWhen({ from, azimuth: 270 }, place)[0].at, south = sunReaches({ from, facing: 180 }, place), north = sunReaches({ from, facing: 0 }, place);
  assert.ok(south.times.length === 1 && Math.abs(south.times[0].from - east) < 2 && Math.abs(south.times[0].to - west) < 2);
  assert.equal(north.times.length, 2);
  assert.ok(Math.abs(south.hours + north.hours - open.hours) < 1e-5);
  // Lying flat it gets what the open spot gets.
  assert.ok(Math.abs(sunReaches({ from, facing: 40, tilt: 0 }, place).hours - open.hours) < 1e-5);
  // A skyline of one point is the same all around.
  const ten = sunWhen({ from, height: 10 }, place), over = sunReaches({ from, skyline: [{ azimuth: 200, height: 10 }] }, place);
  assert.ok(over.times.length === 1 && Math.abs(over.times[0].from - ten[0].at) < 2 && Math.abs(over.times[0].to - ten[1].at) < 2);
  // Near the poles it stays, and at night there is none.
  assert.deepEqual(sunReaches({ from, hours: 48 }, { latitude: 80, longitude: 0 }), { hours: 48, times: [{ from, to: new Date(+from + 48 * 3600000) }] });
  assert.deepEqual(sunReaches({ from, hours: 2 }, place), { hours: 0, times: [] });
  assert.deepEqual(sunReaches({ from: first, hours: 0 }, place), { hours: 0, times: [] });
});

test("houses and a skyline stand in front of the sun, as rays say that were shot without this program", () => {
  // Every ten seconds a ray from the spot to the sun, and does it meet a wall below its top? In 3D, and not with angles as the program does.
  let seed = 17; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rad = Math.PI / 180;
  const meets = ([x, y, z], { corners, height }) => corners.some((p, i) => {
    const q = corners[(i + 1) % corners.length], wide = q.east - p.east, far = q.north - p.north, det = wide * y - far * x, along = (wide * p.north - far * p.east) / det, at = (x * p.north - y * p.east) / det;
    return along > 0 && at >= 0 && at <= 1 && along * z < height;
  });
  let count = 0;
  for (let i = 0; i < 60; i++) {
    const p = { latitude: random() * 170 - 85, longitude: random() * 360 - 180 }, from = new Date(Date.UTC(1950, 0, 1) + Math.floor(random() * 149 * 365 * 1440) * 60000), facing = random() < 0.5 ? random() * 360 : undefined;
    const houses = Array.from({ length: 1 + Math.floor(random() * 6) }, () => {
      const x = random() * 80 - 40, y = random() * 80 - 40, wide = 3 + random() * 12, deep = 3 + random() * 12, turn = random() * 6.28, s = Math.sin(turn), c = Math.cos(turn);
      return { height: random() * 25 - 2, corners: [[0, 0], [wide, 0], [wide, deep], [0, deep]].map(([a, b]) => ({ east: x + a * c - b * s, north: y + a * s + b * c })) };
    });
    // A hill from north-east to south-east, with its top in the east.
    const skyline = i % 2 ? [{ azimuth: 135, height: 0 }, { azimuth: 45, height: 0 }, { azimuth: 90, height: 20 }] : undefined;
    const lit = (t) => {
      const { height, azimuth } = sunAt(new Date(t), p), h = height * rad, a = azimuth * rad, ray = [Math.cos(h) * Math.sin(a), Math.cos(h) * Math.cos(a), Math.sin(h)];
      return height > 0 && (facing === undefined || Math.cos((azimuth - facing) * rad) > 0) && !(skyline && height < 20 - Math.abs(azimuth - 90) * 20 / 45) && !houses.some((house) => meets(ray, house));
    };
    const { hours, times } = sunReaches({ from, facing, houses, skyline }, p);
    let sum = 0;
    for (let t = +from + 5000; t < +from + 864e5; t += 10000) {
      const on = lit(t); sum += on ? 1 / 360 : 0;
      // The same, unless a start or an end is right there.
      if (on !== times.some((x) => t >= x.from && t < x.to)) { assert.ok(times.some((x) => Math.abs(t - x.from) < 60000 || Math.abs(t - x.to) < 60000) || !lit(t - 60000) === on || !lit(t + 60000) === on, `${from.toISOString()} ${JSON.stringify(p)} at ${new Date(t).toISOString()}`); count++; }
    }
    assert.ok(Math.abs(sum - hours) < 0.03, `${from.toISOString()} ${JSON.stringify(p)}: ${hours} hours, not ${sum}`);
  }
  assert.ok(count < 15, `${count} rays were not where they should be`);
});

test("the spot can be on a wall, and what is lower or wrong is told", () => {
  const from = new Date("2027-06-21T00:00+03:00"), box = (x0, y0, x1, y1) => [{ east: x0, north: y0 }, { east: x1, north: y0 }, { east: x1, north: y1 }, { east: x0, north: y1 }], free = sunReaches({ from, facing: 180 }, place);
  // The house behind the window, with the window right on its wall, changes nothing. Nor does a house that is lower.
  assert.deepEqual(sunReaches({ from, facing: 180, houses: [{ height: 9, corners: box(-5, 0, 5, 10) }] }, place), free);
  assert.deepEqual(sunReaches({ from, facing: 180, houses: [{ height: -3, corners: box(-5, -20, 5, -10) }] }, place), free);
  // Outlines from maps often end with their first corner again, and go around one way or the other.
  const day = new Date("2027-02-14T00:00+02:00"), house = box(-12, -27, 4, -15), shade = (corners) => sunReaches({ from: day, facing: 180, houses: [{ height: 9, corners }] }, place);
  assert.equal(shade(house).times.length, 2);
  assert.deepEqual(shade([...house, house[0]]), shade(house));
  assert.deepEqual(shade([...house].reverse()), shade(house));
  // Points of a skyline that are all in one direction count for all.
  const hill = (...skyline) => sunReaches({ from: day, skyline }, place);
  assert.deepEqual(hill({ azimuth: 90, height: 5 }, { azimuth: 90, height: 5 }), hill({ azimuth: 90, height: 5 }));
  // A wall of 10 m that runs from east to west, 10 m to the south, and 2 km long: in winter the sun does not get over it, in summer it does.
  const wall = [{ height: 10, corners: [{ east: -1000, north: -10 }, { east: 1000, north: -10 }] }], winter = new Date("2027-12-21T00:00+02:00");
  assert.equal(sunReaches({ from: winter, facing: 180, houses: wall }, place).hours, 0);
  assert.ok(sunReaches({ from, facing: 180, houses: wall }, place).hours > 5);
  // A whole year, and not past the end of what is known.
  const year = sunReaches({ from: new Date("2027-01-01T00:00+02:00"), hours: 8760, facing: 180 }, place);
  assert.ok(year.times.length === 365 && year.hours > 3600 && year.hours < 3700);
  assert.ok(sunReaches({ from: new Date("2099-12-31T00:00Z"), hours: 48 }, place).times.every(({ to }) => to < new Date("2100-01-01T00:00Z")));
  const wrong = (options, message) => assert.throws(() => sunReaches({ from, ...options }, place), message);
  wrong({ tilt: 30 }, /facing must be a number/);
  wrong({ facing: 400 }, /facing must be a number from 0 to 360/);
  wrong({ hours: 9000 }, /hours must be a number from 0 to 8784/);
  wrong({ skyline: { azimuth: 1, height: 1 } }, /skyline must be a list/);
  wrong({ skyline: [{ azimuth: 1 }] }, /skyline\[0\]\.height must be a number/);
  wrong({ houses: [{ height: 3 }] }, /houses\[0\]\.corners must be a list of two or more/);
  wrong({ houses: [{ height: 3, corners: [{ east: 1, north: 2 }, { east: 1 }] }] }, /houses\[0\]\.corners\[1\]\.north must be a number/);
  assert.throws(() => sunReaches(undefined, place), /from must be a valid Date/);
});

test("the air can be left out", () => {
  // Without air the sun of NASA's first moment is 0.0245 degrees lower. High up it makes next to no difference, and below the horizon none.
  const both = (at, p) => [sunAt(at, p), sunAt(at, p, { air: false })], [a, b] = both(new Date("1975-01-30T12:00Z"), { latitude: 14.353, longitude: 50.033 });
  assert.equal(a.azimuth, b.azimuth);
  assert.ok(a.height - b.height > 0.02 && a.height - b.height < 0.03);
  const night = both(new Date("2027-06-21T22:00Z"), place);
  assert.equal(night[0].height, night[1].height);
  assert.deepEqual(sunAt(first, place, {}), sunAt(first, place));
});

test("the sun meets a surface as it should", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a}, not ${b}`), sun = { height: 30, azimuth: 180 };
  near(sunOn(sun, { facing: 180 }).angle, 30);
  near(sunOn(sun, { facing: 180, tilt: 60 }).angle, 0); near(sunOn(sun, { facing: 180, tilt: 60 }).share, 1);
  near(sunOn(sun, { facing: 77, tilt: 0 }).share, 0.5);
  assert.deepEqual([sunOn(sun, { facing: 0 }).share, sunOn(sun, { facing: 0 }).steep], [0, null]);
  // From the side the light looks steeper: with the sun 60 degrees aside, half as far into the room for the same height.
  near(sunOn({ height: 30, azimuth: 240 }, { facing: 180 }).steep, Math.atan(Math.tan(Math.PI / 6) / 0.5) * 180 / Math.PI);
  assert.deepEqual([sunOn({ height: -5, azimuth: 180 }, { facing: 180 }).share, sunOn({ height: -5, azimuth: 180 }, { facing: 180 }).steep], [0, null]);
  const v = sunVector({ height: 30, azimuth: 90 }); near(v.x, Math.sqrt(3) / 2); near(v.y, 0.5); near(v.z, 0);
  near(sunVector(sun).z, Math.sqrt(3) / 2);
  // The share is the product of both directions, as in any 3D program.
  const s = sunAt(first, place), to = sunVector(s), wall = sunVector({ height: 0, azimuth: 225 });
  near(sunOn(s, { facing: 225 }).share, to.x * wall.x + to.y * wall.y + to.z * wall.z);
  assert.throws(() => sunOn(s), /facing must be a number/);
  assert.throws(() => sunOn(undefined, { facing: 1 }), /sun\.height must be a number/);
});

test("rays through the holes of the files draw the pictures", () => {
  const screen = two(), outer = holes(screen.outer.svg()), inner = holes(screen.inner.svg());
  assert.ok(outer.count > 500 && inner.count > 5000);
  for (const [i, image, other] of [[0, F, ring], [1, ring, F]]) {
    const spot = screen.pictures[i];
    assert.equal(spot.on, "back");
    const seen = rays(screen, outer, inner, spot.at, spot), own = likeness(seen, sample(image)), wrong = likeness(seen, sample(other));
    assert.ok(own > 0.85, `picture ${i}: ${own}`);
    assert.ok(wrong < 0.4, `picture ${i} looks like the other: ${wrong}`);
    if (i === 0) assert.ok(likeness(seen, sample(mirrored(F))) < 0.6);
    // And the preview shows the same as the rays.
    const wall = screen.light(spot.at, { width: 520 }), n = 26, part = Array.from({ length: n * n }, (_, k) => {
      const z = spot.middle.z + (((k % n) + 0.5) / n - 0.5) * spot.width, y = spot.middle.y + (0.5 - (Math.floor(k / n) + 0.5) / n) * spot.height;
      return wall.data[Math.floor((1 - y / 2.8) * wall.height) * wall.width + Math.floor(z / roomWide * wall.width)];
    });
    assert.ok(likeness(seen, part) > 0.9, `preview ${i}: ${likeness(seen, part)}`);
  }
});

test("both files have the size of the window", () => {
  const screen = two();
  for (const sheet of [screen.outer, screen.inner]) {
    assert.match(sheet.svg(), /^<svg [^>]*width="1400mm" height="1300mm" viewBox="0 0 1400 1300">/);
    const dxf = sheet.dxf(), svg = holes(sheet.svg());
    assert.equal(dxf.match(/^POLYLINE$/gm).length, svg.count + 1);
    assert.ok(dxf.endsWith("0\nEOF\n"));
  }
  assert.ok(screen.slit > 0.0002 && screen.slit < screen.pitch && screen.gap >= 0.008 && screen.gap <= 0.12 && screen.minutes > 1);
  assert.ok(screen.pictures.every((p) => p.width > 0.24 && p.at instanceof Date));
});

/// The pages of a PDF as they would be printed: what is black at a place in millimetres. Knows nothing but the file.
function printed(pdf) {
  const text = Buffer.from(pdf).toString("latin1");
  const table = +text.match(/startxref\n(\d+)\n%%EOF\n$/)[1], starts = [...text.slice(table).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => +m[1]);
  starts.forEach((at, i) => assert.ok(text.startsWith(`${i + 1} 0 obj\n`, at), `object ${i + 1} is where the table says`));
  return [...text.matchAll(/MediaBox\[0 0 ([\d.]+) ([\d.]+)\][^]*?\/Length (\d+)>>\nstream\n/g)].map((m) => {
    const from = m.index + m[0].length, ink = text.slice(from, from + +m[3]), [wide, high] = [m[1], m[2]].map((p) => p / 72 * 25.4);
    assert.ok(text.startsWith("\nendstream", from + +m[3]));
    const [area, ...cuts] = [...ink.split("f*")[0].matchAll(/^([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) re$/gm)].map((r) => r.slice(1).map(Number));
    return { wide, high, area, cuts };
  });
}

test("the print is black exactly where the cutter leaves the sheet", () => {
  const screen = two();
  for (const sheet of [screen.outer, screen.inner]) {
    const [page, ...more] = printed(sheet.pdf());
    assert.equal(more.length, 0);
    assert.ok(Math.abs(page.wide - 1400) < 0.01 && Math.abs(page.high - 1300) < 0.01);
    assert.deepEqual(page.area, [0, 0, 1400, 1300]);
    const cuts = [...sheet.svg().match(/<path d="([^"]*)"\/><\/g>/)[1].matchAll(/M([\d.]+) ([\d.]+)H([\d.]+)V([\d.]+)/g)].map((m) => m.slice(1).map(Number));
    assert.equal(page.cuts.length, cuts.length);
    page.cuts.forEach(([x, y, w, h], i) => [x, 1300 - y - h, x + w, 1300 - y].forEach((v, k) => assert.ok(Math.abs(v - cuts[i][k]) < 0.021, `hole ${i}: ${v} and ${cuts[i][k]}`)));
  }
});

test("the kit shows one picture or the other when it is turned", () => {
  const [how, outer, inner] = printed(testKit(F, ring)), n = 32;
  for (const page of [how, outer, inner]) assert.ok(Math.abs(page.wide - 297) < 0.01 && Math.abs(page.high - 210) < 0.01);
  assert.deepEqual(outer.area, inner.area);
  const dots = ({ cuts }) => { const on = new Uint8Array(2970 * 2100); for (const [x, y, w, h] of cuts) for (let j = Math.round(y * 10); j < Math.round((y + h) * 10); j++) on.fill(1, j * 2970 + Math.round(x * 10), j * 2970 + Math.round((x + w) * 10)); return (x, y) => on[Math.floor(y * 10) * 2970 + Math.floor(x * 10)]; };
  const slits = dots(outer), holes = dots(inner), size = 132, left = (297 - size) / 2, low = 24 + 13;
  // Seen from the side of the sun, 10 mm between the sheets, the sun 35 degrees high. On the wall 1 m away it is 9 mm wide.
  const shown = (turn) => Array.from({ length: n * n }, (_, i) => {
    const x = left + (i % n + 0.5) / n * size, y = low + (n - 0.5 - Math.floor(i / n)) / n * size;
    let light = 0;
    for (let a = -10; a <= 10; a++) for (let b = -10; b <= 10; b++) if (a * a + b * b <= 100) { const u = x + a * 0.46, v = y + b * 0.46; light += holes(u, v) && slits(u + 10 * Math.tan(turn * Math.PI / 180), v + 7); }
    return light;
  });
  const cell = (image) => Array.from({ length: n * n }, (_, i) => { let s = 0; for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) s += image.data[(Math.floor(i / n) * 3 + b) * 96 + (i % n) * 3 + a]; return s; });
  const asked = [cell(F), cell(ring)], seen = [shown(-8.5), shown(8.5)], [a, b] = likeness(seen[0], asked[0]) > likeness(seen[1], asked[0]) ? seen : seen.toReversed();
  for (const [got, own, other] of [[a, ...asked], [b, asked[1], asked[0]]]) {
    assert.ok(likeness(got, own) > 0.9, `${likeness(got, own)}`);
    assert.ok(likeness(got, own) > likeness(got, other) + 0.4);
  }
  assert.throws(() => testKit(F, picture(48, 96, () => 1)), /same size/);
});

test("the day is looked through, and its times work", () => {
  const day = { place, window, from: new Date("2027-01-15T00:00+02:00"), shape: 1 }, all = sunHours(day);
  assert.ok(all.length > 10 && all.every((h) => sunAt(h.at, place).height > 0));
  for (const h of [all[0], all[Math.floor(all.length / 2)], all.at(-1)]) design({ place, window, pictures: [{ at: h.at, image: F }] });
  assert.deepEqual(sunHours({ ...day, window: { ...window, facing: 0 } }), [], "no sun from the north in January");
});

test("the picture comes back", () => {
  const screen = two(), same = screen.again(0, 0), week = screen.again(0, 7);
  assert.equal(+same.at, +first);
  assert.ok(same.whole > 0.99 && Math.abs(same.higher) < 0.001);
  // A week later in January the sun is higher, and the picture lower.
  assert.ok(week.higher < 0 && Math.abs(+week.at - +first - 7 * 864e5) < 30 * 60000);
  assert.equal(screen.again(0, 170), null);
});

test("pictures can come from a canvas", () => {
  const data = new Uint8ClampedArray(96 * 96 * 4);
  F.data.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  const a = design({ place, window, pictures: [{ at: first, image: F }] }), b = design({ place, window, pictures: [{ at: first, image: { width: 96, height: 96, data } }] });
  assert.equal(a.inner.svg(), b.inner.svg());
});

test("errors say what is wrong", () => {
  const ask = (more, at = first) => () => design({ place, window, pictures: [{ at, image: F }], ...more });
  assert.throws(ask({}, new Date("2027-01-15T23:00+02:00")), /the sun is not up/);
  assert.throws(ask({ window: { ...window, facing: 0 } }), /not on the side of the window/);
  assert.throws(ask({ window: { ...window, facing: 180 } }, new Date("2027-06-21T13:15+03:00")), /too little light .*sunHours/);
  assert.throws(ask({}, new Date("nonsense")), /pictures\[0\]\.at must be a valid Date/);
  assert.throws(ask({ window: { width: 140, height: 1.3, facing: 180 } }), /window\.width must be a number from 0\.3 to 10, not 140/);
  assert.throws(ask({ place: { latitude: "44", longitude: 26 } }), /place\.latitude .*not the text "44"/);
  assert.throws(ask({ pictures: [] }), /list of 1 to 60/);
  assert.throws(ask({ pictures: [{ at: first, image: { width: 10, height: 10, data: [1, 2] } }] }), /must have 100 values, or 400/);
  assert.throws(ask({ pictures: [{ at: first, image: F }, { at: later, image: picture(10, 10, () => true) }] }), /same size/);
  assert.throws(ask({ pictures: [{ at: first, image: F }, { at: new Date(+first + 1000), image: ring }] }), /cannot keep these pictures apart/);
  assert.throws(ask({ window: { width: 10, height: 5, facing: 180 }, room: { width: 12 }, pitch: 0.004, row: 0.002 }), /too fine/);
  assert.throws(() => design(), /window\.width must be a number/);
  assert.throws(() => sunHours(), /window\.width must be a number/);
  // Nothing at all, and things that are no numbers, get an answer in plain words too.
  for (const f of [design, sunHours]) assert.throws(() => f(null), /window\.width must be a number/);
  for (const f of [sunWhen, sunReaches]) assert.throws(() => f(null, place), /from must be a valid Date/);
  assert.throws(() => sunOn({ height: 10, azimuth: 180 }, null), /facing must be a number/);
  assert.deepEqual(sunAt(first, place, null), sunAt(first, place));
  assert.throws(() => sunAt(first, { latitude: Symbol("x"), longitude: 26 }), /place\.latitude must be a number .*not Symbol\(x\)/);
  assert.throws(ask({ pictures: [{ at: first, image: picture(1024, 2, () => true) }] }), /1024 x 2 pixels is too wide/);
  assert.doesNotThrow(ask({ room: null }));
  assert.throws(() => two().light(first, { on: "ceiling" }), /on must be one of/);
  assert.throws(() => two().again(5, 1), /no picture 5/);
  assert.throws(() => two().again("length", 1), /no picture length/);
});

test("dates can come from another frame, and the end of time is kept", () => {
  const other = runInNewContext("new Date(Date.UTC(2027, 0, 15, 13, 45))");
  assert.ok(!(other instanceof Date));
  assert.deepEqual(sunAt(other, place), sunAt(first, place));
  assert.throws(() => sunAt({ getTime: () => 0 }, place), /valid Date/);
  const end = sunHours({ place, window, from: new Date("2099-12-31T12:00Z") });
  assert.ok(end.length && end.every(({ at }) => at < new Date("2100-01-01T00:00Z")));
});

test("pictures with values that are not from 0 to 255 are refused", () => {
  for (const data of [[0, 1, 0.5, 1], [0, 300, 255, 0], [-1, 255, 0, 0], [NaN, 255, 0, 0]]) assert.throws(() => testKit({ width: 2, height: 2, data }, { width: 2, height: 2, data: [0, 255, 255, 0] }), /must go from 0 for dark to 255 for light/);
});

test("more designs than one program has room for, and the first one still works", () => {
  const small = picture(16, 16, (x) => x > 0.4 && x < 0.6), make = () => design({ place, window, pictures: [{ at: first, image: small }] }), one = make(), file = one.inner.svg();
  for (let i = 0; i < 2100; i++) make();
  assert.equal(one.inner.svg(), file);
  assert.equal(make().inner.svg(), file);
});

test("it can be used again and again", () => {
  const same = two().inner.svg(), e = process.memoryUsage().arrayBuffers;
  for (let i = 0; i < 60; i++) two();
  assert.equal(two().inner.svg(), same);
  assert.ok(process.memoryUsage().arrayBuffers - e < 400e6);
});

test("the examples in the guides give the answers that stand beside them", async () => {
  const text = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8"), tools = { design, sunAt, sunHours, sunOn, sunReaches, sunTimes, sunVector, sunWhen, testKit };
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest", timeStyle: "medium" });
  // All numbers and times in an answer, one after the other.
  const all = (v) => (v instanceof Date ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(all) : typeof v === "number" || typeof v === "string" ? [v] : []);
  let seen = 0;
  const check = (answer, says) => {
    const told = says.match(/\d\d:\d\d:\d\d|\d+(\.\d+)?/g) ?? [], is = all(answer);
    // A sentence in words, such as "in the evening, and the next morning", tells no number.
    if (!told.length) return;
    assert.ok(told.length >= is.length, `${says}: there is more in the answer`);
    is.forEach((v, i) => assert.equal(v instanceof Date ? clock.format(v) : typeof v === "string" ? v : v.toFixed(told[i].split(".")[1]?.length ?? 0), told[i], says));
    seen++;
  };
  for (const guide of ["README.md", "js/README.md"]) {
    // What one example makes, the next ones use. Those for a canvas only work in a browser.
    const code = [...text(guide).matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]).filter((c) => !c.includes("OffscreenCanvas")).join("\n")
      .replace(/^import .*$/gm, "").replace(/^const (?=\{)(.*);$/gm, "var $1;").replace(/^const /gm, "var ").replace(/^(?:var (\w+) = )?(.+?);? \/\/ (.*)$/gm, (line, name, value, says) =>
        (/^\s/.test(line) || value.startsWith("//") ? line : `${name ? `var ${name} = ${value}; ` : ""}check(${name ?? value}, ${JSON.stringify(says)});`));
    await new (async () => {}).constructor("check", "light", "writeFileSync", "console", ...Object.keys(tools), code)(check, { position: { set() {} } }, () => {}, { log() {} }, ...Object.values(tools));
  }
  assert.ok(seen >= 12, `only ${seen} answers were found`);
  // The page shows the first example of the README, with the same answer.
  const plain = (s) => s.replace(/<[^>]*>/g, "").replace(/\s+/g, " "), first = text("README.md").match(/sunAt\(new Date\("([^"]+)"\).*\/\/ (\{.*\})/);
  for (const part of first.slice(1)) assert.ok(plain(text("web/index.html")).includes(part), `the page does not say ${part}`);
});
