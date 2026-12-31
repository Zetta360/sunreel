// Draws results.json as docs/benchmark.svg, for the README: node chart.mjs
import { readFileSync, writeFileSync } from "node:fs";

const { rows, moments, computer, node } = JSON.parse(readFileSync(new URL("results.json", import.meta.url), "utf8"));
const W = 1200, H = 760, L = 96, R = 1160, T = 262, B = 672;
// Both by powers of ten. Up is more exact, right is faster.
const x = (v) => L + (Math.log10(v) - 3.7) / (7.1 - 3.7) * (R - L), y = (v) => T + (Math.log10(v) + 4.6) / (4.6 - 0.1) * (B - T);
const text = (px, py, s, more = "") => `<text x="${px.toFixed(1)}" y="${py.toFixed(1)}" ${more}>${s.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`;
const us = rows.find((r) => r.name === "sunreel"), others = rows.filter((r) => r !== us), least = (k) => Math.min(...others.map((r) => r[k])), most = Math.max(...others.map((r) => r.speed));
const first = (ok) => { if (!ok) throw new Error("Sunreel is not first in this run, so the picture would say something wrong."); };
first(us.mean < least("mean") && us.worst < least("worst") && us.speed > most);

// Only the best known have their name in the picture. The table in the README names all.
const names = { "suncalc": ["suncalc", 0, -16, "middle"], "astronomy-engine": ["astronomy-engine", 0, -16, "middle"], "nrel-spa": ["nrel-spa and others", -4, 26, "middle"], "@astrologer/ephemera": ["ephemera, with NASA's DE440", 0, -16, "middle"], "swisseph-wasm": ["Swiss Ephemeris", 0, -16, "middle"], "js-ephemeris-lite": ["js-ephemeris-lite", 0, 28, "middle"], "caelus": ["caelus", 0, -16, "middle"], "suncalc2": ["suncalc 1, in four packages", 0, -18, "middle"], "@litejs/sun": ["@litejs/sun", -14, 5, "end"] };
const tiles = [["mean error", us.mean, least("mean")], ["worst error", us.worst, least("worst")]].map(([n, a, b]) => [`${a.toFixed(5)}°`, n, `next best ${b.toFixed(5)}°`]);
tiles.push([`${(us.speed / 1e6).toFixed(1)} million`, "calls per second, once it runs", `next best ${(most / 1e6).toFixed(1)} million`]);

const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif" fill="#a89f90" font-size="17" role="img" aria-label="Sunreel is the most exact of ${rows.length} packages that say where the sun stands, and the fastest once it runs">`,
  `<defs><radialGradient id="g"><stop offset="0" stop-color="#ffc24d" stop-opacity=".55"/><stop offset="1" stop-color="#ffc24d" stop-opacity="0"/></radialGradient></defs>`,
  `<rect width="${W}" height="${H}" rx="14" fill="#14110d"/>`,
  text(L - 40, 62, `Where is the sun? The most exact of ${rows.length}, and the fastest.`, `font-size="34" font-weight="650" fill="#f6efe2"`)];
tiles.forEach(([big, what, next], i) => { const px = L - 40 + i * 372; out.push(text(px, 132, big, `font-size="38" font-weight="650" fill="#ffc24d"`), text(px, 160, what, `font-size="18" fill="#f6efe2"`), text(px, 184, next, `font-size="16"`)); });
for (const e of [1e-4, 1e-3, 1e-2, 1e-1]) out.push(`<path d="M${L} ${y(e).toFixed(1)}H${R}" stroke="#2e2820"/>`, text(L - 12, y(e) + 6, `${e}°`, `text-anchor="end" font-size="15"`));
for (const [s, n] of [[1e4, "10,000"], [1e5, "100,000"], [1e6, "1 million"], [1e7, "10 million"]]) out.push(`<path d="M${x(s).toFixed(1)} ${T}V${B}" stroke="#2e2820"/>`, text(x(s), B + 24, n, `text-anchor="middle" font-size="15"`));
out.push(text(L, T - 14, "↑ more exact, mean error", `font-size="15"`), text(R, B + 48, "calls per second, faster →", `text-anchor="end" font-size="15"`));
for (const r of others) out.push(`<circle cx="${x(r.speed).toFixed(1)}" cy="${y(r.mean).toFixed(1)}" r="7" fill="#8d8476" stroke="#14110d" stroke-width="2"/>`);
for (const r of others) if (names[r.name]) { const [n, dx, dy, a] = names[r.name]; out.push(text(x(r.speed) + dx, y(r.mean) + dy, n, `text-anchor="${a}" fill="#cfc5b4" stroke="#14110d" stroke-width="4" paint-order="stroke"`)); }
out.push(`<circle cx="${x(us.speed).toFixed(1)}" cy="${y(us.mean).toFixed(1)}" r="62" fill="url(#g)"/>`, `<circle cx="${x(us.speed).toFixed(1)}" cy="${y(us.mean).toFixed(1)}" r="13" fill="#ffc24d"/>`, text(x(us.speed) - 26, y(us.mean) + 8, "sunreel", `text-anchor="end" font-size="26" font-weight="650" fill="#f6efe2"`));
out.push(text(L - 40, H - 18, `${moments.toLocaleString("en")} random moments from 1973 to 2025, measured against NASA's data. ${computer}, Node ${node.slice(1).split(".")[0]}. Both scales go by powers of ten.`, `font-size="15"`), "</svg>\n");
writeFileSync(new URL("../docs/benchmark.svg", import.meta.url), out.join("\n"));
