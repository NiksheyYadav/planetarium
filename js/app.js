// Ties the sky, the drawing and the tour to the controls on the page.
import {
  A,
  D,
  HOUR,
  MIN,
  CITIES,
  BODIES,
  Sky,
  clamp,
  unit,
  clock,
  day,
  dir,
  fists,
  guessPlace,
  zoned,
  ymd,
  offset,
  mul,
  norm,
} from './sky.js';
import { DSO, SHOWERS, NOTES } from './facts.js';
import { buildTour, summary, phase, shower, rate, jupiterMoons } from './tour.js';
import { makeGL, skyline } from './render.js';
import { Overlay } from './overlay.js';
import { globe, setMoonMap } from './globe.js';

const $ = (id) => document.getElementById(id),
  body = document.body,
  el = (t, c, x) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (x != null) e.textContent = x;
    return e;
  };
const mem = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem('planetarium.' + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('planetarium.' + k, JSON.stringify(v));
    } catch {}
  },
};
const still = matchMedia('(prefers-reduced-motion:reduce)');
const LAYERS = [
  ['lines', 'Constellation lines', 1],
  ['conNames', 'Constellation names', 1],
  ['starNames', 'Star and planet names', 1],
  ['milky', 'Milky Way', 1],
  ['dso', 'Nebulae, clusters and galaxies', 1],
  ['ground', 'The ground', 1],
  ['daylight', 'Daylight and twilight', 1],
  ['moonlight', 'Moonlight hides faint stars', 0],
  ['ecliptic', 'Path of the planets', 0],
  ['altaz', 'Height above the horizon', 0],
  ['radec', 'Celestial grid', 0],
  ['trails', 'Star trails', 0],
];
const layers = {
  ...Object.fromEntries(LAYERS.map((l) => [l[0], !!l[2]])),
  ...mem.get('layers', {}),
  trails: false,
};

const ALIAS = {
  'Ursa Major': 'big dipper plough saptarishi',
  'Ursa Minor': 'little dipper',
  Crux: 'southern cross',
  Polaris: 'pole star north star dhruva',
  'Rigil Kentaurus': 'alpha centauri',
  Pleiades: 'seven sisters krittika subaru matariki',
  Venus: 'morning star evening star',
  Sirius: 'dog star',
  Alnilam: 'orion’s belt orions belt',
  'Centre of the galaxy': 'galactic center sagittarius a black hole',
};
const sky = new Sky(),
  ov = new Overlay($('ov'));
let gl = null;
const s = {
  sky,
  layers,
  view: { az: 180, alt: 26, fov: 86 },
  cam: {},
  hi: new Map(),
  focus: null,
  point: null,
  lineA: 1,
  nameA: 1,
  mag: {},
  red: false,
  dpr: 1,
  cx: 0.5,
  cy: 0.5,
  trail: 0,
  still: still.matches,
  quiet: true,
  darkness: mem.get('dark', 3),
  bodies: Object.fromEntries(
    Object.keys(BODIES).map((k) => [
      k,
      {
        kind: 'body',
        body: k,
        name: k,
        sub: k === 'Sun' ? 'Our star' : k === 'Moon' ? 'Earth’s Moon' : 'Planet',
      },
    ]),
  ),
};
still.onchange = () => {
  s.still = still.matches;
};
let night,
  tour,
  mode = 'intro',
  run = false,
  vt = null,
  tt = null,
  track = false,
  vel = [0, 0],
  named = [],
  cons = [],
  index = [],
  byName = {},
  top = null,
  ready = false;

const find = (n) => (typeof n === 'string' ? byName[n] || s.bodies[n] : n);
let toastT;
const toast = (t) => {
  $('toast').textContent = t;
  $('toast').hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    $('toast').hidden = true;
  }, 5200);
};

// ---------- place and night
function setNight(ref, t) {
  night = sky.night(ref);
  sky.setTime(t ?? night.show);
  magKey = 0;
  if (ready) {
    tour = buildTour({ sky, night, now: Date.now(), find });
    if (t == null) sky.setTime(tour.live ? Date.now() : tour.T0);
  }
  s.shower = shower(night.mid, sky.place.tz)?.s;
  paintNight();
}
function setPlace(p, ref = Date.now(), t) {
  sky.setPlace(p);
  setNight(ref, t);
  mem.set('place', p);
  $('city').value = CITIES.findIndex((c) => c.name === p.name);
  $('lat').value = p.lat;
  $('lon').value = p.lon;
  $('tzNote').textContent =
    `Times are in ${new Intl.DateTimeFormat('en', { timeZone: p.tz, timeZoneName: 'long' }).formatToParts(night.noon).find((x) => x.type === 'timeZoneName').value}.`;
  project();
}
function paintNight() {
  const { tz, name } = sky.place,
    [y, m, d] = ymd(night.noon, tz),
    today = ymd(sky.night(Date.now()).noon, tz).join() === [y, m, d].join();
  $('placeName').textContent = name;
  $('placeDate').textContent =
    (today ? 'Tonight, ' : '') +
    day(night.noon, tz, {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      ...(today ? {} : { year: 'numeric' }),
    });
  $('date').value = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const nb = name.replace(/ /g, '\u00a0');
  $('headline').textContent = today
    ? `The sky over ${nb} tonight`
    : `The sky over ${nb}, ${day(night.noon, tz, { day: 'numeric', month: 'long', year: 'numeric' }).replace(' ', '\u00a0')}`;
  if (tour) {
    $('sum').textContent = summary(tour, sky, night);
    $('len').textContent =
      `${tour.stops.length} stops, about ${tour.minutes} minutes. Pause or wander off whenever you like.`;
  }
  const col = (a) => {
    const k = [
      [-90, 8, 28, 35],
      [-18, 10, 34, 42],
      [-12, 20, 62, 73],
      [-7, 62, 88, 98],
      [-3, 190, 112, 106],
      [0, 236, 160, 134],
      [5, 150, 194, 200],
      [90, 150, 194, 200],
    ];
    let i = 1;
    while (k[i][0] < a) i++;
    const p = k[i - 1],
      q = k[i],
      t = (a - p[0]) / (q[0] - p[0]);
    const c = [1, 2, 3].map((j) => p[j] + (q[j] - p[j]) * t),
      l = (c[0] + c[1] + c[2]) / 3;
    return `rgb(${(s.red ? [l * 1.1, l * 0.16, l * 0.08] : c).map(Math.round)})`;
  };
  $('tint').style.background =
    `linear-gradient(90deg,${night.sun.map((a, i) => `${col(a)} ${((i / 48) * 100).toFixed(1)}%`)})`;
  $('moonbar').replaceChildren();
  for (let i = 0; i <= 48; i++)
    if (night.moon[i]) {
      let j = i;
      while (j < 48 && night.moon[j + 1]) j++;
      const e = el('i');
      e.title = 'Moon above the horizon';
      e.style.left = (i / 48) * 100 + '%';
      e.style.width = ((j - i) / 48) * 100 + '%';
      $('moonbar').append(e);
      i = j;
    }
  hours();
}
function hours() {
  const tz = sky.place.tz,
    W = $('strip').clientWidth || 600,
    span = night.end - night.start,
    step = [1, 2, 3, 4, 6].find((k) => (W / (span / HOUR)) * k > 62) || 6,
    off = offset(night.start, tz),
    out = [];
  for (let t = Math.ceil((night.start + off) / HOUR) * HOUR - off; t < night.end; t += HOUR) {
    const h = Math.round((t + off) / HOUR) % 24,
      x = (t - night.start) / span;
    if (h % step || x < 0.03 || x > 0.97) continue;
    const e = el('span', '', clock(t, tz).replace(/:00/, ''));
    e.style.left = x * 100 + '%';
    out.push(e);
  }
  $('hours').replaceChildren(...out);
}

