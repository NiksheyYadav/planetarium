// Draws a planet or the Moon as it looks through a telescope: true phase, tilt, rings and pole.
import { A, D, norm, dot, cross, clamp } from './sky.js';
import { axes } from './tour.js';

let moon = null;
export function setMoonMap(img) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, 1024, 512);
  const d = g.getImageData(0, 0, 1024, 512).data;
  moon = new Uint8Array(1024 * 512);
  for (let i = 0; i < moon.length; i++) moon[i] = d[i * 4];
}

const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return (
    (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) +
    (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b
  );
};
const mix = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const BANDS = {
  // latitude, colour
  Jupiter: [
    [-90, [150, 138, 126]],
    [-60, [172, 158, 142]],
    [-38, [205, 188, 164]],
    [-28, [226, 212, 188]],
    [-21, [172, 118, 84]],
    [-9, [190, 138, 100]],
    [-6, [238, 228, 206]],
    [5, [242, 232, 210]],
    [8, [178, 116, 78]],
    [17, [168, 108, 74]],
    [21, [230, 214, 188]],
    [34, [212, 194, 168]],
    [44, [184, 166, 146]],
    [60, [168, 154, 140]],
    [90, [146, 136, 126]],
  ],
  Saturn: [
    [-90, [176, 160, 122]],
    [-50, [206, 186, 140]],
    [-25, [222, 202, 154]],
    [-10, [236, 218, 172]],
    [8, [242, 226, 182]],
    [20, [224, 200, 150]],
    [45, [204, 184, 138]],
    [70, [184, 172, 134]],
    [90, [166, 160, 130]],
  ],
};
const band = (t, lat) => {
  let i = 1;
  while (i < t.length - 1 && t[i][0] < lat) i++;
  const [a, x] = t[i - 1],
    [b, y] = t[i];
  return mix(x, y, clamp((lat - a) / (b - a), 0, 1));
};
function paint(k, lat, lon) {
  if (k === 'Moon') {
    const x = ((((lon + 540) % 360) / 360) * 1024) | 0,
      y = clamp(((90 - lat) / 180) * 512, 0, 511) | 0,
      v = moon ? clamp((moon[y * 1024 + x] - 30) * 1.36, 20, 255) : 200;
    return [v, v * 0.985, v * 0.94];
  }
  if (k === 'Jupiter' || k === 'Saturn') {
    const w = k === 'Jupiter' ? 3.2 : 0.8,
      l = lat + (noise(lon * 0.12, lat * 0.5) - 0.5) * w + (noise(lon * 0.4, lat) - 0.5) * w * 0.5;
    return band(BANDS[k], l);
  }
  if (k === 'Mars') {
    const n = noise(lon * 0.035 + 9, lat * 0.05 + 4) * 0.65 + noise(lon * 0.11, lat * 0.13) * 0.35,
      cap = Math.abs(lat) > 80 - noise(lon * 0.1, 2) * 6;
    return cap ? [240, 236, 230] : mix([212, 126, 78], [108, 66, 50], clamp((n - 0.5) * 4, 0, 1));
  }
  if (k === 'Mercury') {
    const n = noise(lon * 0.12, lat * 0.12) * 0.6 + noise(lon * 0.5, lat * 0.5) * 0.4;
    return mix([148, 138, 128], [198, 188, 176], n);
  }
  if (k === 'Venus') {
    const n = noise(lon * 0.02, lat * 0.09);
    return mix([244, 236, 208], [255, 251, 236], n);
  }
  return k === 'Uranus' ? [176, 226, 228] : k === 'Neptune' ? [118, 156, 236] : [255, 244, 214];
}

