// Puts js/sun.js together with the table of packages/sunreel/sun_table.blood and the program of examples/sun, all in one file,
// because every file more takes time to load: node tools/sun-js.mjs <program> <to>. For tools/js.sh and tools/web.sh.
import { readFileSync, writeFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8"), table = read("packages/sunreel/sun_table.blood");
const one = (name) => { const m = table.match(new RegExp(`^const ${name}: [^=]+ = (\\[[^\\]]*\\]|\\S+)$`, "m")); if (!m) throw new Error(`no ${name}`); return m[1].replace(/\s+/g, "").replace(",]", "]").replace(/(\.\d*?)0+(?=[,\]]|$)/g, "$1").replace(/\.(?=[,\]]|$)/g, ""); };
// The order is the one of the sums in sun.js. JSON is read faster than the same numbers as code.
const swings = ["SUN_LONGITUDE_SWINGS", "SUN_LONGITUDE_GROWING", "SUN_LATITUDE", "TILT", "NUTATION", "SUN_DISTANCE"].map(one);
// Every package has to be read before it can answer, so comments and margins stay behind.
const code = read("js/sun.js").replace(/^\s*\/\/.*\n/gm, "").replace(/^\s+/gm, "");
writeFileSync(process.argv[3], `// Made from js/sun.js, packages/sunreel/sun_table.blood and examples/sun by tools/sun-js.mjs. The comments are there.
// MIT licence, https://github.com/Zetta360/sunreel. All notices: https://zetta360.github.io/sunreel/licences.txt
${code}const [SWINGS, SUN_LONGITUDE, LEAPS, TURN] = JSON.parse("[[${swings}],${["SUN_LONGITUDE", "LEAPS", "TURN"].map(one)}]");
const TILT_CHANGE = ${one("TILT_CHANGE")}, TURN_FIRST = ${one("TURN_FIRST")}, TURN_STEP = ${one("TURN_STEP")};
const BYTES = "${readFileSync(process.argv[2]).toString("base64")}";
`);