// ---------- the projector: two star-balls on a cage, tipped to the latitude
function project() {
  const tilt = 90 - Math.abs(sky.place.lat),
    ball = (y, up) => {
      let o = `<circle cx="0" cy="${y}" r="66" fill="url(#b)"/><path d="M${-66} ${y}A66 66 0 0 1 ${10} ${y - 65}" fill="none" stroke="#4f8a8c" stroke-width="1.6" opacity=".8"/>`;
      for (let i = 0; i < 46; i++) {
        const z = 1 - (i + 0.5) / 46,
          r = Math.sqrt(1 - z * z),
          a = i * 2.39996 + (up ? 1 : 0),
          x = Math.cos(a) * r * 62,
          v = Math.sin(a) * r * 62,
          k = Math.max(0.25, z);
        o += `<ellipse cx="${x.toFixed(1)}" cy="${(y + v).toFixed(1)}" rx="${(3.6 * k + 0.8).toFixed(1)}" ry="${(3.6 * k + 0.8).toFixed(1)}" fill="${i % 5 === (up ? 1 : 3) ? '#fdf3cf' : '#2c5b61'}"/>`;
      }
      return o;
    };
  let cage = '';
  for (const y of [-78, -40, -14, 14, 40, 78])
    cage += `<rect x="-34" y="${y - 3}" width="68" height="6" rx="2" fill="#173e45"/>`;
  for (const x of [-31, -10, 10, 31])
    cage += `<path d="M${x} -84V84" stroke="#1b464e" stroke-width="4"/>`;
  for (const y of [-78, -40, 40])
    cage += `<path d="M-31 ${y}L31 ${y + 38}M31 ${y}L-31 ${y + 38}" stroke="#143a41" stroke-width="2.6"/>`;
  for (const [x, y] of [
    [-14, -58],
    [15, -26],
    [-12, 0],
    [14, 26],
    [-15, 58],
  ])
    cage += `<circle cx="${x}" cy="${y}" r="8" fill="#0b242a" stroke="#38737a" stroke-width="1.6"/><circle cx="${x + 2}" cy="${y - 1}" r="2.6" fill="#ffd9c2"/>`;
  $('projector').innerHTML =
    `<defs><radialGradient id="b" cx=".32" cy=".26" r=".9"><stop offset="0" stop-color="#2d5f66"/><stop offset=".5" stop-color="#133840"/><stop offset="1" stop-color="#071a20"/></radialGradient><linearGradient id="l" x2="1"><stop offset="0" stop-color="#2a5a61"/><stop offset=".4" stop-color="#10323a"/><stop offset="1" stop-color="#07191f"/></linearGradient></defs>
  <ellipse cx="210" cy="552" rx="180" ry="20" fill="#03090b" opacity=".75"/>
  <path d="M176 250L84 548h24L210 300l102 248h24L244 250z" fill="url(#l)"/><path d="M122 430h176v9H122zM102 494h216v10H102z" fill="#12363d"/><path d="M196 300h28v250h-28z" fill="#0c2930"/>
  <g transform="translate(210 226) rotate(${tilt * 0.72})">${cage}<rect x="-24" y="-98" width="48" height="16" rx="4" fill="#1f4e55"/><rect x="-24" y="82" width="48" height="16" rx="4" fill="#1f4e55"/>${ball(-152, true)}${ball(152, false)}</g>
  <circle cx="210" cy="226" r="25" fill="#17424a" stroke="#4f8a8c" stroke-width="1.6"/><circle cx="210" cy="226" r="8" fill="#ff7a70"/>`;
}

// ---------- moving the view and the clock
const wrap = (a) => ((a % 360) + 360) % 360,
  ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
function fly(to, secs) {
  const v = s.view,
    d = ((to.az - v.az + 540) % 360) - 180,
    fov = to.fov ?? v.fov,
    dist = Math.hypot(d * Math.cos(((to.alt + v.alt) / 2) * D), to.alt - v.alt);
  vel = [0, 0];
  if (s.still) {
    Object.assign(v, { az: wrap(to.az), alt: to.alt, fov });
    vt = null;
    return 0;
  }
  secs ??= clamp(1 + dist / 45 + Math.abs(Math.log2(fov / v.fov)) * 0.35, 1.1, 4);
  vt = {
    a: { ...v },
    d,
    alt: to.alt,
    fov,
    t: 0,
    T: secs,
    bump: Math.min(36, dist * 0.3) * (Math.min(fov, v.fov) < 20 ? 1.6 : 1),
  };
  return secs;
}
function runTo(ms, secs) {
  if (s.still || secs <= 0) {
    sky.setTime(ms);
    tt = null;
    return;
  }
  tt = { a: sky.t, b: ms, t: 0, T: secs };
}
const portrait = () => s.w < s.h * 0.8;
function aim(o, ms, fov = Math.min(s.view.fov, 60)) {
  const p = sky.at(o, ms);
  return { az: p.az, alt: clamp(p.alt, -4, 89), fov };
}

// ---------- names, search and the information card
function select(o, go = true, ms) {
  s.focus = o;
  s.hi = new Map(o?.kind === 'con' ? [[o.id, 0]] : []);
  track = false;
  if (!o) {
    $('card').hidden = true;
    body.classList.remove('carded');
    measure();
    return;
  }
  if (ms) runTo(ms, s.still ? 0 : clamp((Math.abs(ms - sky.t) / HOUR) * 0.5, 0.8, 4));
  if (go) {
    const p = sky.at(o, ms);
    if (p.alt > -3 || !layers.ground) {
      fly(aim(o, ms, o.kind === 'con' ? Math.max(48, Math.min(s.view.fov, 64)) : undefined));
      track = !!o.body;
    }
  }
  card(ms);
}
const seeing = (m) =>
  m < 1.8
    ? 'Easy, even from a city'
    : m < 3.8
      ? 'Fine from a suburb'
      : m < 5.8
        ? 'Needs a dark sky'
        : m < 9
          ? 'Needs binoculars'
          : 'Needs a telescope';
const nowText = (p) =>
  p.alt < 0
    ? 'Below the horizon'
    : p.alt > 74
      ? 'Almost overhead'
      : `${dir(p.az).replace(/^./, (x) => x.toUpperCase())}, ${Math.round(p.alt)}° up${p.alt >= 7 ? ` (${fists(p.alt)})` : ''}`;
