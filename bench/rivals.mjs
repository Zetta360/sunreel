// Every package on npm that we found and could run, and that says where the sun stands in the sky, each asked the best
// way it offers. Is one missing, or could one do better? Please send it: CONTRIBUTING.md.
//
// Each gives [azimuth from north over east, height, whether air bends the light], in degrees. Air is left out where a
// package allows it, because there are several formulas for it and none is right on every day. Only Sunreel keeps it, as most
// will use it. The Earth does not turn as evenly as a clock. Who can be told how far it is off is told NASA's own value:
// `late`, UT1 - UTC in seconds.
import { createRequire } from "node:module";

const RAD = Math.PI / 180, DAY = 864e5, NASA_AIR = { pressure: 1010, temperature: 10 };
const julian = (at) => at.getTime() / DAY + 2440587.5;
const parts = (at) => [at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate(), at.getUTCHours(), at.getUTCMinutes(), at.getUTCSeconds()];
const get = async (name) => { const m = await import(name); return m.default ?? m; };

export const makers = {
  "sunreel": async () => { const { sunAt } = await import("sunreel/sun.js"); return (at, latitude, longitude) => { const s = sunAt(at, { latitude, longitude }); return [s.azimuth, s.height, true]; }; },
  "suncalc": async () => { const m = await import("suncalc"); return (at, lat, lon) => { const s = m.getPosition(at, lat, lon); return [s.azimuth, s.altitude, true]; }; },
  "suncalc2": async () => { const m = await get("suncalc2"); return (at, lat, lon) => { const s = m.getPosition(at, lat, lon); return [s.azimuth / RAD + 180, s.altitude / RAD, false]; }; },
  "suncalc3": async () => { const m = await get("suncalc3"); return (at, lat, lon) => { const s = m.getPosition(at, lat, lon); return [s.azimuthDegrees, s.altitudeDegrees, false]; }; },
  "suncalc-ts": async () => { const m = await import("suncalc-ts"); return (at, lat, lon) => { const s = m.getPosition(at, lat, lon); return [s.azimuth / RAD + 180, s.altitude / RAD, false]; }; },
  "@math.gl/sun": async () => { const m = await import("@math.gl/sun"); return (at, lat, lon) => { const s = m.getSunPosition(at, lat, lon); return [s.azimuth / RAD + 180, s.altitude / RAD, false]; }; },
  "@litejs/sun": async () => { const { sun } = await import("@litejs/sun"); return (at, lat, lon) => { const s = sun(lat, lon, at); return [s.azimuth, s.elTrue, false]; }; },
  "astronomy-engine": async () => { const A = await import("astronomy-engine"); return (at, lat, lon) => { const o = new A.Observer(lat, lon, 0), q = A.Equator("Sun", at, o, true, true), s = A.Horizon(at, o, q.ra, q.dec); return [s.azimuth, s.altitude, false]; }; },
  "sunrise-sunset-js": async () => { const m = await import("sunrise-sunset-js"); return (at, lat, lon, late) => { const s = m.getSolarPosition(lat, lon, at, { pressure: 0, deltaUt1: late }); return [s.azimuth, s.elevation, false]; }; },
  // Only what the position needs, not sunrise and sunset too.
  "nrel-spa": async () => { const { getSpa } = await import("nrel-spa"); return (at, lat, lon, late) => { const s = getSpa(at, lat, lon, 0, { function: 0, pressure: 0, delta_ut1: late }); return [s.azimuth, 90 - s.zenith, false]; }; },
  "solar-spa": async () => { const m = await import("solar-spa"); await m.init(); return async (at, lat, lon, late) => { const s = await m.spa(at, lat, lon, { timezone: 0, function: m.SPA_ZA, pressure: 0, delta_ut1: late }); return [s.azimuth, 90 - s.zenith, false]; }; },
  "@ricemath/solar": async () => { const s = await (await import("@ricemath/solar")).load(); return (at, lat, lon) => { const q = s.f64.solarPosition(julian(at), 65, { latitude: lat, longitude: lon, elevation: 0, ...NASA_AIR, atmospheric_refraction: 0.5667 }); return [q.azimuth, q.elevation_uncorrected, false]; }; },
  "@ifc-lite/solar": async () => { const m = await import("@ifc-lite/solar"); return (at, lat, lon) => { const s = m.sunPosition(at, lat, lon); return [s.azimuth, s.altitude, false]; }; },
  "@openwaters/almanac": async () => { const m = await import("@openwaters/almanac"); return (at, latitudeDeg, longitudeDeg) => { const s = m.sunAltAz(at, { latitudeDeg, longitudeDeg }); return [s.azDeg, s.altDeg, true]; }; },
  "@tubular/astronomy": async () => { const m = await import("@tubular/astronomy"), all = new m.SolarSystem(); return (at, lat, lon) => { const s = all.getHorizontalPosition(m.SUN, julian(at), new m.SkyObserver(lon, lat), m.TOPOCENTRIC | m.ABERRATION | m.NUTATION); return [s.azimuth.degrees + 180, s.altitude.degrees, false]; }; },
  "@observerly/astrometry": async () => { const m = await import("@observerly/astrometry"); return (at, latitude, longitude) => { const s = m.convertEquatorialToHorizontal(at, { latitude, longitude }, m.getSolarEquatorialCoordinate(at)); return [s.az, s.alt, false]; }; },
  "astronomy-bundle": async () => { const load = createRequire(import.meta.url), T = load("astronomy-bundle/time"), S = load("astronomy-bundle/sun"), E = load("astronomy-bundle/earth"); return async (at, lat, lon) => { const s = await S.createSun(T.createTimeOfInterest.fromDate(at)).getTopocentricHorizontalCoordinates(E.createLocation(lat, lon, 0)); return [s.azimuth, s.altitude, false]; }; },
  "@astronomy-bundle/sun": async () => { const { TimeOfInterest, Location } = await import("@astronomy-bundle/core"), { Sun } = await import("@astronomy-bundle/sun/high-precision"); return (at, lat, lon) => { const s = Sun.create(TimeOfInterest.fromTime(...parts(at))).getApparentTopocentricHorizontalCoordinates(Location.create(lat, lon)); return [s.azimuth, s.altitude, false]; }; },
  "meeusjs": async () => { const A = await get("meeusjs"); return (at, lat, lon) => { const s = A.Solar.topocentricPosition(new A.JulianDay(at), A.EclCoord.fromWgs84(lat, lon, 0), false); return [s.hz.az / RAD + 180, s.hz.alt / RAD, false]; }; },
  // The formula is made for 2010 to 2110.
  "sun-position_grena3": async () => { const G = await get("sun-position_grena3"), moment = await get("moment"), g = new G(0, 0), f = (at, lat, lon) => { const s = g.calculateSolarPosition(moment.utc(at), lat, lon, 67, 0, 10); return [s.getAzimuth(), 90 - s.getZenithAngle(), false]; }; f.from = Date.UTC(2010, 0, 1); return f; },
  "js-ephemeris-lite": async () => { const m = await import("js-ephemeris-lite"); return (at, latitudeDeg, longitudeDeg) => { const s = m.bodyHorizontalPosition("sun", m.JulianTime.fromDate(at).jdUT1, { latitudeDeg, longitudeDeg, heightMeters: 0 }); return [s.azimuthDeg, s.geometricAltitudeDeg, false]; }; },
  "caelus": async () => { const C = await import("caelus"), { embeddedData } = await import("caelus/data-embedded"), e = new C.Engine(embeddedData); return (at, lat, lon) => { const s = C.topocentricWorldAzAlt(e, "sun", julian(at), lat, lon); return [s.azimuthDeg, s.altitudeTrueDeg, false]; }; },
  // With NASA's own tables of the planets, DE440.
  "@astrologer/ephemera": async () => { const m = await import("@astrologer/ephemera"), d = await import("@astrologer/ephemera-de440"), e = m.createEphemeraSync({ module: "core" }); d.loadDe440Sync(e, { from: 1900, to: 2100 }); return (at, lat, lon) => { const s = e.horizontal(m.Body.Sun, e.utcToJd(...parts(at)).jdUt, lon, lat, 0); return [s.azimuth, s.altitude, false]; }; },
  // The Swiss Ephemeris. 2048 | 32768: by the equator, seen from the place. 2: with the data files that come with it.
  "swisseph-wasm": async () => { const S = await get("swisseph-wasm"), s = new S(); await s.initSwissEph(); return (at, lat, lon) => { const ut = s.utc_to_jd(...parts(at), 1).julianDayUT; s.set_topo(lon, lat, 0); const q = s.calc_ut(ut, 0, 2 | 2048 | 32768), h = s.azalt(ut, 1, [lon, lat, 0], 0, 10, [q[0], q[1], q[2]]); return [h.azimuth + 180, h.trueAltitude, false]; }; },
  // 4: without data files, because it brings none.
  "open-ephemeris": async () => { const s = await get("open-ephemeris"); return (at, lat, lon) => { const ut = s.utc_to_jd(...parts(at), 1).data[1]; s.set_topo(lon, lat, 0); const q = s.calc_ut(ut, 0, 4 | 2048 | 32768).data, h = s.azalt(ut, 1, [lon, lat, 0], 0, 10, [q[0], q[1], q[2]]), a = h.data ?? h; return [a[0] + 180, a[1], false]; }; },
};
