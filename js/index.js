import { DAY, END, NOON, latLon, moment, number, sunAt, unpack } from "./sun.js";
import { BYTES } from "./wasm.js";

export { sunAt };
export * from "./times.js";

const SIDES = ["back", "floor", "left", "right"];
const daysOf = (at) => (+at - NOON) / DAY;

let module = null, program = null, made = 0;
/// After a crash nothing in a program can be trusted.
const broken = new WeakSet();
/// The calculation. It starts with the first call and has no connection to the outside.
function start() {
  if (program) return program;
  module ??= new WebAssembly.Module(unpack(BYTES));
  program = new WebAssembly.Instance(module, {}).exports;
  made = 0;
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
    if (x instanceof WebAssembly.RuntimeError) { broken.add(e); if (program === e) program = null; }
    throw x;
  } finally {
    if (!broken.has(e)) at.forEach((p, i) => e.blood_free(p, Math.max(arrays[i].byteLength, 16)));
  }
}

/// The window and the room as the program wants them. Rooms are as large as they need to be if nothing else is said.
function readRoom({ place, window: w, room }) {
  room ??= {};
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
  const { width: w, height: h, data } = image ?? {}, some = (test) => Array.prototype.some.call(data, test);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || w > 1024 || h > 1024) throw new RangeError(`sunreel: ${name} needs a width and height from 2 to 1024 pixels`);
  if (data?.length !== w * h && data?.length !== w * h * 4) throw new RangeError(`sunreel: ${name}.data must have ${w * h} values, or ${w * h * 4} with red, green, blue and alpha`);
  if (some((v) => !(v >= 0 && v <= 255)) || (some((v) => v > 0) && !some((v) => v > 1))) throw new RangeError(`sunreel: ${name}.data must go from 0 for dark to 255 for light`);
  if (data.length === w * h) return Uint8Array.from(data);
  // Where a picture is see-through, it is dark.
  return Uint8Array.from({ length: w * h }, (_, i) => (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) * data[i * 4 + 3] / 255 + 0.5);
}

/// Where a picture is best at one moment, or null if the sun can draw it nowhere.
function bestAt(r, at, shape) {
  const e = start(), out = new Float32Array(3);
  return lend(e, [r.room, r.place, out], (a, an, b, bn, o, on) => e.sunreel_best(a, an, b, bn, daysOf(at), shape, o, on)) ? { on: SIDES[out[0]], width: out[1], height: out[2] } : null;
}

/// Looks through a day: when can the sun draw a picture of this shape in this room, where, and how large?
export function sunHours(options) {
  const { from, hours = 24, every = 10, shape = 1.5, ...where } = options ?? {};
  const r = readRoom(where);
  moment(from, "from"); number(hours, "hours", 0, 48); number(every, "every", 1, 240); number(shape, "shape", 0.1, 10);
  const all = [];
  for (let m = 0; m < hours * 60 && +from + m * 60000 < END; m += every) {
    const at = new Date(+from + m * 60000), best = bestAt(r, at, shape);
    if (best) all.push({ at, ...best });
  }
  return all;
}

const forget = typeof FinalizationRegistry === "undefined" ? null : new FinalizationRegistry(({ e, held }) => { if (!broken.has(e)) e.sunreel_close(held); });

/// Works out the two sheets that make the sun draw these pictures.
export function design(options) {
  const { pictures, pitch, row = 0.008, scatter = true, gap = [0.008, 0.12], ...where } = options ?? {};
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
    if (bestAt(r, at, 1.5)) throw new Error(`sunreel: ${when}: a picture of ${w} x ${h} pixels is too ${w > h ? "wide" : "high"} for the light that gets through the window`);
    throw new Error(`sunreel: ${when}: too little light for a picture of this shape gets through the window. The sun is ${sun.height.toFixed(0)}° high and ${off.toFixed(0)}° to the side. sunHours() finds better times`);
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
  // A program has room for 1024 designs in its life, also if they are closed. The next ones get a new program, and the ones
  // before keep theirs.
  if (++made === 1000) program = null;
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
    const facts = new Float32Array(4 + 6 * times.length);
    lend(e, [facts], (...o) => e.sunreel_facts(held, ...o));
    const v = Array.from(facts, (x) => Math.round(x * 1e6) / 1e6);
    [this.gap, this.slit, this.pitch, this.minutes] = v;
    this.width = room.width; this.height = room.height;
    this.pictures = times.map((at, i) => { const [on, width, height, x, y, z] = v.slice(4 + i * 6); return { at, on: SIDES[on], width, height, middle: { x, y, z } }; });
    this.outer = this.#sheet(0); this.inner = this.#sheet(1);
  }

  #program() {
    if (broken.has(this.#e)) throw new Error("sunreel: this design was lost in a crash. Work it out again");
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
    if (!Number.isInteger(picture) || !this.#times[picture]) throw new RangeError(`sunreel: there is no picture ${picture}`);
    if (!Number.isInteger(days)) throw new RangeError("sunreel: days must be a whole number");
    const at = +this.#times[picture] + days * DAY;
    moment(new Date(at), "the day");
    if (!lend(e, [out], (...o) => e.sunreel_again(this.#held, picture, days, ...o)) || out[2] === 0) return null;
    return { at: new Date(at + out[0] * 60000), higher: out[1], whole: out[2] };
  }
}