function card(ms) {
  const o = s.focus;
  if (!o) return;
  const c = $('card'),
    tz = sky.place.tz,
    p = sky.at(o, ms),
    rows = [];
  let sub = o.sub,
    note = o.note || NOTES[o.name] || '',
    title = o.name;
  rows.push(['Now', nowText(p)]);
  if (o.body) {
    const b = sky.b[o.body],
      i = sky.light(o.body);
    if (o.body !== 'Sun') sub = `${o.sub}, in ${sky.con(b.v).name}`;
    if (o.body === 'Moon') {
      const f = phase(sky.t);
      rows.push(
        [
          'Phase',
          `${f.name.replace(/^./, (x) => x.toUpperCase())}, ${Math.round(i.phase_fraction * 100)}% lit`,
        ],
        [
          'Distance',
          `${Math.round(b.km / 1000).toLocaleString()},000 km`.replace(/(\d),000 km/, '$1,000 km'),
        ],
      );
    } else {
      rows.push([
        'Distance',
        `${Math.round(b.km / 1e6).toLocaleString()} million km (${b.au * 8.3167 < 90 ? Math.round(b.au * 8.3167) + ' light minutes' : ((b.au * 8.3167) / 60).toFixed(1) + ' light hours'})`,
      ]);
      if (o.body !== 'Sun')
        rows.push([
          'Seeing it',
          `${seeing(i.mag)} (magnitude ${i.mag.toFixed(1).replace('-', '−')})`,
        ]);
      if (o.body === 'Venus' || o.body === 'Mercury')
        rows.push(['Lit', `${Math.round(i.phase_fraction * 100)}% of the face`]);
      if (i.ring_tilt != null)
        rows.push(['Rings', `Tipped ${Math.abs(i.ring_tilt).toFixed(0)}° to us`]);
    }
  } else if (o.kind === 'star') {
    rows.push(['Seeing it', `${seeing(o.m)} (magnitude ${o.m.toFixed(1).replace('-', '−')})`]);
    if (o.ly)
      rows.push([
        'Distance',
        `${o.ly < 100 ? o.ly : 'about ' + Math.round(o.ly / 10) * 10} light-years`,
      ]);
    if (!note && o.ly && o.ly < 2500 && o.ly > 12)
      note = `The light reaching you now left around ${Math.round(new Date(sky.t).getFullYear() - o.ly) > 0 ? 'the year ' + Math.round(new Date(sky.t).getFullYear() - o.ly) : Math.round(o.ly - new Date(sky.t).getFullYear()) + ' BC'}.`;
  } else if (o.kind === 'dso') {
    rows.push(['Distance', o.far]);
    if (o.mag != null) rows.push(['Seeing it', seeing(o.mag + 0.6)]);
  } else if (o.kind === 'shower') {
    const pk = shower(night.mid, tz);
    rows.push(
      [
        'Peak',
        day(Date.UTC(2027, o.m - 1, o.dd, 12), 'UTC', { day: 'numeric', month: 'long' }) +
          ' each year',
      ],
      ['At its best', `${o.zhr} an hour in a perfect sky`],
      ['Comes from', o.from.replace(/^./, (x) => x.toUpperCase())],
    );
    note =
      pk?.s === o
        ? `Active tonight. At this hour, expect about ${Math.max(1, Math.round(rate(o, sky, sky.t)))} an hour from a dark place.`
        : 'Not active on this date.';
  } else if (o.kind === 'con') {
    const b = named.find((n) => n.c === o.id);
    if (b) rows.push(['Brightest star', b.n || b.name]);
    const inside = Object.values(s.bodies)
      .filter((q) => q.body !== 'Sun' && sky.con(sky.vec(q)).symbol === o.id)
      .map((q) => q.name);
    if (inside.length) rows.push(['In it tonight', inside.join(', ')]);
  }
  const kids = [el('h2', '', title), el('button', 'x', '×'), el('p', 'sub', sub)];
  kids[1].setAttribute('aria-label', 'Close');
  kids[1].onclick = () => select(null);
  if (note) kids.push(el('p', 'note', note));
  const scope = o.body && o.body !== 'Sun';
  c.className = scope ? 'hasfig' : '';
  let cv;
  if (scope) {
    cv = el('canvas');
    cv.width = cv.height = 400;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', `${o.name} as seen in a telescope`);
    kids.push(cv);
  }
  const dl = el('dl');
  for (const [k, v] of rows) dl.append(el('dt', '', k), el('dd', '', v));
  kids.push(dl);
  const ev = sky.events(o.kind === 'con' ? { ra: o.ra, d: o.d } : o, night.noon),
    box = el('div', 'ev');
  if (ev.never) kids.push(el('p', 'note', `It never rises over ${sky.place.name}.`));
  else {
    if (ev.always) kids.push(el('p', 'note', `It never sets over ${sky.place.name}.`));
    for (const [k, t] of [
      ['Rises', ev.rise],
      ['Highest', ev.top],
      ['Sets', ev.set],
    ])
      if (t) {
        const b = el('button');
        b.append(el('span', '', k), clock(t, tz));
        b.title = `Go to ${clock(t, tz)}`;
        b.onclick = () => {
          stopRun();
          select(o, true, t + (k === 'Rises' ? 12 : k === 'Sets' ? -12 : 0) * MIN);
        };
        box.append(b);
      }
    kids.push(box);
  }
  const act = el('div', 'act'),
    b1 = el('button', '', 'Centre it');
  b1.onclick = () =>
    sky.at(o).alt < -3 && layers.ground
      ? toast(`${o.name} is below the horizon. Pick one of the times above to see it.`)
      : (fly(aim(o)), (track = !!o.body));
  act.append(b1);
  if (
    (o.body && !['Sun', 'Moon'].includes(o.body)) ||
    (o.kind === 'dso' && o.size) ||
    o.body === 'Moon'
  ) {
    const b2 = el('button', '', 'Zoom right in');
    b2.onclick = () => {
      if (sky.at(o).alt < 0 && layers.ground)
        return toast(`${o.name} is below the horizon right now.`);
      fly(aim(o, null, zoomFor(o)));
      track = true;
    };
    act.append(b2);
  }
  kids.push(act);
  c.replaceChildren(...kids);
  c.hidden = false;
  body.classList.add('carded');
  c.scrollTop = 0;
  if (cv) scope_(cv, o.body);
  measure();
}
const zoomFor = (o) =>
  o.kind === 'dso'
    ? clamp((o.size / 60) * 3.2, 1, 40)
    : o.body === 'Moon'
      ? 1.3
      : clamp(
          (BODIES[o.body].km / sky.b[o.body].km / D) *
            (o.body === 'Saturn' ? 11 : o.body === 'Jupiter' ? 16 : 7),
          0.02,
          2,
        );
