// How long one package of rivals.mjs takes in a new program until it is loaded and has answered about two different years, in
// milliseconds: node start.mjs suncalc. For sun.mjs.
import { makers } from "./rivals.mjs";

const start = performance.now(), f = await makers[process.argv[2]]();
for (const year of [2026, 2030]) await f(new Date(Date.UTC(year, 5, 1, 12)), 44.43, 26.1, 0);
console.log(performance.now() - start);
