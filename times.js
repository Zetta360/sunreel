// Made from js/times.js, where the comments are. MIT licence, https://github.com/Zetta360/sunreel
import { DAY, END, OLDEST, latLon, moment, number, sunAt } from "./sun.js";
const DEGREE = DAY / 360, LOOK = 5 * DEGREE, LAST = END - 1, RAD = Math.PI / 180, BARE = { air: false };
const EDGE = -50 / 60;
function zero(f, a, b, fa, fb) {
  for (let i = 1, side = 0; b - a > 0.5; i++) {
    const t = Math.min(Math.max(a + (b - a) * (i % 8 ? fa / (fa - fb) : 0.5), a + 0.2), b - 0.2), ft = f(t);
    if ((ft < 0) === (fa < 0)) { a = t; fa = ft; if (side > 0) fb /= 2; side = 1; } else { b = t; fb = ft; if (side < 0) fa /= 2; side = -1; }
  }
  return (a + b) / 2;
}
function crossings(f, from, to) {
  const all = [], cross = (a, b, fa, fb) => { if (fa < 0 !== fb < 0) all.push({ t: zero(f, a, b, fa, fb), up: fa < 0 }); };
  const end = Math.min(to + LOOK, LAST);
  let a = NaN, fa = NaN, b = Math.max(from - LOOK, OLDEST), fb = f(b);
  while (b < end) {
    const c = Math.min(b + LOOK, end), fc = f(c), s = fb < 0 ? -1 : 1;
    if (s * fa >= 0 && s * fc >= 0 && s * fb <= s * fa && s * fb < s * fc) {
      let l = a, r = c;
      while (r - l > 20) { const p = l + (r - l) / 3, q = r - (r - l) / 3; if (s * f(p) < s * f(q)) r = q; else l = p; }
      const t = (l + r) / 2, ft = f(t);
      cross(a, t, fa, ft); cross(t, c, ft, fc);
    }
    cross(b, c, fb, fc);
    a = b; fa = fb; b = c; fb = fc;
  }
  return all.filter(({ t }) => t >= from && t <= to);
}
export function sunTimes(day, place) {
  const [latitude] = latLon(place), s = Math.sin(latitude * RAD), c = Math.cos(latitude * RAD), bare = (t) => sunAt(new Date(t), place, BARE);
  let noon = moment(day, "day").getTime(), sine = 0, cosine = 0;
  const past = (sun) => {
    const h = sun.height * RAD, a = sun.azimuth * RAD, up = Math.sin(h), north = Math.cos(h) * Math.cos(a), east = Math.cos(h) * Math.sin(a), to = up * c - north * s;
    sine = up * s + north * c; cosine = Math.hypot(east, to);
    return Math.atan2(-east, to) / RAD;
  };
  for (let i = 0; i < 3; i++) noon -= past(bare(noon)) * DEGREE;
  const from = +moment(new Date(noon - DAY / 2), "the whole day"), to = +moment(new Date(noon + DAY / 2), "the whole day"), at = (t) => (t === null ? null : new Date(Math.round(t)));
  const through = (level) => {
    const turn = (Math.sin(level * RAD) - s * sine) / (c * cosine);
    if (!(Math.abs(turn) < 0.97 && c > 0.2)) {
      const all = crossings((t) => bare(t).height - level, from, to);
      return [all.find(({ up }) => up)?.t ?? null, all.findLast(({ up }) => !up)?.t ?? null];
    }
    const wide = Math.acos(turn) / RAD * DEGREE;
    return [-1, 1].map((side) => {
      let t = noon + side * wide;
      for (let i = 0, step = DAY; i < 8 && Math.abs(step) > 0.5; i++) {
        const sun = bare(t), h = past(sun) * RAD;
        t += step = (sun.height - level) * DEGREE * Math.cos(sun.height * RAD) / (c * cosine * Math.sin(h));
      }
      return t;
    });
  };
  const top = (past(bare(noon)), sunAt(new Date(noon), place).height), [[nightEnds, nightStarts], [dawn, dusk], [rise, set], [goldEnds, goldStarts]] = [-18, -6, EDGE, 6].map(through);
  const light = rise === null && set === null ? (bare(noon).height > EDGE ? DAY : 0) : rise !== null && set !== null && set < rise ? DAY - (rise - set) : (set ?? to) - (rise ?? from);
  return { nightEnds: at(nightEnds), dawn: at(dawn), rise: at(rise), goldEnds: at(goldEnds), noon: at(noon), goldStarts: at(goldStarts), set: at(set), dusk: at(dusk), nightStarts: at(nightStarts), highest: top, daylight: light / 3600000 };
}
export function sunWhen({ from, hours = 24, height, azimuth } = {}, place) {
  latLon(place); moment(from, "from"); number(hours, "hours", 0, 8784);
  if ((height === undefined) === (azimuth === undefined)) throw new TypeError("sunreel: give either a height or an azimuth");
  if (azimuth === undefined) number(height, "height", -90, 90); else number(azimuth, "azimuth", 0, 360);
  const sun = (t) => sunAt(new Date(t), place);
  const f = azimuth === undefined ? (t) => sun(t).height - height : (t) => { const { height: h, azimuth: a } = sun(t); return Math.cos(h * RAD) * Math.sin((a - azimuth) * RAD); };
  return crossings(f, +from, Math.min(+from + hours * 3600000, LAST)).map(({ t }) => { const at = new Date(Math.round(t)); return { at, ...sunAt(at, place) }; })
    .filter((x) => azimuth === undefined || Math.cos((x.azimuth - azimuth) * RAD) > 0);
}
export function sunOn(sun, { facing, tilt = 90 } = {}) {
  number(facing, "facing", 0, 360); number(tilt, "tilt", 0, 180);
  const h = number(sun?.height, "sun.height", -90, 91) * RAD, turn = (number(sun.azimuth, "sun.azimuth", 0, 360) - facing) * RAD, t = tilt * RAD;
  const straight = Math.sin(h) * Math.cos(t) + Math.cos(h) * Math.sin(t) * Math.cos(turn), front = Math.cos(h) * Math.cos(turn);
  return { angle: Math.acos(Math.max(-1, Math.min(1, straight))) / RAD, share: h > 0 ? Math.max(0, straight) : 0, steep: h > 0 && front > 0 ? Math.atan2(Math.sin(h), front) / RAD : null };
}
export function sunVector(sun) {
  const h = number(sun?.height, "sun.height", -90, 91) * RAD, a = number(sun.azimuth, "sun.azimuth", 0, 360) * RAD;
  return { x: Math.cos(h) * Math.sin(a), y: Math.sin(h), z: -Math.cos(h) * Math.cos(a) };
}