function scope_(cv, k) {
  // a round telescope view
  const g = cv.getContext('2d'),
    n = cv.width,
    h = n / 2;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, n, n);
  g.save();
  g.beginPath();
  g.arc(h, h, h - 2, 0, 7);
  g.fillStyle = s.red ? '#0a0100' : '#02090b';
  g.fill();
  g.clip();
  const put = (R) => {
    const c = globe(sky, k, k === 'Moon' ? 420 : k === 'Saturn' ? 380 : 200, 1, s.red),
      w = R / c.r;
    g.drawImage(c, h - w, h - w, w * 2, w * 2);
  };
  if (k === 'Jupiter') {
    const m = jupiterMoons(sky, sky.t).filter((x) => !x.hidden),
      far = Math.max(12, ...m.map((x) => Math.hypot(x.x, x.y))) + 3,
      u = h / far;
    put(u * 1.05);
    g.fillStyle = s.red ? '#ff6a50' : '#fff6e6';
    g.textAlign = 'center';
    g.font = `${n / 15}px Jost,sans-serif`;
    let i = 0;
    for (const x of m.sort((a, b) => a.x - b.x)) {
      const X = h + x.x * u,
        Y = h - x.y * u;
      g.beginPath();
      g.arc(X, Y, n / 110, 0, 7);
      g.fill();
      if (n > 300) {
        g.globalAlpha = 0.8;
        g.fillText(x.name, clamp(X, n * 0.17, n * 0.83), Y + (i++ % 2 ? n * 0.12 : -n * 0.07));
        g.globalAlpha = 1;
      }
    }
  } else
    put(
      h *
        (k === 'Moon'
          ? 0.9
          : k === 'Saturn'
            ? 0.37
            : k === 'Venus'
              ? 0.5
              : k === 'Mars'
                ? 0.42
                : 0.3),
    );
  g.restore();
  g.strokeStyle = s.red ? '#7a1e10' : '#3b6e74';
  g.lineWidth = n / 110;
  g.beginPath();
  g.arc(h, h, h - n / 100, 0, 7);
  g.stroke();
}
let hits = [],
  hit = 0;
const plain = (t) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
function search() {
  const q = plain($('q').value.trim());
  hits = !q
    ? []
    : index
        .map((e) => ({
          e,
          r: e.k.startsWith(q) ? 0 : e.k.includes(' ' + q) ? 1 : e.k.includes(q) ? 2 : 9,
        }))
        .filter((x) => x.r < 9)
        .sort((a, b) => a.r - b.r || a.e.w - b.e.w)
        .slice(0, 7)
        .map((x) => x.e);
  hit = 0;
  showHits(q);
}
function showHits(q) {
  const u = $('hits');
  u.replaceChildren(
    ...hits.map((h, i) => {
      const l = el('li', '', h.n);
      l.setAttribute('role', 'option');
      l.setAttribute('aria-selected', i === hit);
      l.append(el('span', '', h.s));
      l.onpointerdown = (e) => {
        e.preventDefault();
        choose(h);
      };
      return l;
    }),
  );
  if (q && !hits.length) u.append(el('li', '', 'Nothing by that name. Try Vega, Saturn or Leo.'));
  u.hidden = !q;
  $('q').setAttribute('aria-expanded', !!q);
}
function choose(h) {
  $('q').value = '';
  $('hits').hidden = true;
  $('q').blur();
  if (tp) endTour(false);
  select(h.o);
  if (sky.at(h.o).alt < 0 && layers.ground)
    toast(
      sky.events(h.o.body ? h.o : { ra: h.o.ra, d: h.o.d }, night.noon).never
        ? `${h.o.name} never rises over ${sky.place.name}.`
        : `${h.o.name} is below the horizon right now. Pick a time on its card to see it.`,
    );
}
$('q').oninput = search;
$('q').onblur = () => {
  $('hits').hidden = true;
};
$('q').onkeydown = (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    hit = clamp(hit + (e.key === 'ArrowDown' ? 1 : -1), 0, hits.length - 1);
    showHits(1);
  } else if (e.key === 'Enter' && hits[hit]) choose(hits[hit]);
  else if (e.key === 'Escape') {
    $('q').value = '';
    $('q').blur();
  }
};

// ---------- the tour
let tp = null,
  voice = false;
const synth = window.speechSynthesis;
if (!synth) $('tVoice').hidden = true;
function startTour(i = 0) {
  closePops();
  select(null);
  stopRun();
  tour = buildTour({ sky, night, now: Date.now(), find });
  setMode('tour');
  tp = { i: -1, j: -1, el: 0, paused: false, day: layers.daylight };
  if (night.bright) layers.daylight = false;
  $('tBar').replaceChildren(
    ...tour.stops.map((x, n) => {
      const b = el('button'),
        k = el('i');
      k.append(el('b'));
      b.append(k);
      b.setAttribute('aria-label', x.title);
      b.title = x.title;
      b.onclick = () => stop(n);
      return b;
    }),
  );
  $('marks').replaceChildren(
    ...tour.stops.map((x) => {
      const e = el('i');
      e.style.left = clamp((x.t - night.start) / (night.end - night.start), 0, 1) * 100 + '%';
      return e;
    }),
  );
  if (i === 0) sky.setTime(tour.stops[0].t);
  stop(i);
}
function stop(i) {
  const x = tour.stops[i];
  if (!x) return endTour();
  const from = tp.i;
  Object.assign(tp, { i, j: -1, el: 0, paused: false });
  synth?.cancel();
  s.point = null;
  s.trail = 0;
  s.trail0 = null;
  s.showerFast = !!x.shower;
  if (x.shower) s.shower = x.shower;
  s.hi = new Map(x.c.map((c) => [c, s.still ? 1 : 0]));
  const f = { ...x.view, fov: portrait() ? Math.min(x.view.fov, 62) : x.view.fov },
    dh = Math.abs(x.t - sky.t) / HOUR,
    a = fly(f, i || from >= 0 ? undefined : 2.4),
    b = dh < 0.02 ? 0 : clamp(1.6 + dh * 0.55, 1.8, 6);
  runTo(x.t, b);
  tp.lead = Math.max(a, b) * 0.82 + 0.3;
  $('tTitle').textContent = x.title;
  $('tText').replaceChildren(
    ...x.s.flatMap((q, n) => {
      const e = el('span', '', q[0]);
      e.onclick = () => say(n);
      return [e, ' '];
    }),
  );
  $('tText').firstElementChild.classList.add('on');
  $('tNext').textContent = x.last ? 'Look around' : 'Next';
  $('tPrev').disabled = !i;
  $('tFig').hidden = !x.body;
  if (x.body) {
    const keep = sky.t;
    sky.setTime(x.t);
    scope_($('tScope'), x.body);
    sky.setTime(keep);
  }
  [...$('tBar').children].forEach((b, n) => {
    b.querySelector('b').style.width = n < i ? '100%' : 0;
    b.setAttribute('aria-current', n === i ? 'step' : 'false');
  });
  [...$('marks').children].forEach((m, n) => m.classList.toggle('on', n === i));
  playLabel();
  measure();
}
function say(j) {
  const x = tour.stops[tp.i],
    q = x.s[j];
  if (!q) return;
  if (tp.paused) {
    tp.paused = false;
    playLabel();
  }
  tp.j = j;
  tp.el = 0;
  [...$('tText').querySelectorAll('span')].forEach((e, n) => e.classList.toggle('on', n === j));
  s.point = q[1] ? find(q[1]) : null;
  const k = q[2];
  tp.need = 1.5 + q[0].split(' ').length * 0.33;
  if (k?.to) {
    if (x.trails) {
      s.trail0 = k.from ??= sky.t;
    }
    if (x.trails && Math.abs(sky.t - k.to) < MIN) sky.setTime(k.from);
    runTo(k.to, k.secs);
    tp.need = Math.max(tp.need, k.secs + 1.8);
  }
  if (k?.look) fly({ ...k.look, fov: portrait() ? 62 : k.look.fov }, 4);
  synth?.cancel();
  tp.talk = false;
  if (voice && synth) {
    const u = new SpeechSynthesisUtterance(q[0]);
    u.lang = 'en';
    u.rate = 0.96;
    tp.talk = u;
    u.onend = u.onerror = () => {
      if (tp?.talk === u) tp.talk = false;
    };
    synth.speak(u);
  }
}
function tickTour(dt) {
  if (!tp || tp.paused) return;
  tp.el += dt;
  const x = tour.stops[tp.i],
    n = x.s.length,
    now = tp.j < 0 ? tp.el > tp.lead : tp.el > tp.need && (!tp.talk || tp.el > tp.need * 2.5);
  const f = tp.j < 0 ? 0 : (tp.j + Math.min(1, tp.el / tp.need)) / n;
  $('tBar').children[tp.i].querySelector('b').style.width = f * 100 + '%';
  if (!now) return;
  if (tp.j < n - 1) say(tp.j + 1);
  else if (x.last) {
    tp.paused = true;
    playLabel();
  } else stop(tp.i + 1);
}
function pause(on = !tp.paused) {
  if (!tp || tp.paused === on) return;
  const x = tour.stops[tp.i];
  if (!on && x.last && tp.j === x.s.length - 1) return stop(0);
  tp.paused = on;
  if (on) {
    synth?.pause();
    vt = null;
    if (tt) {
      tp.tt = tt;
      tt = null;
    }
  } else {
    synth?.resume();
    if (tp.moved) {
      const p = x.a ? sky.at(x.a) : null;
      fly({
        az: p ? p.az : x.view.az,
        alt: x.view.alt,
        fov: portrait() ? Math.min(62, x.view.fov) : x.view.fov,
      });
    }
    if (tp.tt) {
      tt = tp.tt;
      tp.tt = null;
    }
    tp.moved = false;
  }
  playLabel();
}
const playLabel = () => {
  const x = tour.stops[tp.i];
  $('tPlay').textContent = !tp.paused
    ? 'Pause'
    : x.last && tp.j === x.s.length - 1
      ? 'Play again'
      : 'Resume';
};
function endTour(back = true) {
  synth?.cancel();
  if (!tp) return;
  layers.daylight = tp.day;
  tp = null;
  s.point = null;
  s.hi = new Map();
  s.trail0 = null;
  s.trail = 0;
  s.showerFast = false;
  tt = null;
  $('marks').replaceChildren();
  setMode('free');
  if (back) {
    const t = tour.T0;
    runTo(t, s.still ? 0 : 2.5);
    fly({ az: s.view.az, alt: 34, fov: portrait() ? 64 : 80 });
  }
}
$('tPrev').onclick = () => stop(tp.i - 1);
$('tNext').onclick = () => (tour.stops[tp.i].last ? endTour() : stop(tp.i + 1));
$('tPlay').onclick = () => pause();
$('tEnd').onclick = () => endTour();
$('tVoice').onclick = () => {
  voice = !voice;
  $('tVoice').setAttribute('aria-pressed', voice);
  if (voice && tp?.j >= 0) say(tp.j);
  else {
    synth.cancel();
    if (tp) tp.talk = false;
  }
};

