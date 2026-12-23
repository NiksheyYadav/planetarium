// WebGL: the glow of the sky, the Milky Way, the stars, their trails and the skyline.
import { D, unit, clamp } from './sky.js';

const HEAD = `#version 300 es
precision highp float;`;
const SKY = `
uniform vec3 uSun,uMoon; uniform float uSunAlt,uMoonK,uCity;
vec3 sky(vec3 d){
  float h=max(d.z,0.);
  vec3 c=mix(vec3(.040,.108,.124),vec3(.010,.026,.040),pow(h,.42));
  c+=uCity*(vec3(.30,.19,.15)*exp(-h*4.2)+vec3(.05,.045,.05));
  float day=smoothstep(-7.,9.,uSunAlt), tw=exp(-pow((uSunAlt+4.)/6.2,2.));
  float a=dot(normalize(d.xy+1e-5),normalize(uSun.xy+1e-5))*.5+.5;
  c+=tw*(vec3(.05,.20,.25)*exp(-h*1.5)*(.35+.65*a)+mix(vec3(.98,.50,.36),vec3(.70,.30,.36),clamp(h*4.,0.,1.))*pow(a,3.)*exp(-h*6.5)*.95+vec3(.30,.15,.20)*pow(1.-a,2.)*exp(-pow((h-.14)*9.,2.))*.45);
  c=mix(c,mix(vec3(.60,.77,.82),vec3(.13,.33,.52),pow(h,.55)),day);
  float s=max(dot(d,uSun),0.); c+=(day*.7+tw*.3)*vec3(1.,.86,.66)*(pow(s,350.)*.8+pow(s,24.)*.16);
  float m=max(dot(d,uMoon),0.); c+=uMoonK*(1.-day)*(vec3(.36,.43,.42)*pow(m,140.)*.55+vec3(.18,.25,.27)*pow(m,14.)*.32+vec3(.035,.055,.062)*(.6+.4*m));
  return c;
}
vec3 tint(vec3 c,float r){ float l=dot(c,vec3(.35,.5,.15)); return mix(c,vec3(l*1.15,l*.13,l*.07),r); }
uniform vec2 uC; uniform float uH,uT; uniform mat3 uV; uniform float uRed;
vec3 ray(){ vec2 q=(gl_FragCoord.xy-uC)/uH*uT; float r=dot(q,q); return (vec3(2.*q,1.-r)/(1.+r))*uV; }`;
const QUAD = `#version 300 es
void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1); }`;
const BG =
  HEAD +
  SKY +
  `
uniform mat3 uM; uniform sampler2D uMw; uniform float uMwK; out vec4 o;
float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec3 d=ray(), e=d*uM; vec3 c=sky(d);
  float ra=atan(e.y,e.x); vec2 uv=vec2(.5-ra/6.2831853,.5-asin(clamp(e.z,-1.,1.))/3.14159265);
  vec3 m=pow(texture(uMw,uv).rgb,vec3(1.9)); float l=dot(m,vec3(.33)); m=mix(vec3(l),m,.75)*vec3(.92,1.,1.06);
  c+=m*uMwK*smoothstep(-.02,.32,d.z)*1.9;
  o=vec4(tint(c,uRed)+(n(gl_FragCoord.xy)-.5)/255.*1.6,1.); }`;
const LAND =
  HEAD +
  SKY +
  `
uniform sampler2D uLand; uniform float uDay; out vec4 o;
void main(){ vec3 d=ray(); float alt=asin(clamp(d.z,-1.,1.))*57.29578; if(alt>9.) discard;
  vec2 uv=vec2(atan(-d.y,d.x)/6.2831853,(9.-alt)/12.); vec2 dx=dFdx(uv),dy=dFdy(uv); dx.x-=round(dx.x); dy.x-=round(dy.x);
  vec3 t=textureGrad(uLand,vec2(uv.x,min(uv.y,.995)),dx,dy).rgb;
  vec3 hz=sky(normalize(vec3(d.xy,.02)));
  vec3 near=mix(vec3(.008,.024,.030),vec3(.10,.19,.17),uDay), mid=mix(mix(near,hz,.16),vec3(.16,.28,.24),uDay*.7), far=mix(mix(near,hz,.42),vec3(.30,.44,.44),uDay*.7);
  vec3 c=mix(mix(far,mid,t.g),near,t.b); float a=max(t.r,max(t.g,t.b));
  float win=clamp((t.b-t.g)*1.3-.1,0.,1.); c=mix(c,mix(vec3(.95,.72,.46),near*1.4,uDay),win*.85);
  c*=mix(1.,.55,smoothstep(0.,-50.,alt));
  o=vec4(tint(c,uRed)*a,a); }`;
