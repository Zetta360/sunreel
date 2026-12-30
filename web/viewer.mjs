// Draws a room of the library on a canvas. Knows nothing about the page around it.
import { allocM15Scratch, createM15WebRenderer, readM15Ext3D, readM15MeshDescs, readM15Shader3DDescs, readM15Shader3DDraws, readM15TangentMeshDescs } from "./bridge.mjs";

let wasm = null;
/// The program itself. If loading it fails, the next call tries again.
const program = () => (wasm ??= WebAssembly.instantiateStreaming(fetch(new URL("./room_web.wasm", import.meta.url)), {}).then(({ instance }) => {
  instance.exports.__wasm_call_ctors?.();
  return instance.exports;
}, (x) => { wasm = null; throw x; }));
// Starts right away. Whoever waits for it hears of an error.
program().catch(() => {});

let lists = null;
/// Where the program leaves a frame for the graphics chip. All rooms share it.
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

/// Reads a light file that was packed with gzip.
export async function fetchLight(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return new Uint8Array(await new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

/// Opens room number `which` of `rooms.at` with its light. `onLost` is called if the graphics chip gives up.
export async function openRoom({ canvas, which, light, width, height, texture = 512, backend = "auto", onLost = () => {}, onError = console.error }) {
  const e = await program();
  lists ??= makeLists(e);
  const { s, ext, cd, cw, cs, md, mv, mi, mc, vt, tmd, tmt, tc } = lists;
  const at = e.blood_alloc(light.length, 16) >>> 0;
  if (!at) throw new Error("Not enough memory");
  new Uint8Array(e.memory.buffer, at, light.length).set(light);
  let held = e.room_web_open(which, width, height, texture, at, light.length);
  e.blood_free(at, light.length);
  if (!held) throw new Error("The room could not be opened");

  let r;
  try {
    r = await createM15WebRenderer({
      canvas, width, height, preferredBackend: backend, fallbackOnLost: false,
      onDeviceLost: () => held && onLost(), onContextLost: () => held && onLost(),
      onUncapturedError: (x) => onError(x?.error?.message || x?.message || x),
    });
  } catch (x) {
    e.room_web_close(held);
    throw x;
  }

  return {
    backend: r.backend,
    canvas: r.canvas,
    /// One picture. `mode` is 2 for the finished room and 3 for its light alone.
    draw({ eye, at, fov, hour, mode = 2, brighter = 1, softness = 5 }) {
      const L = s.lim, B = e.memory;
      const ok = e.room_web_frame(held, ...eye, ...at, fov, mode, hour, brighter, softness,
        s.v3.p, L.maxV3, s.i3.p, L.maxI3, s.d3.p, L.maxD3, s.u3.p, L.maxU3, s.v2.p, L.maxV2, s.i2.p, L.maxI2, s.d2.p, L.maxD2,
        s.td.p, L.maxTd, s.tp.p, L.maxTp, s.hdr.p, s.sd3.p, L.maxSd3, s.d3x.p, L.maxD3x, s.inst.p, L.maxInst, s.d2x.p, L.maxD2x,
        s.rtd.p, L.maxRtd, s.pfx.p, L.maxPfx, s.env.p, s.sky.p, s.ehdr.p, ext.p, cd.p, cd.n, cw.p, cw.n, cs.p, cs.n,
        md.p, md.n, mv.p, mv.n, mi.p, mi.n, mc.p, mc.n, vt.p, vt.n, tmd.p, tmd.n, tmt.p, tmt.n, tc.p, tc.n) >>> 0;
      if (ok !== 1) throw new Error("room_web_frame: " + ok);
      const eh = new Uint32Array(B.buffer, s.ehdr.p, 16), m = new Uint32Array(B.buffer, mc.p, 4), t = new Uint32Array(B.buffer, tc.p, 4);
      r.syncMeshes(readM15MeshDescs(B, md.p, m[0]), new Uint8Array(B.buffer, mv.p, m[1] * 36), new Uint8Array(B.buffer, mi.p, m[2] * 4));
      if (eh[9] & 1) r.setExt3D(readM15Ext3D(B, ext.p));
      r.syncShaders3D(readM15Shader3DDescs(B, cd.p, eh[10]), new Uint8Array(B.buffer, cs.p, eh[12]), readM15Shader3DDraws(B, cw.p, eh[11]));
      r.syncTangents3D(new Float32Array(B.buffer, vt.p, t[0]), readM15TangentMeshDescs(B, tmd.p, t[1]), new Float32Array(B.buffer, tmt.p, t[2]));
      if (!r.renderPrepared(e, s)) throw new Error("Nothing was drawn");
    },
    resize(w, h) {
      if (!e.room_web_resize(held, w, h)) return;
      r.resize(w, h, 1);
    },
    close() {
      if (!held) return;
      e.room_web_close(held);
      held = 0n;
      r.dispose();
    },
  };
}