function setMode(m) {
  mode = m;
  body.classList.toggle('intro', m === 'intro');
  body.classList.toggle('touring', m === 'tour');
  $('tour').hidden = m !== 'tour';
  s.quiet = m === 'intro';
  s.touring = m === 'tour';
  if (m !== 'intro') hours();
  measure();
}
$('start').onclick = () => startTour();
$('roam').onclick = () => {
  setMode('free');
  fly({ az: s.view.az, alt: 32, fov: portrait() ? 64 : 80 });
};
$('tourBtn').onclick = () => (tp ? endTour() : startTour());

// ---------- panels
const pops = [
  ['placeBtn', 'placePop'],
  ['viewBtn', 'viewPop'],
];
const closePops = () =>
  pops.forEach(([b, p]) => {
    $(p).hidden = true;
    $(b).setAttribute('aria-expanded', false);
  });
for (const [b, p] of pops)
  $(b).onclick = () => {
    const o = $(p).hidden;
    closePops();
    $(p).hidden = !o;
    $(b).setAttribute('aria-expanded', o);
  };
$('city').append(
  ...Object.entries(CITIES.reduce((o, c, i) => ((o[c.country] ||= []).push([c.name, i]), o), {}))
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, v]) => {
      const g = document.createElement('optgroup');
      g.label = k;
      g.append(...v.map(([n, i]) => new Option(n, i)));
      return g;
    }),
  new Option('Somewhere else', -1),
);
$('city').onchange = (e) => {
  const c = CITIES[e.target.value];
  if (c) {
    $('lat').value = c.lat;
    $('lon').value = c.lon;
  }
};
$('lat').oninput = $('lon').oninput = () => {
  $('city').value = -1;
};
function chosen() {
  const c = CITIES[$('city').value];
  if (c) return c;
  const lat = parseFloat($('lat').value),
    lon = parseFloat($('lon').value);
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) {
    toast('Latitude runs from −90 to 90 and longitude from −180 to 180.');
    return null;
  }
  const near = [...CITIES].sort((a, b) => far(a) - far(b))[0];
  function far(q) {
    return Math.hypot(q.lat - lat, (((q.lon - lon + 540) % 360) - 180) * Math.cos(lat * D));
  }
  return {
    name: `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(1)}° ${lon < 0 ? 'W' : 'E'}`,
    lat: clamp(lat, -89.9, 89.9),
    lon,
    tz: near.tz,
  };
}
function move(ref, t) {
  const p = chosen();
  if (!p) return;
  if (tp) endTour(false);
  select(null);
  stopRun();
  tt = null;
  setPlace(p, ref(p), t);
  closePops();
  if (mode === 'intro') openView();
}
$('setPlace').onclick = () => {
  const [y, m, d] = $('date').value.split('-').map(Number);
  if (!y) return toast('Pick a date first.');
  move((p) => zoned(y, m, d, 16, p.tz));
};
$('nowBtn').onclick = () => {
  move(() => Date.now(), Date.now());
  if (sky.sunAlt > -4 && mode !== 'intro')
    toast(
      `It is daytime in ${sky.place.name}. Switch off daylight under View to see the stars behind it.`,
    );
};
$('layers').append(
  ...LAYERS.map(([k, t]) => {
    const l = el('label'),
      i = el('input');
    i.type = 'checkbox';
    i.id = 'l-' + k;
    i.checked = layers[k];
    i.onchange = () => {
      layers[k] = i.checked;
      if (k === 'trails') {
        s.trail0 = i.checked ? sky.t : null;
        s.trail = 0;
        if (i.checked && !run) toast('Now press play below and watch the trails grow.');
      }
      mem.set('layers', layers);
    };
    l.append(i, t);
    return l;
  }),
);
$('dark').value = s.darkness;
$('dark').onchange = (e) => {
  s.darkness = +e.target.value;
  mem.set('dark', s.darkness);
};
const setRed = (r) => {
  s.red = r;
  body.classList.toggle('red', r);
  $('redBtn').setAttribute('aria-pressed', r);
  paintNight();
  if (s.focus) card();
  if (tp && tour.stops[tp.i].body) scope_($('tScope'), tour.stops[tp.i].body);
};
$('redBtn').onclick = () => setRed(!s.red);
$('face').onclick = (e) => {
  const a = e.target.dataset.az;
  if (!a) return;
  track = false;
  a === 'dome'
    ? fly({ az: s.view.az, alt: 89.5, fov: 196 })
    : fly({ az: +a, alt: 32, fov: portrait() ? 64 : 80 });
};
$('zin').onclick = () => zoom(0.6);
$('zout').onclick = () => zoom(1.6);
const zoom = (k) => {
  const f = clamp(s.view.fov * k, 0.02, 200);
  fly({ az: s.view.az, alt: s.view.alt, fov: f }, 0.5);
};

