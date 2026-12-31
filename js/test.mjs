// Tests the package as it is published: tools/js.sh, then node --test js/test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { design, sunAt, sunHours } from "../build/js/index.js";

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
  assert.throws(ask({ place: { latitude: "44", longitude: 26 } }), /place\.latitude/);
  assert.throws(ask({ pictures: [] }), /list of 1 to 60/);
  assert.throws(ask({ pictures: [{ at: first, image: { width: 10, height: 10, data: [1, 2] } }] }), /must have 100 values, or 400/);
  assert.throws(ask({ pictures: [{ at: first, image: F }, { at: later, image: picture(10, 10, () => true) }] }), /same size/);
  assert.throws(ask({ pictures: [{ at: first, image: F }, { at: new Date(+first + 1000), image: ring }] }), /cannot keep these pictures apart/);
  assert.throws(ask({ window: { width: 10, height: 5, facing: 180 }, room: { width: 12 }, pitch: 0.004, row: 0.002 }), /too fine/);
  assert.throws(() => design(), TypeError);
  assert.throws(() => two().light(first, { on: "ceiling" }), /on must be one of/);
  assert.throws(() => two().again(5, 1), /no picture 5/);
});

test("it can be used again and again", () => {
  const same = two().inner.svg(), e = process.memoryUsage().arrayBuffers;
  for (let i = 0; i < 60; i++) two();
  assert.equal(two().inner.svg(), same);
  assert.ok(process.memoryUsage().arrayBuffers - e < 400e6);
});
