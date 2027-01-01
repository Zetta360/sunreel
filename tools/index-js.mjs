// Puts js/index.js and js/times.js together in one file, because every file more takes time to load, and js/times.js also on its
// own, for those who only need that: node tools/index-js.mjs <folder>. For tools/js.sh.
import { readFileSync, writeFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(`../js/${name}`, import.meta.url), "utf8"), from = /^import \{ (.*) \} from "\.\/sun\.js";\n/m, all = 'export * from "./times.js";\n';
const index = read("index.js"), times = read("times.js"), names = (code) => code.match(from)[1].split(", ");
if (!index.includes(all)) throw new Error("js/index.js does not hand on js/times.js");
const short = times.replace(/^\s*\/\/.*\n/gm, "");
writeFileSync(`${process.argv[2]}/times.js`, `// Made from js/times.js, where the comments are. MIT licence, https://github.com/Zetta360/sunreel\n${short}`);
writeFileSync(`${process.argv[2]}/index.js`, index.replace(all, "").replace(from, `import { ${[...new Set([...names(index), ...names(times)])].join(", ")} } from "./sun.js";\n`) + short.replace(from, ""));