// ---------- the clock strip
const stopRun = () => {
  run = false;
  $('run').setAttribute('aria-pressed', false);
};
$('run').onclick = () => {
  if (tp) return pause();
  run = !run;
  tt = null;
  if (run && sky.t > night.end - 5 * MIN) sky.setTime(night.start);
  $('run').setAttribute('aria-pressed', run);
  $('run').setAttribute('aria-label', run ? 'Stop the night' : 'Let the night run');
};
$('scrub').oninput = (e) => {
  if (tp) {
    pause(true);
    tp.tt = null;
  }
  stopRun();
  tt = null;
  sky.setTime(night.start + ((night.end - night.start) * e.target.value) / 1000);
};

// ---------- looking around
const cv = $('ov'),
  ptr = new Map();
let moved = 0,
  pinch = 0;
const perPx = () => (2 * s.cam.T) / s.cam.H / D;
function pan(dx, dy) {
  const v = s.view,
    k = perPx();
  v.az = wrap(v.az - (dx * k) / Math.max(0.18, Math.cos(v.alt * D)));
  v.alt = clamp(v.alt + dy * k, -30, 89.9);
}
const grab = () => {
  vt = null;
  track = false;
  if (tp) {
    if (!tp.paused) pause(true);
    tp.moved = true;
  }
};
cv.onpointerdown = (e) => {
  cv.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  moved = 0;
  vel = [0, 0];
  pinch = 0;
  closePops();
};
cv.onpointermove = (e) => {
  const p = ptr.get(e.pointerId);
  if (!p) {
    if (e.pointerType === 'mouse' && ready && mode !== 'intro')
      cv.style.cursor = ov.pick(e.clientX, e.clientY, 14) ? 'pointer' : '';
    return;
  }
  const dx = e.clientX - p[0],
    dy = e.clientY - p[1];
  moved += Math.abs(dx) + Math.abs(dy);
  p[0] = e.clientX;
  p[1] = e.clientY;
  if (moved < 5 || mode === 'intro') return;
  cv.classList.add('drag');
  cv.style.cursor = '';
  if (ptr.size === 1) {
    grab();
    pan(dx, dy);
    vel = [dx * 0.5 + vel[0] * 0.5, dy * 0.5 + vel[1] * 0.5];
    vel.t = performance.now();
  } else {
    const [a, b] = [...ptr.values()],
      d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) {
      grab();
      s.view.fov = clamp((s.view.fov * pinch) / d, 0.02, 200);
    }
    pinch = d;
    pan(dx / 2, dy / 2);
  }
};
cv.onpointerup = cv.onpointercancel = (e) => {
  if (!ptr.delete(e.pointerId)) return;
  cv.classList.remove('drag');
  pinch = 0;
  if (performance.now() - (vel.t || 0) > 60 || s.still) vel = [0, 0];
  if (moved < 6 && e.type === 'pointerup' && mode !== 'intro' && ready)
    click(e.clientX, e.clientY, e.pointerType === 'mouse' ? 18 : 30);
};
function click(x, y, r) {
  const o = ov.pick(x, y, r);
  if (tp) {
    if (!o) return;
    endTour(false);
  }
  if (o) return select(o, false);
  if (s.focus) return select(null);
  const c = s.cam,
    q = [((x - c.cx) / c.H) * c.T, ((c.cy - y) / c.H) * c.T],
    R = q[0] ** 2 + q[1] ** 2,
    k = [(2 * q[0]) / (1 + R), (2 * q[1]) / (1 + R), (1 - R) / (1 + R)],
    h = [0, 1, 2].map((i) => c.r[i] * k[0] + c.u[i] * k[1] + c.f[i] * k[2]);
  if (!ov.shown(h)) return;
  const M = sky.M,
    e = [0, 1, 2].map((i) => M[0][i] * h[0] + M[1][i] * h[1] + M[2][i] * h[2]),
    id = sky.con(e).symbol,
    n = cons.find((z) => z.id === id);
  if (n) select(n, false);
}
cv.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (mode === 'intro') return;
    const v = s.view,
      t = track;
    grab();
    track = t;
    const k = Math.exp(clamp(e.deltaY, -120, 120) * 0.0022),
      f0 = v.fov;
    v.fov = clamp(v.fov * k, 0.02, 200);
    if (!t && v.alt < 78) {
      const m = 1 - v.fov / f0,
        a = (perPx() * f0) / v.fov;
      v.az = wrap(v.az + ((e.clientX - s.cam.cx) * a * m) / Math.max(0.2, Math.cos(v.alt * D)));
      v.alt = clamp(v.alt - (e.clientY - s.cam.cy) * a * m, -30, 89.9);
    }
  },
  { passive: false },
);
addEventListener('keydown', (e) => {
  if (
    /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) &&
    e.target.type !== 'range' &&
    e.target.type !== 'checkbox'
  )
    return;
  if (e.key === 'Escape') {
    closePops();
    if (s.focus) select(null);
    return;
  }
  if (mode === 'intro' || e.target.type === 'range' || e.metaKey || e.ctrlKey) return;
  const k = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[
    e.key
  ];
  if (k) {
    e.preventDefault();
    grab();
    pan(...k);
  } else if (e.key === '+' || e.key === '=') zoom(0.6);
  else if (e.key === '-') zoom(1.6);
  else if (e.key === ' ' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SUMMARY') {
    e.preventDefault();
    $('run').click();
  }
});

// ---------- drawing
let want = { x: 0.5, y: 0.5 },
  magKey = 0;
