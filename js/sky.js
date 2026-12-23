// Astronomy: where everything is, for a given place and moment.
const A = window.Astronomy;
export const D = Math.PI / 180,
  HOUR = 36e5,
  MIN = 6e4;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const unit = (ra, dec) => [
  Math.cos(dec * D) * Math.cos(ra * D),
  Math.cos(dec * D) * Math.sin(ra * D),
  Math.sin(dec * D),
];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mul = (m, v) => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
export const sep = (a, b) => Math.acos(clamp(dot(a, b), -1, 1)) / D;

// name, country, latitude, longitude, time zone
export const CITIES = [
  ['New Delhi', 'India', 28.61, 77.21, 'Asia/Kolkata'],
  ['Mumbai', 'India', 19.08, 72.88, 'Asia/Kolkata'],
  ['Bengaluru', 'India', 12.97, 77.59, 'Asia/Kolkata'],
  ['Kolkata', 'India', 22.57, 88.36, 'Asia/Kolkata'],
  ['Chennai', 'India', 13.08, 80.27, 'Asia/Kolkata'],
  ['Hyderabad', 'India', 17.39, 78.49, 'Asia/Kolkata'],
  ['Pune', 'India', 18.52, 73.86, 'Asia/Kolkata'],
  ['Leh', 'India', 34.15, 77.58, 'Asia/Kolkata'],
  ['Karachi', 'Pakistan', 24.86, 67.01, 'Asia/Karachi'],
  ['Dhaka', 'Bangladesh', 23.81, 90.41, 'Asia/Dhaka'],
  ['Kathmandu', 'Nepal', 27.72, 85.32, 'Asia/Kathmandu'],
  ['Colombo', 'Sri Lanka', 6.93, 79.85, 'Asia/Colombo'],
  ['Dubai', 'United Arab Emirates', 25.2, 55.27, 'Asia/Dubai'],
  ['Riyadh', 'Saudi Arabia', 24.71, 46.68, 'Asia/Riyadh'],
  ['Tehran', 'Iran', 35.69, 51.39, 'Asia/Tehran'],
  ['Istanbul', 'Türkiye', 41.01, 28.98, 'Europe/Istanbul'],
  ['Tel Aviv', 'Israel', 32.09, 34.78, 'Asia/Jerusalem'],
  ['Bangkok', 'Thailand', 13.76, 100.5, 'Asia/Bangkok'],
  ['Singapore', 'Singapore', 1.35, 103.82, 'Asia/Singapore'],
  ['Jakarta', 'Indonesia', -6.21, 106.85, 'Asia/Jakarta'],
  ['Manila', 'Philippines', 14.6, 120.98, 'Asia/Manila'],
  ['Hanoi', 'Vietnam', 21.03, 105.85, 'Asia/Ho_Chi_Minh'],
  ['Hong Kong', 'China', 22.32, 114.17, 'Asia/Hong_Kong'],
  ['Beijing', 'China', 39.9, 116.41, 'Asia/Shanghai'],
  ['Taipei', 'Taiwan', 25.03, 121.57, 'Asia/Taipei'],
  ['Seoul', 'South Korea', 37.57, 126.98, 'Asia/Seoul'],
  ['Tokyo', 'Japan', 35.68, 139.69, 'Asia/Tokyo'],
  ['Perth', 'Australia', -31.95, 115.86, 'Australia/Perth'],
  ['Sydney', 'Australia', -33.87, 151.21, 'Australia/Sydney'],
  ['Melbourne', 'Australia', -37.81, 144.96, 'Australia/Melbourne'],
  ['Auckland', 'New Zealand', -36.85, 174.76, 'Pacific/Auckland'],
  ['London', 'United Kingdom', 51.51, -0.13, 'Europe/London'],
  ['Edinburgh', 'United Kingdom', 55.95, -3.19, 'Europe/London'],
  ['Dublin', 'Ireland', 53.35, -6.26, 'Europe/Dublin'],
  ['Lisbon', 'Portugal', 38.72, -9.14, 'Europe/Lisbon'],
  ['Madrid', 'Spain', 40.42, -3.7, 'Europe/Madrid'],
  ['Paris', 'France', 48.86, 2.35, 'Europe/Paris'],
  ['Amsterdam', 'Netherlands', 52.37, 4.9, 'Europe/Amsterdam'],
  ['Brussels', 'Belgium', 50.85, 4.35, 'Europe/Brussels'],
  ['Zurich', 'Switzerland', 47.37, 8.54, 'Europe/Zurich'],
  ['Jena', 'Germany', 50.93, 11.59, 'Europe/Berlin'],
  ['Berlin', 'Germany', 52.52, 13.41, 'Europe/Berlin'],
  ['Rome', 'Italy', 41.9, 12.5, 'Europe/Rome'],
  ['Vienna', 'Austria', 48.21, 16.37, 'Europe/Vienna'],
  ['Prague', 'Czechia', 50.08, 14.44, 'Europe/Prague'],
  ['Warsaw', 'Poland', 52.23, 21.01, 'Europe/Warsaw'],
  ['Athens', 'Greece', 37.98, 23.73, 'Europe/Athens'],
  ['Kyiv', 'Ukraine', 50.45, 30.52, 'Europe/Kyiv'],
  ['Copenhagen', 'Denmark', 55.68, 12.57, 'Europe/Copenhagen'],
  ['Oslo', 'Norway', 59.91, 10.75, 'Europe/Oslo'],
  ['Stockholm', 'Sweden', 59.33, 18.07, 'Europe/Stockholm'],
  ['Helsinki', 'Finland', 60.17, 24.94, 'Europe/Helsinki'],
  ['Tromsø', 'Norway', 69.65, 18.96, 'Europe/Oslo'],
  ['Reykjavík', 'Iceland', 64.15, -21.94, 'Atlantic/Reykjavik'],
  ['Cairo', 'Egypt', 30.04, 31.24, 'Africa/Cairo'],
  ['Lagos', 'Nigeria', 6.52, 3.38, 'Africa/Lagos'],
  ['Accra', 'Ghana', 5.6, -0.19, 'Africa/Accra'],
  ['Nairobi', 'Kenya', -1.29, 36.82, 'Africa/Nairobi'],
  ['Addis Ababa', 'Ethiopia', 9.03, 38.74, 'Africa/Addis_Ababa'],
  ['Cape Town', 'South Africa', -33.92, 18.42, 'Africa/Johannesburg'],
  ['Johannesburg', 'South Africa', -26.2, 28.05, 'Africa/Johannesburg'],
  ['New York', 'United States', 40.71, -74.01, 'America/New_York'],
  ['Atlanta', 'United States', 33.75, -84.39, 'America/New_York'],
  ['Chicago', 'United States', 41.88, -87.63, 'America/Chicago'],
  ['Houston', 'United States', 29.76, -95.37, 'America/Chicago'],
  ['Denver', 'United States', 39.74, -104.99, 'America/Denver'],
  ['Phoenix', 'United States', 33.45, -112.07, 'America/Phoenix'],
  ['Los Angeles', 'United States', 34.05, -118.24, 'America/Los_Angeles'],
  ['San Francisco', 'United States', 37.77, -122.42, 'America/Los_Angeles'],
  ['Seattle', 'United States', 47.61, -122.33, 'America/Los_Angeles'],
  ['Anchorage', 'United States', 61.22, -149.9, 'America/Anchorage'],
  ['Honolulu', 'United States', 21.31, -157.86, 'Pacific/Honolulu'],
  ['Toronto', 'Canada', 43.65, -79.38, 'America/Toronto'],
  ['Vancouver', 'Canada', 49.28, -123.12, 'America/Vancouver'],
  ['Mexico City', 'Mexico', 19.43, -99.13, 'America/Mexico_City'],
  ['Bogotá', 'Colombia', 4.71, -74.07, 'America/Bogota'],
  ['Lima', 'Peru', -12.05, -77.04, 'America/Lima'],
  ['Quito', 'Ecuador', -0.18, -78.47, 'America/Guayaquil'],
  ['São Paulo', 'Brazil', -23.55, -46.63, 'America/Sao_Paulo'],
  ['Rio de Janeiro', 'Brazil', -22.91, -43.17, 'America/Sao_Paulo'],
  ['Buenos Aires', 'Argentina', -34.6, -58.38, 'America/Argentina/Buenos_Aires'],
  ['Santiago', 'Chile', -33.45, -70.67, 'America/Santiago'],
].map(([name, country, lat, lon, tz]) => ({ name, country, lat, lon, tz }));

