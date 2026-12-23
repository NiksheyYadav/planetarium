// Writes the evening's tour from what is really up, at the place and date chosen.
import { A, HOUR, MIN, D, clamp, clock, day, dir, where, sep, ymd, zoned } from './sky.js';
import { SHOWERS } from './facts.js';

const an = (n) => (/^(8|11|18)/.test(n) ? 'an ' : 'a ') + n;
const year = (ms) => new Date(ms).getUTCFullYear();
export const PHASES = [
  'new Moon',
  'waxing crescent',
  'first quarter',
  'waxing gibbous',
  'full Moon',
  'waning gibbous',
  'last quarter',
  'waning crescent',
];
export function phase(ms) {
  const a = A.MoonPhase(new Date(ms));
  return {
    a,
    name: PHASES[
      a < 6 || a > 354
        ? 0
        : a < 84
          ? 1
          : a < 96
            ? 2
            : a < 174
              ? 3
              : a < 186
                ? 4
                : a < 264
                  ? 5
                  : a < 276
                    ? 6
                    : 7
    ],
  };
}
export function fullMoon(ms) {
  const t = A.SearchMoonPhase(180, new Date(ms), 31);
  return { t: t.date.getTime(), km: A.GeoMoon(t).Length() * 149597870.7 };
}

// The constellation stories. a: what to centre on, w: how much we want it, s: sentences [text, thing to point at]
const STORIES = [
  {
    id: 'Orion',
    w: 10,
    a: 'Alnilam',
    fov: 46,
    c: ['Ori'],
    title: 'Orion, the hunter',
    s: (k) => [
      [
        'Three stars in a short, straight row: Orion’s Belt. Nothing else in the sky looks like it, so start here.',
        'Alnilam',
      ],
      [
        'The orange star at one shoulder is Betelgeuse. Put it where the Sun is and it would swallow Mars.',
        'Betelgeuse',
      ],
      [
        `Rigel, the blue-white foot, is about 860 light-years away. The light you see tonight left around the year ${year(k.t) - 860}.`,
        'Rigel',
      ],
      [
        'Beside the Belt, the fuzzy patch in his sword is the Orion Nebula, a cloud where stars are forming now. Try it with binoculars.',
        'M42',
      ],
    ],
  },
  {
    id: 'Taurus',
    w: 9,
    a: 'M45',
    fov: 40,
    c: ['Tau'],
    title: 'The Pleiades and the Bull',
    s: (k) => [
      [
        'This tight little knot is the Pleiades. Most people count six stars. How many can you make out?',
        'M45',
      ],
      [
        sep(k.sky.vec({ body: 'Moon' }, k.t), k.o('M45').v) < 28 &&
        k.sky.at({ body: 'Moon' }, k.t).alt > 0 &&
        k.lit > 0.4
          ? 'Hold up a thumb to block the Moon first. Its glare is drowning the faint ones tonight.'
          : 'They are siblings, born together about 100 million years ago and still travelling as a group.',
        'M45',
      ],
      [
        'The orange star nearby is Aldebaran, the bull’s eye. The V of faint stars around it, the Hyades, is really more than twice as far away.',
        'Aldebaran',
      ],
    ],
  },
  {
    id: 'Sirius',
    w: 8,
    a: 'Sirius',
    fov: 50,
    c: ['CMa'],
    title: 'Sirius, the Dog Star',
    s: (k) => [
      [
        k.up('Alnilam')
          ? 'Run a line through Orion’s Belt and it leads you to the brightest star of all: Sirius.'
          : 'This is the brightest star in the night sky: Sirius.',
        'Sirius',
      ],
      [
        'It is bright mostly because it is close. At 8.6 light-years, it is one of the Sun’s nearest neighbours.',
        'Sirius',
      ],
      [
        'When it is low it flashes red, green and blue. That is our own air bending its light, not the star.',
        'Sirius',
      ],
    ],
  },
  {
    id: 'Gemini',
    w: 5.5,
    a: 'Pollux',
    fov: 42,
    c: ['Gem'],
    title: 'The Twins',
    s: () => [
      ['Two near-equal stars, side by side: the twins, Castor and Pollux.', 'Pollux'],
      [
        'Pollux is the brighter, more golden one. A planet more massive than Jupiter goes round it.',
        'Pollux',
      ],
      ['Castor looks like one star. It is six, all bound together by gravity.', 'Castor'],
    ],
  },
  {
    id: 'Capella',
    w: 5,
    a: 'Capella',
    fov: 46,
    c: ['Aur'],
    title: 'Capella, the golden goat',
    s: (k) => [
      ['This golden light is Capella, in the constellation of the Charioteer.', 'Capella'],
      [
        'It is really two giant stars, closer to each other than Earth is to the Sun, circling every 104 days.',
        'Capella',
      ],
      [`Its light has been travelling for 43 years. It set out in ${year(k.t) - 43}.`, 'Capella'],
    ],
  },
  {
    id: 'Andromeda',
    w: 8.5,
    a: 'M31',
    fov: 52,
    c: ['Peg', 'And'],
    title: 'The farthest thing you can see',
    s: () => [
      [
        'Find the Great Square of Pegasus first: four stars with a big empty box between them.',
        'Scheat',
      ],
      ['From its corner, step along the line of stars to Mirach.', 'Mirach'],
      [
        'Turn there, and this faint oval smudge is the Andromeda Galaxy. Its light set out two and a half million years ago, before there were humans.',
        'M31',
      ],
      ['From a dark place you can see it with no equipment at all.', 'M31'],
    ],
  },
  {
    id: 'Perseus',
    w: 5,
    a: 'Mirfak',
    fov: 44,
    c: ['Per', 'Cas'],
    title: 'The demon star',
    s: () => [
      ['Perseus carries the head of Medusa, and this star, Algol, is its winking eye.', 'Algol'],
      [
        'Every 2 days and 21 hours it fades to a third of its light, for a few hours, as a dimmer star slides in front of it.',
        'Algol',
      ],
      [
        'Now sweep towards the W of Cassiopeia. This glow is the Double Cluster, one of the best sights there is in binoculars.',
        'DC',
      ],
    ],
  },
  {
    id: 'Leo',
    w: 6.5,
    a: 'Algieba',
    fov: 50,
    c: ['Leo'],
    title: 'Leo, the lion',
    s: () => [
      ['A backwards question mark of stars makes the lion’s head and mane.', 'Algieba'],
      [
        'The dot at the bottom is Regulus. It spins once in about 16 hours, so fast that it bulges into an egg.',
        'Regulus',
      ],
      [
        'Behind it, a triangle makes the hindquarters. It ends at Denebola, which is Arabic for the lion’s tail.',
        'Denebola',
      ],
    ],
  },
  {
    id: 'Arcturus',
    w: 8,
    a: 'Arcturus',
    fov: 62,
    c: ['Boo', 'Vir'],
    title: 'Arc to Arcturus',
    s: (k) => [
      [
        'Follow the curve of the Big Dipper’s handle across the sky and you arrive here, at Arcturus.',
        'Arcturus',
      ],
      ['It is an orange giant, 25 times as wide as the Sun and 37 light-years away.', 'Arcturus'],
      ...(k.up('Spica', 8)
        ? [['Carry the same curve on and you reach Spica, the one bright star in Virgo.', 'Spica']]
        : []),
    ],
  },
  {
    id: 'Hercules',
    w: 4.5,
    a: 'M13',
    fov: 42,
    c: ['Her'],
    title: 'A message to Hercules',
    s: (k) => [
      ['Four middling stars make a lopsided box, the Keystone, in Hercules.', 'M13'],
      [
        'On one side sits M13, a ball of several hundred thousand old stars. Binoculars show a small round glow.',
        'M13',
      ],
      [
        'In 1974 the Arecibo telescope beamed it a message. It is 22,000 light-years away, so don’t wait up for the reply.',
        'M13',
      ],
    ],
  },
  {
    id: 'Triangle',
    w: 8.5,
    a: 'Sadr',
    fov: 72,
    c: ['Lyr', 'Cyg', 'Aql'],
    title: 'Vega, Deneb and Altair',
    s: () => [
      [
        'Three bright stars make a huge triangle. The brightest is Vega, 25 light-years off. In about 12,000 years it will be our pole star.',
        'Vega',
      ],
      [
        'Deneb, the tail of the Swan, looks fainter only because it is so far: well over a thousand light-years.',
        'Deneb',
      ],
      [
        'Altair is close, at 17 light-years, and spins so fast that a day there lasts nine hours.',
        'Altair',
      ],
    ],
  },
  {
    id: 'Scorpius',
    w: 9,
    a: 'Antares',
    fov: 52,
    c: ['Sco'],
    title: 'The Scorpion',
    s: () => [
      [
        'The red heart of the Scorpion is Antares. The name means “rival of Mars”, and you can see why.',
        'Antares',
      ],
      ['It is a supergiant some 700 times as wide as the Sun.', 'Antares'],
      ['Follow the hook of stars round to the sting, Shaula.', 'Shaula'],
    ],
  },
  {
    id: 'Sagittarius',
    w: 9,
    a: 'GC',
    fov: 56,
    c: ['Sgr'],
    title: 'The middle of the Milky Way',
    s: () => [
      [
        'These stars make a teapot, with its handle on one side and spout on the other.',
        'Kaus Media',
      ],
      ['The steam from the spout is the Milky Way: our own galaxy, seen from inside.', 'M8'],
      [
        'Its centre lies just here, 26,000 light-years away behind the dust, with a black hole of four million Suns.',
        'GC',
      ],
    ],
  },
  {
    id: 'Crux',
    w: 9.5,
    a: 'Mimosa',
    fov: 50,
    c: ['Cru', 'Cen'],
    title: 'The Southern Cross',
    s: (k) => [
      ['Small, bright and unmistakable: Crux, the smallest of all 88 constellations.', 'Acrux'],
      [
        'The dark patch beside it is the Coalsack. It is not a hole, but a cloud of dust 600 light-years away.',
        'Coal',
      ],
      ...(k.up('Rigil Kentaurus', 6)
        ? [
            [
              'Two bright pointers lead to it. This one is Alpha Centauri, the nearest star system to the Sun: 4.3 light-years.',
              'Rigil Kentaurus',
            ],
          ]
        : []),
    ],
  },
  {
    id: 'Canopus',
    w: 7,
    a: 'Canopus',
    fov: 56,
    c: ['Car'],
    title: 'Canopus and a neighbour galaxy',
    s: (k) => [
      [
        'Canopus is second only to Sirius. Spacecraft have steered by it since the 1960s.',
        'Canopus',
      ],
      ...(k.up('LMC', 14)
        ? [
            [
              'This detached scrap of Milky Way is a separate small galaxy, the Large Magellanic Cloud, 160,000 light-years off.',
              'LMC',
            ],
            ['In 1987 a star exploded there, bright enough to see by eye.', 'LMC'],
          ]
        : [['From further south it rides high, with the Magellanic Clouds beside it.', 'Canopus']]),
    ],
  },
  {
    id: 'Fomalhaut',
    w: 4,
    a: 'Fomalhaut',
    fov: 56,
    c: ['PsA'],
    title: 'The lonely star',
    s: () => [
      [
        'One bright star in an empty stretch of sky: Fomalhaut, the mouth of the Southern Fish.',
        'Fomalhaut',
      ],
      [
        'It is young, only 25 light-years away, and wrapped in a wide belt of dust where planets may be forming.',
        'Fomalhaut',
      ],
    ],
  },
];