const STAR_V =
  HEAD +
  `
in vec3 aP; in float aMag; in vec3 aCol; uniform mat3 uM,uV; uniform vec2 uC,uRes; uniform float uH,uT,uDpr,uLim,uZ,uTime,uTw,uAir,uGround; out vec3 vC; out float vA,vB;
void main(){ vec3 h=uM*aP, c=uV*h; gl_PointSize=1.; gl_Position=vec4(2.,2.,2.,1.); vA=0.; vB=0.; vC=aCol;
  if(c.z<-.92||(uGround>.5&&h.z<-.04)) return;
  vec2 q=uC+c.xy/(1.+c.z)/uT*uH; gl_Position=vec4(q/uRes*2.-1.,0.,1.);
  float s=max(h.z,0.), air=min(1./(s+.025*exp(-11.*s)),14.), m=aMag+uAir*.15*(air-1.);
  float a=clamp((uLim-m)*.75,0.,1.); if(a<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float z=4.6*pow(2.512,(2.-m)*.27)*uZ, k=min(1.,z/1.45); a*=k*k; z=max(z,1.45);
  float ph=aP.x*917.+aP.y*431.; a*=1.-uTw*clamp(air*.045,.04,.4)*(.5+.5*sin(uTime*(5.+3.*sin(ph))+ph*7.));
  vA=a; vB=clamp((3.2-m)*.3,0.,1.); gl_PointSize=min(z*3.4*uDpr,120.); }`;
const STAR_F =
  HEAD +
  `
in vec3 vC; in float vA,vB; uniform float uRed; out vec4 o;
void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float core=exp(-r*r*15.), halo=exp(-r*4.2)*(1.-r)*vB*.42;
  vec3 c=mix(vC,vec3(1.),core*.55)*core*1.15+vC*halo; c*=vA; float l=dot(c,vec3(.4,.4,.2)); o=vec4(mix(c,vec3(l*1.2,l*.2,l*.12),uRed),1.); }`;
const TRAIL_V =
  HEAD +
  `
in vec3 aP; in float aMag; in vec3 aCol; uniform mat3 uM,uV; uniform vec2 uC,uRes; uniform float uH,uT,uTrail,uGround; out vec4 vC;
void main(){ float f=float(gl_VertexID)/40., a=uTrail*f, s=sin(a), k=cos(a); vec3 p=vec3(aP.x*k-aP.y*s,aP.x*s+aP.y*k,aP.z), h=uM*p, c=uV*h;
  vC=vec4(aCol,(1.-f*.8)*clamp((5.2-aMag)*.28,.08,.85)); if(uGround>.5&&h.z<0.) vC.a=0.;
  if(c.z<-.9){ gl_Position=vec4(2.,2.,2.,1.); vC.a=0.; return; } gl_Position=vec4((uC+c.xy/(1.+c.z)/uT*uH)/uRes*2.-1.,0.,1.); }`;
const TRAIL_F =
  HEAD +
  `
in vec4 vC; uniform float uRed; out vec4 o; void main(){ vec3 c=vC.rgb*vC.a; float l=dot(c,vec3(.33)); o=vec4(mix(c,vec3(l*1.2,l*.2,l*.12),uRed),1.); }`;

export function starColour(bv) {
  // B−V colour index to a gently saturated colour
  const s = [
    [-0.4, 155, 188, 255],
    [0, 202, 220, 255],
    [0.3, 236, 241, 255],
    [0.6, 255, 246, 232],
    [1, 255, 222, 184],
    [1.5, 255, 192, 138],
    [2, 255, 164, 106],
  ];
  let i = 1;
  while (i < 6 && s[i][0] < bv) i++;
  const a = s[i - 1],
    b = s[i],
    t = clamp((bv - a[0]) / (b[0] - a[0]), 0, 1);
  return [1, 2, 3].map((k) => (a[k] + (b[k] - a[k]) * t) / 255);
}