// --- clock faces
const parts = (ms, tz) => {
  const o = {};
  for (const p of new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(ms))
    o[p.type] = +p.value;
  return o;
};
export const offset = (ms, tz) => {
  const p = parts(ms, tz);
  return (
    Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000
  );
};
export const zoned = (y, m, d, h, tz) => {
  const w = Date.UTC(y, m - 1, d, h);
  let g = w - offset(w, tz);
  return w - offset(g, tz);
};
export const ymd = (ms, tz) => {
  const p = parts(ms, tz);
  return [p.year, p.month, p.day];
};
const loc = /^en/i.test(navigator.language || '') ? navigator.language : 'en-GB';
export const clock = (ms, tz) =>
  new Intl.DateTimeFormat(loc, { timeZone: tz, hour: 'numeric', minute: '2-digit' })
    .format(ms)
    .replace(/\b(am|pm)\b/i, (s) => s.toLowerCase());
export const day = (ms, tz, o = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat(loc, { timeZone: tz, ...o }).format(ms);

export function guessPlace() {
  let tz = 'Europe/London';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz;
  } catch {}
  tz =
    {
      'Asia/Calcutta': 'Asia/Kolkata',
      'Asia/Saigon': 'Asia/Ho_Chi_Minh',
      'Europe/Kiev': 'Europe/Kyiv',
      'Asia/Katmandu': 'Asia/Kathmandu',
    }[tz] || tz;
  const now = Date.now(),
    hit = CITIES.find((c) => c.tz === tz);
  if (hit) return hit;
  let off;
  try {
    off = offset(now, tz);
  } catch {
    off = 0;
  }
  return CITIES.find((c) => offset(now, c.tz) === off) || CITIES.find((c) => c.name === 'London');
}

