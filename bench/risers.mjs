// The packages of rivals.mjs that say when the sun rises and sets, each asked the best way it offers. Is one missing, or could
// one do better? Please send it: CONTRIBUTING.md.
//
// Each gives [sunrise, sunset] in milliseconds, for the day around a noon. All of them are asked for the same: when the
// middle of the sun is 50 minutes of arc under a flat horizon, as in almanacs, and not for more than sunrise and sunset if they
// allow that. Who can be told how far the Earth is off is told NASA's own value: `late`, UT1 - UTC in seconds.
import { createRequire } from "node:module";

const DAY = 864e5, EDGE = -50 / 60, julian = (at) => +at / DAY + 2440587.5, when = (jd) => (jd - 2440587.5) * DAY;
const parts = (at) => [at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate()], get = async (name) => { const m = await import(name); return m.default ?? m; };
// From hours of the day in UTC: the sunrise before this noon, and the sunset after it.
const hours = (at, rise, set) => { const day = Math.floor(at / DAY) * DAY, off = (h, from) => { const t = day + h * 36e5; return t + Math.ceil((from - t) / DAY) * DAY; }; return [off(rise, at - DAY), off(set, +at)]; };

export const risers = {
  "sunreel": async () => { const { sunTimes } = await import("sunreel/times.js"); return (at, latitude, longitude) => { const s = sunTimes(at, { latitude, longitude }); return [+s.rise, +s.set]; }; },
  "suncalc": async () => { const m = await import("suncalc"); return (at, lat, lon) => { const s = m.getTimes(at, lat, lon, 0, 0); return [+s.sunrise, +s.sunset]; }; },
  "suncalc2": async () => { const m = await get("suncalc2"); return (at, lat, lon) => { const s = m.getTimes(at, lat, lon); return [+s.sunrise, +s.sunset]; }; },
  "suncalc3": async () => { const m = await get("suncalc3"); return (at, lat, lon) => { const s = m.getSunTimes(at, lat, lon); return [+s.sunriseStart.value, +s.sunsetEnd.value]; }; },
  "suncalc-ts": async () => { const m = await import("suncalc-ts"); return (at, lat, lon) => { const s = m.getTimes(at, lat, lon); return [+s.sunrise, +s.sunset]; }; },
  "@litejs/sun": async () => { const { sun } = await import("@litejs/sun"); return (at, lat, lon) => { const s = sun(lat, lon, at); return [+s.rise.time, +s.set.time]; }; },
  "astronomy-engine": async () => { const A = await import("astronomy-engine"); return (at, lat, lon) => { const o = new A.Observer(lat, lon, 0), f = (way, t) => +A.SearchAltitude("Sun", o, way, t, 1, EDGE).date; return [f(1, new Date(at - DAY / 2)), f(-1, at)]; }; },
  "sunrise-sunset-js": async () => { const m = await import("sunrise-sunset-js"); return (at, lat, lon, late) => { const s = m.getSunTimes(lat, lon, at, { timezone: 0, deltaUt1: late }); return [+s.sunrise, +s.sunset]; }; },
  "nrel-spa": async () => { const { getSpa } = await import("nrel-spa"); return (at, lat, lon, late) => { const s = getSpa(at, lat, lon, 0, { function: 2, delta_ut1: late }); return hours(at, s.sunrise, s.sunset); }; },
  "solar-spa": async () => { const m = await import("solar-spa"); await m.init(); return async (at, lat, lon, late) => { const s = await m.spa(at, lat, lon, { timezone: 0, function: m.SPA_ZA_RTS, delta_ut1: late }); return hours(at, s.sunrise, s.sunset); }; },
  "@ricemath/solar": async () => { const s = await (await import("@ricemath/solar")).load(); return (at, lat, lon) => { const q = s.f64.sunRiseTransitSet(julian(Math.floor(at / DAY) * DAY), 65, { latitude: lat, longitude: lon, elevation: 0, pressure: 1010, temperature: 10, atmospheric_refraction: 34 / 60 }); return hours(at, q.sunrise * 24, q.sunset * 24); }; },
  "@ifc-lite/solar": async () => { const m = await import("@ifc-lite/solar"); return (at, lat, lon) => { const s = m.sunTimes(at, lat, lon); return [+s.sunrise, +s.sunset]; }; },
  "@openwaters/almanac": async () => { const m = await import("@openwaters/almanac"); return (at, latitudeDeg, longitudeDeg) => m.sunAltitudeEvents(new Date(at - DAY / 2), new Date(+at + DAY / 2), { latitudeDeg, longitudeDeg }, EDGE).map((e) => +e.time); },
  "@tubular/astronomy": async () => { const m = await import("@tubular/astronomy"), e = new m.EventFinder(); return (at, lat, lon) => { const s = e.getRiseAndSetTimes(m.SUN, ...parts(at), new m.SkyObserver(lon, lat), undefined, undefined, 0, EDGE), f = (type) => when(s.find((q) => q.eventType === type).jdu); return [f(m.RISE_EVENT), f(m.SET_EVENT)]; }; },
  "@observerly/astrometry": async () => { const m = await import("@observerly/astrometry"); return (at, latitude, longitude) => [+m.getSunrise(at, { latitude, longitude }), +m.getSunset(at, { latitude, longitude })]; },
  "astronomy-bundle": async () => { const load = createRequire(import.meta.url), T = load("astronomy-bundle/time"), S = load("astronomy-bundle/sun"), E = load("astronomy-bundle/earth"); return async (at, lat, lon) => { const s = S.createSun(T.createTimeOfInterest.fromDate(at)), p = E.createLocation(lat, lon, 0); return [+(await s.getRise(p, EDGE)).getDate(), +(await s.getSet(p, EDGE)).getDate()]; }; },
  // Takes the sun as wide as it is on the day, and cannot be told otherwise. That makes up to two seconds.
  "@astronomy-bundle/sun": async () => { const { LimbAlignment: L, TimeOfInterest, Location } = await import("@astronomy-bundle/core"), { Sun } = await import("@astronomy-bundle/sun/high-precision"); return (at, lat, lon) => { const s = Sun.create(TimeOfInterest.fromTime(...parts(at), 12, 0, 0)), p = Location.create(lat, lon); return [+s.getApparentRise(p, L.UpperLimb).getDate(), +s.getApparentSet(p, L.UpperLimb).getDate()]; }; },
  "js-ephemeris-lite": async () => { const m = await import("js-ephemeris-lite"); return (at, latitudeDeg, longitudeDeg) => { const s = m.computeSolarRiseSetFast(m.JulianTime.fromDate(at).jdUT1, { latitudeDeg, longitudeDeg, heightMeters: 0 }, { limb: "center", refraction: false, horizonDegrees: EDGE }); return [+s.rise.toDate(), +s.set.toDate()]; }; },
  "@astrologer/ephemera": async () => { const m = await import("@astrologer/ephemera"), d = await import("@astrologer/ephemera-de440"), e = m.createEphemeraSync({ module: "core" }); d.loadDe440Sync(e, { from: 1900, to: 2100 }); const how = { flags: 1 | 4, horizonAlt: EDGE }; return (at, lat, lon) => [when(e.riseSet(m.Body.Sun, m.RiseEvent.Rise, julian(at) - 0.5, lon, lat, 0, how)), when(e.riseSet(m.Body.Sun, m.RiseEvent.Set, julian(at), lon, lat, 0, how))]; },
  // 256: the middle of the sun, 512: without air, 1 and 2: rise and set.
  "swisseph-wasm": async () => { const S = await get("swisseph-wasm"), s = new S(); await s.initSwissEph(); return (at, lat, lon) => [1, 2].map((way) => when(s.rise_trans_true_hor(julian(at) - (way === 1 ? 0.5 : 0), 0, null, 2, way | 256 | 512, [lon, lat, 0], 0, 0, EDGE)[0])); },
  "open-ephemeris": async () => { const s = await get("open-ephemeris"); return (at, lat, lon) => [1, 2].map((way) => when(s.rise_trans_true_hor(julian(at) - (way === 1 ? 0.5 : 0), 0, null, 4, way | 256 | 512, [lon, lat, 0], 0, 0, EDGE).data)); },
};
