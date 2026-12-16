// Keep the preview usable when index.html is opened directly from disk.
window.ChristmasScene = (() => {
const TAU = Math.PI * 2;
const MIN_PITCH = -0.36;
const MAX_PITCH = 0.56;
const DEFAULT_PITCH = 0.22;
const GATHER_SECONDS = 5.2;
const SCATTER_SECONDS = 1.65;
const STRIDE = 10;
const KIND = { leaf: 0, glitter: 1, ribbon: 2, ornament: 3, star: 4, flare: 5, ground: 6, snow: 7, halo: 8, bloom: 9, glint: 10, reflection: 11 };
const THEMES = {
  gold: ['278252', 'b4c986', 'e1902d', 'ffd17f', 'fff1c0'],
  ice: ['226d88', '8bcfcf', '46a8e0', '87dfff', 'e1fcff'],
  rose: ['7c3e5b', 'd895aa', 'd65e80', 'ffadbf', 'ffe4e5'],
  twilight: ['9b3a72', 'e79ac6', 'a84085', 'f3c8b2', 'fff3db'],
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
  const radial = (t) => 1.94 * Math.pow(1 - t, 1.07) + 0.035;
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
  for (let i = 0; i < 35000; i++) {
    const t = Math.pow(random(), 1.15);
    const y = mix(-2.14, 2.63, t);
    const a = random() * TAU;
    const level = pitch(t, a);
    const bough = .78 + .29 * Math.pow(1 - level, .52) + .067 * Math.sin(a * 7 + t * 20) + .037 * Math.sin(a * 13 + t * 9);
    const radius = radial(t) * bough * Math.pow(random(), .22);
    const size = range(.93, 2.25) * (i % 23 === 0 ? 1.44 : 1);
    const tone = Math.pow(random(), 1.8);
    add(radius * Math.cos(a), y + jitter() * .145, radius * Math.sin(a), size, KIND.leaf, tone, range(.24, .73));
  }
  for (let i = 0; i < 4100; i++) {
    const t = Math.pow(random(), 1.3);
    const y = mix(-2.12, 2.60, t);
    const a = random() * TAU;
    const level = pitch(t, a);
    const radius = radial(t) * (0.81 + .23 * (1 - level) + .06 * Math.sin(a * 7 + t * 20)) * range(.88, 1.13);
    add(radius * Math.cos(a), y + jitter() * .17, radius * Math.sin(a), range(.75, 2.32), KIND.glitter, random(), range(.24, .65));
  }
  for (let i = 0; i < 6200; i++) {
    const t = Math.pow(random(), 1.21);
    const a = t * TAU * 8.2 + .44 + jitter() * 2.2;
    const r = radial(t) * range(.60, 1.02);
    add(r * Math.cos(a), mix(-2.12, 2.54, t) + jitter() * .19, r * Math.sin(a), range(.72, 2.27), KIND.glitter, random() ** 1.8, range(.13, .54));
  }
  for (let i = 0; i < 580; i++) {
    const a = random() * TAU;
    const q = random();
    const r = range(.04, .19) + .16 * Math.pow(1 - q, 4);
    add(Math.cos(a) * r, mix(-2.62, -1.98, q), Math.sin(a) * r, range(1.2, 2.95), KIND.leaf, .11 + random() * .3, range(.14, .51));
  }

  // A long garland made of a bright filament and a wider bed of flecks.
  for (let i = 0; i < 2980; i++) {
    const t = i < 1680 ? (i + random()) / 1680 : range(0, 1);
    const a = t * TAU * 5.30 + 0.52;
    const r = radial(t) * 1.034 + .045;
    const dust = i < 1680 ? .013 : .15;
    const spread = r + jitter() * dust;
    const y = mix(-2.04, 2.45, t) + .038 * Math.sin(t * TAU * 5.1) + jitter() * dust;
    const light = .46 + .54 * Math.pow(.5 + .5 * Math.sin(42 * t + 2.15), 5);
    add(spread * Math.cos(a), y, spread * Math.sin(a), i < 1680 ? range(1.12, 2.74) : range(.8, 2.1), KIND.ribbon, random(), light * (i < 1680 ? range(.53, .94) : range(.12, .55)));
  }

  for (let i = 0; i < 48; i++) {
    const t = range(.025, .93);
    const a = i * 2.39996 + jitter() * .34;
    const y = mix(-2.06, 2.55, t);
    const r = radial(t) * range(.88, 1.04);
    const x = r * Math.cos(a), z = r * Math.sin(a);
    const tone = random();
    add(x, y, z, range(2.8, 6.7), KIND.ornament, tone, range(.38, .78));
    if (i % 8 === 0) add(x, y, z, range(13, 22), KIND.flare, tone, range(.27, .52));
  }

  for (let i = 0; i < 145; i++) {
    const a = random() * TAU;
    const r = range(.06, .3);
    add(Math.cos(a) * r, 2.76 + Math.sin(a) * r, jitter() * .4 + .12, range(.85, 1.85), KIND.star, random(), range(.09, .38));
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

  // A soft aureole supports the star without filling the silhouette behind it.
  add(0, 2.865, .34, 140, KIND.bloom, .14, .32);

  // Shore the golden thread up with discrete lights so the halo never looks solid.
  for (let i = 0; i < 65; i++) {
    const t = (i + .36) / 72;
    const a = t * TAU * 5.30 + .52;
    const r = radial(t) * 1.034 + .056;
    const y = mix(-2.04, 2.45, t) + .038 * Math.sin(t * TAU * 5.1);
    add(r * Math.cos(a), y, r * Math.sin(a), range(3.5, 7.2), KIND.ornament, range(.53, .97), range(.35, .66));
    if (i % 7 === 0) add(r * Math.cos(a), y, r * Math.sin(a), range(7, 16), KIND.glint, random(), range(.43, .72));
  }
  for (let i = 0; i < 27; i++) {
    const t = range(.075, .84);
    const a = i * 2.39996 + jitter() * .53;
    const r = radial(t) * range(.82, 1.21);
    add(r * Math.cos(a), mix(-2.18, 2.41, t), r * Math.sin(a), range(12, 23), KIND.glint, random(), range(.32, .63));
  }
  // Small warm reflections break into separate flecks rather than a flat floor disk.
  for (let i = 0; i < 224; i++) {
    const a = range(0, TAU);
    const r = 2.68 * Math.pow(random(), .72) + .19;
    add(r * Math.cos(a), -2.75 + jitter() * .04, r * Math.sin(a), range(3, 11), KIND.reflection, random(), range(.16, .49));
  }
  add(.14, -2.82, .49, 335, KIND.halo, .31, .71);
  add(-.32, -2.81, .30, 231, KIND.halo, .69, .55);
  return new Float32Array(data);
}

const vertexSource = `
attribute vec3 a_pos;
attribute vec3 a_burst;
attribute vec4 a_details;
uniform vec2 u_viewport;
uniform vec2 u_camera;
uniform float u_time;
uniform float u_burst;
uniform float u_scale;
uniform vec2 u_offset;
uniform float u_dpr;
uniform float u_maxSize;
varying vec4 v_data;
varying float v_light;

void main() {
  float kind = a_details.y;
  float tone = a_details.z;
  float phase = a_pos.x * 9.59 + a_pos.y * 5.12 + a_pos.z * 8.36;
  vec3 p = a_pos;
  bool star = kind == 4.0 || kind == 9.0 || (kind == 5.0 || kind == 3.0) && a_pos.y > 2.65;
  if (kind == 7.0) {
    p.y = mod(p.y + 3.75 - u_time * (0.073 + tone * 0.23), 7.5) - 3.75;
    p.x += sin(u_time * 0.34 + phase) * (0.22 + tone * 0.13);
    p.z += cos(u_time * 0.21 + phase) * 0.16;
  } else if (kind < 6.0 || kind == 9.0 || kind == 10.0) {
    float height = clamp((a_pos.y + 2.18) / 4.82, 0.0, 1.0);
    float stagger = .07 + height * .48 + tone * .065;
    float finish = stagger + .36;
    float flight = 1.0 - smoothstep(star ? .69 : stagger, star ? .98 : finish, 1.0 - u_burst);
    if (flight > 0.0) {
      vec3 destination = a_burst + vec3(sin(u_time * .49 + phase), cos(u_time * .51 + phase), sin(u_time * .44 + phase)) * 0.14;
      destination.y = destination.y * .48 - .95 + sin(destination.x * .66 + destination.z * .38) * .54;
      // The cloud turns continuously, but the extra inward spiral vanishes at both ends.
      float curve = sin(flight * 3.14159) * (1.24 + tone * .24);
      float spin = u_time * .16 + curve * (star ? .45 : 1.0);
      destination.xz = vec2(cos(spin) * destination.x - sin(spin) * destination.z, sin(spin) * destination.x + cos(spin) * destination.z);
      destination.y += curve * (tone - .4) * .30;
      p = mix(p, destination, flight);
    }
    if (star) {
      float y = u_camera.x * flight;
      p.xz = vec2(cos(y)*p.x - sin(y)*p.z, sin(y)*p.x + cos(y)*p.z);
    } else {
      p.xz = vec2(cos(u_camera.x)*p.x - sin(u_camera.x)*p.z, sin(u_camera.x)*p.x + cos(u_camera.x)*p.z);
    }
  }
  float depth = p.y * sin(u_camera.y) + p.z * cos(u_camera.y);
  float ry = p.y * cos(u_camera.y) - p.z * sin(u_camera.y);
  float perspective = 10.5 / (10.5 - depth);
  vec2 viewportPosition = (vec2(p.x, ry - .20) * perspective * u_scale + u_offset) / u_viewport;
  gl_Position = vec4(viewportPosition * 2.0, 0.0, 1.0);
  float projectedSize = kind >= 8.0 && kind != 10.0 ? a_details.x * clamp(u_scale / 88.0, .58, 1.31) : a_details.x;
  gl_PointSize = clamp(projectedSize * u_dpr * perspective, 1.0, u_maxSize);
  float blink = 0.86 + 0.14 * sin(phase + u_time * (1.2 + tone * 1.9));
  float depthLight = clamp(0.87 + depth * 0.16, 0.41, 1.14);
  if (kind == 0.0 || kind == 1.0) {
    float key = smoothstep(-1.62, 1.75, -.68 * p.x + .74 * p.z + .19 * p.y);
    depthLight *= .79 + .34 * key;
  }
  if (kind == 2.0) depthLight = 0.38 + 0.91 * smoothstep(-0.73, 1.14, depth);
  if (kind == 6.0) depthLight *= 1.0 - u_burst * .53;
  if (kind == 8.0 || kind == 11.0) depthLight *= 1.0 - u_burst * .81;
  if (star && kind != 4.0) depthLight *= smoothstep(.86, 1.0, 1.0 - u_burst);
  if (kind == 10.0) {
    float twinkle = max(0.0, sin(u_time * (1.2 + tone * 2.2) + phase + tone * 18.0));
    depthLight *= (.11 + .90 * twinkle * twinkle * twinkle) * (.42 + .58 * smoothstep(-1.08, .92,depth));
  }
  if (kind == 0.0 && u_burst > 0.0) depthLight += u_burst * .08;
  v_data = a_details;
  v_light = blink * depthLight;
}
`;

const fragmentSource = `
precision mediump float;
uniform vec3 u_colors[5];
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
    ink = mix(u_colors[0], u_colors[1], smoothstep(.17, .95, seed));
    a = 1.0 - smoothstep(0.11, .89, radius);
  } else if (kind == 2.0) {
    ink = mix(u_colors[3], u_colors[4], seed * .82);
    a = 1.08 - smoothstep(0.065, .90, radius) * 1.08;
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
    float r = length(vec2(xy.x, xy.y * 6.9));
    a = exp(-r * r * 4.1) * .105 * (1.0 - smoothstep(.64, 1., r));
  } else if (kind == 9.0) {
    ink = mix(u_colors[2],u_colors[4],seed * .73);
    a = .148 * exp(-radius * radius * 6.17) * (1.0 - smoothstep(.62, 1., radius));
  } else if (kind == 10.0) {
    ink = mix(u_colors[3],u_colors[4],.52 + seed * .42);
    vec2 wings = abs(xy);
    float rays = exp(-wings.x * 42.0 - wings.y * 4.8) + exp(-wings.y * 45.0 - wings.x * 5.2);
    a = (.43 * rays + .32 * exp(-radius * radius * 25.0)) * (1.0 - smoothstep(.55, 1.0, radius));
  } else if (kind == 11.0) {
    ink = mix(u_colors[2],u_colors[4],seed * .73);
    float r = length(vec2(xy.x,xy.y * 3.3));
    a = .46 * exp(-r * r * 7.4) * (1.0 - smoothstep(.55, 1.0, r));
  }
  a = clamp(a * v_data.w * v_light, 0.0, 1.0);
  if (a < .003) discard;
  gl_FragColor = vec4(ink * a, a);
}
`;

// Built from two soft pools of light and a small contact shadow, this layer works
// even when the GPU limits individual particle sprites to 64 pixels.
function underlighting(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, `
    attribute vec2 a_xy;
    varying mediump vec2 v_xy;
    void main() { v_xy = a_xy * .5 + .5; gl_Position = vec4(a_xy, 0.0, 1.0); }
  `], [gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying mediump vec2 v_xy;
    uniform vec4 u_top;
    uniform vec4 u_ground;
    uniform vec3 u_a;
    uniform vec3 u_b;
    uniform float u_fade;
    void main() {
      vec2 air = (v_xy - u_top.xy) / u_top.zw;
      vec2 floor = (v_xy - u_ground.xy) / u_ground.zw;
      float star = exp(-min(dot(air, air), 18.0) * 2.7) * .16 * u_fade;
      float bounce = exp(-min(dot(floor, floor), 18.0) * 2.25) * .145 * u_fade;
      vec2 core = vec2(floor.x * 2.5, (floor.y + .12) * 2.25);
      float shadow = exp(-min(dot(core, core), 18.0) * 3.5) * .34 * u_fade;
      vec3 bounceColor = mix(u_b, u_a, smoothstep(.15, 1.3, abs(floor.x)));
      float alpha = star + bounce + shadow * (1.0 - bounce);
      gl_FragColor = vec4(u_a * star + bounceColor * bounce * (1.0 - shadow * .83), alpha);
    }
  `]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const strip = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, strip);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, 'a_xy');
  const u = Object.fromEntries(['top', 'ground', 'a', 'b', 'fade'].map((tag) => [tag, gl.getUniformLocation(program, `u_${tag}`)]));
  return {
    draw(s) {
      if (s.burst > .85) return;
      const [x, y] = projectCenter(s, .34, 2.865);
      const [, g] = projectCenter(s, .32, -2.76);
      gl.useProgram(program);
      // One enabled attribute from the particle pass may point at the strip's
      // smaller vertex array; isolate this draw from that state.
      gl.bindBuffer(gl.ARRAY_BUFFER, strip);
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform4f(u.top, x / s.width, 1 - y / s.height, s.scale * 1.88 / s.width, s.scale * 1.74 / s.height);
      gl.uniform4f(u.ground, x / s.width, 1 - g / s.height, s.scale * 3.82 / s.width, s.scale * .49 / s.height);
      gl.uniform3fv(u.a, s.colors[2]);
      gl.uniform3fv(u.b, s.colors[3]);
      gl.uniform1f(u.fade, Math.max(0, 1 - 1.18 * s.burst));
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const left = Math.max(0, (x - s.scale * 4.4) * s.dpr);
      const bottom = Math.max(0, (s.height - g - s.scale * .66) * s.dpr);
      const width = Math.min(s.width * s.dpr - left, s.scale * 8.8 * s.dpr);
      const height = Math.min(s.height * s.dpr - bottom, (g - y + s.scale * 2.6) * s.dpr);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(left, bottom, width, height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.SCISSOR_TEST);
    },
    destroy() { gl.deleteBuffer(strip); gl.deleteProgram(program); },
  };
}

function projectCenter(s, z, y) {
  const cosine = Math.cos(s.pitch), sine = Math.sin(s.pitch);
  const depth = y * sine + z * cosine;
  const ry = y * cosine - z * sine;
  const f = 10.5 / (10.5 - depth);
  return [s.width * .5 + s.shift, s.height * .5 - (ry - .20) * f * s.scale + s.offset];
}

function canvasUnderlighting(ctx, s) {
  const strength = Math.max(0, 1 - 1.18 * s.burst);
  if (!strength) return;
  const ellipse = (y, xRadius, yRadius, color, alpha) => {
    ctx.save();
    ctx.translate(s.width * .5 + s.shift, y);
    ctx.scale(xRadius * s.scale, yRadius * s.scale);
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    fill.addColorStop(0, `rgba(${color},${alpha * strength})`);
    fill.addColorStop(.45, `rgba(${color},${alpha * strength * .39})`);
    fill.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = fill;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };
  const [, apex] = projectCenter(s, .34, 2.865);
  const [, floor] = projectCenter(s, .32, -2.76);
  const color = (i) => s.colors[i].map((v) => Math.round(v * 255)).join(',');
  ellipse(apex, 1.75, 1.6, color(2), .16);
  ellipse(floor, 3.3, .48, color(3), .15);
  ellipse(floor + .045 * s.scale, 1.38, .23, '0,0,0', .35);
}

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
  const lights = underlighting(gl);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  const attrs = [['a_pos', 3, 0], ['a_burst', 3, 3], ['a_details', 4, 6]]
    .map(([name, ...values]) => [gl.getAttribLocation(program, name), ...values]);
  const uniforms = Object.fromEntries(['viewport', 'camera', 'time', 'burst', 'scale', 'offset', 'dpr', 'maxSize', 'colors'].map((key) => [key, gl.getUniformLocation(program, `u_${key}${key === 'colors' ? '[0]' : ''}`)]));
  gl.clearColor(0, 0, 0, 0);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.uniform1f(uniforms.maxSize, gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1]);
  const bg = new Float32Array(15);
  return {
    draw(s) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (lights) {
        for (const [at] of attrs) gl.disableVertexAttribArray(at);
        lights.draw(s);
      }
      gl.blendFunc(gl.ONE, gl.ONE);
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
      gl.uniform2f(uniforms.offset, s.shift, -s.offset);
      gl.uniform1f(uniforms.dpr, s.dpr);
      for (let i = 0; i < 5; i++) bg.set(s.colors[i], i * 3);
      gl.uniform3fv(uniforms.colors, bg);
      gl.drawArrays(gl.POINTS, 0, points.length / STRIDE);
    },
    destroy() {
      lights?.destroy();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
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
      [0, 1], [0, 1], [3, 4], [2, 4], [3, 4], [3, 4], [2, 3], [1, 4], [2, 3], [2, 4], [3, 4], [2, 4],
    ][kind];
    const rgb = colors[low].map((v, i) => Math.round(mix(v, colors[high][i], t) * 255)).join(',');
    const size = [KIND.flare, KIND.halo, KIND.bloom].includes(kind) ? 96 : 24;
    const tile = document.createElement('canvas');
    tile.width = tile.height = size;
    const pen = tile.getContext('2d');
    const r = size / 2;
    if (kind === KIND.halo || kind === KIND.reflection) {
      pen.translate(0, r * .82);
      pen.scale(1, kind === KIND.halo ? .18 : .32);
    }
    const gradient = pen.createRadialGradient(r, r, 0, r, r, r);
    const diffuse = [KIND.flare,KIND.glint,KIND.ornament,KIND.reflection].includes(kind);
    const halo = kind === KIND.halo || kind === KIND.bloom;
    gradient.addColorStop(0, `rgba(${rgb},${halo ? .20 : 1})`);
    gradient.addColorStop(.32, `rgba(${rgb},${halo ? .105 : diffuse ? .46 : .75})`);
    gradient.addColorStop(.65, `rgba(${rgb},${halo ? .025 : .17})`);
    gradient.addColorStop(1, `rgba(${rgb},0)`);
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, size, size);
    if (kind === KIND.flare || kind === KIND.glint) {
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
      canvasUnderlighting(ctx, s);
      ctx.globalCompositeOperation = 'lighter';
      const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
      for (let i = 0; i < points.length; i += STRIDE) {
        const kind = points[i + 7];
        const tone = points[i + 8];
        if ((kind === KIND.leaf || kind === KIND.glitter) && i % 30 !== 0) continue;
        const a = points[i + 9];
        let x = points[i], y = points[i + 1], z = points[i + 2];
        const phase = x * 9.59 + y * 5.12 + z * 8.36;
        const star = kind === KIND.star || kind === KIND.bloom || y > 2.65 && (kind === KIND.flare || kind === KIND.ornament);
        if (kind === KIND.snow) {
          y = ((y + 3.75 - s.time * (.073 + tone * .23)) % 7.5 + 7.5) % 7.5 - 3.75;
          x += Math.sin(s.time * .34 + phase) * (.22 + tone * .13);
        } else if (kind < KIND.ground || kind === KIND.bloom || kind === KIND.glint) {
          const height = clamp((y + 2.18) / 4.82, 0, 1);
          const stagger = star ? .69 : .07 + height * .48 + tone * .065;
          const f = clamp((1 - s.burst - stagger) / (star ? .29 : .36), 0, 1);
          const t = 1 - f * f * (3 - 2 * f);
          if (t > 0) {
            const cloudX = points[i + 3] + Math.sin(s.time * .49 + phase) * .14;
            const cloudZ = points[i + 5] + Math.sin(s.time * .44 + phase) * .14;
            const curve = Math.sin(t * Math.PI) * (1.24 + tone * .24);
            const spin = s.time * .16 + curve * (star ? .45 : 1);
            const cloudY = (points[i + 4] + Math.cos(s.time * .51 + phase) * .14) * .68 +
              Math.sin(cloudX * .66 + cloudZ * .38) * .54 + curve * (tone - .4) * .30 - .95;
            x = mix(x, Math.cos(spin) * cloudX - Math.sin(spin) * cloudZ, t);
            y = mix(y, cloudY, t);
            z = mix(z, Math.sin(spin) * cloudX + Math.cos(spin) * cloudZ, t);
          }
          const cos = star ? Math.cos(s.yaw * t) : cy;
          const sin = star ? Math.sin(s.yaw * t) : sy;
          const rx = cos * x - sin * z;
          z = sin * x + cos * z;
          x = rx;
        }
        const depth = y * sp + z * cp;
        const ry = y * cp - z * sp;
        const perspective = 10.5 / (10.5 - depth);
        const dx = s.width * .5 + s.shift + x * perspective * s.scale;
        const dy = s.height * .5 - (ry - .20) * perspective * s.scale + s.offset;
        if (dx < -100 || dx > s.width + 100 || dy < -100 || dy > s.height + 100) continue;
        const size = points[i + 6] * perspective * (kind < KIND.ribbon ? 1.25 : kind >= KIND.halo && kind !== KIND.glint ? clamp(s.scale / 88, .58, 1.31) : 1);
        const blink = .86 + .14 * Math.sin(phase + s.time * (1.2 + tone * 1.9));
        let light = clamp(.87 + depth * .16, .41, 1.14);
        if (kind === KIND.ribbon) light = .38 + .91 * clamp((depth + .73) / 1.87, 0, 1);
        if (kind === KIND.ground || kind === KIND.halo || kind === KIND.reflection) light *= 1 - s.burst * .72;
        if (star && kind !== KIND.star) {
          const glow = clamp((.14 - s.burst) / .14, 0, 1);
          light *= glow * glow * (3 - 2 * glow);
        }
        if (kind === KIND.glint) light *= .14 + .86 * Math.pow(Math.max(0, Math.sin(s.time * (1.2 + tone * 2.2) + phase + tone * 18)), 3);
        ctx.globalAlpha = clamp(a * light * blink, 0, 1);
        ctx.drawImage(sprite(kind, tone, s.colors), dx - size / 2, dy - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    },
    destroy() { atlas.clear(); },
  };
}

/** Attach the particle sculpture to an existing canvas. Pointer/keyboard controls live in the page. */
function createScene(canvas, { reducedMotion = false, initialScattered = false } = {}) {
  const points = makePoints();
  const attrs = { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', premultipliedAlpha: true };
  const gl = canvas.getContext('webgl', attrs);
  let renderer = gl ? webglRenderer(gl, points) : null;
  if (!renderer) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (ctx) renderer = canvasRenderer(ctx, points);
  }
  let goal = initialScattered ? 1 : 0;
  let transitionSeconds = goal ? SCATTER_SECONDS : GATHER_SECONDS;
  let followsHand = false;
  const state = { width: 0, height: 0, dpr: 1, scale: 1, shift: 0, offset: 0, time: 0, burst: goal, yaw: -.27, pitch: DEFAULT_PITCH, colors: palette('twilight'), theme: 'twilight' };
  let composition = 0;
  let paused = false;
  let destroyed = false;
  let angle = state.yaw;
  let pitch = state.pitch;
  let nextFrame = 0;
  let previous = 0;
  let turnHold = 0;

  function layout() {
    const { width, height } = state;
    const portrait = width < height * 1.08;
    state.scale = portrait ? Math.min(height * mix(.119, .083, composition), width * .185) : Math.min(height * .126, width * .143);
    state.offset = height * (portrait ? mix(.010, -.137, composition) : .025);
    state.shift = portrait ? 0 : -width * .077 * composition;
  }

  function measure() {
    const { width, height } = canvas.getBoundingClientRect();
    if (width < 2 || height < 2) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3500000 / (width * height)));
    state.width = width;
    state.height = height;
    state.dpr = dpr;
    layout();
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
    const elapsed = previous ? (now - previous) / 1000 : 0;
    const dt = Math.min(elapsed, .05);
    previous = now;
    state.time += dt;
    if (now > turnHold) angle += dt * (goal ? .057 : .146);
    const ease = 1 - Math.exp(-8.5 * dt);
    state.yaw += (angle - state.yaw) * ease;
    state.pitch += (pitch - state.pitch) * ease;
    if (followsHand) {
      state.burst += (goal - state.burst) * (1 - Math.exp(-17 * dt));
      if (Math.abs(goal - state.burst) < .001) state.burst = goal;
    } else {
      if (goal < state.burst) state.burst = Math.max(goal, state.burst - elapsed / transitionSeconds);
      if (goal > state.burst) state.burst = Math.min(goal, state.burst + elapsed / transitionSeconds);
    }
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
    setScattered(value, { immediate = false, interactive = false } = {}) {
      followsHand = false;
      goal = value ? 1 : 0;
      transitionSeconds = value ? (interactive ? .85 : SCATTER_SECONDS) : (interactive ? 1.55 : GATHER_SECONDS);
      if (immediate) state.burst = goal;
      refresh();
    },
    setFormation(value) {
      if (!Number.isFinite(value)) return;
      followsHand = true;
      goal = 1 - clamp(value, 0, 1);
      refresh();
    },
    compose(value) { composition = value; layout(); if (paused || reducedMotion) draw(); },
    getLights() {
      return { apex: projectCenter(state, .34, 2.865), floor: projectCenter(state, .22, -2.27), formed: 1 - state.burst };
    },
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
return { createScene };
})();
