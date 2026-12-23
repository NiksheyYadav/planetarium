// The 2D layer above the sky: figures, names, planets, the lecturer's arrow and falling stars.
import { D, mul, dot, norm, unit, clamp, sep, BODIES } from './sky.js';
import { globe } from './globe.js';
import { axes, jupiterMoons } from './tour.js';

const SEA = '134,205,190',
  PALE = '232,242,236',
  ROSE = '#ff7a70';
const glow = {}; // soft round sprites by colour
const sprite = (col) =>
  (glow[col] ||= (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'),
      r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, col);
    r.addColorStop(0.18, col + 'aa');
    r.addColorStop(0.5, col + '2e');
    r.addColorStop(1, col + '00');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return c;
  })());
const circle = (fix, v) => Array.from({ length: 121 }, (_, i) => fix(i * 3, v));
const eclip = circle((l) => {
  const e = 23.4393 * D,
    x = Math.cos(l * D),
    y = Math.sin(l * D);
  return [x, y * Math.cos(e), y * Math.sin(e)];
});

export class Overlay {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.lab = new Map();
    this.meteors = [];
    this.tip = { x: 0, y: 0, a: 0, r: 0.8 };
    this.w8 = new Map();
  }
  setData(cons, named, dso) {
    this.cons = cons.map((c) => ({
      ...c,
      v: unit(c.ra, c.d),
      segs: c.l.map((l) => {
        const p = [];
        for (let i = 0; i < l.length; i += 2) p.push(unit(l[i], l[i + 1]));
        return p;
      }),
    }));
    this.cons.forEach((c) => {
      c.len = c.segs.reduce((n, s) => n + s.length - 1, 0);
    });
    this.named = named;
    this.dso = dso;
  }
  horizon(az) {
    return this.s.layers.ground ? this.top[Math.round(az * 4) % 1440 || 0] : -91;
  }
  shown(h) {
    if (!this.s.layers.ground) return true;
    if (h[2] > 0.13) return true;
    if (h[2] < -0.01) return false;
    return Math.asin(h[2]) / D > this.horizon((Math.atan2(-h[1], h[0]) / D + 360) % 360);
  }
  proj(h) {
    const v = this.s.cam,
      z = dot(v.f, h);
    if (z < -0.85) return null;
    const k = v.H / v.T / (1 + z);
    return [v.cx + dot(v.r, h) * k, v.cy - dot(v.u, h) * k, z];
  }
  sky(v) {
    return mul(this.s.sky.M, v);
  }
  on(p, m = 30) {
    return p && p[0] > -m && p[1] > -m && p[0] < this.w + m && p[1] < this.h + m;
  }

  path(pts, eq = true) {
    // a line on the sky, broken wherever the ground hides it
    const g = this.g;
    let open = false;
    for (const v of pts) {
      const h = eq ? this.sky(v) : v,
        p = this.shown(h) && this.proj(h);
      if (!this.on(p, 400)) {
        open = false;
        continue;
      }
      open ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
      open = true;
    }
  }
  label(key, text, x, y, pri, o = {}) {
    const l = { key, text, x, y, pri, size: 14, col: PALE, a: 0.85, dx: 9, dy: 4, ...o };
    if (this.s.focus?.name === text && !this.s.touring && !l.mid && l.dx < 24)
      l.dx = this.s.focus.body === 'Moon' || this.s.focus.body === 'Sun' ? 28 : 22;
    this.want.push(l);
  }

  figure(c, hi, f) {
    // constellation lines stop just short of each star
    const g = this.g;
    let n = f * c.len;
    for (const s of c.segs)
      for (let i = 1; i < s.length && n > 0; i++, n--) {
        const A = s[i - 1],
          B = s[i],
          k = Math.min(1, n),
          N = 6,
          q = [];
        for (let j = 0; j <= N; j++) {
          const t = (j / N) * k,
            h = this.sky(norm([0, 1, 2].map((m) => A[m] + (B[m] - A[m]) * t)));
          q.push(this.shown(h) ? this.proj(h) : null);
        }
        const a = q[0],
          b = q[N];
        if (!q.some((p) => this.on(p, 50))) continue;
        const d = a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 99,
          cut = d > 22 ? 6 / d : 0;
        const pull = (p, o) =>
          p && o && [p[0] + (o[0] - p[0]) * cut * N, p[1] + (o[1] - p[1]) * cut * N];
        q[0] = pull(a, q[1]);
        if (k === 1) q[N] = pull(b, q[N - 1]);
        let open = false;
        for (const p of q) {
          if (!p) {
            open = false;
            continue;
          }
          open ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
          open = true;
        }
      }
  }

  draw(s, dt, time) {
    this.s = s;
    this.w = s.w;
    this.h = s.h;
    const g = this.g,
      L = s.layers,
      sky = s.sky,
      cam = s.cam,
      fov = s.view.fov;
    this.want = [];
    g.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    g.clearRect(0, 0, s.w, s.h);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const dark = clamp((-2 - s.sunAlt) / 7, 0, 1),
      pp = cam.H / (2 * cam.T); // pp: pixels per radian at the centre
    // reference circles
    g.lineWidth = 1;
    if (L.altaz) {
      g.strokeStyle = `rgba(${PALE},.2)`;
      g.beginPath();
      const hz = (az, al) => [
        Math.cos(al * D) * Math.cos(az * D),
        -Math.cos(al * D) * Math.sin(az * D),
        Math.sin(al * D),
      ];
      for (let a = 10; a < 90; a += 10) this.path(circle(hz, a), false);
      for (let z = 0; z < 360; z += 30)
        this.path(
          Array.from({ length: 31 }, (_, i) => hz(z, i * 3)),
          false,
        );
      g.stroke();
      for (let a = 10; a < 90; a += 10) {
        const p = this.proj(hz(Math.round(s.view.az / 30) * 30, a));
        if (this.on(p))
          this.label('h' + a, a + '°', p[0], p[1], 3, { size: 13, a: 0.6, dx: 4, dy: -4 });
      }
    }
    if (L.radec) {
      g.strokeStyle = `rgba(${SEA},.24)`;
      g.beginPath();
      for (let d = -80; d <= 80; d += 20) if (d) this.path(circle(unit, d));
      for (let r = 0; r < 360; r += 30)
        this.path(Array.from({ length: 54 }, (_, i) => unit(r, -80 + i * 3.02)));
      g.stroke();
      g.strokeStyle = `rgba(${SEA},.55)`;
      g.beginPath();
      this.path(circle(unit, 0));
      g.stroke();
    }
    if (L.ecliptic) {
      g.strokeStyle = 'rgba(255,170,158,.6)';
      g.setLineDash([2, 7]);
      g.lineWidth = 1.6;
      g.beginPath();
      this.path(eclip);
      g.stroke();
      g.setLineDash([]);
    }
    // constellation figures
    const hiAny = s.hi.size > 0;
    if (L.lines || hiAny) {
      g.lineWidth = 1.1;
      g.strokeStyle = `rgba(${SEA},${(hiAny ? 0.2 : 0.42) * dark * s.lineA})`;
      g.beginPath();
      if (L.lines) for (const c of this.cons) if (!s.hi.has(c.id)) this.figure(c, 0, 1);
      g.stroke();
      if (hiAny) {
        g.lineWidth = 1.7;
        g.strokeStyle = `rgba(190,238,226,.9)`;
        g.beginPath();
        for (const c of this.cons) if (s.hi.has(c.id)) this.figure(c, 1, s.hi.get(c.id));
        g.stroke();
      }
    }
    for (const c of this.cons) {
      const hi = s.hi.has(c.id);
      if (
        !hi &&
        (!L.conNames ||
          s.quiet ||
          hiAny ||
          fov < 24 ||
          dark < 0.3 ||
          (fov > 95 && c.r > 1) ||
          (fov > 60 && c.r > 2))
      )
        continue;
      const h = this.sky(c.v),
        p = this.shown(h) && this.proj(h);
      if (!this.on(p)) continue;
      this.label('c' + c.n, c.n, p[0], p[1], hi ? 60 : 30 - c.r * 4, {
        size: hi ? 21 : 16,
        col: hi ? '205,242,232' : SEA,
        a: hi ? 0.95 : 0.62 * dark,
        sp: hi ? 3 : 2.4,
        mid: true,
      });
    }
    // deep sky
    if (L.dso)
      for (const o of this.dso) {
        if (o.mag == null && !(s.focus === o || s.point === o)) continue;
        const want = s.focus === o || s.point === o;
        if (!want && (o.mag > (fov > 70 ? 4.2 : fov > 35 ? 5.9 : 9) || o.mag > s.lim + 60 / fov))
          continue;
        const h = this.sky(o.v),
          p = this.shown(h) && this.proj(h);
        if (!this.on(p, 60)) continue;
        const r = Math.max((o.size / 120) * D * pp, o.mag < 5 ? 5 : 3.5) * 1.5;
        if (o.mag != null && !['M45', 'Hyades', 'Mel111', 'LMC', 'SMC'].includes(o.id)) {
          const n = this.proj(this.sky(norm(o.v.map((x, i) => x + axes(o.v).n[i] * 0.002))));
          g.save();
          g.translate(p[0], p[1]);
          if (n) g.rotate(Math.atan2(n[0] - p[0], p[1] - n[1]) - o.pa * D);
          g.scale(o.ratio, 1);
          g.globalAlpha = clamp((s.lim - o.mag + 2.4) * 0.22, 0.1, 0.7) * dark;
          g.drawImage(
            sprite(o.sub === 'Star-forming cloud' ? '#e9b8c4' : '#cfe0ea'),
            -r,
            -r,
            r * 2,
            r * 2,
          );
          g.restore();
        }
        if ((L.starNames && !s.quiet && dark > 0.5 && (o.mag < 4.5 || fov < 40)) || want)
          this.label('d' + o.id, o.name, p[0], p[1], want ? 80 : 14 - o.mag, {
            a: want ? 1 : 0.6,
            dx: Math.max(8, r * 0.5),
            size: want ? 16 : 14,
          });
      }
    // star names
    if (dark > 0.2) {
      const cap =
        fov > 95 ? 0.9 : fov > 70 ? 1.45 : fov > 45 ? 2.1 : fov > 25 ? 3 : fov > 12 ? 4 : 9;
      for (const o of this.named) {
        const want = s.focus === o || s.point === o;
        if (!want && (!L.starNames || s.quiet || o.m > cap || o.m > s.lim)) {
          if (o.m > cap && o.m > 3) {
            if (o.m > 5) break;
          }
          continue;
        }
        if (!o.n && fov > 18 && !want) continue;
        const h = this.sky(o.v),
          p = this.shown(h) && this.proj(h);
        if (this.on(p))
          this.label('s' + o.hip, o.name, p[0], p[1], want ? 90 : 26 - o.m * 4, {
            a: want ? 1 : clamp(0.85 - o.m * 0.07, 0.5, 0.85) * s.nameA,
            size: want ? 17 : o.m < 1.5 ? 15 : 14,
            dx: 10,
          });
      }
    }
    // meteors
    if (s.shower && dark > 0.5) {
      const h = this.sky(s.shower.v);
      this.next = (this.next ?? 0.4) - dt;
      if (this.next < 0 && h[2] > 0.05 && !s.still) {
        this.next = s.showerFast ? 0.35 + Math.random() * 1.1 : 14 + Math.random() * 26;
        const a = Math.random() * 6.283,
          d = (8 + Math.random() * 42) * D,
          l = (5 + Math.random() * 13) * D,
          { e, n } = axes(s.shower.v),
          q = e.map((x, i) => x * Math.cos(a) + n[i] * Math.sin(a));
        this.meteors.push({
          q,
          v: s.shower.v,
          d,
          l,
          t: 0,
          T: 0.35 + Math.random() * 0.5,
          m: 0.5 + Math.random() * 0.5,
        });
      }
    }
    this.meteors = this.meteors.filter((m) => (m.t += dt) < m.T * 1.7);
    for (const m of this.meteors) {
      const f = m.t / m.T,
        pt = (x) => this.proj(this.sky(m.v.map((v, i) => v * Math.cos(x) + m.q[i] * Math.sin(x)))),
        a = pt(m.d + m.l * clamp(f - 0.55, 0, 1)),
        b = pt(m.d + m.l * Math.min(1, f));
      if (
        !a ||
        !b ||
        !this.shown(this.sky(m.v.map((v, i) => v * Math.cos(m.d) + m.q[i] * Math.sin(m.d))))
      )
        continue;
      const k = g.createLinearGradient(a[0], a[1], b[0], b[1]),
        al = m.m * clamp(2.4 - f * 1.4, 0, 1);
      k.addColorStop(0, 'rgba(210,235,240,0)');
      k.addColorStop(1, `rgba(250,255,250,${al})`);
      g.strokeStyle = k;
      g.lineWidth = 1.2 + m.m * 1.6;
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.stroke();
    }
    // Sun, Moon and planets
    const discs = [];
    for (const k of [
      'Neptune',
      'Uranus',
      'Mercury',
      'Saturn',
      'Mars',
      'Jupiter',
      'Venus',
      'Moon',
      'Sun',
    ]) {
      const b = sky.b[k],
        o = s.bodies[k],
        want = s.focus === o || s.point === o;
      if ((k === 'Uranus' || k === 'Neptune') && fov > 30 && !want) continue;
      if (k === 'Sun' && !L.daylight) continue;
      const h = this.sky(b.v),
        p = this.shown(h) && this.proj(h);
      if (!this.on(p, 200)) continue;
      const real = Math.asin(BODIES[k].km / b.km) * pp,
        mag = s.mag[k],
        big = k === 'Moon' || k === 'Sun';
      const r = big ? Math.max(real, 13) : clamp(4.4 - mag * 0.62, 1.8, 7),
        see = big || k === 'Venus' ? 1 : clamp((s.lim + 1.5 - mag) * 0.5, 0, 1);
      if (!see) continue;
      if (!big && real < r * 1.6) {
        g.globalAlpha = see;
        g.drawImage(sprite(BODIES[k].col), p[0] - r * 3.6, p[1] - r * 3.6, r * 7.2, r * 7.2);
        g.fillStyle = BODIES[k].col;
        g.beginPath();
        g.arc(p[0], p[1], r * 0.74, 0, 7);
        g.fill();
        g.globalAlpha = 1;
      } else {
        const R = big ? r : real,
          { n } = axes(b.v),
          q = this.proj(this.sky(norm(b.v.map((x, i) => x + n[i] * 0.0008))));
        discs.push({ k, p, R, a: q ? Math.atan2(q[0] - p[0], p[1] - q[1]) : 0 });
      }
      if (k === 'Jupiter' && pp * 0.0005 > 3)
        for (const m of jupiterMoons(sky, sky.t)) {
          if (m.hidden) continue;
          const { e, n } = axes(b.v),
            u = BODIES.Jupiter.km / b.km,
            t = this.proj(this.sky(norm(b.v.map((x, i) => x - e[i] * m.x * u + n[i] * m.y * u))));
          if (!t) continue;
          g.fillStyle = '#fff6e6';
          g.beginPath();
          g.arc(t[0], t[1], 2, 0, 7);
          g.fill();
          if (fov < 0.9)
            this.label('j' + m.name, m.name, t[0], t[1], 40, { a: 0.8, dx: -4, dy: 18 });
        }
      if ((L.starNames || want) && !(s.quiet && k === 'Sun'))
        this.label('p' + k, k, p[0], p[1], want ? 100 : 70, {
          size: want ? 18 : 16,
          a: want ? 1 : 0.95,
          dx: (big || real > r ? Math.max(r, real) * (k === 'Saturn' ? 2.3 : 1) : r) + 7,
          dy: 5,
          wt: 500,
        });
    }
    if ((s.point && s.point.kind === 'shower') || (s.focus && s.focus.kind === 'shower')) {
      const o = s.point?.kind === 'shower' ? s.point : s.focus,
        p = this.proj(this.sky(o.v));
      if (p) this.label('r', `${o.name} radiant`, p[0], p[1], 90, { size: 16, a: 1, dx: 14 });
    }
    if (s.point && !s.point.kind && s.point.name && !s.point.body) {
      const p = this.proj(this.sky(s.point.v));
      if (p) this.label('pole', s.point.name, p[0], p[1], 95, { size: 16, a: 1, dx: 14 });
    }
    // compass points sit on the ground
    if (!s.quiet)
      for (let i = 0; i < 8; i++) {
        const az = i * 45,
          h = [Math.cos(az * D) * 0.9986, -Math.sin(az * D) * 0.9986, -0.052],
          p = this.proj(h);
        if (
          this.on(p) &&
          (i % 2 === 0 || fov < 130) &&
          !(s.block || []).some(
            (b) => p[0] > b[0] - 24 && p[0] < b[2] + 24 && p[1] > b[1] - 6 && p[1] < b[3] + 10,
          )
        ) {
          const t = ['North', 'NE', 'East', 'SE', 'South', 'SW', 'West', 'NW'][i];
          g.font = `500 ${i % 2 ? 14 : 17}px Jost,"Century Gothic",sans-serif`;
          g.textAlign = 'center';
          g.fillStyle = `rgba(${PALE},${i % 2 ? 0.6 : 0.92})`;
          g.fillText(t, p[0], p[1] + 6);
          g.textAlign = 'left';
        }
      }
    this.labels(dt);
    // a ring round whatever is selected
    if (s.focus && !s.touring) {
      const h = this.sky(s.sky.vec(s.focus)),
        p = this.proj(h);
      if (this.on(p) && s.focus.kind !== 'con') {
        const r = s.focus.body
          ? Math.max(
              16,
              Math.asin(BODIES[s.focus.body].km / sky.b[s.focus.body].km) *
                pp *
                (s.focus.body === 'Saturn' ? 2.5 : 1.25) +
                6,
              s.focus.body === 'Moon' || s.focus.body === 'Sun' ? 21 : 0,
            )
          : 15;
        if (r < 60) {
          g.strokeStyle = ROSE;
          g.lineWidth = 1.8;
          g.beginPath();
          g.arc(p[0], p[1], r, 0, 7);
          g.stroke();
        }
      }
    }
    this.arrow(dt, time);
    if (s.red) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(255,48,28,.9)';
      g.fillRect(0, 0, s.w, s.h);
      g.globalCompositeOperation = 'source-over';
    }
    for (const { k, p, R, a } of discs) {
      const N = R < 24 ? 64 : R < 90 ? 256 : 420,
        c = globe(sky, k, N, dark, s.red),
        w = R / c.r;
      g.save();
      g.translate(p[0], p[1]);
      g.imageSmoothingQuality = 'high';
      if (k === 'Moon' && !s.red) {
        const q = Math.min(w * 3.4, w + 60);
        g.globalAlpha = 0.75 * dark * (0.25 + 0.75 * (s.lit || 0));
        g.drawImage(sprite('#dfeee9'), -q, -q, q * 2, q * 2);
        g.globalAlpha = 1;
      }
      g.rotate(a);
      if (k === 'Moon' && dark < 0.5) g.globalAlpha = 0.85;
      if (k === 'Sun') {
        g.globalAlpha = 0.9;
        g.drawImage(sprite('#fff0c8'), -w * 3, -w * 3, w * 6, w * 6);
        g.globalAlpha = 1;
      }
      g.drawImage(c, -w, -w, w * 2, w * 2);
      g.restore();
    }
  }

  labels(dt) {
    // strongest first; anything that would overlap waits, and names fade rather than flicker
    const g = this.g,
      put = [...(this.s.block || [])],
      seen = new Set();
    for (const l of this.want) l.pri += (this.lab.get(l.key)?.a || 0) * 3;
    this.want.sort((a, b) => b.pri - a.pri);
    const draw = (l, a) => {
      g.font = `${l.wt || 400} ${l.size}px Jost,"Century Gothic",sans-serif`;
      g.letterSpacing = (l.sp || 0) + 'px';
      g.fillStyle = `rgba(${l.col},${a * l.a})`;
      g.fillText(l.text, l.X, l.Y);
    };
    for (const l of this.want) {
      const k = l.text + l.size + (l.sp || 0);
      let w = this.w8.get(k);
      if (w == null) {
        g.font = `${l.wt || 400} ${l.size}px Jost,"Century Gothic",sans-serif`;
        g.letterSpacing = (l.sp || 0) + 'px';
        w = g.measureText(l.text).width;
        if (this.fonts) this.w8.set(k, w);
      }
      l.X = l.mid ? l.x - w / 2 : l.x + l.dx;
      l.Y = l.y + l.dy;
      if (!l.mid && l.x < 0) continue;
      if (!l.mid && l.X + w > this.w - 6 && l.x - l.dx - w > 0) l.X = l.x - l.dx - w;
      const b = [l.X - 3, l.Y - l.size, l.X + w + 3, l.Y + 5],
        hit = put.some((p) => p[0] < b[2] && p[2] > b[0] && p[1] < b[3] && p[3] > b[1]),
        o = this.lab.get(l.key) || { a: 0 };
      if (!hit) put.push(b);
      o.a = clamp(o.a + (hit ? -dt : dt) * (this.s.still ? 99 : 5), 0, 1);
      this.lab.set(l.key, o);
      seen.add(l.key);
      if (o.a > 0.02) draw(l, o.a);
    }
    for (const k of this.lab.keys()) if (!seen.has(k)) this.lab.delete(k);
    g.letterSpacing = '0px';
  }

  arrow(dt, time) {
    // the lecturer's light pointer
    const s = this.s,
      t = this.tip,
      g = this.g,
      o = s.point,
      p = o && this.proj(this.sky(s.sky.vec(o))),
      ok = p && this.on(p, -4);
    t.a = clamp(t.a + (ok ? dt * 3 : -dt * 4), 0, 1);
    if (ok) {
      const k = t.fresh || s.still ? 1 : 1 - Math.exp(-dt * 4.2);
      t.x += (p[0] - t.x) * k;
      t.y += (p[1] - t.y) * k;
      t.fresh = false;
    }
    if (t.a < 0.02) {
      t.fresh = !t.x;
      return;
    }
    const want = t.y > (s.bottom || this.h) - 90 ? -0.8 : 0.8,
      side = t.x > this.w - 120 ? Math.PI - want : want;
    t.r += (side - t.r) * Math.min(1, dt * 5);
    const gapPx = o?.body === 'Moon' ? 24 : o?.body ? 15 : 12,
      wob = s.still ? 0 : Math.sin(time * 2.1) * 2.2;
    g.save();
    g.translate(t.x, t.y);
    g.rotate(t.r);
    g.translate(gapPx + wob, 0);
    g.globalAlpha = t.a;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(21, -10.5);
    g.lineTo(17, -3.4);
    g.lineTo(54, -3.4);
    g.lineTo(54, 3.4);
    g.lineTo(17, 3.4);
    g.lineTo(21, 10.5);
    g.closePath();
    g.globalAlpha = t.a * 0.22;
    g.lineWidth = 11;
    g.strokeStyle = ROSE;
    g.stroke();
    g.globalAlpha = t.a;
    g.fillStyle = ROSE;
    g.fill();
    g.restore();
  }

  // What is under the cursor?
  pick(x, y, reach) {
    const s = this.s;
    let best = null,
      bd = 1e9;
    const tryIt = (o, v, bonus, r = 0) => {
      const h = this.sky(v);
      if (!this.shown(h)) return;
      const p = this.proj(h);
      if (!p) return;
      const d = Math.max(0, Math.hypot(p[0] - x, p[1] - y) - r);
      if (d < reach && d - bonus < bd) {
        bd = d - bonus;
        best = o;
      }
    };
    for (const k in s.bodies) {
      if (
        (k === 'Sun' && !s.layers.daylight) ||
        ((k === 'Neptune' || k === 'Uranus') && s.view.fov > 30)
      )
        continue;
      tryIt(s.bodies[k], s.sky.b[k].v, 14, k === 'Moon' || k === 'Sun' ? 13 : 0);
    }
    for (const o of this.named) if (o.m < s.lim + 0.3) tryIt(o, o.v, 6 - o.m * 1.6);
    if (s.layers.dso)
      for (const o of this.dso)
        if (o.mag != null && o.mag < (s.view.fov > 60 ? 4.6 : 9)) tryIt(o, o.v, 2 - o.mag * 0.8);
    return best;
  }
}
