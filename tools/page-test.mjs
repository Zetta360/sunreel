// Opens build/web in Chrome, wide and as narrow as a phone, and fails if the page does not work. After tools/web.sh:
// node tools/page-test.mjs [folder for pictures]. Needs Node 22. CHROME says where Chrome is, if not in the usual place.
// With --firefox it does the same in Firefox, and FIREFOX says where that is.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", firefox = process.env.FIREFOX ?? "/Applications/Firefox.app/Contents/MacOS/firefox";
const fox = process.argv.includes("--firefox"), web = new URL("../build/web/", import.meta.url), pictures = process.argv.slice(2).find((a) => a !== "--firefox");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".mp4": "video/mp4", ".woff": "font/woff", ".txt": "text/plain" };
const missing = [];
const server = createServer((ask, answer) => {
  const name = new URL(ask.url, "http://x").pathname.slice(1) || "index.html";
  try {
    const file = readFileSync(new URL(name, web));
    answer.writeHead(200, { "content-type": TYPES[extname(name)] ?? "application/octet-stream" }).end(file);
  } catch { if (name !== "favicon.ico") missing.push(name); answer.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));

/// Starts a program and waits until it says where it listens.
function start(program, options, says) {
  const browser = spawn(program, options, { stdio: ["ignore", "ignore", "pipe"] });
  return { browser, gone: new Promise((done) => { browser.once("exit", done); browser.once("error", done); }), port: new Promise((done, fail) => {
    let said = "";
    browser.on("error", fail);
    browser.on("exit", () => fail(new Error(`The browser did not start: ${said}`)));
    browser.stderr.on("data", (d) => { said += d; const m = said.match(says); if (m) done(m[1]); });
  }) };
}

/// Sends commands and waits for the answers. What comes without being asked goes to `heard`.
async function connect(address, heard) {
  const wire = new WebSocket(address), waiting = new Map();
  await new Promise((done, fail) => { wire.onopen = done; wire.onerror = () => fail(new Error(`No answer at ${address}`)); });
  let last = 0;
  wire.onmessage = ({ data }) => { const m = JSON.parse(data), ask = waiting.get(m.id); waiting.delete(m.id); if (ask) ask(m); else heard(m); };
  return (method, params = {}) => new Promise((done) => { waiting.set(++last, done); wire.send(JSON.stringify({ id: last, method, params })); });
}

/// Chrome, by its own protocol.
async function openChrome(home, wrong) {
  const { browser, gone, port } = start(chrome, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${home}`, "--no-first-run", "--disable-extensions", "--mute-audio", "--enable-unsafe-swiftshader", "about:blank"], /ws:\/\/127\.0\.0\.1:(\d+)/);
  return { browser, gone, ready: async () => {
    const tabs = await (await fetch(`http://127.0.0.1:${await port}/json`)).json(), ask = await connect(tabs.find((t) => t.type === "page").webSocketDebuggerUrl, (m) => {
      if (m.method === "Runtime.exceptionThrown") wrong.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") wrong.push(m.params.args.map((a) => a.value ?? a.description).join(" "));
    }), send = async (method, params) => { const m = await ask(method, params); return m.result ?? m; };
    await send("Runtime.enable"); await send("Page.enable");
    return {
      size: (width, height) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }),
      go: (url) => send("Page.navigate", { url }),
      picture: async () => (await send("Page.captureScreenshot", { format: "png" })).data,
      run: async (expression) => {
        const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result?.value;
      },
    };
  } };
}

