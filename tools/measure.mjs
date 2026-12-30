// Opens build/bench in a Chrome of its own, prints what it measured, and saves a picture of every page with still=1.
// Usage: node measure.mjs <chrome> <profile dir> <pictures dir> name=url ...
// With SLOW=3 the processor counts as three times slower. The graphics chip stays as fast as it is.
import { spawn } from "node:child_process";
import fs from "node:fs";
const [chrome, profile, out, ...runs] = process.argv.slice(2);
const port = 9333;
const p = spawn(chrome, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--window-size=2600,1700", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let list;
  for (let i = 0; i < 50 && !list; i++) { await sleep(200); list = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
  const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const open = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (open.has(d.id)) { open.get(d.id)(d); open.delete(d.id); } };
  const send = (method, params = {}) => new Promise((r) => { open.set(++id, (d) => r(d.result ?? d)); ws.send(JSON.stringify({ id, method, params })); });
  const run = (expression) => send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }).then((r) => r.result?.value);
  await send("Page.enable");
  await send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.SLOW || 1) });
  let first = true;
  for (const r of runs) {
    const [name, ...u] = r.split("="); const url = u.join("=");
    await send("Page.navigate", { url });
    let v;
    for (let i = 0; i < 300; i++) { await sleep(100); v = await run("window.result"); if (v?.state === "done" || v?.errors?.length) break; }
    if (first) { first = false; console.log("chip:", await run("(async()=>{const a=await navigator.gpu?.requestAdapter();return JSON.stringify([a?.info?.vendor,a?.info?.architecture,a?.info?.isFallbackAdapter])})()")); }
    const n = Object.fromEntries(Object.entries(v || {}).map(([k, x]) => [k, typeof x === "number" ? Math.round(x * 100) / 100 : x]));
    console.log(name, JSON.stringify(n));
    if (url.includes("still=1")) {
      const c = await run("[document.getElementById('room').style.width,document.getElementById('room').style.height].map(parseFloat)");
      const s = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: c[0], height: c[1], scale: 1 } });
      fs.writeFileSync(`${out}/${name}.png`, Buffer.from(s.data, "base64"));
    }
  }
  ws.close();
} finally { p.kill(); }
