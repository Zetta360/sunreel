// Where the sun stands, and nothing else: import { sunAt } from "sunreel/sun.js"
//
// The first answers are worked out right here, as in packages/sunreel/sun.blood, where the steps are explained. It takes
// less time than to unpack and start a program. Whoever asks for more gets that program: examples/sun, which works out whole
// years at once. test.mjs compares both with the full calculation in Blood. What the first answer needs is kept short,
// because most of its time goes into reading this file. The other exports are for index.js and times.js.

export const DAY = 86400000, NOON = Date.UTC(2000, 0, 1, 12), OLDEST = Date.UTC(1950, 0, 1), END = Date.UTC(2100, 0, 1);
const RAD = Math.PI / 180;
// The sun seen from the middle of the Earth, 14 numbers for each eight days, see `sun_curves` in sun.blood. 0.8 MB for all.
const CURVE = 8, YEAR = 46, YEARS = 149, FIRST = -18264, curves = new Float64Array(YEARS * YEAR * 14);
const X0 = -0.9659258262890683, X1 = -0.7071067811865476, X2 = -0.25881904510252074;
// The same for one moment: how far the Earth has to turn on until the sun is south of Greenwich, in radians, the sine of the
// sun's height above the equator, and how far away it is.
const seen = new Float64Array(3);
// Half of how far the air lifts the light one degree below the horizon. From there it fades out over two degrees.
const FADE = 0.3233063604405124;
// What only depends on the place, for the last one: latitude, longitude, sine and cosine of the latitude, how far it is
// turned, and how much the wobble of the axis adds to that each day.
const last = new Float64Array(6).fill(NaN);
let program = null, room = 0, alone = 0, done = 0;

// Math.cos and Math.atan2 are exact to the last digit, and that takes time. These two are good to a hundred-millionth of a
// degree and have next to nothing to decide on the way. A cosine from whole turns:
const cosine = ((turns) => { const v = 0.25 - Math.abs(turns - Math.floor(turns + 0.5)), w = v * v; return v * (6.28318530717927 + w * (-41.34170223990411 + w * (81.60524914907815 + w * (-76.70584754751779 + w * (42.05813497885506 + w * (-15.081484669709445 + w * 3.6658627553366965)))))); });
// And an angle in degrees from its two sides and their length. Half of it, or of what is missing to a right angle, is small.
const angle = ((y, x, length) => {
  const a = Math.abs(y), b = Math.abs(x), t = Math.min(a, b) / (length + Math.max(a, b) + 1e-30), w = t * t;
  let r = t * (114.59155902368934 + w * (-38.197184926021805 + w * (22.91817871473103 + w * (-16.36549522941496 + w * (12.651468734851127 + w * (-9.690083266171047 + w * 5.3942235996050485))))));
  if (a > b) r = 90 - r;
  if (x < 0) r = 180 - r;
  return y < 0 ? -r : r;
});

/// The sun of one moment without a curve, as `track` in sun.blood.
const direct = ((days) => {
  let late = 0;
  while (LEAPS[late] <= days) late++;
  const t = (days + (days < TURN_FIRST ? 42.18 + (days - TURN_FIRST) * 0.00163 : 42.184 + late) / 86400) / 36525;
  const [longitude, growing, latitude, tilting, nutation, far] = SWINGS.map((rows) => {
    let sum = 0;
    for (let r = 0; r < rows.length; r += 3) sum += rows[r] * Math.sin((rows[r + 1] + rows[r + 2] * t) * RAD);
    return sum;
  });
  const along = (SUN_LONGITUDE[0] + t * (SUN_LONGITUDE[1] + t * (SUN_LONGITUDE[2] + t * SUN_LONGITUDE[3])) + longitude + t * growing) / 360, above = latitude / 360, tilt = (tilting + TILT_CHANGE * t) / 360;
  const flat = cosine(above), up = cosine(above - 0.25), ct = cosine(tilt), st = cosine(tilt - 0.25), x = flat * cosine(along), side = flat * cosine(along - 0.25), y = side * ct - up * st;
  // How many seconds the Earth has turned ahead of UTC, from a smooth curve through the table.
  const at = (days - TURN_FIRST) / TURN_STEP, i = Math.floor(at), f = at - i, b = TURN[i] ?? TURN.at(-1), c = TURN[i + 1] ?? b, a = TURN[i - 1] ?? b, d = TURN[i + 2] ?? c;
  const turned = at < 0 ? 0 : (b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))) + late) / 86400;
  const axis = (0.014506 + t * (4612.156534 + t * 1.3915817)) / 3600 + nutation * ct;
  seen[0] = (360 * (0.779057273264 + 0.00273781191135448 * (days + turned)) + 360 * turned + axis - angle(y, x, Math.sqrt(x * x + y * y))) * RAD;
  seen[1] = side * st + up * ct;
  seen[2] = far;
});

