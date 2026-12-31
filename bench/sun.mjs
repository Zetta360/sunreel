// Where does the sun stand? Compares Sunreel and the packages in rivals.mjs with NASA's Horizons, at places and moments
// that are drawn anew for every seed, and counts how often each can say it in a second: for one place after the other, and
// with another place in every call. Then for days that nobody asked for before, and last how long each takes to start.
//
// tools/js.sh && cd bench && npm install && node sun.mjs [seed] [--save]
//
// With --save the numbers go to results.json, and `node chart.mjs` draws them.
import { execFileSync } from "node:child_process";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { makers } from "./rivals.mjs";

// Sunreel is installed like all the others, as tools/js.sh has just made it.
const own = new URL("node_modules/sunreel", import.meta.url);
rmSync(own, { recursive: true, force: true });
cpSync(new URL("../build/js", import.meta.url), own, { recursive: true });

const RAD = Math.PI / 180, DAY = 864e5, PLACES = 60;
let state = Number(process.argv[2]) || Date.now() % 1e9;
const seed = state, random = () => (state = (state * 48271) % 2147483647) / 2147483647;
random();

async function horizons(lat, lon, from, step, n, air) {
  const date = (t) => `'${new Date(t).toISOString().slice(0, 16).replace("T", " ")}'`;
  const ask = new URLSearchParams({ format: "text", COMMAND: "'10'", EPHEM_TYPE: "'OBSERVER'", CENTER: "'coord@399'", COORD_TYPE: "'GEODETIC'", SITE_COORD: `'${(lon + 360) % 360},${lat},0'`, START_TIME: date(from), STOP_TIME: date(from + step * n * 60000), STEP_SIZE: `'${step}m'`, QUANTITIES: "'4,49'", APPARENT: air ? "'REFRACTED'" : "'AIRLESS'", ANG_FORMAT: "'DEG'", CSV_FORMAT: "'YES'", EXTRA_PREC: "'YES'", CAL_FORMAT: "'JD'" });
  for (let k = 1; ; k++) {
    const text = await (await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${ask}`)).text(), body = text.split("$$SOE")[1]?.split("$$EOE")[0];
    // Whole minutes, because some packages leave out parts of a second.
    if (body) return body.trim().split("\n").map((line, i) => [from + i * step * 60000, ...line.split(",").slice(3).map((s) => s.trim()).filter(Boolean).map(Number)]);
    if (k === 6) throw new Error(text.slice(0, 500));
    await new Promise((done) => setTimeout(done, k * 1500));
  }
}

// Spread evenly over the globe without the last degrees at the poles, one place for each stretch of time from 1973 to 2025.
// Not later, because nobody knows yet how the Earth will turn, and a package that guesses otherwise than NASA is not wrong.
const jobs = Array.from({ length: PLACES }, (_, i) => ({ latitude: +(Math.asin(1.96 * random() - 0.98) / RAD).toFixed(3), longitude: +(360 * random() - 180).toFixed(3), from: Math.round((Date.UTC(1973, 0, 1) + (i / PLACES * 52 + random() * 0.4) * 365.25 * DAY) / 60000) * 60000, step: 500 + Math.floor(random() * 700) }));
const sky = [], direction = (a, h) => [Math.cos(h * RAD) * Math.sin(a * RAD), Math.cos(h * RAD) * Math.cos(a * RAD), Math.sin(h * RAD)];
await Promise.all([0, 1, 2, 3].map(async (first) => {
  for (let i = first; i < jobs.length; i += 4) {
    const { latitude, longitude, from, step } = jobs[i], bent = await horizons(latitude, longitude, from, step, 260, true), bare = await horizons(latitude, longitude, from, step, 260, false);
    bent.forEach(([t, azimuth, height, late], k) => { if (height > 1) sky.push({ at: new Date(t), latitude, longitude, late, bent: direction(azimuth, height), bare: direction(bare[k][1], bare[k][2]) }); });
  }
}));

const all = [];
for (const [name, make] of Object.entries(makers)) {
  const f = await make(), one = f(sky[0].at, sky[0].latitude, sky[0].longitude, 0), rows = f.from ? sky.filter((s) => s.at >= f.from) : sky, off = [];
  for (const s of rows) {
    const [azimuth, height, air] = await f(s.at, s.latitude, s.longitude, s.late), p = direction(azimuth, height), q = air ? s.bent : s.bare;
    off.push(2 * Math.asin(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 2) / RAD);
  }
  all.push({ name, mean: off.reduce((a, b) => a + b) / off.length, worst: Math.max(...off), speed: 0, hop: 0, cold: 0, f, wait: one instanceof Promise });
}

// Turned around each round, and only the best counts, so that nobody suffers from what else the computer does.
const mixed = sky.map((s, i) => [i - sky.findIndex((q) => q.latitude === s.latitude && q.longitude === s.longitude), s]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
let sum = 0;
for (let round = 0; round < 6; round++) for (const [key, list] of [["speed", sky], ["hop", mixed]]) for (const a of round % 2 ? all.toReversed() : all) {
  const { f, wait } = a, start = performance.now();
  let n = 0;
  while (performance.now() - start < 120) for (let i = 0; i < 50; i++) { const s = list[n++ % list.length], r = f(s.at, s.latitude, s.longitude, s.late); sum += (wait ? await r : r)[1]; }
  a[key] = Math.max(a[key], n / (performance.now() - start) * 1000);
}
// Days that nobody was asked about, each with another place. Who works things out ahead, like Sunreel, has done some of them
// by then.
const unseen = Array.from({ length: 2800 }, (_, i) => ({ at: new Date(Date.UTC(2027, 0, 1) + i * 9 * DAY + Math.floor(random() * 1440) * 60000), latitude: 160 * random() - 80, longitude: 360 * random() - 180 }));
for (const a of all) for (let part = 0; part < 4; part++) {
  const list = unseen.slice(part * 700, part * 700 + 700), start = performance.now();
  for (const s of list) { const r = a.f(s.at, s.latitude, s.longitude, 0); sum += (a.wait ? await r : r)[1]; }
  a.cold = Math.max(a.cold, list.length / (performance.now() - start) * 1000);
}
// The start, each time in a new program and in another order.
const times = new Map(all.map((a) => [a, []]));
for (let round = 0; round < 21; round++) for (let i = 0; i < all.length; i++) {
  const a = all[(i * 7 + round * 11) % all.length];
  times.get(a).push(Number(execFileSync(process.execPath, [fileURLToPath(new URL("start.mjs", import.meta.url)), a.name], { encoding: "utf8" })));
}
for (const [a, t] of times) a.start = t.sort((p, q) => p - q)[10];
if (sum === 1) console.log(sum);

const wanted = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8")).dependencies;
const results = { moments: sky.length, places: PLACES, seed, node: process.version, computer: cpus()[0].model, rows: all.sort((a, b) => a.mean - b.mean).map(({ name, mean, worst, speed, hop, cold, start }) => ({ name, version: wanted[name] ?? "", mean: +mean.toFixed(6), worst: +worst.toFixed(6), speed: Math.round(speed / 1000) * 1000, hop: Math.round(hop / 1000) * 1000, cold: Math.round(cold / 1000) * 1000, start: +start.toFixed(2) })) };
if (process.argv.includes("--save")) writeFileSync(new URL("results.json", import.meta.url), JSON.stringify(results, null, 1) + "\n");
console.log(`${sky.length} moments from 1973 to 2025 at ${PLACES} places, seed ${seed}. Node ${process.version}, ${results.computer}\n\n| | mean error | worst error | calls per second | with another place in every call | on days never asked for | ms to start |\n|---|---|---|---|---|---|---|`);
for (const r of results.rows) console.log(`| ${r.name} ${r.version} | ${r.mean.toFixed(5)}° | ${r.worst.toFixed(5)}° | ${r.speed.toLocaleString("en")} | ${r.hop.toLocaleString("en")} | ${r.cold.toLocaleString("en")} | ${r.start.toFixed(2)} |`);
