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
  const [latitude] = latLon(place), s = Math.sin(latitude * RAD), c = Math.cos(latitude * RAD), date = new Date(0);
  const bare = (t) => { date.setTime(t); return sunAt(date, place, BARE); };
  let noon = moment(day, "day").getTime(), sine = 0, cosine = 0;
  const past = (sun) => {
    const h = sun.height * RAD, a = sun.azimuth * RAD, up = Math.sin(h), flat = Math.cos(h), north = flat * Math.cos(a), east = flat * Math.sin(a), to = up * c - north * s;
    sine = up * s + north * c; cosine = Math.sqrt(east * east + to * to);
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
      let t = noon + side * wide, high = bare(t).height - level, slow = -side * DEGREE * Math.cos(level * RAD) / (c * cosine * Math.sqrt(1 - turn * turn));
      for (let i = 0; i < 8; i++) {
        const step = -high * slow;
        t += step;
        if (Math.abs(step) < 50) break;
        const now = bare(t).height - level;
        slow = step / (now - high); high = now;
      }
      return t;
    });
  };
  const [[nightEnds, nightStarts], [dawn, dusk], [rise, set], [goldEnds, goldStarts]] = [-18, -6, EDGE, 6].map(through);
  const light = rise === null && set === null ? (bare(noon).height > EDGE ? DAY : 0) : rise !== null && set !== null && set < rise ? DAY - (rise - set) : (set ?? to) - (rise ?? from);
  return { nightEnds: at(nightEnds), dawn: at(dawn), rise: at(rise), goldEnds: at(goldEnds), noon: at(noon), goldStarts: at(goldStarts), set: at(set), dusk: at(dusk), nightStarts: at(nightStarts), highest: sunAt(new Date(noon), place).height, daylight: light / 3600000 };
}
export function sunWhen(options, place) {
  const { from, hours = 24, height, azimuth } = options ?? {};
  latLon(place); moment(from, "from"); number(hours, "hours", 0, 8784);
  if ((height === undefined) === (azimuth === undefined)) throw new TypeError("sunreel: give either a height or an azimuth");
  if (azimuth === undefined) number(height, "height", -90, 90); else number(azimuth, "azimuth", 0, 360);
  const sun = (t) => sunAt(new Date(t), place);
  const f = azimuth === undefined ? (t) => sun(t).height - height : (t) => { const { height: h, azimuth: a } = sun(t); return Math.cos(h * RAD) * Math.sin((a - azimuth) * RAD); };
  return crossings(f, +from, Math.min(+from + hours * 3600000, LAST)).map(({ t }) => { const at = new Date(Math.round(t)); return { at, ...sunAt(at, place) }; })
    .filter((x) => azimuth === undefined || Math.cos((x.azimuth - azimuth) * RAD) > 0);
}
function around(skyline, houses) {
  for (const [list, name] of [[skyline, "skyline"], [houses, "houses"]]) if (!Array.isArray(list)) throw new TypeError(`sunreel: ${name} must be a list`);
  const sides = Array.from({ length: 360 }, () => []);
  let top = 0;
  const add = (from, to, high) => {
    if (to < from) { add(from, 360, high); from = 0; }
    for (let i = Math.floor(from); i <= to && i < 360; i++) sides[i].push({ from, to, high });
  };
  const points = skyline.map((p, i) => [number(p?.azimuth, `skyline[${i}].azimuth`, 0, 360), number(p.height, `skyline[${i}].height`, 0, 90)]).sort((a, b) => a[0] - b[0]);
  points.forEach(([a, h], i) => {
    top = Math.max(top, h);
    if (points.length === 1) return add(0, 360, () => h);
    const [b, k] = points[(i + 1) % points.length], wide = i + 1 < points.length ? b - a : b + 360 - a;
    if (wide > 0) add(wide < 360 ? a : 0, wide < 360 ? b : 360, (azimuth) => h + (k - h) * ((azimuth - a + 360) % 360) / wide);
  });
  houses.forEach((house, i) => {
    const up = number(house?.height, `houses[${i}].height`, -10000, 10000);
    if (!(house.corners?.length > 1)) throw new TypeError(`sunreel: houses[${i}].corners must be a list of two or more`);
    const corners = Array.from(house.corners, (c, k) => ["east", "north"].map((way) => number(c?.[way], `houses[${i}].corners[${k}].${way}`, -100000, 100000)));
    if (up > 0) corners.forEach(([x, y], k) => {
      const [u, v] = corners[(k + 1) % corners.length], turn = x * v - y * u, wide = u - x, far = v - y, length = Math.hypot(wide, far);
      if (Math.abs(turn) <= 0.001 * length) return;
      const along = Math.min(Math.max(-(x * wide + y * far) / length ** 2, 0), 1), a = (Math.atan2(x, y) / RAD + 360) % 360, b = (Math.atan2(u, v) / RAD + 360) % 360;
      top = Math.max(top, Math.atan(up / Math.hypot(x + along * wide, y + along * far)) / RAD);
      const high = (azimuth) => Math.atan(up * Math.abs(Math.sin(azimuth * RAD) * far - Math.cos(azimuth * RAD) * wide) / Math.abs(turn)) / RAD;
      if (turn < 0) add(a, b, high); else add(b, a, high);
    });
  });
  return [(azimuth) => sides[Math.floor(azimuth) % 360].reduce((most, { from, to, high }) => (azimuth >= from && azimuth <= to ? Math.max(most, high(azimuth)) : most), 0), top];
}
export function sunReaches(options, place) {
  const { from, hours = 24, facing, tilt, skyline = [], houses = [] } = options ?? {};
  latLon(place); moment(from, "from"); number(hours, "hours", 0, 8784);
  const open = facing === undefined && tilt === undefined, [roof, top] = around(skyline, houses), date = new Date(0), end = Math.min(+from + hours * 3600000, LAST);
  if (!open) sunOn({ height: 0, azimuth: 0 }, { facing, tilt });
  const t = (tilt ?? 90) * RAD, flat = Math.cos(t), steep = Math.sin(t);
  let on = false, sure = 0;
  const look = (time) => {
    date.setTime(time);
    const { height, azimuth } = sunAt(date, place), h = height * RAD;
    const away = open ? height : Math.min(height, Math.asin(Math.max(-1, Math.min(1, Math.sin(h) * flat + Math.cos(h) * steep * Math.cos((azimuth - facing) * RAD)))) / RAD);
    on = away > 0 && (height > top || height > roof(azimuth));
    sure = Math.max(60000, 0.7 * DEGREE * (away <= 0 ? -away : Math.min(away, height - top)));
    return on;
  };
  const times = [];
  let a = +from, start = a, sum = 0;
  look(a);
  const stop = (time) => { const x = { from: new Date(Math.round(start)), to: new Date(Math.round(time)) }; times.push(x); sum += x.to - x.from; };
  while (a < end) {
    const b = Math.min(a + sure, end), was = on;
    if (look(b) !== was) {
      const then = sure;
      let l = a, r = b;
      while (r - l > 0.5) { const m = (l + r) / 2; if (look(m) === was) l = m; else r = m; }
      on = !was; sure = then;
      if (on) start = r; else stop(r);
    }
    a = b;
  }
  if (on && end > start) stop(end);
  return { hours: sum / 3600000, times };
}
export function sunOn(sun, surface) {
  const { facing, tilt = 90 } = surface ?? {};
  number(facing, "facing", 0, 360); number(tilt, "tilt", 0, 180);
  const h = number(sun?.height, "sun.height", -90, 91) * RAD, turn = (number(sun.azimuth, "sun.azimuth", 0, 360) - facing) * RAD, t = tilt * RAD;
  const straight = Math.sin(h) * Math.cos(t) + Math.cos(h) * Math.sin(t) * Math.cos(turn), front = Math.cos(h) * Math.cos(turn);
  return { angle: Math.acos(Math.max(-1, Math.min(1, straight))) / RAD, share: h > 0 ? Math.max(0, straight) : 0, steep: h > 0 && front > 0 ? Math.atan2(Math.sin(h), front) / RAD : null };
}
export function sunVector(sun) {
  const h = number(sun?.height, "sun.height", -90, 91) * RAD, a = number(sun.azimuth, "sun.azimuth", 0, 360) * RAD;
  return { x: Math.cos(h) * Math.sin(a), y: Math.sin(h), z: -Math.cos(h) * Math.cos(a) };
}
