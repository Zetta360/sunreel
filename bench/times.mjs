// When does the sun rise and set? Compares Sunreel and the packages in risers.mjs with NASA's Horizons, at places and on days
// that are drawn anew for every seed, and counts how many days each can do in a second.
//
// tools/js.sh && cd bench && npm install && node times.mjs [seed] [--save]
//
// With --save the numbers go to times.json.
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { risers } from "./risers.mjs";

// Sunreel is installed like all the others, as tools/js.sh has just made it.
const own = new URL("node_modules/sunreel", import.meta.url);
rmSync(own, { recursive: true, force: true });
cpSync(new URL("../build/js", import.meta.url), own, { recursive: true });

const DAY = 864e5, PLACES = 60, DAYS = 8, EDGE = -50 / 60;
let state = Number(process.argv[2]) || Date.now() % 1e9;
const seed = state, random = () => (state = (state * 48271) % 2147483647) / 2147483647;
random();

/// How high the middle of the sun is without air at each of these moments, and UT1 - UTC.
async function horizons(latitude, longitude, times) {
  const ask = new URLSearchParams({ format: "text", COMMAND: "'10'", OBJ_DATA: "NO", EPHEM_TYPE: "OBSERVER", CENTER: "'coord@399'", COORD_TYPE: "GEODETIC", SITE_COORD: `'${(longitude + 360) % 360},${latitude},0'`, TLIST: times.map((t) => `'${new Date(t).toISOString().replace("T", " ").replace("Z", "")}'`).join(" "), QUANTITIES: "'4,49'", APPARENT: "AIRLESS", ANG_FORMAT: "DEG", CSV_FORMAT: "YES", EXTRA_PREC: "YES", TIME_DIGITS: "FRACSEC" });
  for (let k = 1; ; k++) {
    const text = await (await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${ask}`)).text(), body = text.split("$$SOE")[1]?.split("$$EOE")[0];
    if (body) return body.trim().split("\n").map((line) => line.split(",").slice(3).map((s) => s.trim()).filter(Boolean).map(Number).slice(1));
    if (k === 6) throw new Error(text.slice(0, 500));
    await new Promise((done) => setTimeout(done, k * 1500));
  }
}

// Places where the sun rises and sets on every day, and near enough to Greenwich that both are on the same day in UTC. So all
// packages mean the same day, whatever they take a date for.
const noon = (day, longitude) => new Date(Math.round((day + DAY / 2 - longitude / 360 * DAY) / 60000) * 60000);
const near = await risers.sunreel(), jobs = Array.from({ length: PLACES }, () => ({ latitude: +(120 * random() - 60).toFixed(3), longitude: +(60 * random() - 30).toFixed(3) })), sky = [];
await Promise.all([0, 1, 2].map(async (first) => {
  for (let i = first; i < jobs.length; i += 3) {
    const { latitude, longitude } = jobs[i], days = Array.from({ length: DAYS }, (_, k) => noon(Date.UTC(1973, 0, 1) + Math.floor((k + i / PLACES) / DAYS * 53 * 365.24) * DAY, longitude)).sort((a, b) => a - b);
    // Half a minute before and after about the right moment. In between the sun goes up or down evenly.
    const about = days.flatMap((at) => near(at, latitude, longitude)), high = await horizons(latitude, longitude, about.flatMap((t) => [t - 30000, t + 30000]));
    const exact = about.map((t, k) => { const a = high[2 * k][0], b = high[2 * k + 1][0]; return t - 30000 + (EDGE - a) / (b - a) * 60000; });
    if (high.length !== about.length * 2) throw new Error("Horizons left something out");
    days.forEach((at, k) => sky.push({ at, latitude, longitude, late: high[4 * k][1], exact: [exact[2 * k], exact[2 * k + 1]] }));
  }
}));

const all = [];
for (const [name, make] of Object.entries(risers)) {
  const f = await make(), off = [];
  for (const s of sky) (await f(s.at, s.latitude, s.longitude, s.late)).forEach((t, k) => off.push(Math.abs(t - s.exact[k]) / 1000));
  all.push({ name, mean: off.reduce((a, b) => a + b) / off.length, worst: Math.max(...off), speed: 0, f, wait: f(sky[0].at, sky[0].latitude, sky[0].longitude, 0) instanceof Promise });
}

// 365 days at each place. Turned around each round, and only the best counts, so that nobody suffers from what else the computer does.
const year = jobs.flatMap(({ latitude, longitude }) => Array.from({ length: 365 }, (_, d) => ({ at: noon(Date.UTC(2027, 0, 1 + d), longitude), latitude, longitude })));
let sum = 0;
for (let round = 0; round < 8; round++) for (const a of round % 2 ? all.toReversed() : all) {
  const { f, wait } = a, start = performance.now();
  let n = 0;
  while (performance.now() - start < 150) for (let i = 0; i < 20; i++) { const s = year[n++ % year.length], r = f(s.at, s.latitude, s.longitude, 0); sum += (wait ? await r : r)[1]; }
  a.speed = Math.max(a.speed, n / (performance.now() - start) * 1000);
}
if (sum === 1) console.log(sum);

const wanted = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8")).dependencies, round = (n) => Number(n.toPrecision(3));
const results = { events: sky.length * 2, places: PLACES, seed, node: process.version, computer: cpus()[0].model, rows: all.sort((a, b) => a.mean - b.mean).map(({ name, mean, worst, speed }) => ({ name, version: wanted[name] ?? "", mean: +mean.toFixed(3), worst: +worst.toFixed(3), speed: round(speed) })) };
if (process.argv.includes("--save")) writeFileSync(new URL("times.json", import.meta.url), JSON.stringify(results, null, 1) + "\n");
console.log(`${results.events} times from 1973 to 2025 at ${PLACES} places, seed ${seed}. Node ${process.version}, ${results.computer}\n\n| | mean error | worst error | days per second |\n|---|---|---|---|`);
for (const r of results.rows) console.log(`| ${r.name} ${r.version} | ${r.mean.toFixed(2)} s | ${r.worst.toFixed(2)} s | ${r.speed.toLocaleString("en")} |`);