function measure() {
  // keep the subject clear of the panels
  s.w = innerWidth;
  s.h = innerHeight;
  s.dpr = Math.min(devicePixelRatio || 1, 2);
  for (const c of [$('gl'), cv]) {
    const W = Math.round(s.w * s.dpr),
      H = Math.round(s.h * s.dpr);
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
  }
  s.block = ['intro', 'tour', 'card', 'bar', 'dock']
    .map((i) => [i, $(i)])
    .filter(([i, e]) => (!e.hidden && (i === 'intro') === (mode === 'intro')) || i === 'bar')
    .flatMap(([i, e]) =>
      i === 'bar'
        ? [...e.children].filter((c) => !(mode === 'intro' && c.classList.contains('free')))
        : [e],
    )
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width)
    .map((r) => [r.left - 6, r.top - 6, r.right + 6, r.bottom + 6]);
  if (mode === 'tour') {
    const r = $('tour').getBoundingClientRect();
    if (s.w > 1000 || r.width < s.w * 0.62) {
      want = {
        x: s.w > 1000 ? 0.5 + Math.min(0.16, 200 / s.w) : (r.right + s.w) / 2 / s.w,
        y: 0.45,
      };
      s.bottom = $('dock').getBoundingClientRect().top;
    } else {
      const t = s.w < 621 ? 66 : 76;
      want = { x: 0.5, y: (t + r.top) / 2 / s.h };
      s.bottom = r.top;
    }
  } else {
    want = {
      x: 0.5,
      y:
        mode === 'intro'
          ? 0.52
          : s.w < 861 && !$('card').hidden
            ? (90 + $('card').getBoundingClientRect().top) / 2 / s.h
            : 0.48,
    };
    s.bottom = s.h - 90;
  }
}
addEventListener('resize', () => {
  measure();
  if (night) hours();
});
const lerpT = (t, x) => {
  let i = 1;
  while (i < t.length - 1 && t[i][0] < x) i++;
  const [a, p] = t[i - 1],
    [b, q] = t[i];
  return p + (q - p) * clamp((x - a) / (b - a), 0, 1);
};
const TW = [
  [-18, 8],
  [-15, 6.2],
  [-12, 5],
  [-9, 3.4],
  [-6, 1.2],
  [-3, -1.5],
  [0, -4],
  [8, -7],
];
let last = 0,
  uiT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  if (!night) return;
  const v = s.view;
  // clock
  let t = sky.t;
  if (tt) {
    tt.t += dt;
    const f = Math.min(1, tt.t / tt.T),
      e =
        tt.T > 7
          ? f < 0.12
            ? (f * f) / 0.24
            : f > 0.88
              ? 1 - 0.06 - (1 - f) ** 2 / 0.24 + 0.06
              : f - 0.06 + 0
          : ease(f);
    t = tt.a + (tt.b - tt.a) * (tt.T > 7 ? smooth(f) : e);
    if (f >= 1) {
      t = tt.b;
      tt = null;
    }
  } else if (run) {
    t += dt * 1000 * 900;
    if (t > night.end) {
      t = night.end;
      $('run').click();
    }
  } else if (!tp?.paused) t += dt * 1000;
  sky.setTime(t);
  // camera
  if (vt) {
    vt.t += dt;
    const f = Math.min(1, vt.t / vt.T),
      e = ease(f),
      a = vt.a;
    v.az = wrap(a.az + vt.d * e);
    v.alt = a.alt + (vt.alt - a.alt) * e;
    v.fov = Math.min(
      200,
      Math.exp(Math.log(a.fov) + (Math.log(vt.fov) - Math.log(a.fov)) * e) +
        vt.bump * Math.sin(Math.PI * e),
    );
    if (f >= 1) vt = null;
  } else if (track && s.focus && !ptr.size) {
    const p = sky.at(s.focus);
    if (p.alt > -2 || !layers.ground) {
      v.az = p.az;
      v.alt = clamp(p.alt, -30, 89.9);
    }
  } else if (!ptr.size && (Math.abs(vel[0]) > 0.05 || Math.abs(vel[1]) > 0.05)) {
    pan(vel[0] * dt * 60, vel[1] * dt * 60);
    const k = Math.exp(-dt * 4.5);
    vel = [vel[0] * k, vel[1] * k];
  } else if (mode === 'intro' && !s.still) v.az = wrap(v.az + dt * 0.25);
  tickTour(dt);
  for (const [k, f] of s.hi) if (f < 1) s.hi.set(k, Math.min(1, f + dt / (s.still ? 0.01 : 1.7)));
  const q = s.still ? 1 : 1 - Math.exp(-dt * 3);
  s.cx += (want.x - s.cx) * q;
  s.cy += (want.y - s.cy) * q;
  const A_ = v.az * D,
    B = v.alt * D,
    ca = Math.cos(A_),
    sa = Math.sin(A_),
    cb = Math.cos(B),
    sb = Math.sin(B),
    f = [cb * ca, -cb * sa, sb],
    r = [-sa, -ca, 0],
    u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]],
    c = (s.cam = {
      f,
      r,
      u,
      T: Math.tan((v.fov * D) / 4),
      H: Math.min(s.w, s.h) / 2,
      cx: s.w * s.cx,
      cy: s.h * s.cy,
    });
  // how much can be seen
  s.sunAlt = layers.daylight ? sky.sunAlt : Math.min(sky.sunAlt, -25);
  if (Math.abs(sky.t - magKey) > 3 * HOUR) {
    magKey = sky.t;
    for (const k in BODIES) s.mag[k] = sky.light(k).mag;
    s.lit = sky.light('Moon').phase_fraction;
  }
  const moon = s.lit * clamp((sky.moonAlt + 2) / 14, 0, 1),
    base = [3.5, 4.7, 5.8, 7][s.darkness];
  s.lim =
    Math.min(base, lerpT(TW, s.sunAlt)) -
    (layers.moonlight ? 2 * moon : 0) +
    clamp(Math.log2(60 / v.fov) * 0.9, 0, 4);
  s.lineA = mode === 'intro' ? 0.55 : 1;
  s.nameA = 1;
  if (s.trail0 != null) s.trail = clamp(((sky.t - s.trail0) / HOUR) * 15.041 * D, -6.28, 6.28);
  const mw = layers.milky
      ? [0.02, 0.12, 0.5, 1][s.darkness] *
        clamp((-10 - s.sunAlt) / 6, 0, 1) *
        (layers.moonlight ? 1 - 0.88 * moon : 1) *
        clamp(v.fov / 75, 0.42, 1)
      : 0,
    d = s.dpr;
  const S = mul(sky.M, sky.b.Sun.v),
    Mo = mul(sky.M, sky.b.Moon.v);
  if (gl)
    gl.draw({
      uM: sky.M.flat(),
      uV: [...r, ...u, ...f],
      uC: [c.cx * d, (s.h - c.cy) * d],
      uRes: [s.w * d, s.h * d],
      uH: c.H * d,
      uT: c.T,
      uDpr: d,
      uSun: S,
      uMoon: Mo,
      uSunAlt: s.sunAlt,
      uMoonK: moon * (layers.moonlight ? 1.35 : 0.6) * clamp(v.fov / 45, 0.06, 1),
      uCity: [1, 0.5, 0.16, 0][s.darkness],
      uMwK: mw,
      uRed: +s.red,
      uLim: s.lim,
      uZ: clamp((60 / v.fov) ** 0.24, 0.82, 1.8) * (Math.min(s.w, s.h) < 520 ? 0.88 : 1),
      uTime: (now / 1000) % 1000,
      uTw: s.still ? 0 : 1,
      uAir: 1,
      uGround: +layers.ground,
      uTrail: s.trail,
      uDay: clamp((s.sunAlt + 6) / 14, 0, 1),
    });
  if (ready) ov.draw(s, dt, now / 1000);
  uiT -= dt;
  if (uiT < 0) {
    uiT = tt || run ? 0.05 : 0.25;
    $('time').textContent = clock(sky.t, sky.place.tz);
    if (s.focus && !$('card').hidden) {
      const d = $('card').querySelector('dd'),
        x = nowText(sky.at(s.focus));
      if (d && d.textContent !== x) d.textContent = x;
    }
    const a = sky.sunAlt;
    $('phase').textContent =
      a > -0.8
        ? 'Daylight'
        : a > -6
          ? 'Twilight'
          : a > -12
            ? 'Getting dark'.replace(
                'Getting dark',
                sky.t > night.mid ? 'First light' : 'Getting dark',
              )
            : a > -18
              ? 'Nearly dark'
              : 'Fully dark';
    if (document.activeElement !== $('scrub') || !ptrScrub)
      $('scrub').value = clamp((sky.t - night.start) / (night.end - night.start), 0, 1) * 1000;
    $('scrub').setAttribute('aria-valuetext', $('time').textContent);
  }
}
const smooth = (f) => {
  const a = 0.12;
  return (
    (f < a ? (f * f) / (2 * a) : f > 1 - a ? 1 - a - (1 - f) ** 2 / (2 * a) : f - a / 2) / (1 - a)
  );
};
let ptrScrub = false;
$('scrub').onpointerdown = () => {
  ptrScrub = true;
};
addEventListener('pointerup', () => {
  ptrScrub = false;
});
function openView() {
  // face whatever is best, for the front page
  const up = ['Moon', 'Venus', 'Jupiter', 'Saturn', 'Mars']
    .map((k) => ({ k, ...sky.at(s.bodies[k]) }))
    .filter((p) => p.alt > 12);
  let az = sky.place.lat < 0 ? 0 : 180;
  if (up[0]) {
    az = up[0].az;
    if (up[1]) {
      const d = ((up[1].az - az + 540) % 360) - 180;
      if (Math.abs(d) < 115) az += d / 2;
    }
  }
  vt = null;
  Object.assign(s.view, { az: wrap(az), alt: portrait() ? 36 : 27, fov: portrait() ? 66 : 82 });
}