const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
const mins = (au) => Math.round(au * 8.3167);
const durText = (m) =>
  m < 90
    ? `${m} minutes`
    : `${Math.floor(m / 60)} hours ${m % 60 ? `and ${m % 60} minutes` : ''}`.trim();

export function shower(ms, tz) {
  const [y] = ymd(ms, tz);
  let best = null;
  for (const s of SHOWERS)
    for (const yy of [y - 1, y, y + 1]) {
      const off = (ms - zoned(yy, s.m, s.dd, 24, tz)) / 864e5;
      if (off < s.a - 0.5 || off > s.b + 0.5) continue;
      const near = Math.abs(off);
      if (!best || s.zhr / (1 + near) > best.s.zhr / (1 + best.near)) best = { s, off, near };
    }
  return best;
}
export function rate(s, sky, ms) {
  // meteors an hour from a country sky, thinned by altitude and moonlight
  const alt = sky.at(s, ms).alt,
    moon = sky.at({ body: 'Moon' }, ms).alt > 0 ? sky.light('Moon', ms).phase_fraction : 0;
  return (s.zhr * Math.max(0, Math.sin(alt * D))) / s.r ** (0.5 + 2 * moon);
}

export function buildTour({ sky, night, now, find }) {
  const { tz, name: city, lat } = sky.place,
    c = (ms) => clock(ms, tz),
    stops = [];
  const T0 = night.bright
    ? night.mid
    : now > night.show && now < night.last - 20 * MIN
      ? now
      : night.show;
  const end = night.bright ? T0 + 3 * HOUR : Math.max(night.last, T0 + 30 * MIN),
    live = T0 === now;
  const at = (o, t) => sky.at(o, t),
    M = { body: 'Moon' };
  const firstUp = (o, alt, from = T0) => {
    for (let t = from; t <= end; t += 5 * MIN) if (at(o, t).alt >= alt) return t;
    return null;
  };
  const ctx = (t) => ({
    t,
    sky,
    o: find,
    lit: sky.light('Moon', t).phase_fraction,
    up: (n, a = 10) => at(find(n), t).alt > a,
  });

  // --- Moon
  const mt = firstUp(M, 9),
    ph = phase(mt || T0);
  if (mt && ph.a > 12 && ph.a < 348) {
    const pct = Math.round(sky.light('Moon', mt).phase_fraction * 100),
      fm = fullMoon(mt),
      s = [],
      w = where(at(M, mt)),
      close = fm.km < 360000;
    s.push([
      mt > T0 + 20 * MIN
        ? `The Moon has come up. It is ${w}.`
        : `The Moon is ${w}, in ${sky.con(sky.vec(M, mt)).name}.`,
      M,
    ]);
    s.push([
      `${pct > 98 ? 'The whole face is lit' : `It is ${an(ph.name)}, ${pct}% lit`}. ${ph.a < 174 ? `It grows each night until full Moon on ${day(fm.t, tz)}${close ? `, a supermoon only ${Math.round(fm.km / 1000)},000 km away` : ''}.` : ph.a < 186 ? '' : 'It shrinks a little each night now, and rises later.'}`.trim(),
      M,
    ]);
    s.push([
      pct > 45
        ? 'Its light hides faint stars and the Milky Way outside. In here we can turn that down, so you will see more than the real sky shows tonight.'
        : 'Look for the dark part glowing faintly. That is earthshine: sunlight that bounced off Earth, then off the Moon, and back to you.',
      M,
    ]);
    stops.push({
      t: mt,
      title: pct > 98 ? 'The full Moon' : 'The Moon tonight',
      a: M,
      fov: 46,
      s,
      body: 'Moon',
      c: [],
    });
  }

  // --- planets
  const planets = [];
  for (const b of ['Venus', 'Saturn', 'Jupiter', 'Mars', 'Mercury']) {
    const o = { body: b };
    let need = b === 'Mercury' ? 6 : b === 'Venus' ? 9 : 14,
      t = firstUp(o, need);
    if (b === 'Venus' && t && t > T0 + HOUR)
      t = Math.max(t, Math.min(end - 40 * MIN, firstUp(o, 16) || end));
    if (!t || (b === 'Mercury' && sky.light(b, t).mag > 0.8)) continue;
    const i = sky.light(b, t),
      w = where(at(o, t)),
      mag = i.mag,
      s = [],
      inCon = sky.con(sky.vec(o, t)).name,
      m = mins(i.geo_dist);
    const later = t > T0 + 20 * MIN,
      rose = later && sky.events(o, night.noon).rise;
    planets.push({ b, t, later, rise: rose });
    if (b === 'Venus') {
      s.push([
        later
          ? `Low before sunrise, and impossible to miss: Venus, the morning star.`
          : `The brightest point in the sky is Venus, ${w}.`,
        o,
      ]);
      s.push([
        `It is wrapped in white cloud that throws back three quarters of the sunlight. Only the Sun and Moon outshine it.`,
        o,
      ]);
      s.push([
        `A small telescope shows it has phases, like a tiny Moon. Today ${Math.round(i.phase_fraction * 100)}% of its face is lit.`,
        o,
      ]);
    }
    if (b === 'Saturn') {
      s.push([
        `This steady, pale yellow light is Saturn, ${w}. Stars twinkle; planets mostly don’t.`,
        o,
      ]);
      s.push([`Its light left ${durText(m)} ago. Everything out there is old news.`, o]);
      const tilt = Math.abs(i.ring_tilt),
        y = year(t);
      s.push([
        `Any small telescope shows the rings, tipped ${tilt < 1.5 ? 'almost edge-on' : `about ${Math.round(tilt)} degrees`} towards us tonight.${y >= 2026 && y <= 2030 ? ' In 2025 they turned edge-on and all but vanished. Now they are opening again.' : ''}`,
        o,
      ]);
    }
    if (b === 'Jupiter') {
      const mo = jupiterMoons(sky, t),
        names = mo.filter((x) => !x.hidden).map((x) => x.name);
      s.push([
        later
          ? `Jupiter came up at ${c(rose)}. By now it is ${w}, and brighter than any star.`
          : `This is Jupiter, ${w}, and brighter than any star.`,
        o,
      ]);
      s.push([
        'Rest binoculars on a wall and look again. Those dots in a line beside it are its moons, just as Galileo saw them in January 1610.',
        o,
      ]);
      if (names.length > 1)
        s.push([
          `Tonight you could catch ${list(names)}. Come back tomorrow and they will have changed places.`,
          o,
        ]);
    }
    if (b === 'Mars') {
      const op = A.SearchRelativeLongitude('Mars', 0, new Date(t)).date.getTime(),
        wait = (op - t) / 864e5;
      s.push([
        `${later ? `Mars rose at ${c(rose)}. ` : ''}Look for a light the colour of rust ${w}: Mars.`,
        o,
      ]);
      s.push([
        `It is ${Math.round(i.geo_dist * 149.6)} million kilometres away tonight.${wait < 150 ? ` Earth is catching up with it, so it gets brighter every week until ${day(op, tz, { day: 'numeric', month: 'long' })}.` : ''}`,
        o,
      ]);
      const J = { body: 'Jupiter' },
        g = sep(sky.vec(o, t), sky.vec(J, t));
      if (g < 30)
        s.push([
          `The brighter light nearby is Jupiter. It only looks like company: it is ${Math.round(sky.light('Jupiter', t).geo_dist / i.geo_dist)} times farther away.`,
          J,
        ]);
    }
    if (b === 'Mercury') {
      s.push([
        `This is the hard one. Mercury never strays far from the Sun, so you only get it in twilight, ${w}.`,
        o,
      ]);
      s.push([
        'Plenty of keen skywatchers have never caught it. Look for a clear, flat horizon.',
        o,
      ]);
    }
    stops.push({
      t,
      title: {
        Venus: later ? 'The morning star' : 'The evening star',
        Saturn: 'Saturn and its rings',
        Jupiter: 'Jupiter and its moons',
        Mars: 'Mars, the red one',
        Mercury: 'Mercury, if you’re lucky',
      }[b],
      a: o,
      fov: b === 'Mars' || b === 'Venus' ? 50 : 42,
      s,
      body: b,
      c: [],
    });
  }

  // --- meteors
  const sh = shower(night.mid, tz);
  let meteors = null;
  if (sh && sh.near <= 2.6 && !night.bright) {
    let best = 0,
      bt = null;
    for (let t = T0; t <= end - 30 * MIN; t += 20 * MIN) {
      const r = rate(sh.s, sky, t);
      if (r > best) {
        best = r;
        bt = t;
      }
    }
    if (bt && at(sh.s, bt).alt > 15) {
      const n = Math.round(best),
        moon = at(M, bt).alt > 0 && sky.light('Moon', bt).phase_fraction > 0.4;
      meteors = { ...sh, t: bt, n };
      stops.push({
        t: bt,
        title: `${sh.s.name.replace(/s$/, '')} meteors`,
        a: sh.s,
        fov: 84,
        c: [],
        shower: sh.s,
        s: [
          [
            `The ${sh.s.name} ${sh.near < 1 ? 'peak tonight' : sh.off < 0 ? 'are building to their peak' : 'are just past their peak'}. These shooting stars are grains of dust shed by ${sh.s.from}.`,
            sh.s,
          ],
          [
            `They all seem to spray from this one point, ${where(at(sh.s, bt))}. We have sped them up so you don’t have to wait.`,
            sh.s,
          ],
          [
            `${moon ? 'With the Moon up, expect ' : 'From a dark place, expect '}${n < 3 ? 'only one or two an hour' : n < 9 ? 'a handful an hour' : `about ${Math.round(n / 5) * 5} an hour`}. ${n < 9 ? 'Patience and a warm coat help.' : 'Lie back and take in as much sky as you can.'}`,
            sh.s,
          ],
        ],
      });
    }
  }

  // --- constellations: as many as fit, each at a time when it stands well
  const room = clamp(10 - stops.length, 3, 5),
    span = Math.min(4 * HOUR, end - T0 - 15 * MIN),
    cand = [];
  for (const st of STORIES) {
    let b = null;
    for (let h = 0; h <= span; h += 30 * MIN) {
      const a = at(find(st.a), T0 + h).alt,
        f = a < 16 ? 0 : a < 32 ? 0.45 + (0.55 * (a - 16)) / 16 : a < 72 ? 1 : 0.8;
      const v = st.w * f - (0.55 * h) / HOUR;
      if (f && (!b || v > b.v)) b = { v, t: T0 + h };
    }
    if (b) cand.push({ ...b, st });
  }
  cand.sort((a, b) => b.v - a.v);
  for (const { st, t } of cand.slice(0, room))
    stops.push({
      t,
      title: st.title,
      a: find(st.a),
      fov: st.fov,
      s: st.s(ctx(t)),
      c: st.c,
      id: st.id,
    });

  // --- put them in order: by time, and within the same half hour by the shortest swing
  stops.sort((a, b) => a.t - b.t);
  const out = [];
  let az = at(stops[0]?.a || find('Polaris'), T0).az;
  while (stops.length) {
    const g = stops.filter((s) => s.t < stops[0].t + 25 * MIN);
    g.sort((x, y) => gap(at(x.a, x.t).az, az) - gap(at(y.a, y.t).az, az));
    const s = g[0];
    out.push(s);
    stops.splice(stops.indexOf(s), 1);
    az = at(s.a, s.t).az;
  }
  let t = T0;
  for (const s of out) {
    s.t = Math.max(s.t, Math.min(t + 3 * MIN, end));
    t = s.t;
  }

  // --- the turning sky fills the widest gap in the night
  const south = lat < -4,
    close = { t: end };
  let gi = out.length,
    gw = -1;
  for (let i = 1; i <= out.length; i++) {
    const w = (out[i] || close).t - out[i - 1].t - (i === out.length ? 30 * MIN : 0);
    if (w > gw) {
      gw = w;
      gi = i;
    }
  }
  const p0 = (out[gi - 1]?.t || T0) + 5 * MIN,
    p1 = Math.max(p0 + 12 * MIN, (out[gi] || close).t - 5 * MIN),
    la = Math.round(Math.abs(lat)),
    pole = {
      v: [0, 0, south ? -1 : 1],
      name: south ? 'South pole of the sky' : 'North pole of the sky',
    };
  const hrs = Math.round((p1 - p0) / HOUR),
    span2 =
      hrs > 1
        ? `${hrs} hours`
        : p1 - p0 > 50 * MIN
          ? 'an hour'
          : `${Math.round((p1 - p0) / 5 / MIN) * 5} minutes`,
    k = ctx(p0),
    ps = [];
  if (!south) {
    const dip =
      at(find('Dubhe'), p0).alt > 12 && at(find('Dubhe'), p0).alt >= at(find('Schedar'), p0).alt;
    if (la > 5)
      ps.push(
        dip
          ? [
              'Take the two end stars of the Big Dipper and follow them five times their gap.',
              'Dubhe',
            ]
          : at(find('Schedar'), p0).alt > 8
            ? [
                'Find the W of Cassiopeia. The open side of the W faces the star we want.',
                'Schedar',
              ]
            : ['Face due north and look for one middling star, all alone.', 'Polaris'],
      );
    ps.push([
      la > 5
        ? `That brings you to Polaris, the pole star. It stands ${la} degrees up, the same as your latitude. Sailors found their way home with that.`
        : 'Polaris sits right on the northern horizon here, because you are standing almost on the equator.',
      'Polaris',
    ]);
  } else
    ps.push(
      [
        k.up('Acrux', 5)
          ? 'Take the long axis of the Southern Cross and follow it four and a half times its length.'
          : 'Face due south.',
        k.up('Acrux', 5) ? 'Acrux' : pole,
      ],
      [
        `No bright star marks it, but this empty spot is the south pole of the sky. It stands ${la} degrees up, the same as your latitude.`,
        pole,
      ],
    );
  ps.push([
    `Now let ${span2} run past in a few seconds. Everything circles that one point, because we are the ones turning.`,
    pole,
    { to: p1, secs: 13 },
  ]);
  out.splice(gi, 0, {
    t: p0,
    title: 'Why the sky turns',
    a: pole,
    fov: la > 50 ? 96 : 84,
    s: ps,
    c: south ? ['Cru'] : ['UMa', 'Cas', 'UMi'],
    trails: true,
    low: true,
    until: p1,
  });
  t = 0;
  for (const s of out) {
    s.t = Math.max(s.t, t);
    t = s.until || s.t;
  }
  close.t = Math.max(end, t);

  // --- opening
  const next = out[0],
    sunAz = at({ body: 'Sun' }, night.set || T0).az,
    o = [];
  if (night.bright)
    o.push([
      `This is midsummer over ${city}. The sky never gets properly dark tonight, so we have switched off the daylight for you.`,
      null,
    ]);
  else if (live) o.push([`This is the sky over ${city} right now, at ${c(T0)}.`, null]);
  else
    o.push([
      `Lights down. We are over ${city} on ${day(night.set || T0, tz)}.${night.set ? ` The Sun sets at ${c(night.set)}.` : ''}`,
      null,
      night.set && T0 > night.set ? { to: T0, secs: 9 } : null,
    ]);
  if (!night.bright)
    o.push([
      night.dark
        ? T0 >= night.dark
          ? 'The sky is fully dark, and the faint stars are out.'
          : `By ${c(night.dark)} it is fully dark. The brightest lights come out first.`
        : 'It never gets completely dark here tonight, but the bright stars all come out.',
      null,
    ]);
  o.push([
    'To find these things outside, stretch out an arm. Your fist covers about ten degrees, so nine fists take you from the horizon to straight overhead.',
    null,
    { look: { az: at(next.a, next.t).az, alt: 34, fov: 92 } },
  ]);
  out.unshift({
    t: live || night.bright || !night.set || T0 <= night.set ? T0 : night.set - 4 * MIN,
    title: 'Lights down',
    view: { az: live || !night.set ? at(next.a, next.t).az + 40 : sunAz, alt: 24, fov: 84 },
    s: o,
    c: [],
  });

  // --- dawn
  const ds = [];
  if (!night.bright && night.rise)
    ds.push([
      `And so to dawn. The Sun is back at ${c(night.rise)}, in the ${dir(at({ body: 'Sun' }, night.rise).az)}.`,
      null,
    ]);
  ds.push([
    'Tomorrow every star will be in the same place four minutes earlier. That small slip is what brings each season its own constellations.',
    null,
  ]);
  const ec = eclipse(sky, end);
  if (ec)
    ds.push([
      `A date for the diary: on ${day(ec.t, tz, { day: 'numeric', month: 'long', year: 'numeric' })} the Moon covers ${ec.kind === 'total' ? 'the whole Sun' : `${Math.max(1, Math.round(ec.part * 100))}% of the Sun`}, as seen from ${city}.`,
      null,
    ]);
  ds.push([
    'That’s the tour. The sky is yours now: drag to look around, and click on anything to find out what it is.',
    null,
  ]);
  out.push({
    t: close.t,
    title: night.bright || !night.rise ? 'Over to you' : 'Dawn',
    view: {
      az: night.rise ? at({ body: 'Sun' }, night.rise).az : at(out.at(-1).a, end).az,
      alt: 24,
      fov: 84,
    },
    s: ds,
    c: [],
    last: true,
  });

  // --- camera for each stop
  for (const s of out)
    if (!s.view) {
      const p = at(s.a, s.t);
      s.view = { az: p.az, alt: clamp(p.alt, s.low ? 30 : s.fov * 0.36, 84), fov: s.fov };
    }
  const words = out.flatMap((s) => s.s).reduce((n, x) => n + x[0].split(' ').length, 0);
  return {
    stops: out,
    T0,
    planets,
    meteors,
    moon: mt && { t: mt, ph },
    minutes: Math.max(2, Math.round((words * 0.34 + out.length * 5 + 20) / 60)),
    live,
  };
}
const gap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

