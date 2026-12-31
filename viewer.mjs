// Draws the room on a canvas and talks to the Blood program. Knows nothing about the page around it.
import { allocM15Scratch, createM15WebRenderer, readM15Ext3D, readM15MeshDescs, readM15Shader3DDescs, readM15Shader3DDraws, readM15TangentMeshDescs } from "./bridge.mjs";

let wasm = null;
/// The program itself. If loading it fails, the next call tries again.
const program = () => (wasm ??= WebAssembly.instantiateStreaming(fetch(new URL("./sunreel.wasm", import.meta.url)), {}).then(({ instance }) => {
  instance.exports.__wasm_call_ctors?.();
  return instance.exports;
}, (x) => { wasm = null; throw x; }));
// Starts right away. Whoever waits for it hears of an error.
program().catch(() => {});

let lists = null;
/// Where the program leaves a frame for the graphics chip.
function makeLists(e) {
  const some = (n, bytes) => {
    const p = e.blood_alloc(n * bytes, 16) >>> 0;
    if (!p) throw new Error("Not enough memory");
    return { p, n };
  };
  return {
    s: allocM15Scratch(e, { maxV3: 64, maxI3: 64, maxV2: 256, maxI2: 256, maxTp: 32000000 }),
    ext: some(1, 960), cd: some(4, 40), cw: some(80, 1552), cs: some(262144, 1),
    md: some(80, 32), mv: some(262144, 36), mi: some(1048576, 4), mc: some(4, 4),
    vt: some(256, 4), tmd: some(320, 4), tmt: some(1048576, 4), tc: some(4, 4),
  };
}

/// Days since noon of 1 January 2000 in UTC.
export const daysOf = (date) => (+date - Date.UTC(2000, 0, 1, 12)) / 86400000;

/// Lends typed arrays to the program for one call.
function lend(e, arrays, call) {
  const at = arrays.map((a) => {
    const p = e.blood_alloc(Math.max(a.byteLength, 16), 16) >>> 0;
    if (!p) throw new Error("Not enough memory");
    return p;
  });
  arrays.forEach((a, i) => new Uint8Array(e.memory.buffer, at[i], a.byteLength).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)));
  try {
    return call(at.flatMap((p, i) => [p, arrays[i].length]), at);
  } finally {
    at.forEach((p, i) => e.blood_free(p, Math.max(arrays[i].byteLength, 16)));
  }
}

