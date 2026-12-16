import { makeSculpture } from './sculpture.js';

const TAU = Math.PI * 2;
const TA = Math.PI / 5;
const MIN_PITCH = -0.36;
const MAX_PITCH = 0.56;
const DEFAULT_PITCH = 0.15;
const STRIDE = 10;
const KIND = { leaf: 0, glitter: 1, ribbon: 2, ornament: 3, star: 4, flare: 5, ground: 6, snow: 7, halo: 8 };
const THEMES = {
  gold: ['278252', 'b4c986', 'e1902d', 'ffd17f', 'fff1c0'],
  ice: ['226d88', '8bcfcf', '46a8e0', '87dfff', 'e1fcff'],
  rose: ['7c3e5b', 'd895aa', 'd65e80', 'ffadbf', 'ffe4e5'],
};
const palette = (theme) => (THEMES[theme] || THEMES.gold).map((hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function makePoints() {
  const data = [];
  const random = seededRandom(12252026);
  const range = (min, max) => mix(min, max, random());
  const jitter = () => (random() + random() + random() - 1.5) * .8;
  const radial = (t) => 2.08 * Math.pow(1 - t, 1.07) + 0.035;
  const pitch = (t, a) => (t * 7.7 + Math.sin(a * 5 + t * 8) * .095 + 1) % 1;

  function add(x, y, z, size, kind, tone, alpha) {
    const angle = random() * TAU;
    const vertical = range(-1, 1);
    const r = mix(0.96, 3.65, Math.pow(random(), 0.63));
    const ring = r * Math.sqrt(1 - vertical * vertical);
    data.push(x, y, z,
      Math.cos(angle) * ring * 1.21 + x * .29,
      vertical * r * .85 + y * .18,
      Math.sin(angle) * ring * .74 + z * .12,
      size, kind, tone, alpha);
  }

  // Dense tapered needles form overlapping boughs around the full tree.
  for (let i = 0; i < 10600; i++) {
    const t = Math.pow(random(), 1.32);
    const y = mix(-2.14, 2.63, t);
    const a = random() * TAU;
    const level = pitch(t, a);
    const bough = 0.80 + 0.24 * Math.pow(1 - level, .72) + .055 * Math.sin(a * 7 + t * 20) + .028 * Math.sin(a * 13 + t * 9);
    const radius = radial(t) * bough * Math.pow(random(), .29);
    const size = range(1.35, 2.95) * (i % 13 === 0 ? 1.47 : 1);
    const tone = Math.pow(random(), 1.8);
    add(radius * Math.cos(a), y + jitter() * .080, radius * Math.sin(a), size, KIND.leaf, tone, range(.23, .77));
  }
  for (let i = 0; i < 1580; i++) {
    const t = Math.pow(random(), 1.3);
    const y = mix(-2.12, 2.60, t);
    const a = random() * TAU;
    const level = pitch(t, a);
    const radius = radial(t) * (0.81 + .23 * (1 - level) + .06 * Math.sin(a * 7 + t * 20)) * range(.88, 1.13);
    add(radius * Math.cos(a), y + jitter() * .10, radius * Math.sin(a), range(1.10, 3.50), KIND.glitter, random(), range(.27, .85));
  }
  for (let i = 0; i < 580; i++) {
    const a = random() * TAU;
    const q = random();
    const r = range(.04, .19) + .16 * Math.pow(1 - q, 4);
    add(Math.cos(a) * r, mix(-2.62, -1.98, q), Math.sin(a) * r, range(1.2, 2.95), KIND.leaf, .11 + random() * .3, range(.14, .51));
  }

  // A long garland made of a bright filament and a wider bed of flecks.
  for (let i = 0; i < 2130; i++) {
    const t = i < 1130 ? (i + random()) / 1130 : range(0, 1);
    const a = t * TAU * 3.64 + 0.52;
    const r = radial(t) * 1.034 + .045;
    const dust = i < 1130 ? .018 : .14;
    const spread = r + jitter() * dust;
    const y = mix(-2.04, 2.45, t) + .038 * Math.sin(t * TAU * 5.1) + jitter() * dust;
    add(spread * Math.cos(a), y, spread * Math.sin(a), i < 1130 ? range(1.4, 3.80) : range(1.15, 2.95), KIND.ribbon, random(), i < 1130 ? range(.46, .90) : range(.12, .57));
  }

  for (let i = 0; i < 108; i++) {
    const t = range(.025, .93);
    const a = i * 2.39996 + jitter() * .34;
    const y = mix(-2.06, 2.55, t);
    const r = radial(t) * range(.88, 1.04);
    const x = r * Math.cos(a), z = r * Math.sin(a);
    const tone = random();
    add(x, y, z, range(4.8, 12.7), KIND.ornament, tone, range(.68, .97));
    if (i % 8 === 0) add(x, y, z, range(13, 22), KIND.flare, tone, range(.27, .52));
  }

  // The five-point star is modeled in 3D and faces the viewer.
  const starPoints = Array.from({ length: 10 }, (_, i) => {
    const a = i * TA + Math.PI * .5;
    const r = i % 2 ? .164 : .438;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  for (let i = 0; i < 620; i++) {
    const edge = Math.floor(random() * 10);
    const a = starPoints[edge], b = starPoints[(edge + 1) % 10];
    const along = random();
    const fill = i < 360 ? range(.95, 1.053) : Math.pow(random(), .55);
    const x = mix(a[0], b[0], along) * fill;
    const y = mix(a[1], b[1], along) * fill;
    add(x + jitter() * .013, 2.83 + y + jitter() * .013, jitter() * .051 + .31, range(1.6, 3.82), KIND.star, random(), range(.26, .87));
  }
  add(0, 2.865, .34, 88, KIND.flare, .94, .90);
  add(0, 2.865, .35, 46, KIND.ornament, 1, .48);
  for (let i = 0; i < 145; i++) {
    const a = random() * TAU;
    const r = range(.10, .65);
    add(Math.cos(a) * r, 2.83 + Math.sin(a) * r, jitter() * .4 + .27, range(1.1, 2.65), KIND.star, random(), range(.09, .44));
  }

  for (let i = 0; i < 730; i++) {
    const a = random() * TAU;
    const r = i < 470 ? Math.sqrt(random()) * 2.87 : range(2.38, 2.68);
    const y = -2.66 + jitter() * .095;
    add(r * Math.cos(a), y, r * Math.sin(a), range(1.2, 3.1), KIND.ground, random(), range(.16, .75));
  }
  add(0, -2.72, .0, 222, KIND.halo, .30, .65);
  add(0, -2.72, .0, 138, KIND.halo, .64, .54);

  for (let i = 0; i < 405; i++) {
    const x = range(-6.6, 6.6), y = range(-3.75, 3.75), z = range(-2.3, 2.15);
    // The slightly brighter flakes near the tree provide a sense of depth.
    const tone = random();
    add(x, y, z, range(1.12, 3.40) + (i % 33 === 0 ? 4.25 : 0), KIND.snow, tone, range(.18, .71));
  }
  return new Float32Array(data);
}

const vertexSource = `
attribute vec3 a_pos;
attribute vec3 a_burst;
attribute vec4 a_details;
uniform vec2 u_viewport;
uniform vec2 u_camera;
uniform float u_time;
uniform mediump float u_burst;
uniform float u_scale;
uniform float u_offset;
uniform float u_dpr;
uniform float u_maxSize;
varying vec4 v_data;
varying float v_light;

void main() {
  float kind = a_details.y;
  float tone = a_details.z;
  float phase = a_pos.x * 9.59 + a_pos.y * 5.12 + a_pos.z * 8.36;
  vec3 p = a_pos;
  if (kind == 7.0) {
    p.y = mod(p.y + 3.75 - u_time * (0.073 + tone * 0.23), 7.5) - 3.75;
    p.x += sin(u_time * 0.34 + phase) * (0.22 + tone * 0.13);
    p.z += cos(u_time * 0.21 + phase) * 0.16;
  } else if (kind < 6.0) {
    vec3 destination = a_burst + vec3(sin(u_time * .49 + phase), cos(u_time * .51 + phase), sin(u_time * .44 + phase)) * 0.14;
    float stagger = clamp(tone * 0.17 + 0.04, 0.0, 0.2);
    float flight = smoothstep(stagger, 1.0, u_burst);
    p = mix(p, destination, flight);
    if (kind == 4.0 || kind == 5.0 && a_pos.y > 2.65 || kind == 3.0 && a_pos.y > 2.65) {
      float y = u_camera.x * flight;
      p.xz = vec2(cos(y)*p.x - sin(y)*p.z, sin(y)*p.x + cos(y)*p.z);
    } else {
      p.xz = vec2(cos(u_camera.x)*p.x - sin(u_camera.x)*p.z, sin(u_camera.x)*p.x + cos(u_camera.x)*p.z);
    }
  }
  float depth = p.y * sin(u_camera.y) + p.z * cos(u_camera.y);
  float ry = p.y * cos(u_camera.y) - p.z * sin(u_camera.y);
  float perspective = 10.5 / (10.5 - depth);
  vec2 viewportPosition = (vec2(p.x, ry - .20) * perspective * u_scale - vec2(0.0, u_offset)) / u_viewport;
  float z = kind == 8.0 ? .55 : kind >= 4.0 && a_pos.y > 2.54 ? -.37 : -depth * .084;
  gl_Position = vec4(viewportPosition * 2.0, z, 1.0);
  gl_PointSize = clamp(a_details.x * u_dpr * perspective, 1.0, u_maxSize);
  float blink = 0.86 + 0.14 * sin(phase + u_time * (1.2 + tone * 1.9));
  float depthLight = clamp(0.87 + depth * 0.16, 0.41, 1.14);
  if (kind == 2.0) depthLight = 0.30 + 0.74 * smoothstep(-0.63, 1.16, depth);
  if (kind == 6.0) depthLight *= 1.0 - u_burst * .53;
  if (kind == 8.0) depthLight *= 1.0 - u_burst * .65;
  if (kind == 0.0 && u_burst > 0.0) depthLight += u_burst * .08;
  v_data = a_details;
  v_light = blink * depthLight;
}
`;

const fragmentSource = `
precision mediump float;
uniform vec3 u_colors[5];
uniform mediump float u_burst;
varying vec4 v_data;
varying float v_light;

void main() {
  vec2 xy = gl_PointCoord * 2.0 - 1.0;
  float radius = length(xy);
  float kind = v_data.y;
  float seed = v_data.z;
  vec3 ink = mix(u_colors[0], u_colors[1], seed * .94);
  float a = (1.0 - smoothstep(0.06, .92, radius)) * 0.84;
  if (kind == 1.0) {
    ink = mix(u_colors[1], u_colors[3], smoothstep(.40, .95, seed));
    a = 1.0 - smoothstep(0.11, .89, radius);
  } else if (kind == 2.0) {
    ink = mix(u_colors[2], u_colors[4], seed * .88);
    a = 1.0 - smoothstep(0.06, .87, radius);
  } else if (kind == 3.0) {
    ink = mix(mix(u_colors[2], u_colors[3], seed), u_colors[4], .85 * (1.0 - smoothstep(0.04, .37, radius)));
    a = .82 * exp(-radius * radius * 18.0) + .26 * exp(-radius * radius * 4.5) * (1.0 - smoothstep(.61, 1., radius));
  } else if (kind == 4.0) {
    ink = mix(u_colors[3], u_colors[4], seed * .79);
    a = 1. - smoothstep(.09, .92, radius);
  } else if (kind == 5.0) {
    ink = mix(u_colors[3], u_colors[4], 1.0 - smoothstep(.02, .42, radius));
    vec2 axes = abs(xy);
    float rays = .45 * exp(-axes.x * 36.0 - axes.y * 1.8) + .39 * exp(-axes.y * 37.0 - axes.x * 2.7);
    float diagonal = .1 * exp(-abs(axes.x - axes.y) * 57.0 - radius * 6.0);
    float glow = .22 * exp(-radius * radius * 7.0) + .23 * exp(-radius * radius * 35.0);
    a = (rays + diagonal + glow) * (1.0 - smoothstep(.67, 1., radius));
  } else if (kind == 6.0) {
    ink = mix(u_colors[2], u_colors[3], seed);
    a *= .72;
  } else if (kind == 7.0) {
    ink = mix(u_colors[1], u_colors[4], seed * .74);
    a = .72 * exp(-radius * radius * 8.0) * (1.0 - smoothstep(.6, 1., radius));
  } else if (kind == 8.0) {
    ink = mix(u_colors[2], u_colors[3], seed);
    float r = length(vec2(xy.x, xy.y * 5.4));
    a = exp(-r * r * 3.7) * .105 * (1.0 - smoothstep(.66, 1., r));
  }
  a = clamp(a * v_data.w * v_light, 0.0, 1.0);
  if (kind < 2.0) a *= .25 + .75 * smoothstep(.05,.50,u_burst);
  if (kind == 4.0) a *= .50 + .50 * smoothstep(.05,.50,u_burst);
  if (a < .003) discard;
  gl_FragColor = vec4(ink * a, a);
}
`;

function webglRenderer(gl, points) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      throw new Error(message || 'Could not compile particle shader.');
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(message || 'Could not create particle shader.');
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  const attrs = [['a_pos', 3, 0], ['a_burst', 3, 3], ['a_details', 4, 6]]
    .map(([name, ...values]) => [gl.getAttribLocation(program, name), ...values]);
  const uniforms = Object.fromEntries(['viewport', 'camera', 'time', 'burst', 'scale', 'offset', 'dpr', 'maxSize', 'colors'].map((key) => [key, gl.getUniformLocation(program, `u_${key}${key === 'colors' ? '[0]' : ''}`)]));
  const sculpture = makeSculpture(gl);
  gl.clearColor(0, 0, 0, 0);
  gl.useProgram(program);
  gl.uniform1f(uniforms.maxSize, gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1]);
  const bg = new Float32Array(15);
  return {
    draw(s) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      sculpture.draw(s);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      if (s.burst > .22) gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (const [at, length, position] of attrs) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, length, gl.FLOAT, false, STRIDE * 4, position * 4);
      }
      gl.uniform2f(uniforms.viewport, s.width, s.height);
      gl.uniform2f(uniforms.camera, s.yaw, s.pitch);
      gl.uniform1f(uniforms.time, s.time);
      gl.uniform1f(uniforms.burst, s.burst);
      gl.uniform1f(uniforms.scale, s.scale);
      gl.uniform1f(uniforms.offset, s.offset);
      gl.uniform1f(uniforms.dpr, s.dpr);
      for (let i = 0; i < 5; i++) bg.set(s.colors[i], i * 3);
      gl.uniform3fv(uniforms.colors, bg);
      gl.drawArrays(gl.POINTS, 0, points.length / STRIDE);
    },
    destroy() {
      sculpture.destroy();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function paintFallbackSculpture(ctx, s) {
  const fade = clamp(1 - s.burst / .47, 0, 1);
  if (fade <= 0) return;
  const shades = s.theme === 'ice' ? ['#0a2028', '#3c6f72', '#123d4a'] :
    s.theme === 'rose' ? ['#250f19', '#75445d', '#482837'] : ['#10281d', '#407051', '#1d4936'];
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(s.width * .5, s.height * .5 + s.offset + s.scale * .2);
  ctx.scale(s.scale, -s.scale);
  ctx.fillStyle = '#352a1d';
  ctx.fillRect(-.1, -2.68, .2, .57);
  const treeFill = ctx.createLinearGradient(-2.1, 0, 2.1, 0);
  treeFill.addColorStop(0, shades[0]);
  treeFill.addColorStop(.34, shades[1]);
  treeFill.addColorStop(.65, shades[2]);
  treeFill.addColorStop(1, shades[0]);
  for (let i = 0; i < 20; i++) {
    const t = i / 20;
    const y = mix(-2.12, 2.47, t);
    const r = 2.10 * Math.pow(1 - t, 1.06);
    ctx.beginPath();
    ctx.moveTo(0, y + mix(.75, .30, t));
    ctx.quadraticCurveTo(-r * .30, y + .13, -r, y - .06);
    for (let j = 0; j <= 12; j++) {
      const x = mix(-r, r, j / 12);
      const drop = j % 2 === 0 ? .12 : .02;
      ctx.lineTo(x, y - drop - .09 * Math.cos(x * 12 + s.yaw + i));
    }
    ctx.quadraticCurveTo(r * .39, y + .12, 0, y + mix(.75, .30, t));
    ctx.fillStyle = treeFill;
    ctx.fill();
    ctx.strokeStyle = '#a0b58c25';
    ctx.lineWidth = .009;
    ctx.stroke();
  }
  for (let i = 0; i < 61; i++) {
    const t = (i + .5) / 66, a = i * 2.399963 + s.yaw;
    if (Math.sin(a) < -.06) continue;
    const x = Math.cos(a) * (2.11 * Math.pow(1 - t, 1.07) + .03);
    const y = mix(-2.08, 2.34, t) - Math.sin(a) * .10;
    const r = (.078 + .048 * (.5 + .5 * Math.cos(i * 12.64))) * (1 - t * .49);
    const bauble = ctx.createRadialGradient(x - r * .32, y + r * .29, 0, x, y, r * 1.05);
    bauble.addColorStop(0, '#fff3c9');
    bauble.addColorStop(.28, i % 3 === 0 ? '#c65f61' : '#e2bd6d');
    bauble.addColorStop(1, i % 3 === 0 ? '#6e283b' : '#79603a');
    ctx.fillStyle = bauble;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#d5b16c';
    ctx.fillRect(x - r * .27, y + r * .86, r * .54, r * .25);
  }
  const presents = [[-1.42,.62,.54,'#933c49'],[1.39,.51,.53,'#75563c'],[-.62,.65,.46,'#d6b279'],[.63,.56,.58,'#85384b'],[.06,.38,.35,'#316250']];
  for (const [x,w,h,tint] of presents) {
    const y = -2.75 + Math.abs(x) * .08;
    ctx.fillStyle = tint;
    ctx.fillRect(x - w * .5, y, w, h);
    ctx.fillStyle = '#100d0b3b';
    ctx.fillRect(x + w * .26, y, w * .24, h);
    ctx.fillStyle = '#d8b26a';
    ctx.fillRect(x - .04, y, .08, h);
    ctx.fillRect(x - w * .5, y + h - .08, w, .075);
  }
  const gold = ctx.createLinearGradient(-.28, 2.70, .25, 3.17);
  gold.addColorStop(0, '#ad722d');
  gold.addColorStop(.49, '#ffe09a');
  gold.addColorStop(.61, '#e5ac60');
  gold.addColorStop(1, '#fff4ba');
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i * TA + Math.PI / 2, r = i % 2 ? .164 : .438;
    ctx.lineTo(Math.cos(a) * r, 2.78 + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.restore();
}

function canvasRenderer(ctx, points) {
  const variants = 9;
  const atlas = new Map();
  const sprite = (kind, tone, colors) => {
    const index = Math.round(tone * (variants - 1));
    const key = kind * variants + index;
    if (atlas.has(key)) return atlas.get(key);
    const t = index / (variants - 1);
    const [low, high] = [
      [0, 1], [1, 3], [2, 4], [2, 4], [3, 4], [3, 4], [2, 3], [1, 4], [2, 3],
    ][kind];
    const rgb = colors[low].map((v, i) => Math.round(mix(v, colors[high][i], t) * 255)).join(',');
    const size = kind === KIND.flare || kind === KIND.halo ? 96 : 24;
    const tile = document.createElement('canvas');
    tile.width = tile.height = size;
    const pen = tile.getContext('2d');
    const r = size / 2;
    if (kind === KIND.halo) {
      pen.translate(0, r * .82);
      pen.scale(1, .18);
    }
    const gradient = pen.createRadialGradient(r, r, 0, r, r, r);
    const diffuse = kind === KIND.halo || kind === KIND.flare || kind === KIND.ornament;
    gradient.addColorStop(0, `rgba(${rgb},${kind === KIND.halo ? .25 : 1})`);
    gradient.addColorStop(.32, `rgba(${rgb},${kind === KIND.halo ? .15 : diffuse ? .46 : .75})`);
    gradient.addColorStop(.65, `rgba(${rgb},${kind === KIND.halo ? .06 : .17})`);
    gradient.addColorStop(1, `rgba(${rgb},0)`);
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, size, size);
    if (kind === KIND.flare) {
      pen.strokeStyle = `rgba(${rgb},.60)`;
      pen.beginPath();
      pen.moveTo(r, r * .23);
      pen.lineTo(r, r * 1.77);
      pen.moveTo(r * .33, r);
      pen.lineTo(r * 1.67, r);
      pen.stroke();
    }
    atlas.set(key, tile);
    return tile;
  };

  let theme;
  return {
    draw(s) {
      if (theme !== s.theme) {
        atlas.clear();
        theme = s.theme;
      }
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      ctx.clearRect(0, 0, s.width, s.height);
      ctx.globalCompositeOperation = 'source-over';
      paintFallbackSculpture(ctx, s);
      ctx.globalCompositeOperation = 'lighter';
      const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
      for (let i = 0; i < points.length; i += STRIDE) {
        const kind = points[i + 7];
        const tone = points[i + 8];
        if ((kind === KIND.leaf || kind === KIND.glitter) && i % 30 !== 0) continue;
        const a = points[i + 9];
        let x = points[i], y = points[i + 1], z = points[i + 2];
        const phase = x * 9.59 + y * 5.12 + z * 8.36;
        if (kind === KIND.snow) {
          y = ((y + 3.75 - s.time * (.073 + tone * .23)) % 7.5 + 7.5) % 7.5 - 3.75;
          x += Math.sin(s.time * .34 + phase) * (.22 + tone * .13);
        } else if (kind < KIND.ground) {
          const star = kind === KIND.star || y > 2.65 && (kind === KIND.flare || kind === KIND.ornament);
          const stagger = tone * .17 + .04;
          const f = clamp((s.burst - stagger) / (1 - stagger), 0, 1);
          const t = f * f * (3 - 2 * f);
          x = mix(x, points[i + 3] + Math.sin(s.time * .49 + phase) * .14, t);
          y = mix(y, points[i + 4] + Math.cos(s.time * .51 + phase) * .14, t);
          z = mix(z, points[i + 5], t);
          const cos = star ? Math.cos(s.yaw * t) : cy;
          const sin = star ? Math.sin(s.yaw * t) : sy;
          const rx = cos * x - sin * z;
          z = sin * x + cos * z;
          x = rx;
        }
        const depth = y * sp + z * cp;
        const ry = y * cp - z * sp;
        const perspective = 10.5 / (10.5 - depth);
        const dx = s.width * .5 + x * perspective * s.scale;
        const dy = s.height * .5 - (ry - .20) * perspective * s.scale + s.offset;
        if (dx < -100 || dx > s.width + 100 || dy < -100 || dy > s.height + 100) continue;
        const size = points[i + 6] * perspective * (kind < KIND.ribbon ? 1.25 : 1);
        const blink = .86 + .14 * Math.sin(phase + s.time * (1.2 + tone * 1.9));
        let light = clamp(.87 + depth * .16, .41, 1.14);
        if (kind === KIND.ribbon) light = .3 + .74 * clamp((depth + .63) / 1.79, 0, 1);
        if (kind === KIND.ground || kind === KIND.halo) light *= 1 - s.burst * .55;
        ctx.globalAlpha = clamp(a * light * blink, 0, 1);
        ctx.drawImage(sprite(kind, tone, s.colors), dx - size / 2, dy - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    },
    destroy() { atlas.clear(); },
  };
}

/** Attach the particle sculpture to an existing canvas. Pointer/keyboard controls live in the page. */
export function createScene(canvas, { reducedMotion = false, initialScattered = false, immersive = true } = {}) {
  const points = makePoints();
  const attrs = { alpha: true, antialias: true, depth: true, stencil: false, powerPreference: 'low-power', premultipliedAlpha: true };
  const gl = canvas.getContext('webgl', attrs);
  let renderer = gl ? webglRenderer(gl, points) : null;
  if (!renderer) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (ctx) renderer = canvasRenderer(ctx, points);
  }
  let goal = initialScattered ? 1 : 0;
  const state = { width: 0, height: 0, dpr: 1, scale: 1, offset: 0, time: 0, burst: goal, yaw: -.27, pitch: DEFAULT_PITCH, colors: palette('gold'), theme: 'gold' };
  let paused = false;
  let destroyed = false;
  let angle = state.yaw;
  let pitch = state.pitch;
  let nextFrame = 0;
  let previous = 0;
  let turnHold = 0;

  function measure() {
    const { width, height } = canvas.getBoundingClientRect();
    if (width < 2 || height < 2) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3500000 / (width * height)));
    state.width = width;
    state.height = height;
    state.dpr = dpr;
    state.scale = immersive ? Math.min(height * .102, width * .191) : Math.min(height * .129, width * .187);
    state.offset = immersive ? height * .045 : 0;
    if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr);
    if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr);
    return true;
  }

  function draw() {
    if (!destroyed && renderer && state.width > 0) renderer.draw(state);
  }

  function queue() {
    if (!nextFrame && renderer && !paused && !reducedMotion && !destroyed) nextFrame = requestAnimationFrame(frame);
  }

  function frame(now) {
    nextFrame = 0;
    if (!renderer || paused || reducedMotion || destroyed) return;
    const dt = previous ? Math.min((now - previous) / 1000, .05) : 0;
    previous = now;
    state.time += dt;
    if (now > turnHold) angle += dt * (goal ? .057 : .146);
    const ease = 1 - Math.exp(-8.5 * dt);
    state.yaw += (angle - state.yaw) * ease;
    state.pitch += (pitch - state.pitch) * ease;
    state.burst += (goal - state.burst) * (1 - Math.exp(-3.9 * dt));
    if (Math.abs(goal - state.burst) < .001) state.burst = goal;
    draw();
    queue();
  }

  function resize() {
    if (measure()) draw();
    queue();
  }

  function refresh() {
    if (paused || reducedMotion) {
      state.yaw = angle;
      state.pitch = pitch;
      state.burst = goal;
      draw();
    }
    queue();
  }

  function lost(event) {
    event.preventDefault();
    renderer = null;
    if (nextFrame) cancelAnimationFrame(nextFrame);
    nextFrame = 0;
    previous = 0;
  }

  function restored() {
    if (gl && !destroyed) {
      renderer = webglRenderer(gl, points);
      resize();
    }
  }

  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (observer) observer.observe(canvas);
  window.addEventListener('resize', resize, { passive: true });
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  resize();

  return {
    setScattered(value) { goal = value ? 1 : 0; refresh(); },
    setTheme(value) {
      state.theme = Object.hasOwn(THEMES, value) ? value : 'gold';
      state.colors = palette(state.theme);
      refresh();
    },
    resetView() {
      angle = -.27;
      state.yaw -= Math.round((state.yaw - angle) / TAU) * TAU;
      pitch = DEFAULT_PITCH;
      turnHold = performance.now() + 800;
      refresh();
    },
    rotate(deltaX, deltaY) {
      angle += deltaX * .0075;
      pitch = clamp(pitch + deltaY * .0045, MIN_PITCH, MAX_PITCH);
      turnHold = performance.now() + 720;
      refresh();
    },
    setPaused(value) {
      paused = !!value;
      if (paused && nextFrame) cancelAnimationFrame(nextFrame);
      if (paused) nextFrame = 0;
      previous = 0;
      queue();
    },
    destroy() {
      destroyed = true;
      if (nextFrame) cancelAnimationFrame(nextFrame);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      renderer?.destroy();
    },
  };
}
