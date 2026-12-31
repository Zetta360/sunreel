// Where does the sun stand? Compares Sunreel and four others with NASA's Horizons, at places and moments that are drawn
// anew for every seed, and counts how often each can say it in a second.
//
// tools/js.sh && cd bench && npm install && node sun.mjs [seed]
import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import * as SunCalc from "suncalc";
import { getSpa } from "nrel-spa";
import { sun as litejs } from "@litejs/sun";
import * as Astronomy from "astronomy-engine";
import { sunAt } from "../build/js/index.js";

const RAD = Math.PI / 180, DAY = 864e5;
let state = Number(process.argv[2]) || Date.now() % 1e9;
const seed = state, random = () => (state = (state * 48271) % 2147483647) / 2147483647;
random();

async function horizons(lat, lon, from, step, n) {
  const date = (t) => `'${new Date(t).toISOString().slice(0, 16).replace("T", " ")}'`;
  const ask = new URLSearchParams({ format: "text", COMMAND: "'10'", EPHEM_TYPE: "'OBSERVER'", CENTER: "'coord@399'", COORD_TYPE: "'GEODETIC'", SITE_COORD: `'${(lon + 360) % 360},${lat},0'`, START_TIME: date(from), STOP_TIME: date(from + step * n * 60000), STEP_SIZE: `'${step}m'`, QUANTITIES: "'4'", APPARENT: "'REFRACTED'", ANG_FORMAT: "'DEG'", CSV_FORMAT: "'YES'", EXTRA_PREC: "'YES'", CAL_FORMAT: "'JD'" });
  for (let k = 1; ; k++) {
    const text = await (await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${ask}`)).text(), body = text.split("$$SOE")[1]?.split("$$EOE")[0];
    // Whole minutes, because some programs leave out parts of a second.
    if (body) return body.trim().split("\n").map((line, i) => [from + i * step * 60000, ...line.split(",").slice(3).map((s) => s.trim()).filter(Boolean).map(Number)]);
    if (k === 6) throw new Error(text.slice(0, 500));
    await new Promise((done) => setTimeout(done, k * 1500));
  }
}

// Spread evenly over the globe without the last degrees at the poles, one place for each stretch of time from 1973 to 2050.
const jobs = Array.from({ length: 60 }, (_, i) => ({ latitude: +(Math.asin(1.96 * random() - 0.98) / RAD).toFixed(3), longitude: +(360 * random() - 180).toFixed(3), from: Math.round((Date.UTC(1973, 0, 1) + (i / 60 * 76 + random()) * 365.25 * DAY) / 60000) * 60000, step: 1000 + Math.floor(random() * 2000) }));
const sky = [];
await Promise.all([0, 1, 2, 3].map(async (first) => {
  for (let i = first; i < jobs.length; i += 4) {
    const { latitude, longitude, from, step } = jobs[i];
    for (const [t, azimuth, height] of await horizons(latitude, longitude, from, step, 260)) if (height > 1) sky.push({ at: new Date(t), place: { latitude, longitude }, azimuth, height });
  }
}));

// What the strongest rival can be told about the Earth's turning, if somebody looks it up for every moment.
const table = readFileSync(new URL("../packages/sunreel/sun_table.blood", import.meta.url), "utf8"), numbers = (name) => table.match(new RegExp(`const ${name}: \\[f64; \\d+\\] = \\[([^\\]]*)`))[1].split(",").map(Number).slice(0, -1);
const LEAPS = numbers("LEAPS"), TURN = numbers("TURN");
for (const s of sky) {
  const d = (s.at - Date.UTC(2000, 0, 1, 12)) / DAY, leaps = LEAPS.filter((l) => l <= d).length, x = Math.min((d + 10227) / 91.3125, TURN.length - 1.001), i = Math.floor(x);
  s.ahead = TURN[i] + (TURN[i + 1] - TURN[i]) * (x - i) + leaps;
  s.even = 42.184 + leaps - s.ahead;
}

const spa = (s, more) => { const r = getSpa(s.at, s.place.latitude, s.place.longitude, 0, { function: 0, ...more }); return [r.azimuth, 90 - r.zenith]; };
const NASA_AIR = { pressure: 1010, temperature: 10 };
const all = {
  "sunreel": (s) => { const r = sunAt(s.at, s.place); return [r.azimuth, r.height]; },
  "suncalc": (s) => { const r = SunCalc.getPosition(s.at, s.place.latitude, s.place.longitude); return [r.azimuth, r.altitude]; },
  "@litejs/sun": (s) => { const r = litejs(s.place.latitude, s.place.longitude, s.at); return [r.azimuth, r.el]; },
  "astronomy-engine": (s) => { const o = new Astronomy.Observer(s.place.latitude, s.place.longitude, 0), q = Astronomy.Equator("Sun", s.at, o, true, true), r = Astronomy.Horizon(s.at, o, q.ra, q.dec, "normal"); return [r.azimuth, r.altitude]; },
  "nrel-spa": (s) => spa(s),
  "nrel-spa, NASA's air": (s) => spa(s, NASA_AIR),
  "nrel-spa, all tuned": (s) => spa(s, { ...NASA_AIR, delta_ut1: s.ahead, delta_t: s.even }),
};

const direction = (a, h) => [Math.cos(h * RAD) * Math.sin(a * RAD), Math.cos(h * RAD) * Math.cos(a * RAD), Math.sin(h * RAD)];
const apart = (p, q) => 2 * Math.asin(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 2) / RAD;
// Turned around each round, and only the best counts, so that nobody suffers from what else the computer does.
const speed = Object.fromEntries(Object.keys(all).map((n) => [n, 0]));
let sum = 0;
for (let round = 0; round < 6; round++) for (const [name, f] of round % 2 ? Object.entries(all).reverse() : Object.entries(all)) {
  let n = 0;
  const start = performance.now();
  while (performance.now() - start < 150) for (let i = 0; i < 200; i++) sum += f(sky[n++ % sky.length])[0];
  speed[name] = Math.max(speed[name], n / (performance.now() - start) * 1000);
}
if (sum === 1) console.log(sum);

console.log(`${sky.length} moments from 1973 to 2050 at ${jobs.length} places, seed ${seed}. Node ${process.version}, ${cpus()[0].model}\n`);
console.log("| | mean error | worst error | calls per second |\n|---|---|---|---|");
for (const [name, f] of Object.entries(all)) {
  const off = sky.map((s) => apart(direction(...f(s)), direction(s.azimuth, s.height)));
  console.log(`| ${name} | ${(off.reduce((a, b) => a + b) / off.length).toFixed(5)}° | ${Math.max(...off).toFixed(5)}° | ${Math.round(speed[name] / 1000).toLocaleString("en")},000 |`);
}
