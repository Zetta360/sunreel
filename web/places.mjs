// Places on Earth, and clocks.
export const CITIES = [
  ["Amsterdam", 52.37, 4.9, "Europe/Amsterdam"], ["Athens", 37.98, 23.73, "Europe/Athens"], ["Barcelona", 41.39, 2.17, "Europe/Madrid"], ["Berlin", 52.52, 13.4, "Europe/Berlin"],
  ["Bucharest", 44.43, 26.1, "Europe/Bucharest"], ["Buenos Aires", -34.6, -58.38, "America/Argentina/Buenos_Aires"], ["Cairo", 30.04, 31.24, "Africa/Cairo"], ["Cape Town", -33.92, 18.42, "Africa/Johannesburg"],
  ["Chicago", 41.88, -87.63, "America/Chicago"], ["Copenhagen", 55.68, 12.57, "Europe/Copenhagen"], ["Delhi", 28.61, 77.21, "Asia/Kolkata"], ["Dubai", 25.2, 55.27, "Asia/Dubai"],
  ["Istanbul", 41.01, 28.98, "Europe/Istanbul"], ["Lisbon", 38.72, -9.14, "Europe/Lisbon"], ["London", 51.51, -0.13, "Europe/London"], ["Los Angeles", 34.05, -118.24, "America/Los_Angeles"],
  ["Mexico City", 19.43, -99.13, "America/Mexico_City"], ["New York", 40.71, -74.01, "America/New_York"], ["Paris", 48.86, 2.35, "Europe/Paris"], ["Reykjavik", 64.15, -21.94, "Atlantic/Reykjavik"],
  ["Rome", 41.9, 12.5, "Europe/Rome"], ["San Francisco", 37.77, -122.42, "America/Los_Angeles"], ["São Paulo", -23.55, -46.63, "America/Sao_Paulo"], ["Seoul", 37.57, 126.98, "Asia/Seoul"],
  ["Shanghai", 31.23, 121.47, "Asia/Shanghai"], ["Singapore", 1.35, 103.82, "Asia/Singapore"], ["Stockholm", 59.33, 18.07, "Europe/Stockholm"], ["Sydney", -33.87, 151.21, "Australia/Sydney"],
  ["Tokyo", 35.68, 139.69, "Asia/Tokyo"], ["Vienna", 48.21, 16.37, "Europe/Vienna"], ["Warsaw", 52.23, 21.01, "Europe/Warsaw"], ["Zurich", 47.38, 8.54, "Europe/Zurich"],
].map(([name, latitude, longitude, zone]) => ({ name, latitude, longitude, zone }));

export const byZone = () => { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; return CITIES.find((c) => c.zone === z) ?? CITIES.find((c) => c.name === "Paris"); };

/// The moment at which clocks in `zone` show this day and this many minutes after midnight.
export function moment(day, minutes, zone) {
  const guess = Date.parse(day + "T00:00:00Z") + minutes * 60000;
  const ahead = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(t).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 60000) * 60000; };
  const first = guess - ahead(guess);
  return new Date(guess - ahead(first));
}

export const clock = (minutes) => { const m = Math.round(minutes); return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`; };

const WAYS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
export const wayOf = (deg) => WAYS[Math.round(deg / 45) % 8];