// --- plain words
const DIRS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
];
export const dir = (az) => DIRS[Math.round((((az % 360) + 360) % 360) / 45) % 8];
export const fists = (alt) =>
  [
    '',
    'one fist',
    'two fists',
    'three fists',
    'four fists',
    'five fists',
    'six fists',
    'seven fists',
    'eight fists',
    'nine fists',
  ][clamp(Math.round(alt / 10), 0, 9)];
export const where = ({ az, alt }) =>
  alt > 74
    ? 'almost straight overhead'
    : alt < 7
      ? `just above the ${dir(az)} horizon`
      : `in the ${dir(az)}, ${fists(alt)} above the horizon`;

const SUNKM = 149597870.7;
export const BODIES = {
  Sun: { km: 696000, col: '#fff3d0' },
  Moon: { km: 1737.4, col: '#f1efe6' },
  Mercury: { km: 2439.7, col: '#d9cfc2' },
  Venus: { km: 6051.8, col: '#fffbe8' },
  Mars: { km: 3389.5, col: '#ff9a66' },
  Jupiter: { km: 71492, col: '#ffe8c6' },
  Saturn: { km: 60268, col: '#f4dfa9' },
  Uranus: { km: 25559, col: '#a8e4e4' },
  Neptune: { km: 24764, col: '#8fb0ff' },
};

export class Sky {
  constructor() {
    this.t = 0;
    this.bt = -1e15;
    this.b = {};
  }
  setPlace(p) {
    this.place = p;
    this.obs = new A.Observer(p.lat, p.lon, 0);
    this.bt = -1e15;
  }
  matrix(ms) {
    const r = A.Rotation_EQJ_HOR(new Date(ms), this.obs).rot;
    return [0, 1, 2].map((j) => [r[0][j], r[1][j], r[2][j]]);
  } // rows: north, west, up
  setTime(ms) {
    this.t = ms;
    this.M = this.matrix(ms);
    if (Math.abs(ms - this.bt) > 20000) {
      this.bt = ms;
      for (const k in BODIES) this.b[k] = this.body(k, ms);
    }
    this.sunAlt = Math.asin(mul(this.M, this.b.Sun.v)[2]) / D;
    this.moonAlt = Math.asin(mul(this.M, this.b.Moon.v)[2]) / D;
  }
  body(k, ms) {
    const e = A.Equator(k, new Date(ms), this.obs, false, true);
    return {
      v: norm([e.vec.x, e.vec.y, e.vec.z]),
      ra: e.ra * 15,
      dec: e.dec,
      au: e.dist,
      km: e.dist * SUNKM,
    };
  }
  light(k, ms = this.t) {
    return A.Illumination(k, new Date(ms));
  }
  con(v) {
    const e = A.EquatorFromVector(new A.Vector(...v, A.MakeTime(new Date(this.t))));
    return A.Constellation(e.ra, e.dec);
  }
  vec(o, ms) {
    return o.body
      ? ms == null || ms === this.t
        ? this.b[o.body].v
        : this.body(o.body, ms).v
      : o.v;
  }
  // altitude and azimuth of an object, now or at another moment
  at(o, ms) {
    const h = mul(ms == null || ms === this.t ? this.M : this.matrix(ms), this.vec(o, ms));
    return {
      alt: Math.asin(clamp(h[2], -1, 1)) / D,
      az: (Math.atan2(-h[1], h[0]) / D + 360) % 360,
    };
  }