/// Firefox, by WebDriver BiDi.
async function openFirefox(home, wrong) {
  const { browser, gone, port } = start(firefox, ["--headless", "--no-remote", "--profile", home, "--remote-debugging-port", "0", "about:blank"], /ws:\/\/127\.0\.0\.1:(\d+)/);
  return { browser, gone, ready: async () => {
    const ask = await connect(`ws://127.0.0.1:${await port}/session`, (m) => { if (m.method === "log.entryAdded" && m.params.level === "error") wrong.push(`${m.params.text} ${m.params.stackTrace?.callFrames?.[0]?.url ?? ""}`); });
    const send = async (method, params) => { const m = await ask(method, params); if (m.type === "error") throw new Error(`${method}: ${m.error}, ${m.message}`); return m.result; };
    await send("session.new", { capabilities: {} });
    await send("session.subscribe", { events: ["log.entryAdded"] });
    const { context } = (await send("browsingContext.getTree")).contexts[0];
    return {
      size: (width, height) => send("browsingContext.setViewport", { context, viewport: { width, height } }),
      go: (url) => send("browsingContext.navigate", { context, url, wait: "none" }),
      picture: async () => (await send("browsingContext.captureScreenshot", { context })).data,
      // As text, because BiDi has a form of its own for every kind of value.
      run: async (expression) => {
        const r = await send("script.evaluate", { expression: `(async () => JSON.stringify(await (0, eval)(${JSON.stringify(expression)})))()`, target: { context }, awaitPromise: true });
        if (r.type === "exception") throw new Error(r.exceptionDetails.text);
        return r.result.value === undefined ? undefined : JSON.parse(r.result.value);
      },
    };
  } };
}