/// Builds the room. `size` is the width, height and sill of the window and how far the opposite wall is away, in metres,
/// and `order` 1 puts the furniture on the other side, 2 leaves the armchair out.
/// `onLost` is called if the graphics chip gives up.
export async function openRoom({ canvas, width, height, size, order = 0, texture = 512, backend = "auto", onLost = () => {}, onError = console.error }) {
  const e = await program();
  lists ??= makeLists(e);
  const { s, ext, cd, cw, cs, md, mv, mi, mc, vt, tmd, tmt, tc } = lists;
  let held = lend(e, [Float32Array.of(...size, order)], (a) => e.sunreel_open(width, height, texture, ...a));
  if (!held) throw new Error("The room could not be built");

  let r;
  try {
    r = await createM15WebRenderer({
      canvas, width, height, preferredBackend: backend, fallbackOnLost: false,
      onDeviceLost: () => held && onLost(), onContextLost: () => held && onLost(),
      onUncapturedError: (x) => onError(x?.error?.message || x?.message || x),
    });
  } catch (x) {
    e.sunreel_close(held);
    throw x;
  }

  return {
    backend: r.backend,
    canvas: r.canvas,
    /// Works out the screen. `moments` are dates, `pictures` one Uint8Array for each with a byte per pixel. False if there
    /// is no such screen.
    design({ latitude, longitude, facing, moments, w, h, pictures, pitch, row, scatter, thin = 0.008, thick = 0.12 }) {
      const all = new Uint8Array(w * h * pictures.length);
      pictures.forEach((p, i) => all.set(p, i * w * h));
      return lend(e, [Float64Array.of(latitude, longitude, facing), Float64Array.from(moments, daysOf), all, Float32Array.of(pitch, row, scatter ? 1 : 0, thin, thick)],
        (a) => e.sunreel_design(held, a[0], a[1], a[2], a[3], w, h, a[4], a[5], a[6], a[7])) === 1;
    },
    facts() {
      return lend(e, [new Float32Array(1024)], (a, at) => {
        const n = e.sunreel_facts(held, ...a) >>> 0;
        const v = Array.from(new Float32Array(e.memory.buffer, at[0], n));
        const places = [];
        for (let i = 14; i + 5 < n; i += 6) places.push({ on: ["back", "floor", "left", "right"][v[i]], x: v[i + 1], y: v[i + 2], z: v[i + 3], halfW: v[i + 4], halfH: v[i + 5] });
        return { sunHeight: v[0], sunAzimuth: v[1], change: v[2], exposure: v[3], patches: v[4], looks: v[5], gap: v[6], slit: v[7], columns: v[8], rows: v[9], strips: v[10], flat: v[11] === 1, pitch: v[12], stay: v[13], places };
      });
    },
    /// Every `step` minutes from the date `from` on: how high the sun is, where a picture is best and how good that is.
    day({ latitude, longitude, facing, from, step, n, shape }) {
      return lend(e, [Float64Array.of(latitude, longitude, facing), new Float32Array(n * 3)], (a, at) => {
        e.sunreel_day(held, a[0], a[1], daysOf(from), step / 1440, shape, a[2], a[3]);
        const v = new Float32Array(e.memory.buffer, at[1], n * 3);
        return Array.from({ length: n }, (_, i) => ({ high: v[i * 3], on: ["back", "floor", "left", "right"][v[i * 3 + 1]], good: v[i * 3 + 2] }));
      });
    },
    /// The file of a sheet: 0 is the outer and 1 the inner one. `kind` is 0 for SVG, 1 for DXF and 2 for PDF.
    sheet(which, kind) {
      const n = e.sunreel_sheet(held, which, kind, 16, 0) >>> 0;
      return lend(e, [new Uint8Array(n)], (a, at) => { e.sunreel_sheet(held, which, kind, ...a); return new Uint8Array(e.memory.buffer, at[0], n).slice(); });
    },
    /// The test kit for two pictures of `w` x `h` bytes, as a PDF.
    kit(first, second, w, h) {
      const make = (out) => lend(e, [first, second, out], (a, at) => { const [p, pn, q, qn, o, on] = a, n = e.sunreel_kit(p, pn, q, qn, w, h, o, on) >>> 0; return on ? new Uint8Array(e.memory.buffer, at[2], n).slice() : n; });
      return make(new Uint8Array(make(new Uint8Array(0))));
    },
    /// When picture `which` comes back `after` days later, or null.
    again(which, after) {
      return lend(e, [new Float32Array(3)], (a, at) => {
        if (!e.sunreel_again(held, which, after, ...a)) return null;
        const [later, higher, whole] = new Float32Array(e.memory.buffer, at[0], 3);
        return { later, higher, whole };
      });
    },
    /// One picture of the room at `date`. The light bounces `passes` more times. With 0 nothing about it changes.
    draw({ eye, at, fov, date, passes = 2, brighter = 1, haze = 0.05 }) {
      const L = s.lim, B = e.memory;
      const ok = e.sunreel_frame(held, ...eye, ...at, fov, daysOf(date), passes, brighter, haze,
        s.v3.p, L.maxV3, s.i3.p, L.maxI3, s.d3.p, L.maxD3, s.u3.p, L.maxU3, s.v2.p, L.maxV2, s.i2.p, L.maxI2, s.d2.p, L.maxD2,
        s.td.p, L.maxTd, s.tp.p, L.maxTp, s.hdr.p, s.sd3.p, L.maxSd3, s.d3x.p, L.maxD3x, s.inst.p, L.maxInst, s.d2x.p, L.maxD2x,
        s.rtd.p, L.maxRtd, s.pfx.p, L.maxPfx, s.env.p, s.sky.p, s.ehdr.p, ext.p, cd.p, cd.n, cw.p, cw.n, cs.p, cs.n,
        md.p, md.n, mv.p, mv.n, mi.p, mi.n, mc.p, mc.n, vt.p, vt.n, tmd.p, tmd.n, tmt.p, tmt.n, tc.p, tc.n) >>> 0;
      if (ok !== 1) throw new Error("sunreel_frame: " + ok);
      const eh = new Uint32Array(B.buffer, s.ehdr.p, 16), m = new Uint32Array(B.buffer, mc.p, 4), t = new Uint32Array(B.buffer, tc.p, 4);
      r.syncMeshes(readM15MeshDescs(B, md.p, m[0]), new Uint8Array(B.buffer, mv.p, m[1] * 36), new Uint8Array(B.buffer, mi.p, m[2] * 4));
      if (eh[9] & 1) r.setExt3D(readM15Ext3D(B, ext.p));
      r.syncShaders3D(readM15Shader3DDescs(B, cd.p, eh[10]), new Uint8Array(B.buffer, cs.p, eh[12]), readM15Shader3DDraws(B, cw.p, eh[11]));
      r.syncTangents3D(new Float32Array(B.buffer, vt.p, t[0]), readM15TangentMeshDescs(B, tmd.p, t[1]), new Float32Array(B.buffer, tmt.p, t[2]));
      if (!r.renderPrepared(e, s)) throw new Error("Nothing was drawn");
    },
    resize(w, h) {
      if (!e.sunreel_resize(held, w, h)) return;
      r.resize(w, h, 1);
    },
    close() {
      if (!held) return;
      e.sunreel_close(held);
      held = 0n;
      r.dispose();
    },
  };
}
