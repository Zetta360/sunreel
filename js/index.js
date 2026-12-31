import { BYTES } from "./wasm.js";

const SIDES = ["back", "floor", "left", "right"];
const DAY = 86400000, NOON = Date.UTC(2000, 0, 1, 12), OLDEST = Date.UTC(1950, 0, 1), NEWEST = Date.UTC(2100, 0, 1);
const daysOf = (at) => (+at - NOON) / DAY;

let program = null;
/// The calculation. It starts with the first call and has no connection to the outside.
function start() {
  if (program) return program;
  // A plain loop, because it is five times as fast as Uint8Array.from.
  const text = atob(BYTES), bytes = new Uint8Array(text.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = text.charCodeAt(i);
  program = new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports;
  program.__wasm_call_ctors?.();
  return program;
}

/// Lends typed arrays to the program for one call. `call` gets an address and a length for each, and the last array with
/// what the program wrote into it is given back.
function lend(e, arrays, call) {
  const at = [];
  try {
    for (const a of arrays) {
      const p = e.blood_alloc(Math.max(a.byteLength, 16), 16) >>> 0;
      if (!p) throw new Error("sunreel: not enough memory");
      at.push(p);
      new Uint8Array(e.memory.buffer, p, a.byteLength).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    }
    const answer = call(...at.flatMap((p, i) => [p, arrays[i].length]));
    const last = arrays.at(-1);
    new Uint8Array(last.buffer, last.byteOffset, last.byteLength).set(new Uint8Array(e.memory.buffer, at.at(-1), last.byteLength));
    return answer;
  } catch (x) {
    // After a crash nothing in there can be trusted. The next call starts afresh.
    if (x instanceof WebAssembly.RuntimeError && program === e) program = null;
    throw x;
  } finally {
    if (program === e) at.forEach((p, i) => e.blood_free(p, Math.max(arrays[i].byteLength, 16)));
  }
}

function number(value, name, least, most) {
  if (typeof value !== "number" || !(value >= least && value <= most)) throw new RangeError(`sunreel: ${name} must be a number from ${least} to ${most}, not ${value}`);
  return value;
}

function moment(at, name) {
  if (!(at instanceof Date) || Number.isNaN(+at)) throw new TypeError(`sunreel: ${name} must be a valid Date`);
  if (!(at.getTime() >= OLDEST && at.getTime() < NEWEST)) throw new RangeError(`sunreel: ${name} must be between 1950 and 2099`);
  return at;
}

const latLon = (place) => [number(place?.latitude, "place.latitude", -90, 90), number(place?.longitude, "place.longitude", -180, 180)];

/// The window and the room as the program wants them. Rooms are as large as they need to be if nothing else is said.
function readRoom({ place, window: w, room = {} }) {
  const width = number(w?.width, "window.width", 0.3, 10), height = number(w?.height, "window.height", 0.3, 6), sill = number(w?.sill ?? 0.9, "window.sill", 0, 5);
  const facing = number(w?.facing, "window.facing", 0, 360);
  const depth = number(room.depth ?? 4, "room.depth", 1, 12);
  const wide = number(room.width ?? Math.max(width + 2.4, 5.2), "room.width", 1, 20), high = number(room.height ?? Math.max(sill + height + 0.3, 2.8), "room.height", 1, 12);
  if (wide < width) throw new RangeError("sunreel: the room is narrower than its window");
  if (high < sill + height) throw new RangeError("sunreel: the window is higher than the room");
  return { room: Float32Array.of(width, height, sill, depth, wide, high), place: Float64Array.of(...latLon(place), facing), width, height, depth, wide, high };
}

/// Any picture as one byte per pixel. Takes that, or the four bytes per pixel of a canvas.
function grey(image, name) {
  const { width: w, height: h, data } = image ?? {};
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || w > 1024 || h > 1024) throw new RangeError(`sunreel: ${name} needs a width and height from 2 to 1024 pixels`);
  if (data?.length === w * h) return Uint8Array.from(data);
  if (data?.length !== w * h * 4) throw new RangeError(`sunreel: ${name}.data must have ${w * h} values, or ${w * h * 4} with red, green, blue and alpha`);
  // Where a picture is see-through, it is dark.
  return Uint8Array.from({ length: w * h }, (_, i) => (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) * data[i * 4 + 3] / 255 + 0.5);
}