const cache = new Map();
// Returns a square canvas, north up and east left. .r is the globe's radius as a share of half the width.
export function globe(sky, k, size, night = 1, red = false) {
  const key = `${k}|${size}|${Math.round(sky.bt / (k === 'Moon' ? 18e5 : 6e5))}|${night > 0.5}|${red}`;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'),
    im = g.createImageData(size, size),
    px = im.data,
    t = new Date(sky.bt);
  const d = sky.b[k].v,
    { e, n } = axes(d),
    W = [-e[0], -e[1], -e[2]],
    o = [-d[0], -d[1], -d[2]];
  let sun,
    pole = [0, 0, 1],
    spin = 0,
    q = [1, 0, 0];
  if (k !== 'Sun') {
    const S = sky.b.Sun,
      B = sky.b[k];
    sun = norm([0, 1, 2].map((i) => S.v[i] * S.au - B.v[i] * B.au));
    const ax = A.RotationAxis(k, t);
    pole = [ax.north.x, ax.north.y, ax.north.z];
    spin = ax.spin;
    q = [-Math.sin(ax.ra * 15 * D), Math.cos(ax.ra * 15 * D), 0];
  }
  const y0 = cross(pole, q),
    sat = k === 'Saturn',
    r = (c.r = sat ? 1 / 2.32 : 0.96),
    R = (size / 2) * r,
    soft = 1.4 / R,
    flat = sat ? 0.098 : k === 'Jupiter' ? 0.065 : 0;
  // flattening: squash along the pole as seen on the sky
  const pw = dot(pole, W),
    pn = dot(pole, n),
    pl = Math.hypot(pw, pn) || 1,
    ux = pw / pl,
    uy = pn / pl,
    sq = 1 / (1 - flat * pl);
  const B = dot(pole, o); // sine of the ring opening
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let X = (i + 0.5 - size / 2) / R,
        Y = -(j + 0.5 - size / 2) / R,
        col = [0, 0, 0],
        a = 0;
      const al = X * ux + Y * uy,
        bx = X - al * ux,
        by = Y - al * uy,
        x = bx + al * sq * ux,
        y = by + al * sq * uy,
        rr = x * x + y * y;
      let front = -9;
      if (rr < (1 + soft) ** 2) {
        const z = Math.sqrt(Math.max(0, 1 - rr)),
          N = [0, 1, 2].map((m) => x * W[m] + y * n[m] + z * o[m]);
        front = z;
        const lat = Math.asin(clamp(dot(N, pole), -1, 1)) / D,
          lon = Math.atan2(dot(N, y0), dot(N, q)) / D - spin,
          L = (((lon % 360) + 540) % 360) - 180;
        col = paint(k, lat, L);
        a = clamp((1 - Math.sqrt(rr)) / soft + 0.5, 0, 1);
        let lit = 1;
        if (sun) {
          const m = dot(N, sun);
          lit =
            k === 'Moon'
              ? clamp(m * 7, 0, 1) * (0.72 + 0.28 * Math.sqrt(Math.max(0, m)))
              : Math.max(0, m) ** 0.6;
        }
        if (k === 'Moon') {
          const dark = [22, 32, 38];
          const f = lit;
          col = [0, 1, 2].map((m) => col[m] * f + dark[m] * (col[m] / 200) * (1 - f));
          a *= night > 0.5 ? 1 : f;
        } else if (k === 'Sun') {
          const f = 0.82 + 0.18 * z;
          col = [255 * f, 244 * f, 214 * f * f];
        } else {
          col = col.map((v) => v * lit);
        }
      }
      if (sat && Math.abs(B) > 0.003) {
        // rings: where does this line of sight cross the ring plane?
        const p = [0, 1, 2].map((m) => X * W[m] + Y * n[m]),
          h = -dot(p, pole) / B,
          P = p.map((v, m) => v + h * o[m]),
          q2 = Math.hypot(...P);
        const op =
          q2 < 1.24 || q2 > 2.27
            ? 0
            : q2 < 1.53
              ? 0.22
              : q2 < 1.95
                ? 0.96
                : q2 < 2.03
                  ? 0.06
                  : 0.74;
        if (op && (h > front || a < 1)) {
          const m = dot(P, sun),
            inShade = m < 0 && Math.hypot(...P.map((v, z) => v - m * sun[z])) < 0.97,
            v =
              (inShade ? 0.12 : 1) *
              (q2 < 1.53
                ? 0.55
                : q2 < 1.95
                  ? 0.82 + 0.18 * hash(Math.round(q2 * 60), 3)
                  : 0.72 + 0.08 * hash(Math.round(q2 * 50), 5));
          const rc = [238 * v, 222 * v, 184 * v],
            under = h > front ? 0 : a,
            w = op * (1 - under);
          col = mix(col, rc, a + w ? w / (a * (1 - w) + w) : 0);
          a = a * (1 - w) + w;
        }
      }
      const u = (j * size + i) * 4;
      if (red) {
        const l = col[0] * 0.4 + col[1] * 0.5 + col[2] * 0.1;
        col = [l, l * 0.16, l * 0.08];
      }
      px[u] = col[0];
      px[u + 1] = col[1];
      px[u + 2] = col[2];
      px[u + 3] = a * 255;
    }
  g.putImageData(im, 0, 0);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  cache.set(key, c);
  return c;
}
