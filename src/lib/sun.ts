// Sunrise and sunset for a calendar date at a lat/lng, in a given IANA timezone.
// Civil sunrise/sunset (sun centre at −0.833°, refraction included), after SunCalc.

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const J1970 = 2_440_588;
const J2000 = 2_451_545;
const J0 = 0.0009;
const OBLIQUITY = RAD * 23.4397;

const toJulian = (date: Date) => date.valueOf() / DAY_MS - 0.5 + J1970;
const fromJulian = (j: number) => new Date((j + 0.5 - J1970) * DAY_MS);
const toDays = (date: Date) => toJulian(date) - J2000;

const declination = (l: number) => Math.asin(Math.sin(l) * Math.sin(OBLIQUITY));
const solarMeanAnomaly = (d: number) => RAD * (357.5291 + 0.98560028 * d);
const eclipticLongitude = (M: number) => {
  const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  return M + C + RAD * 102.9372 + Math.PI;
};
const julianCycle = (d: number, lw: number) => Math.round(d - J0 - lw / (2 * Math.PI));
const approxTransit = (Ht: number, lw: number, n: number) => J0 + (Ht + lw) / (2 * Math.PI) + n;
const solarTransitJ = (ds: number, M: number, L: number) => J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
const hourAngle = (h: number, phi: number, dec: number) =>
  Math.acos((Math.sin(h) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));

/** UTC instant of 12:00 on `date` in `timeZone`. */
function localNoon(date: string, timeZone: string): Date {
  const utcNoon = new Date(`${date}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(utcNoon);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  const hour = get("hour") === "24" ? 0 : Number(get("hour"));
  const asUTC = Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day")), hour, Number(get("minute")), Number(get("second")));
  return new Date(utcNoon.getTime() - (asUTC - utcNoon.getTime()));
}

export interface SunTimes { sunrise: string; sunset: string }

/** Local clock times (HH:MM) for the given YYYY-MM-DD in `timeZone`. */
export function sunTimes(lat: number, lng: number, date: string, timeZone: string): SunTimes {
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const lw = RAD * -lng;
  const phi = RAD * lat;
  const d = toDays(localNoon(date, timeZone));
  const n = julianCycle(d, lw);
  const ds = approxTransit(0, lw, n);
  const M = solarMeanAnomaly(ds);
  const L = eclipticLongitude(M);
  const dec = declination(L);
  const Jnoon = solarTransitJ(ds, M, L);
  const Jset = solarTransitJ(approxTransit(hourAngle(-0.833 * RAD, phi, dec), lw, n), M, L);
  const Jrise = Jnoon - (Jset - Jnoon);
  return { sunrise: clock.format(fromJulian(Jrise)), sunset: clock.format(fromJulian(Jset)) };
}