// The skyline: far hills in red, trees in green, buildings in blue; lit windows punch out the green.
export function skyline(W) {
  const H = 512,
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.setTransform(W / 360, 0, 0, -H / 12, 0, (H * 9) / 12);
  g.globalCompositeOperation = 'lighter';
  let s = 7;
  const R = (a = 1, b = 0) => {
      s = (s * 16807) % 2147483647;
      return b + (a - b) * (s / 2147483647);
    },
    w = (x, k, p) => Math.sin(x * D * k + p);
  const ridge = (f, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, -4);
    for (let x = 0; x <= 360; x += 0.2) g.lineTo(x, f(x));
    g.lineTo(360, -4);
    g.fill();
  };
  const ball = (x, y, a, b = a) => {
      for (const o of x < 5 ? [0, 360] : x > 355 ? [0, -360] : [0]) {
        g.beginPath();
        g.ellipse(x + o, y, a, b, 0, 0, 7);
        g.fill();
      }
    },
    box = (x, y, a, b) => g.fillRect(x, y, a, b);
  const poly = (...p) => {
    g.beginPath();
    p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
  };
  ridge(
    (x) => 2.5 + 1.1 * w(x, 3, 1) + 0.55 * w(x, 7, 2) + 0.22 * w(x, 17, 0) + 0.09 * w(x, 43, 1),
    '#f00',
  );
  const base = (x) => 0.75 + 0.35 * w(x, 5, 3) + 0.16 * w(x, 13, 1);
  ridge(base, '#0f0');
  g.fillStyle = '#0f0';
  for (let i = 0; i < 900; i++) {
    const x = R(360),
      r = R(0.34, 0.1);
    ball(x, base(x) + r * 0.5, r, r * R(1.3, 0.8));
  }
  const gr = (x) => 0.12 + 0.1 * w(x, 4, 0) + 0.05 * w(x, 19, 2);
  g.fillStyle = '#0ff';
  ridge(gr, '#0ff');
  const win = [];
  g.fillStyle = '#0ff';
  const tree = (x, h) => {
    const y = gr(x);
    box(x - 0.035, y - 0.1, 0.07, h * 0.5);
    for (let i = 0; i < 16; i++) {
      const a = R(6.28),
        q = R(h * 0.3);
      ball(x + Math.cos(a) * q, y + h * 0.62 + Math.sin(a) * q * 1.05, h * R(0.2, 0.11));
    }
  };
  const poplar = (x, h) => {
    const y = gr(x);
    for (let i = 0; i < 9; i++)
      ball(
        x + R(0.05, -0.05),
        y + h * (0.14 + i * 0.095),
        h * 0.1 * Math.sin(0.6 + i * 0.27),
        h * 0.11,
      );
  };
  const fir = (x, h) => {
    const y = gr(x);
    for (let i = 0; i < 5; i++) {
      const b = y + h * i * 0.17,
        k = h * (0.23 - i * 0.038);
      poly([x - k, b], [x + k, b], [x, b + h * 0.34]);
    }
  };
  const house = (x, a, h) => {
    const y = gr(x) - 0.3;
    box(x, y, a, h + 0.3);
    poly(
      [x - 0.14, y + h + 0.3],
      [x + a + 0.14, y + h + 0.3],
      [x + a * 0.5, y + h + 0.3 + a * 0.36],
    );
    box(x + a * 0.72, y + h + 0.3, 0.16, a * 0.34);
    for (let i = 0; i < Math.floor(a / 0.5); i++)
      if (R() > 0.4) win.push([x + 0.2 + i * 0.48, y + 0.3 + h * 0.42, 0.17, 0.24]);
  };
  for (let i = 0; i < 64; i++) {
    const x = R(358, 2),
      k = R();
    k < 0.5
      ? tree(x, R(2.9, 1.2))
      : k < 0.75
        ? fir(x, R(3.2, 1.5))
        : [0, 0.65, 1.3].forEach((o) => poplar(x + o, R(3.3, 2.2)));
  }
  for (const x of [22, 25.4, 61, 97, 100.5, 104, 142, 168, 171.6, 236, 239, 276, 311, 314.6, 340])
    house(x, R(3, 1.8), R(1.4, 0.8));
  const dome = (x, k) => {
    const y = gr(x) - 0.2;
    box(x - 1.25 * k, y, 2.5 * k, 1.5 * k);
    box(x - 1.4 * k, y + 1.42 * k, 2.8 * k, 0.16 * k);
    g.beginPath();
    g.arc(x, y + 1.55 * k, 1.22 * k, 0, Math.PI);
    g.fill();
    g.save();
    g.translate(x + 0.3 * k, y + 2.3 * k);
    g.rotate(-0.7);
    box(-0.09 * k, 0, 0.18 * k, 1.05 * k);
    g.restore();
    win.push([x - 0.9 * k, y + 0.55 * k, 0.16, 0.3], [x - 0.5 * k, y + 0.55 * k, 0.16, 0.3]);
  };
  dome(206, 1.7);
  dome(212, 0.85); // the observatory, a little west of south
  {
    const x = 118,
      y = gr(x);
    poly([x - 0.55, y - 0.2], [x - 0.45, y - 0.2], [x - 0.25, y + 2.5], [x - 0.33, y + 2.5]);
    poly([x + 0.55, y - 0.2], [x + 0.45, y - 0.2], [x + 0.25, y + 2.5], [x + 0.33, y + 2.5]);
    box(x - 0.04, y - 0.2, 0.08, 2.7);
    box(x - 0.6, y + 2.45, 1.2, 0.85);
    poly([x - 0.72, y + 3.3], [x + 0.72, y + 3.3], [x, y + 3.85]);
  }
  {
    const x = 288,
      y = gr(x);
    box(x - 0.55, y - 0.2, 1.1, 2.2);
    poly([x - 0.7, y + 2], [x + 0.7, y + 2], [x, y + 4.3]);
    house(x + 0.4, 2.6, 1.2);
    win.push([x - 0.1, y + 1.3, 0.2, 0.34]);
  }
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#f0f';
  for (const [x, y, a, b] of win) box(x, y, a, b);
  const t = document.createElement('canvas');
  t.width = 1440;
  t.height = 240;
  const q = t.getContext('2d');
  q.drawImage(c, 0, 0, 1440, 240);
  const px = q.getImageData(0, 0, 1440, 240).data;
  const top = new Float32Array(1440);
  for (let x = 0; x < 1440; x++) {
    let y = 0;
    while (
      y < 239 &&
      Math.max(px[(y * 1440 + x) * 4], px[(y * 1440 + x) * 4 + 1], px[(y * 1440 + x) * 4 + 2]) < 110
    )
      y++;
    top[x] = 9 - y / 20;
  }
  return { canvas: c, top };
}