/// For days without a curve. About as many as could be answered while the program starts are answered one by one. After that
/// every new year brings as many years as there are by then, from its own onwards. So all 150 are soon there, and there is
/// never a long wait. Where a page may not start programs, it goes on one by one for good.
const look = ((days, o) => {
  if (alone >= 32 && !program) try { begin(); } catch { alone = -Infinity; }
  if (alone < 32) { alone++; direct(days); return; }
  for (let y = Math.floor(o / 14 / YEAR), more = Math.max(done, 1); more && done < YEARS; y = (y + 1) % YEARS) {
    const at = y * YEAR * 14;
    if (curves[at + 12] !== 0) continue;
    program.sunreel_curves(FIRST + y * YEAR * CURVE, room, YEAR * 14);
    curves.set(new Float64Array(program.memory.buffer, room, YEAR * 14), at);
    done++; more--;
  }
  follow(days, o);
});
function begin() {
  program = new WebAssembly.Instance(new WebAssembly.Module(unpack(BYTES)), {}).exports;
  program.__wasm_call_ctors?.();
  room = program.blood_alloc(YEAR * 14 * 8, 16) >>> 0;
}
/// From text to bytes. Newer engines can do it themselves, and for the others a plain loop is five times as fast as
/// Uint8Array.from.
export function unpack(base64) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(base64);
  const text = atob(base64), bytes = new Uint8Array(text.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}

/// The sun of one moment from its curve.
function follow(days, o) {
  const c = curves, x = (days - FIRST) / (CURVE / 2) - o / 7 - 1;
  seen[0] = c[o] + (x - X0) * (c[o + 1] + (x - X1) * (c[o + 2] + (x - X2) * (c[o + 3] + (x + X2) * (c[o + 4] + (x + X1) * c[o + 5]))));
  // A second more in UTC, and the Earth has turned a second further.
  if (days >= c[o + 13]) seen[0] += 2 * Math.PI * 1.0027379 / 86400;
  seen[1] = c[o + 6] + (x - X0) * (c[o + 7] + (x - X1) * (c[o + 8] + (x - X2) * (c[o + 9] + (x + X2) * (c[o + 10] + (x + X1) * c[o + 11]))));
  seen[2] = c[o + 12];
}

/// Where the sun stands: degrees above the horizon, and degrees from north over east. `{ air: false }` leaves out the air.
export const sunAt = ((at, place, how) => {
  let time = at instanceof Date ? at.getTime() : NaN;
  const latitude = place?.latitude, longitude = place?.longitude;
  // What exactly is wrong is only looked up if something is, because this is often called. The last place has been checked.
  if (!(time >= OLDEST && time < END)) { latLon(place); time = moment(at, "at").getTime(); }
  const days = (time - NOON) / DAY, o = Math.floor((days - FIRST) / CURVE) * 14;
  let sin = last[2], cos = last[3];
  if (latitude !== last[0] || longitude !== last[1]) {
    if (!(typeof latitude === "number" && typeof longitude === "number" && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) latLon(place);
    const u = longitude / 360, a = cosine(u - 0.25), b = cosine(u);
    last[0] = latitude; last[1] = longitude; last[2] = sin = cosine(latitude / 360 - 0.25); last[3] = cos = cosine(latitude / 360);
    const near = RAD / 3600 * sin / Math.max(cos, 0.02);
    last[4] = longitude * RAD + (0.055 * a + 0.3205 * b) * near; last[5] = (0.001677 * a + 0.00346 * b) / 365.25 * near;
  }
  if (curves[o + 12] === 0) look(days, o); else follow(days, o);
  const z = seen[1], turns = (seen[0] + last[4] + last[5] * days) / (2 * Math.PI) + days - Math.floor(days), level = Math.sqrt(1 - z * z), toward = level * cosine(turns);
  const east = 0.0000015515 * cos - level * cosine(turns - 0.25), north = cos * z - sin * toward + 0.0000426352 * 0.0067 * sin * cos;
  const up = sin * z + cos * toward - 0.0000426352 * (1 - 0.00335 * sin * sin) / seen[2];
  const flat = Math.sqrt(east * east + north * north), high = angle(up, flat, Math.sqrt(up * up + flat * flat)), azimuth = angle(east, north, flat);
  if (how != null && how.air === false) return { height: high, azimuth: azimuth < 0 ? azimuth + 360 : azimuth };
  // The air. The tangent of high + 10.3 / (high + 5.11) comes from up / flat and the small rest, which is quicker.
  const rest = 10.3 / (high + 5.11) * RAD, small = rest + rest * rest * rest / 3;
  return { height: high > -1 ? high + 0.017 * (flat - up * small) / (up + flat * small) + 0.0000321 : high > -3 ? high + FADE * (high + 3) : high, azimuth: azimuth < 0 ? azimuth + 360 : azimuth };
});

export function number(value, name, least, most) {
  if (typeof value !== "number" || !(value >= least && value <= most)) throw new RangeError(`sunreel: ${name} must be a number from ${least} to ${most}, not ${typeof value === "string" ? `the text "${value}"` : String(value)}`);
  return value;
}

export function moment(at, name) {
  // A date from another frame is not an `instanceof Date` here.
  if (Object.prototype.toString.call(at) !== "[object Date]" || Number.isNaN(+at)) throw new TypeError(`sunreel: ${name} must be a valid Date`);
  if (!(at.getTime() >= OLDEST && at.getTime() < END)) throw new RangeError(`sunreel: ${name} must be between 1950 and 2099`);
  return at;
}

export function latLon(place) { return [number(place?.latitude, "place.latitude", -90, 90), number(place?.longitude, "place.longitude", -180, 180)]; }