// The sun as seen from the middle of the Earth, 14 numbers for each eight days. The first question makes the program work out
// its year. Whoever asks about another year gets all 150 at once, in about 5 milliseconds and less than 1 MB, and from then
// on only the few steps in `sunAt` are left for any day.
const RAD = Math.PI / 180, CURVE = 8, YEAR = 46, YEARS = 149, FIRST = -18264, curves = new Float64Array(YEARS * YEAR * 14);
const X0 = -0.9659258262890683, X1 = -0.7071067811865476, X2 = -0.25881904510252074;
let asked = false;
function year(y) {
  const out = curves.subarray(y * YEAR * 14, (y + 1) * YEAR * 14);
  lend(start(), [out], (...o) => start().sunreel_curves(FIRST + y * YEAR * CURVE, ...o));
}
/// Has the program work out what `sunAt` needs, if it is not there yet.
function fill(o) {
  if (asked) for (let y = 0; y < YEARS; y++) year(y);
  else year(Math.floor(o / 14 / YEAR));
  asked = true;
}
// A sine of half turns, from -1 to 1. Good to a thousandth, and that is plenty for the wobble of the axis.
const wave = (u) => { const y = 4 * u * (1 - Math.abs(u)); return y * (0.775 + 0.225 * Math.abs(y)); };
// What only depends on the place, for the last one: latitude, longitude, sine and cosine of the latitude, turn and wobble.
const last = new Float64Array(6).fill(NaN);