export function jupiterMoons(sky, ms) {
  // offsets on the sky in Jupiter radii: x to the west, y to the north
  const J = sky.vec({ body: 'Jupiter' }, ms),
    jm = A.JupiterMoons(new Date(ms)),
    R = 71492 / 149597870.7,
    { e, n } = axes(J);
  return ['io', 'europa', 'ganymede', 'callisto'].map((k) => {
    const p = [jm[k].x / R, jm[k].y / R, jm[k].z / R],
      x = -(p[0] * e[0] + p[1] * e[1] + p[2] * e[2]),
      y = p[0] * n[0] + p[1] * n[1] + p[2] * n[2],
      z = p[0] * J[0] + p[1] * J[1] + p[2] * J[2];
    return { name: k[0].toUpperCase() + k.slice(1), x, y, z, hidden: Math.hypot(x, y) < 1.05 };
  });
}
export function axes(d) {
  // east and north on the sky at direction d (J2000)
  const l = Math.hypot(d[0], d[1]) || 1e-9,
    e = [-d[1] / l, d[0] / l, 0];
  return {
    e,
    n: [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]],
  };
}
function eclipse(sky, ms) {
  try {
    let e = A.SearchLocalSolarEclipse(new Date(ms), sky.obs);
    for (let i = 0; i < 12; i++) {
      if (e.peak.altitude > 2 && e.obscuration > 0.005)
        return { t: e.peak.time.date.getTime(), kind: e.kind, part: e.obscuration };
      e = A.NextLocalSolarEclipse(e.peak.time, sky.obs);
    }
  } catch {}
  return null;
}