  // The night that contains `ref`, or the next one if it is daytime then.
  night(ref) {
    const T = (x) => x && x.date.getTime(),
      S = 'Sun',
      o = this.obs,
      at = (ms) => new Date(ms);
    const noonAt = (ms, d) => T(A.SearchHourAngle(S, o, 0, at(ms), d).time);
    let noon = noonAt(ref, -1);
    const r0 = T(A.SearchRiseSet(S, o, 1, at(noon), 1));
    if (r0 ? ref > r0 : ref - noon > 18 * HOUR) noon = noonAt(ref, 1);
    const mid = T(A.SearchHourAngle(S, o, 12, at(noon), 1).time);
    let set = T(A.SearchRiseSet(S, o, -1, at(noon), 1)),
      rise = T(A.SearchRiseSet(S, o, 1, at(mid), 0.6));
    if (set > mid + 2 * HOUR) set = null;
    const dusk = (a) => {
      const x = T(A.SearchAltitude(S, o, -1, at(noon), 0.7, a));
      return x && x < mid + HOUR ? x : null;
    };
    const dawn = (a) => T(A.SearchAltitude(S, o, 1, at(mid - 5 * MIN), 0.7, a));
    const sunAt = (ms) => this.at({ body: S }, ms).alt;
    const n = {
      noon,
      mid,
      set,
      rise,
      midAlt: sunAt(mid),
      dark: dusk(-18),
      light: dawn(-18),
      dusk,
      dawn,
    };
    n.start = set ? set - 40 * MIN : mid - 7 * HOUR;
    n.end = rise ? rise + 40 * MIN : mid + 7 * HOUR;
    const ds = [-15, -12, -9, -6].map(dusk).filter(Boolean); // first good view, but not so late that there is no night left
    n.show =
      ds.find((t) => t < mid - 1.6 * HOUR) || ds.at(-1) || (n.midAlt < -6 ? mid - 5 * HOUR : mid);
    n.last = dawn(-9) || (n.midAlt < -9 ? mid + 5 * HOUR : mid + 2 * HOUR);
    n.bright = n.midAlt > -6; // never gets dark
    n.sun = [];
    for (let i = 0; i <= 48; i++) n.sun.push(sunAt(n.start + ((n.end - n.start) * i) / 48));
    n.moon = [];
    for (let i = 0; i <= 48; i++)
      n.moon.push(this.at({ body: 'Moon' }, n.start + ((n.end - n.start) * i) / 48).alt > -0.5);
    return n;
  }
  // Rising, highest point and setting, counted from the noon before the given night
  events(o, noon) {
    let k = o.body;
    if (!k) {
      k = 'Star1';
      const e = o.ra != null ? o : null;
      A.DefineStar(k, e.ra / 15, e.d, 1000);
    }
    const T = (x) => x && x.date.getTime(),
      t0 = new Date(noon),
      hi = A.SearchHourAngle(k, this.obs, 0, t0, 1);
    const top = T(hi.time),
      rise = T(A.SearchRiseSet(k, this.obs, 1, t0, 1.1)),
      set = T(A.SearchRiseSet(k, this.obs, -1, new Date(rise || noon), 1.1));
    return {
      rise,
      top,
      set,
      topAlt: hi.hor.altitude,
      always: !rise && hi.hor.altitude > 0,
      never: !rise && hi.hor.altitude <= 0,
    };
  }
}
export { A };