// Math.cos and Math.atan2 are exact to the last digit, and that takes time. These two are good to a hundred-millionth of a
// degree and have next to nothing to decide on the way. A cosine from whole turns:
const cosine = (turns) => { const v = 0.25 - Math.abs(turns - Math.floor(turns + 0.5)), w = v * v; return v * (6.28318530717927 + w * (-41.34170223990411 + w * (81.60524914907815 + w * (-76.70584754751779 + w * (42.05813497885506 + w * (-15.081484669709445 + w * 3.6658627553366965)))))); };
// And an angle in degrees from its two sides and their length. Half of it, or of what is missing to a right angle, is small.
const angle = (y, x, length) => {
  const a = Math.abs(y), b = Math.abs(x), t = Math.min(a, b) / (length + Math.max(a, b) + 1e-30), w = t * t;
  let r = t * (114.59155902368934 + w * (-38.197184926021805 + w * (22.91817871473103 + w * (-16.36549522941496 + w * (12.651468734851127 + w * (-9.690083266171047 + w * 5.3942235996050485))))));
  if (a > b) r = 90 - r;
  if (x < 0) r = 180 - r;
  return y < 0 ? -r : r;
};
/// Where the sun stands: degrees above the horizon, and degrees from north over east.
/// The same steps as `sun_at` in packages/sunreel/sun.blood, where they are explained.
export function sunAt(at, place) {
  const time = at instanceof Date ? at.getTime() : NaN, latitude = place?.latitude, longitude = place?.longitude;
  // All at once, because this is often called. What exactly is wrong is only looked up if something is.
  if (!(time >= OLDEST && time < NEWEST && typeof latitude === "number" && typeof longitude === "number" && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) { latLon(place); moment(at, "at"); }
  const days = (time - NOON) / DAY;
  let sin = last[2], cos = last[3], turned = last[4], wobble = last[5];
  if (latitude !== last[0] || longitude !== last[1]) {
    const u = longitude / 180, a = wave(u), b = wave(u > 0.5 ? u - 1.5 : u + 0.5);
    sin = cosine(latitude / 360 - 0.25); cos = cosine(latitude / 360);
    const near = RAD / 3600 * sin / Math.max(cos, 0.02);
    turned = longitude * RAD + (0.055 * a + 0.3205 * b) * near; wobble = (0.001677 * a + 0.00346 * b) / 365.25 * near;
    last[0] = latitude; last[1] = longitude; last[2] = sin; last[3] = cos; last[4] = turned; last[5] = wobble;
  }
  const i = Math.floor((days - FIRST) / CURVE), o = i * 14, c = curves; if (c[o + 12] === 0) fill(o);
  const x = (days - FIRST - i * CURVE) / (CURVE / 2) - 1;
  const z = c[o + 6] + (x - X0) * (c[o + 7] + (x - X1) * (c[o + 8] + (x - X2) * (c[o + 9] + (x + X2) * (c[o + 10] + (x + X1) * c[o + 11]))));
  let hour = c[o] + (x - X0) * (c[o + 1] + (x - X1) * (c[o + 2] + (x - X2) * (c[o + 3] + (x + X2) * (c[o + 4] + (x + X1) * c[o + 5])))) + 2 * Math.PI * (days - Math.floor(days)) + turned + wobble * days;
  // A second more in UTC, and the Earth has turned a second further.
  if (days >= c[o + 13]) hour += 2 * Math.PI * 1.0027379 / 86400;
  const turns = hour / (2 * Math.PI);
  const level = Math.sqrt(1 - z * z), toward = level * cosine(turns);
  const east = 0.0000015515 * cos - level * cosine(turns - 0.25), north = cos * z - sin * toward + 0.0000426352 * 0.0067 * sin * cos;
  const up = sin * z + cos * toward - 0.0000426352 * (1 - 0.00335 * sin * sin) / c[o + 12];
  const flat = Math.sqrt(east * east + north * north), high = angle(up, flat, Math.sqrt(up * up + flat * flat)), azimuth = angle(east, north, flat);
  // The air. The tangent of high + 10.3 / (high + 5.11) comes from up / flat and the small rest, which is quicker.
  const rest = 10.3 / (high + 5.11) * RAD, small = rest + rest * rest * rest / 3;
  return { height: high > -1 ? high + 0.017 * (flat - up * small) / (up + flat * small) + 0.0000321 : high, azimuth: azimuth < 0 ? azimuth + 360 : azimuth };
}

/// Where a picture is best at one moment, or null if the sun can draw it nowhere.
function bestAt(r, at, shape) {
  const e = start(), out = new Float32Array(3);
  return lend(e, [r.room, r.place, out], (a, an, b, bn, o, on) => e.sunreel_best(a, an, b, bn, daysOf(at), shape, o, on)) ? { on: SIDES[out[0]], width: out[1], height: out[2] } : null;
}

/// Looks through a day: when can the sun draw a picture of this shape in this room, where, and how large?
export function sunHours({ from, hours = 24, every = 10, shape = 1.5, ...where }) {
  const r = readRoom(where);
  moment(from, "from"); number(hours, "hours", 0, 48); number(every, "every", 1, 240); number(shape, "shape", 0.1, 10);
  const all = [];
  for (let m = 0; m < hours * 60; m += every) {
    const at = new Date(+from + m * 60000), best = bestAt(r, at, shape);
    if (best) all.push({ at, ...best });
  }
  return all;
}

const forget = typeof FinalizationRegistry === "undefined" ? null : new FinalizationRegistry(({ e, held }) => { if (program === e) e.sunreel_close(held); });

/// Works out the two sheets that make the sun draw these pictures.
export function design({ pictures, pitch, row = 0.008, scatter = true, gap = [0.008, 0.12], ...where }) {
  const r = readRoom(where);
  if (!Array.isArray(pictures) || !pictures.length || pictures.length > 60) throw new RangeError("sunreel: pictures must be a list of 1 to 60");
  const times = pictures.map((p, i) => new Date(+moment(p?.at, `pictures[${i}].at`)));
  const { width: w, height: h } = pictures[0].image ?? {}, all = pictures.map((p, i) => grey(p.image, `pictures[${i}].image`));
  if (pictures.some((p) => p.image.width !== w || p.image.height !== h)) throw new RangeError("sunreel: all pictures must have the same size");
  if (pitch !== undefined) number(pitch, "pitch", 0.004, 0.1);
  number(row, "row", 0.002, 0.1); number(gap?.[0], "gap[0]", 0.002, 0.3); number(gap?.[1], "gap[1]", gap[0], 0.3);

  times.forEach((at, i) => {
    if (bestAt(r, at, w / h)) return;
    const sun = sunAt(at, where.place), off = Math.abs(((sun.azimuth - r.place[2] + 540) % 360) - 180), when = `pictures[${i}] at ${at.toISOString()}`;
    if (sun.height < 0.6) throw new Error(`sunreel: ${when}: the sun is not up`);
    if (off > 87) throw new Error(`sunreel: ${when}: the sun is not on the side of the window`);
    throw new Error(`sunreel: ${when}: too little light for a picture gets through the window. The sun is ${sun.height.toFixed(0)}° high and ${off.toFixed(0)}° to the side. sunHours() finds better times`);
  });

  const e = start(), px = new Uint8Array(w * h * all.length);
  all.forEach((p, i) => px.set(p, i * w * h));
  let held = 0n;
  // Wider slits further apart keep more pictures from each other, but draw more coarsely.
  for (const p of pitch === undefined ? [0.016, 0.024, 0.032] : [pitch]) {
    if (r.width / p * 64 * (r.height / row) > 6e7) throw new RangeError("sunreel: too fine for a window of this size. Take a larger pitch or row");
    held = lend(e, [r.room, r.place, Float64Array.from(times, daysOf), Float32Array.of(p, row, scatter ? 1 : 0, ...gap), px],
      (a, an, b, bn, c, cn, d, dn, x, xn) => e.sunreel_design(a, an, b, bn, c, cn, w, h, x, xn, d, dn));
    if (held) break;
  }
  if (!held) throw new Error("sunreel: two sheets cannot keep these pictures apart. Give them more time between each other, or take fewer pictures or a larger pitch");
  return new Design(e, held, r, times);
}

/// A small kit for two pictures, to print on film and turn by hand in the sun. A PDF with three pages of A4.
export function testKit(first, second) {
  const a = grey(first, "the first picture"), b = grey(second, "the second picture"), { width: w, height: h } = first;
  if (second.width !== w || second.height !== h) throw new RangeError("sunreel: both pictures must have the same size");
  const e = start(), make = (out) => lend(e, [a, b, out], (p, pn, q, qn, o, on) => e.sunreel_kit(p, pn, q, qn, w, h, o, on) >>> 0);
  const out = new Uint8Array(make(new Uint8Array(0)));
  make(out);
  return out;
}

class Design {
  #e; #held; #room; #times;

  constructor(e, held, room, times) {
    this.#e = e; this.#held = held; this.#room = room; this.#times = times;
    forget?.register(this, { e, held });
    const v = new Float32Array(4 + 6 * times.length);
    lend(e, [v], (...o) => e.sunreel_facts(held, ...o));
    [this.gap, this.slit, this.pitch, this.minutes] = v;
    this.width = room.width; this.height = room.height;
    this.pictures = times.map((at, i) => { const [on, width, height, x, y, z] = v.subarray(4 + i * 6); return { at, on: SIDES[on], width, height, middle: { x, y, z } }; });
    this.outer = this.#sheet(0); this.inner = this.#sheet(1);
  }

  #program() {
    if (program !== this.#e) throw new Error("sunreel: this design was lost in a crash. Work it out again");
    return this.#e;
  }

  #sheet(which) {
    const file = (kind) => {
      const e = this.#program(), out = new Uint8Array(e.sunreel_sheet(this.#held, which, kind, 16, 0) >>> 0);
      lend(e, [out], (...o) => e.sunreel_sheet(this.#held, which, kind, ...o));
      return out;
    };
    const text = (kind) => new TextDecoder().decode(file(kind));
    return { svg: () => text(0), dxf: () => text(1), pdf: () => file(2) };
  }

  /// What the sun draws on a surface of the room at a moment, as a picture with one byte per pixel.
  light(at, { on = this.pictures[0].on, width = 320 } = {}) {
    const e = this.#program(), side = SIDES.indexOf(on), { depth, wide, high } = this.#room;
    if (side < 0) throw new RangeError(`sunreel: on must be one of ${SIDES.join(", ")}`);
    moment(at, "at"); number(width, "width", 2, 2048);
    const [across, up] = [[wide, high], [wide, depth], [depth, high], [depth, high]][side];
    const w = Math.round(width), h = Math.max(1, Math.round(w * up / across)), data = new Uint8Array(w * h);
    lend(e, [data], (...o) => e.sunreel_light(this.#held, daysOf(at), side, w, h, ...o));
    return { width: w, height: h, data };
  }

  /// When a picture comes back some days later or earlier, or null if it does not.
  again(picture, days) {
    const e = this.#program(), out = new Float32Array(3);
    if (!this.#times[picture]) throw new RangeError(`sunreel: there is no picture ${picture}`);
    if (!Number.isInteger(days)) throw new RangeError("sunreel: days must be a whole number");
    const at = +this.#times[picture] + days * DAY;
    moment(new Date(at), "the day");
    if (!lend(e, [out], (...o) => e.sunreel_again(this.#held, picture, days, ...o)) || out[2] === 0) return null;
    return { at: new Date(at + out[0] * 60000), higher: out[1], whole: out[2] };
  }
}