// One line for the front page
export function summary(tour, sky, night) {
  const c = (ms) => clock(ms, sky.place.tz),
    bits = [];
  if (tour.moon)
    bits.push(
      `A ${tour.moon.ph.name}${/quarter/.test(tour.moon.ph.name) ? ' Moon' : /Moon/.test(tour.moon.ph.name) ? '' : ' Moon'}${tour.moon.t > tour.T0 + 20 * MIN ? ` from about ${c(tour.moon.t)}` : ''}`,
    );
  else bits.push('No Moon to spoil the dark');
  if (night.bright)
    return 'It never gets properly dark here tonight, so the planetarium turns the daylight off for you.';
  const up = tour.planets.filter((p) => !p.later).map((p) => p.b),
    late = tour.planets.filter((p) => p.later).sort((a, b) => (a.rise || a.t) - (b.rise || b.t));
  if (up.length)
    bits.push(
      `${list(up)} ${up.length > 1 ? 'are' : 'is'} up as ${tour.live ? 'we begin' : 'it gets dark'}`,
    );
  if (late.length)
    bits.push(list(late.map((p, i) => `${p.b} ${i ? '' : 'rises '}at ${c(p.rise || p.t)}`)));
  let s =
    bits[0] +
    '. ' +
    (bits.slice(1).length
      ? bits
          .slice(1)
          .join(', then ')
          .replace(/^./, (x) => x.toUpperCase()) + '.'
      : 'No bright planets tonight, but plenty of stars.');
  if (tour.meteors)
    s += ` The ${tour.meteors.s.name} ${tour.meteors.near < 1 ? 'peak tonight' : 'are active'}.`;
  return s;
}
