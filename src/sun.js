// Where the sun is: NOAA's general solar position equations (accurate to well under a degree),
// plus sunrise / sunset for the local day, found by sampling and bisection so polar days and nights just work.

const RAD = Math.PI / 180;

/** Sun elevation and azimuth (degrees; azimuth clockwise from north) at a Date, for lat/lon in degrees (east positive). */
export function sunPosition(date, lat, lon) {
  const y0 = Date.UTC(date.getUTCFullYear(), 0, 1);
  const doy = Math.floor((date.getTime() - y0) / 86400000) + 1;
  const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60 + date.getUTCMilliseconds() / 60000;
  const g = (2 * Math.PI / 365) * (doy - 1 + (utcMin / 60 - 12) / 24);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const tst = utcMin + eqt + 4 * lon;               // true solar time, minutes
  const ha = (tst / 4 - 180) * RAD;                  // hour angle
  const phi = lat * RAD;
  const cosZ = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(ha);
  const zen = Math.acos(Math.max(-1, Math.min(1, cosZ)));
  let az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi)) + Math.PI;
  az = ((az / RAD) % 360 + 360) % 360;
  return { elevation: 90 - zen / RAD, azimuth: az };
}

/** Which clock "minute of the day" means: the system's (offset null) or a fixed zone, minutes east of UTC (the preview's Munich demo). */
export const zone = { offset: null };

/** A Date for `minute` minutes after midnight of the day containing `base`. */
export function dateAtMinute(base, minute) {
  if (zone.offset != null) {
    const mid = Math.floor((base.getTime() / 60000 + zone.offset) / 1440) * 1440 - zone.offset;
    return new Date((mid + minute) * 60000);
  }
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, 0, 0, 0);
  return new Date(d.getTime() + minute * 60000);
}

export function minuteOfDay(date) {
  if (zone.offset != null) return (((date.getTime() / 60000 + zone.offset) % 1440) + 1440) % 1440;
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60 + date.getMilliseconds() / 60000;
}

const cache = new Map();
/**
 * The day's sun: sunrise and sunset (local minutes, -0.833° like almanacs), solar noon and its elevation.
 * rise/set are null when the sun does not cross the horizon (polar day: up = true; polar night: up = false).
 */
export function sunDay(base, lat, lon) {
  const key = `${dateAtMinute(base, 0).getTime()}|${lat.toFixed(3)}|${lon.toFixed(3)}`;
  if (cache.has(key)) return cache.get(key);
  const H = -0.833;
  const el = m => sunPosition(dateAtMinute(base, m), lat, lon).elevation;
  let rise = null, set = null, noon = 0, noonEl = -90, minEl = 90;
  let prev = el(0);
  for (let m = 5; m <= 1440; m += 5) {
    const cur = el(m);
    if (cur > noonEl) { noonEl = cur; noon = m; }
    if (cur < minEl) minEl = cur;
    if ((prev < H) !== (cur < H)) {
      let a = m - 5, b = m;
      for (let i = 0; i < 14; i++) { const c = (a + b) / 2; if ((el(c) < H) === (prev < H)) a = c; else b = c; }
      if (prev < H && rise === null) rise = (a + b) / 2;
      else if (prev >= H) set = (a + b) / 2;
    }
    prev = cur;
  }
  // refine noon
  for (let step = 2.5; step > 0.05; step /= 2) {
    const l = el(noon - step), r = el(noon + step);
    if (l > noonEl) { noon -= step; noonEl = l; } else if (r > noonEl) { noon += step; noonEl = r; }
  }
  const out = { rise, set, noon, noonEl, minEl, up: rise === null && set === null ? noonEl > H : null };
  if (cache.size > 64) cache.clear();
  cache.set(key, out);
  return out;
}

export const hhmm = m => {
  const mm = ((Math.floor(m) % 1440) + 1440) % 1440;
  return String(Math.floor(mm / 60)).padStart(2, "0") + ":" + String(mm % 60).padStart(2, "0");
};

/** "07:52", or "7:52 AM" on a 12-hour clock. */
export const fmtTime = (m, h24 = true) => {
  if (h24) return hhmm(m);
  const mm = ((Math.floor(m) % 1440) + 1440) % 1440, h = Math.floor(mm / 60);
  return `${h % 12 || 12}:${String(mm % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
