// Makes packages/sunreel/sun_table.blood: fits the path of the sun, the tilt of the Earth and its uneven turning to what
// NASA's Horizons says, https://ssd.jpl.nasa.gov/horizons/. Only needed to renew the table: node tools/sun-table.mjs
// The future of the Earth's turning is unknown, so once in a few years a new table is a little better.
import { writeFileSync } from "node:fs";

const RAD = Math.PI / 180, CENTURY = 36525, J2000 = 2451545;
async function horizons(more) {
  const ask = new URLSearchParams({ format: "text", COMMAND: "'10'", EPHEM_TYPE: "'OBSERVER'", ANG_FORMAT: "'DEG'", CSV_FORMAT: "'YES'", EXTRA_PREC: "'YES'", CAL_FORMAT: "'JD'", ...more });
  for (let k = 1; ; k++) {
    const text = await (await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${ask}`)).text(), body = text.split("$$SOE")[1]?.split("$$EOE")[0];
    if (body) return body.trim().split("\n").map((line) => line.split(",").map((s) => s.trim()).filter(Boolean).map(Number).filter((v) => !Number.isNaN(v)));
    if (k === 6) throw new Error(text.slice(0, 500));
    await new Promise((done) => setTimeout(done, k * 1500));
  }
}

// Mean motions of the planets and the Moon: degrees in 2000 and degrees per century. L is the sun, D, N, F, O the Moon.
const MEAN = { V: [181.9797991, 58517.815676], E: [100.4664568, 35999.3728565], A: [355.4332, 19140.2993], J: [34.351519, 3034.9056606], S: [50.077444, 1222.1137943], D: [297.8501921, 445267.1114034], M: [357.5291092, 35999.0502909], N: [134.9633964, 477198.8675055], F: [93.272095, 483202.0175233], O: [125.04452, -1934.136261], L: [280.46646, 36000.76983] };
const mean = (c) => Object.entries(c).reduce(([a, b], [k, m]) => [a + m * MEAN[k][0], b + m * MEAN[k][1]], [0, 0]);
const angle = (c, t) => { const [a, b] = mean(c); return ((a % 360) + (b * t) % 360) * RAD; };
const wrap = (x) => x - 360 * Math.round(x / 360);
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

/// Least squares. `G` keeps the products that are known already.
function solve(cols, y, G = []) {
  const m = cols.length, s = cols.map((c) => Math.sqrt(dot(c, c))), L = [], x = new Float64Array(m);
  for (let i = G.length; i < m; i++) G.push(cols.slice(0, i + 1).map((d) => dot(cols[i], d)));
  for (let i = 0; i < m; i++) {
    L.push(new Float64Array(m));
    for (let j = 0; j <= i; j++) {
      let a = G[i][j] / s[i] / s[j];
      for (let k = 0; k < j; k++) a -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(Math.max(a, 1e-13)) : a / L[j][j];
    }
  }
  let rest = Float64Array.from(y);
  for (let pass = 0; pass < 3; pass++) {
    const b = cols.map((c, i) => dot(c, rest) / s[i]);
    for (let i = 0; i < m; i++) { for (let k = 0; k < i; k++) b[i] -= L[i][k] * b[k]; b[i] /= L[i][i]; }
    for (let i = m - 1; i >= 0; i--) { for (let k = i + 1; k < m; k++) b[i] -= L[k][i] * b[k]; b[i] /= L[i][i]; }
    b.forEach((v, i) => { x[i] += v / s[i]; });
    rest = Float64Array.from(y);
    cols.forEach((c, i) => { for (let k = 0; k < c.length; k++) rest[k] -= c[k] * x[i]; });
  }
  return { x, rest };
}

// What may swing in the sun's path: pairs of planets, the Moon, and what the Moon does to the axis of the Earth.
const swings = [];
for (const [p, most] of [["V", 10], ["A", 9], ["J", 4], ["S", 3]]) for (let i = 1; i <= most; i++) for (let j = -16; j <= 3; j++) swings.push({ [p]: i, E: j });
for (let i = 1; i < 3; i++) for (let j = -5; j <= 0; j++) swings.push({ J: i, S: j });
for (let D = 0; D <= 4; D++) for (let N = -2; N <= 2; N++) for (let M = -2; M <= 2; M++) if (D || N > 0) swings.push({ D, N, M });
swings.push({ O: 1 }, { O: 2 }, { L: 2 }, { F: 2, O: 2 }, { F: 2, O: 1 }, { N: 1, F: 2, O: 2 }, { L: 2, M: 1 }, { L: 2, M: -1 }, { L: 2, O: -1 }, { N: -1, F: 2, O: 2 }, { N: 1, O: 1 }, { N: -1, O: 1 }, { D: 2, N: -1, F: 2, O: 2 });
swings.push({ F: 1 }, { F: 1, N: 1 }, { F: 1, N: -1 }, { F: 1, D: -2 }, { F: 1, D: 2 }, { F: 1, M: 1 }, { F: 1, M: -1 }, { F: 1, D: -2, N: 1 }, { F: 1, D: -2, M: 1 }, { F: 1, O: 1 }, { F: 1, O: 2 }, { L: 1 }, { L: 1, O: 1 }, { L: 1, O: -1 });

const orbit = (await Promise.all([0, 1, 2, 3, 4, 5].map((k) => horizons({ CENTER: "'500@399'", TIME_TYPE: "'TT'", START_TIME: `'${1950 + k * 25}-01-01'`, STOP_TIME: `'${1975 + k * 25}-01-01'`, STEP_SIZE: "'1d'", QUANTITIES: "'2,20,31'" })))).flat().filter((_, i) => i % 5 === 0);
const T = orbit.map((r) => (r[0] - J2000) / CENTURY), column = (f) => Float64Array.from(T, f);
const waves = new Map(), wave = (c) => { if (!waves.has(c)) waves.set(c, [column((t) => Math.sin(angle(c, t))), column((t) => Math.cos(angle(c, t)))]); return waves.get(c); };

/// Fits powers of time, the swings in `always` and then the `most` strongest others. A swing is [combination, power].
function fit(name, y, powers, always, most) {
  const cols = [], G = [], took = always.slice(), left = new Set(swings);
  for (let p = 0; p <= powers; p++) cols.push(column((t) => t ** p));
  for (const [c, p] of always) for (const w of wave(c)) cols.push(w.map((v, i) => v * T[i] ** p));
  let { x, rest } = solve(cols, y, G);
  for (let k = 0; k < most;) {
    const strong = [...left].map((c) => [dot(rest, wave(c)[0]) ** 2 + dot(rest, wave(c)[1]) ** 2, c]).sort((a, b) => b[0] - a[0]);
    let now = 0;
    for (const [, c] of strong) {
      if (now === Math.min(3, most - k)) break;
      // Two that are nearly the same must not come in at once.
      if (cols.slice(cols.length - now * 2).some((d) => Math.abs(dot(wave(c)[0], d)) > T.length * 0.1)) continue;
      left.delete(c); took.push([c, 0]); cols.push(...wave(c)); now++;
    }
    k += now;
    ({ x, rest } = solve(cols, y, G));
  }
  console.log(name, "is off by", Math.max(...rest.map(Math.abs)).toExponential(1), "at most");
  // One swing for each pair of sine and cosine: size, start in degrees, degrees per century.
  const all = took.map(([c, p], i) => { const [a, b] = x.slice(powers + 1 + i * 2), [start, rate] = mean(c); return { p, row: [Math.hypot(a, b), (((start + Math.atan2(b, a) / RAD) % 360) + 360) % 360, rate] }; });
  return { powers: [...x.slice(0, powers + 1)], rows: all.filter((a) => a.p === 0).map((a) => a.row), growing: all.filter((a) => a.p === 1).map((a) => a.row) };
}
const M = (k) => ({ M: k });
const longitude = fit("Longitude, degrees,", orbit.map((r, i) => wrap(r[4 + 1] - MEAN.L[0] - (MEAN.L[1] * T[i]) % 360)), 3, [[M(1), 0], [M(1), 1], [M(2), 0], [M(2), 1], [M(3), 0], [M(4), 0]], 90);
const latitude = fit("Latitude, degrees,", orbit.map((r) => r[6]), 1, [], 12);
const distance = fit("Distance, in its mean,", orbit.map((r) => r[3]), 0, [[M(1), 0], [M(2), 0]], 0);

// The tilt is the turn between the plane of the path and the equator, and counts more the further the sun is from where they meet.
const weights = [], turns = orbit.map(([, ra, dec, , , l, b]) => {
  const xyz = (a, h) => [Math.cos(h * RAD) * Math.sin(a * RAD), Math.sin(h * RAD)], [qy, qz] = xyz(ra, dec), [py, pz] = xyz(l, b), a = Math.atan2(qz, qy) - Math.atan2(pz, py);
  weights.push(Math.hypot(py, pz));
  return (a - 2 * Math.PI * Math.round((a - 0.4) / (2 * Math.PI))) / RAD;
});
const nods = [{ O: 1 }, { L: 2 }, { F: 2, O: 2 }, { O: 2 }, { L: 2, M: 1 }, { F: 2, O: 1 }, { N: 1, F: 2, O: 2 }, { L: 2, M: -1 }, { M: 1 }];
const nod = solve([column((_, i) => weights[i]), column((t, i) => t * weights[i]), ...nods.map((c) => wave(c)[1].map((v, i) => v * weights[i]))], turns.map((v, i) => v * weights[i]));
console.log("Tilt, degrees, is off by", Math.max(...nod.rest.map(Math.abs)).toExponential(1), "at most");
const tilt = { powers: [...nod.x.slice(0, 2)], rows: nods.map((c, i) => { const [a, b] = mean(c); return [nod.x[i + 2], (((a + 90) % 360) + 360) % 360, b]; }) };

// Nutation in longitude: the largest terms of the IAU 2000 series, in arcseconds. Sidereal time needs it on its own.
const nutation = [[{ O: 1 }, -17.20642], [{ L: 2 }, -1.31709], [{ F: 2, O: 2 }, -0.22764], [{ O: 2 }, 0.20746], [{ M: 1 }, 0.14759], [{ L: 2, M: 1 }, -0.05168], [{ N: 1 }, 0.07112], [{ F: 2, O: 1 }, -0.03873], [{ N: 1, F: 2, O: 2 }, -0.03015], [{ L: 2, M: -1 }, 0.02158], [{ D: 2, N: -1 }, 0.0157], [{ L: 2, O: -1 }, 0.01282], [{ N: -1, F: 2, O: 2 }, 0.01235]].map(([c, a]) => { const [s, r] = mean(c); return [a / 3600, ((s % 360) + 360) % 360, r]; });

// Seconds were put into UTC on these days, so that it stays close to the turning of the Earth. Counted from noon of 1 January 2000.
const leaps = ["1972-07", "1973-01", "1974-01", "1975-01", "1976-01", "1977-01", "1978-01", "1979-01", "1980-01", "1981-07", "1982-07", "1983-07", "1985-07", "1988-01", "1990-01", "1991-01", "1992-07", "1993-07", "1994-07", "1996-01", "1997-07", "1999-01", "2006-01", "2009-01", "2012-07", "2015-07", "2017-01"].map((s) => Date.parse(`${s}-01T00:00Z`) / 864e5 - 10957.5);
const swing = (rows, t) => rows.reduce((s, [a, b, r]) => s + a * Math.sin((b + (r * t) % 360) * RAD), 0);
const FIRST = -10227, STEP = 91.3125;
// What the Earth has turned more or less than the clocks, from the sidereal time at Greenwich. The leap seconds are taken out.
const turned = (await horizons({ CENTER: "'coord@399'", COORD_TYPE: "'GEODETIC'", SITE_COORD: "'0,0,0'", START_TIME: "'1971-11-01'", STOP_TIME: "'2028-06-01'", STEP_SIZE: "'5d'", QUANTITIES: "'7,30'" })).map(([jd, hours, dt]) => {
  const d = jd - J2000, t = (d + dt / 86400) / CENTURY, even = 360 * (((0.779057273264 + 0.00273781191135448 * d) % 1) + (d % 1)) + (0.014506 + 4612.156534 * t + 1.3915817 * t * t) / 3600;
  const eps = (tilt.powers[0] + tilt.powers[1] * t + swing(tilt.rows, t)) * RAD;
  return [d, wrap(hours * 15 - even - swing(nutation, t) * Math.cos(eps) - 0.00264 / 3600 * Math.sin(angle({ O: 1 }, t))) * 240 / 1.00273781 - leaps.filter((l) => l <= d).length];
});
const uneven = [];
for (let d = FIRST; d < turned.at(-1)[0] - 30; d += STEP) { const near = turned.filter(([x]) => Math.abs(x - d) < 13); uneven.push(near.reduce((s, [, v]) => s + v, 0) / near.length); }

const list = (name, rows, note) => `/// ${note}\nconst ${name}: [f64; ${rows.flat().length}] = [\n${rows.map((r) => `    ${[r].flat().join(", ")},`).join("\n")}\n]\n`;
const rows = (all, digits) => all.map(([a, b, r]) => [a.toFixed(digits), b.toFixed(5), r.toFixed(4)]);
const plain = (v, digits, wide) => { const out = []; for (let i = 0; i < v.length; i += wide) out.push(v.slice(i, i + wide).map((x) => x.toFixed(digits))); return out; };
writeFileSync(new URL("../packages/sunreel/sun_table.blood", import.meta.url), `namespace sunreel

// Made by tools/sun-table.mjs from data of NASA's Horizons. Do not change it by hand.
//
// Three numbers make a swing: its size, where it starts in degrees, and how many degrees it goes in a century.

${list("SUN_LONGITUDE", plain([longitude.powers[0] + MEAN.L[0], longitude.powers[1] + MEAN.L[1], ...longitude.powers.slice(2)], 7, 4), "Degrees along the path of the sun, by powers of centuries from 2000.")}
${list("SUN_LONGITUDE_SWINGS", rows(longitude.rows, 8), "Degrees, with nutation and aberration.")}
${list("SUN_LONGITUDE_GROWING", rows(longitude.growing, 8), "These grow with the centuries.")}
${list("SUN_LATITUDE", rows([[latitude.powers[0], 90, 0], ...latitude.rows], 8), "Degrees above that path.")}
${list("SUN_DISTANCE", rows([[distance.powers[0], 90, 0], ...distance.rows], 7), "In mean distances from the Earth.")}
${list("TILT", rows([[tilt.powers[0], 90, 0], ...tilt.rows], 8), "Degrees between path and equator.")}
const TILT_CHANGE: f64 = ${tilt.powers[1].toFixed(7)}

${list("NUTATION", rows(nutation, 9), "Degrees along the path, from the IAU 2000 series.")}
${list("LEAPS", plain(leaps, 1, 9), "Days on which UTC got a second more.")}
/// How far the turning of the Earth is ahead of the clocks, in seconds and without those leaps, every quarter of a
/// year from the beginning of 1972. After the last one nobody knows, and it stays.
const TURN_FIRST: f64 = ${FIRST.toFixed(1)}
const TURN_STEP: f64 = ${STEP}
${list("TURN", plain(uneven, 3, 10), "Seconds.")}`);
console.log("Written, with", longitude.rows.length + latitude.rows.length, "swings and", uneven.length, "steps of the Earth's turning");