// ---------- start
async function load() {
  const files = [
      ['data/stars.json', 432],
      ['data/named.json', 64],
      ['data/constellations.json', 19],
      ['img/milkyway.jpg', 93],
      ['img/moon.jpg', 102],
    ],
    total = files.reduce((n, f) => n + f[1] * 1024, 0);
  let got = 0;
  const step = (n) => {
    got += n;
    const p = Math.min(100, (got / total) * 100);
    $('load').firstElementChild.style.width = p + '%';
    $('load').setAttribute('aria-valuenow', Math.round(p));
  };
  const pull = async ([u]) => {
    const r = await fetch(u);
    if (!r.ok) throw Error(`${u}: ${r.status}`);
    if (!r.body) {
      const b = await r.blob();
      step(b.size);
      return b;
    }
    const parts = [],
      rd = r.body.getReader();
    for (;;) {
      const { done, value } = await rd.read();
      if (done)
        return new Blob(parts, { type: u.endsWith('jpg') ? 'image/jpeg' : 'application/json' });
      parts.push(value);
      step(value.length);
    }
  };
  const [st, nm, cn, mw, mo] = await Promise.all(files.map(pull)),
    stars = JSON.parse(await st.text());
  const pic = (b) =>
    new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = URL.createObjectURL(b);
    });
  const GEN = JSON.parse(await cn.text());
  named = JSON.parse(await nm.text()).map((n) => ({
    ...n,
    kind: 'star',
    name: n.n || `${n.b} ${GEN.find((c) => c.id === n.c)?.n || n.c}`,
    v: unit(n.ra, n.d),
  }));
  cons = GEN.filter((c, i) => GEN.findIndex((x) => x.id === c.id) === i).map((c) => ({
    kind: 'con',
    id: c.id,
    name: c.n,
    sub: `Constellation: ${c.en.replace(/^./, (x) => x.toLowerCase())}`.replace(
      /(queen|king|princess|table|berenice|hercules|hero)/g,
      (x) => (x === 'hero' ? 'the hero' : x.replace(/^./, (y) => y.toUpperCase())),
    ),
    ra: c.ra,
    d: c.d,
    v: unit(c.ra, c.d),
  }));
  named.forEach((n) => {
    n.sub = `Star in ${cons.find((c) => c.id === n.c)?.name || n.c}`;
    if (n.n) byName[n.n] ??= n;
  });
  DSO.forEach((o) => {
    byName[o.id] = o;
  });
  ov.setData(GEN, named, DSO);
  index = [
    ...Object.values(s.bodies).map((o) => ({ n: o.name, s: o.sub, o, w: 0 })),
    ...cons.map((o) => ({ n: o.name, s: o.sub, o, w: 2 })),
    ...named.map((o) => ({ n: o.name, s: o.sub, o, w: 3 + o.m / 10 })),
    ...DSO.map((o) => ({
      n: o.name,
      s: o.sub + (o.id !== o.name && /^M\d/.test(o.id) ? `, ${o.id}` : ''),
      o,
      w: 2.5,
    })),
    ...SHOWERS.map((o) => ({ n: o.name, s: o.sub, o, w: 4 })),
  ].map((e) => ({ ...e, k: plain(`${e.n} ${e.s} ${ALIAS[e.n] || ''}`) }));
  try {
    gl = makeGL($('gl'));
  } catch (e) {
    console.error(e);
  }
  const land = skyline(gl ? Math.min(8192, gl.max) : 2048);
  ov.top = top = land.top;
  setMoonMap(await pic(mo));
  if (gl) {
    gl.milky(await pic(mw));
    gl.land(land.canvas);
    gl.stars(stars);
  } else
    toast(
      'This browser can’t draw the stars, because WebGL 2 is switched off. The planets, names and tour still work.',
    );
}
async function boot(kept) {
  s.w = innerWidth;
  s.h = innerHeight;
  measure();
  s.cx = want.x;
  s.cy = want.y;
  const p = kept?.place || mem.get('place') || guessPlace();
  try {
    setPlace(p);
  } catch {
    setPlace(CITIES[0]);
  }
  try {
    await load();
  } catch (e) {
    console.error(e);
    body.classList.remove('loading');
    $('sum').textContent =
      'The star catalogue didn’t load. Check your connection, then reload the page.';
    return;
  }
  ready = true;
  setPlace(sky.place, kept?.ref || Date.now(), kept?.t);
  openView();
  body.classList.remove('loading');
  $('start').disabled = $('roam').disabled = false;
  if (kept?.mode === 'free') {
    setMode('free');
    Object.assign(s.view, kept.view);
  } else if (kept?.mode === 'tour') startTour(kept.i);
  document.fonts?.ready.then(() => {
    ov.w8.clear();
    ov.fonts = true;
  });
}
requestAnimationFrame(frame);
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({
  place: sky.place,
  ref: night?.noon + HOUR,
  t: sky.t,
  mode,
  i: tp?.i,
  view: { ...s.view },
}));
hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.planetarium = {
  s,
  sky,
  startTour,
  stop: (i) => stop(i),
  say: (j) => say(j),
  select,
  find,
  get tour() {
    return tour;
  },
  get night() {
    return night;
  },
  get tp() {
    return tp;
  },
};