export function makeGL(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x));
      gl.attachShader(p, x);
    }
    ['aP', 'aMag', 'aCol'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const a = gl.getActiveUniform(p, i);
      u[a.name] = [gl.getUniformLocation(p, a.name), a.type];
    }
    return { p, u };
  };
  const P = {
    bg: prog(QUAD, BG),
    land: prog(QUAD, LAND),
    star: prog(STAR_V, STAR_F),
    trail: prog(TRAIL_V, TRAIL_F),
  };
  const set = (P, o) => {
    gl.useProgram(P.p);
    for (const k in P.u) {
      const [l, t] = P.u[k],
        v = o[k];
      if (v == null) continue;
      t === gl.FLOAT
        ? gl.uniform1f(l, v)
        : t === gl.FLOAT_VEC2
          ? gl.uniform2fv(l, v)
          : t === gl.FLOAT_VEC3
            ? gl.uniform3fv(l, v)
            : t === gl.FLOAT_MAT3
              ? gl.uniformMatrix3fv(l, true, v)
              : gl.uniform1i(l, v);
    }
  };
  const tex = (img, unit) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      unit ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
    );
    if (unit) gl.generateMipmap(gl.TEXTURE_2D);
  };
  const empty = gl.createVertexArray(),
    stars = gl.createVertexArray(),
    trails = gl.createVertexArray();
  let n = 0,
    nt = 0;
  return {
    max: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    milky: (i) => tex(i, 0),
    land: (i) => tex(i, 1),
    stars(rows) {
      // rows are sorted by brightness
      n = rows.length;
      nt = rows.findIndex((r) => r[2] > 4.7);
      const d = new Float32Array(n * 7);
      rows.forEach((r, i) => {
        d.set(unit(r[0], r[1]), i * 7);
        d[i * 7 + 3] = r[2];
        d.set(starColour(r[3]), i * 7 + 4);
      });
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      for (const [va, div] of [
        [stars, 0],
        [trails, 1],
      ]) {
        gl.bindVertexArray(va);
        [
          [0, 3, 0],
          [1, 1, 12],
          [2, 3, 16],
        ].forEach(([l, s, o]) => {
          gl.enableVertexAttribArray(l);
          gl.vertexAttribPointer(l, s, gl.FLOAT, false, 28, o);
          gl.vertexAttribDivisor(l, div);
        });
      }
    },
    draw(o) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(empty);
      set(P.bg, { ...o, uMw: 0 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      if (n) {
        if (o.uTrail > 0.004) {
          gl.bindVertexArray(trails);
          set(P.trail, o);
          gl.drawArraysInstanced(gl.LINE_STRIP, 0, 41, nt);
        }
        gl.bindVertexArray(stars);
        set(P.star, o);
        gl.drawArrays(gl.POINTS, 0, n);
      }
      if (o.uGround > 0.5) {
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(empty);
        set(P.land, { ...o, uLand: 1 });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    },
  };
}