/// Opens the page in a browser of its own, waits until it is ready and hands it to `check`.
async function open(query, width, height, check) {
  const home = mkdtempSync(join(tmpdir(), "sunreel-")), wrong = [], { browser, gone, ready } = await (fox ? openFirefox : openChrome)(home, wrong);
  try {
    const { size, go, run, picture } = await ready();
    await size(width, height);
    await go(`http://127.0.0.1:${server.address().port}/index.html${query}`);
    let result;
    for (const until = Date.now() + 90000; Date.now() < until && result?.state !== "done" && !wrong.length; await sleep(200)) result = await run("window.result");
    assert.ok(result?.state === "done", wrong.length ? `errors in the page: ${wrong.join("\n")}` : "the page is not ready after 90 seconds");
    assert.equal(result.failed, undefined);
    await check({ run, picture, result });
    assert.deepEqual(wrong, [], "errors in the page");
  } finally { browser.kill(); await gone; rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

let failed = 0;
// A shared link is text that anybody can change. What makes no sense in it is left out, and the page works all the same.
for (const date of ["2027-02-31", "9999-12-31", "0001-01-01"]) {
  try {
    await open(`#kind=words&text=HI&lat=nonsense&zone=Nope/Zone&film=%%%&date=${date}`, 1280, 800, async ({ run }) => {
      assert.equal(await run(`document.getElementById("date").value`), new Date().toLocaleDateString("sv-SE"), "the page takes a day that it does not know the sun for");
    });
    console.log(`ok      a broken link with the day ${date}`);
  } catch (x) { failed++; console.log(`FAILED  a broken link with the day ${date}\n${x.message}`); }
}
for (const [name, query, width, height] of [["wide", "", 1280, 800], ["phone", "", 390, 844], ["wide, WebGL 2", "?backend=webgl2", 1280, 800]]) {
  try {
    let drawn;
    await open(query, width, height, async ({ run, picture, result }) => {
      drawn = result.backend;
      if (query) assert.equal(result.backend, "webgl2");
      assert.ok(result.times.length > 0, "the sun draws nothing");
      // Where scroll bars always show, they lie over the edge of the pictures that go from side to side.
      assert.ok(await run("document.documentElement.scrollWidth") <= width, "the page is wider than the window");
      assert.equal(await run(`[...document.querySelectorAll("nav .sponsor, footer .sponsor")].filter((a) => a.href === "https://indie.md/" && a.checkVisibility() && a.querySelector("use").getBoundingClientRect().width > 15).length`), 2, "the badge of the sponsor is not at the top and at the bottom");

      // The room is there: its part of the screen is neither empty nor all of one colour.
      const keep = (png, what) => { if (pictures) { mkdirSync(pictures, { recursive: true }); writeFileSync(join(pictures, `${fox ? "Firefox, " : ""}${name}${what}.png`), Buffer.from(png, "base64")); } };
      keep(await picture(), ", top");
      await run(`document.getElementById("stage").scrollIntoView(); new Promise((done) => setTimeout(done, 1500))`);
      const png = await picture();
      keep(png, "");
      const spread = await run(`(async () => {
        const image = await createImageBitmap(await (await fetch("data:image/png;base64,${png}")).blob()), r = document.getElementById("view").getBoundingClientRect();
        const g = new OffscreenCanvas(64, 40).getContext("2d");
        g.drawImage(image, r.left + r.width * .2, r.top + r.height * .2, r.width * .6, r.height * .5, 0, 0, 64, 40);
        const v = g.getImageData(0, 0, 64, 40).data.filter((_, i) => i % 4 === 0), mean = v.reduce((a, b) => a + b, 0) / v.length;
        return Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
      })()`);
      assert.ok(spread > 8, `the room looks empty: ${spread}`);

      // The comparison shows what results.json says, and so does the page before it has read that file.
      const best = await run(`(async () => {
        const { rows } = await (await fetch("results.json")).json(), raw = new DOMParser().parseFromString(await (await fetch("index.html")).text(), "text/html");
        const numbers = (d) => [...d.querySelectorAll("[data-best]")].map((e) => e.textContent), slide = document.getElementById("zoom");
        slide.value = slide.max; slide.dispatchEvent(new Event("input"));
        slide.scrollIntoView({ block: "center" });
        for (let i = 0; i < 50 && !document.getElementById("aim-says").textContent.startsWith("the next"); i++) await new Promise((done) => setTimeout(done, 100));
        return { count: rows.length, faster: rows.filter((r) => r.start < rows[0].start).map((r) => r.name), first: ["mean", "worst", "speed"].every((k) => rows.every((r) => r.name === "sunreel" || (k === "speed" ? r[k] < rows[0][k] : r[k] > rows[0][k]))) && rows[0].name, now: numbers(document), before: numbers(raw), race: document.querySelectorAll("#race li").length, all: document.querySelectorAll("#all tr").length, says: document.getElementById("aim-says").textContent };
      })()`);
      assert.equal(best.first, "sunreel", "the page says that Sunreel is first, and results.json does not");
      assert.equal(best.faster.length, 1, "the page says that one package starts faster, and results.json does not");
      assert.deepEqual(best.before, best.now, "the numbers in index.html are not those of results.json");
      assert.deepEqual([best.race, best.all], [8, best.count]);
      assert.match(best.says, /^the next best, /);

      // The page gives away the sun as a file. It works, and says the same as NASA's Horizons for Bucharest.
      const sun = await run(`import(new URL(document.querySelector("a[download]").href)).then(({ sunAt }) => sunAt(new Date("2027-06-21T09:30Z"), { latitude: 44.43, longitude: 26.1 }))`);
      assert.ok(Math.abs(sun.height - 66.887409) < 0.001 && Math.abs(sun.azimuth - 151.358237) < 0.001, `sun.js is off: ${JSON.stringify(sun)}`);

      // So does the file beside it: on the longest day a window to the south has 8.5 hours of sun.
      const hours = await run(`import(new URL("times.js", location.href)).then(({ sunReaches }) => sunReaches({ from: new Date("2027-06-20T21:00Z"), facing: 180 }, { latitude: 44.43, longitude: 26.1 }).hours)`);
      assert.ok(Math.abs(hours - 8.502) < 0.01, `times.js is off: ${hours}`);

      // Every button that gives a file gives one of its kind.
      const files = await run(`(async () => {
        const got = [], make = URL.createObjectURL, all = [];
        URL.createObjectURL = (b) => { got.push(b); return make(b); };
        HTMLAnchorElement.prototype.click = function () { all.push([this.download, got.at(-1).text()]); };
        document.getElementById("kit").click();
        document.getElementById("build").click();
        if (!document.getElementById("sheets").open) throw new Error("the sheets do not open");
        document.querySelectorAll("[data-sheet]").forEach((b) => b.click());
        return Promise.all(all.map(async ([n, t]) => [n, (await t).slice(0, 5), (await t).length]));
      })()`);
      const START = { pdf: "%PDF-", svg: "<svg ", dxf: "0\nSEC" };
      assert.equal(files.length, 7);
      for (const [file, start, size] of files) assert.ok(start === START[file.split(".").at(-1)] && size > 5000, `${file} is not what it should be`);
    });
    console.log(`ok      ${fox ? "Firefox, " : ""}${name} (${drawn})`);
  } catch (x) { failed++; console.log(`FAILED  ${name}\n${x.message}`); }
}
server.close();
if (missing.length) { failed++; console.log(`FAILED  files that are not there: ${[...new Set(missing)].join(", ")}`); }
process.exitCode = failed ? 1 : 0;
