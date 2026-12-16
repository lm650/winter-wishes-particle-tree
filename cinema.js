// Keep the preview usable when index.html is opened directly from disk.
window.ChristmasCinema = (() => {
const TAU = Math.PI * 2;
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (a, b, x) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

function source(seed) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  };
}

function surface(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0, height = 0, dpr = 1;
  return {
    ctx,
    get width() { return width; },
    get height() { return height; },
    get dpr() { return dpr; },
    resize() {
      ({ width, height } = canvas.getBoundingClientRect());
      dpr = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(2800000 / Math.max(1, width * height)));
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    },
    clear() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
    },
  };
}

function glow(ctx, x, y, rx, ry, color, alpha) {
  if (alpha < .005 || rx <= 0 || ry <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, `rgba(${color},${alpha})`);
  light.addColorStop(.30, `rgba(${color},${alpha * .39})`);
  light.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = light;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function flare(ctx, x, y, radius, strength, angle, core = 1) {
  if (strength < .005 || radius < 1) return;
  glow(ctx, x, y, radius * 1.02, radius * .96, '243,169,197', strength * .23);
  glow(ctx, x, y, radius * 2.1, radius * .082, '255,204,201', strength * .16);
  glow(ctx, x, y, radius * .18 * core, radius * .18 * core, '255,231,209', strength * .87);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (const [reach, weight] of [[1, .9], [.84, .73], [1.05, .71], [.73, .62]]) {
    const ray = ctx.createLinearGradient(0, 0, radius * reach, 0);
    ray.addColorStop(0, `rgba(255,244,231,${strength * weight})`);
    ray.addColorStop(.25, `rgba(255,223,224,${strength * weight * .44})`);
    ray.addColorStop(1, 'rgba(255,217,230,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(0, -1.05);
    ctx.lineTo(radius * reach, 0);
    ctx.lineTo(0, 1.05);
    ctx.fill();
    ctx.rotate(Math.PI * .5);
  }
  ctx.fillStyle = `rgba(255,250,235,${strength})`;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(.8, radius * .031 * core), 0, TAU);
  ctx.fill();
  ctx.restore();
}

function createCinema(skyCanvas, effectsCanvas) {
  const sky = surface(skyCanvas), effects = surface(effectsCanvas);
  const rng = source(20261225);
  const colors = ['#e6d7e4', '#a9c3de', '#eed2cb', '#d996bf', '#a894ba'];
  const dust = Array.from({ length: 8900 }, () => {
    const a = rng() * TAU, z = rng() * 2 - 1;
    const r = Math.pow(rng(), .59) * Math.sqrt(1 - z * z);
    return [a, r, z, rng(), rng(), rng()];
  });
  const sparks = Array.from({ length: 56 }, () => [rng(), rng(), rng(), rng()]);
  let lastLayout = '';
  let lastSkyTime;
  let backdrop;

  function skyTexture(width, height) {
    const texture = document.createElement('canvas');
    texture.width = Math.max(1, Math.round(width * sky.dpr));
    texture.height = Math.max(1, Math.round(height * sky.dpr));
    const ctx = texture.getContext('2d');
    ctx.setTransform(texture.width / width, 0, 0, texture.height / height, 0, 0);
    return { texture, ctx };
  }

  function buildSky(galaxy) {
    const { width: w, height: h } = sky;
    const random = source(190625);
    const pad = 20;
    const height = h + pad * 2;
    const layers = [skyTexture(w, height), skyTexture(w, height)];
    const twinkles = [];
    let spiral;
    if (galaxy) {
      const spread = Math.min(w, h * 1.65);
      const diameter = spread * 1.18;
      const { texture, ctx } = skyTexture(diameter, diameter);
      for (let i = 0; i < 20500; i++) {
        const r = Math.pow(random(), 1.55), arm = i % 4;
        const theta = arm * TAU / 4 + r * 7.2 + (random() + random() - 1) * (.38 + r * .75);
        const dx = Math.cos(theta) * r * spread * .56, dy = Math.sin(theta) * r * spread * .28;
        const x = diameter / 2 + dx * .93 + dy * .37;
        const y = diameter / 2 - dx * .37 + dy * .93;
        ctx.fillStyle = colors[i % 3];
        ctx.globalAlpha = (1 - r * .53) * (.08 + random() ** 4 * .43);
        ctx.fillRect(x, y, .48 + random() ** 3 * 1.18, .6);
      }
      spiral = { texture, diameter };
    }
    const count = Math.min(9500, Math.round(w * h / 116));
    const horizon = w < h * 1.08 ? .30 : .345;
    for (let i = 0; i < count; i++) {
      const x = random() * w, y = random() * height;
      const tone = random(), magnitude = random(), layer = i % 5 < 3 ? 0 : 1;
      const color = colors[i % colors.length];
      const distance = galaxy ? 1.08 : 1 - ease(horizon - .015, horizon + .07, (y - pad) / h) * .93;
      const alpha = Math.min(1, distance * (.065 + tone ** 2.35 * .83));
      const size = .55 + magnitude ** 4.5 * 1.68;
      if (distance > .5 && tone > .94 && magnitude > .5) {
        twinkles.push({ x, y, layer, color, alpha, size, phase: i * 2.39996, pace: .5 + magnitude * 1.05 });
      } else {
        const { ctx } = layers[layer];
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, size, size);
        if (x + size > w) ctx.fillRect(x - w, y, size, size);
      }
    }
    const halo = skyTexture(24, 24);
    glow(halo.ctx, 12, 12, 12, 12, '234,192,237', .51);
    return { pad, height, layers, twinkles, halo: halo.texture, spiral };
  }

  function drawSky(ambient) {
    const { ctx, width: w, height: h } = sky;
    const { pad, height, layers, twinkles, halo, spiral } = backdrop;
    sky.clear();
    if (spiral) {
      const { texture, diameter } = spiral;
      glow(ctx, w * .5, h * .51, w * .6, h * .64, '51,68,102', .25);
      ctx.save();
      ctx.translate(w * .5, h * .51);
      ctx.rotate(ambient * .015 % TAU);
      ctx.drawImage(texture, -diameter / 2, -diameter / 2, diameter, diameter);
      ctx.restore();
    }

    // Drift cached bands at different speeds; only a few stars are drawn individually.
    const drift = Math.max(.7, Math.min(1.6, w / 1000));
    const dx = [ambient * 2.4 * drift % w, ambient * 7.2 * drift % w];
    const dy = [Math.sin(ambient * .105) * 4.5, Math.sin(ambient * .17) * 12];
    for (let i = 0; i < layers.length; i++) {
      const { texture } = layers[i];
      const x = -dx[i], y = dy[i] - pad;
      ctx.drawImage(texture, x, y, w, height);
      if (x < 0) ctx.drawImage(texture, x + w, y, w, height);
    }
    for (const star of twinkles) {
      const { x, y, layer, color, alpha, size, phase, pace } = star;
      const left = (x - dx[layer] + w) % w;
      const top = y + dy[layer] - pad;
      const pulse = .56 + .44 * (.5 + .5 * Math.sin(ambient * pace + phase)) ** 2;
      if (size > 1.25) {
        const radius = 2.2 + size * 2.6;
        ctx.globalAlpha = alpha * pulse * .66;
        ctx.drawImage(halo, left - radius, top - radius, radius * 2, radius * 2);
      }
      ctx.globalAlpha = alpha * pulse;
      ctx.fillStyle = color;
      ctx.fillRect(left, top, size, size);
    }
    ctx.globalAlpha = 1;
  }

  function draw({ time, ambient, lights, mode, letters }) {
    const { ctx, width: w, height: h } = effects;
    if (!ctx || !w || !h || !sky.ctx || !sky.width || !sky.height) return;
    const galaxy = mode === 'galaxy';
    const layout = `${w}x${h}-${galaxy}`;
    if (layout !== lastLayout) {
      backdrop = buildSky(galaxy);
      lastLayout = layout;
      lastSkyTime = undefined;
    }
    if (lastSkyTime === undefined || (mode !== 'welcome' && mode !== 'still' && ambient !== lastSkyTime)) {
      drawSky(ambient);
      lastSkyTime = ambient;
    }
    effects.clear();
    const span = Math.min(w, h);
    if (mode === 'welcome') return;
    if (mode === 'galaxy') {
      glow(ctx, w * .5, h * .51, span * .115, span * .087, '183,180,154', .23);
      flare(ctx, w * .5, h * .51, span * .036, .80 + .14 * Math.sin(ambient), -.52, 1.75);
      return;
    }
    ctx.globalCompositeOperation = 'lighter';
    if (time < 4.8) {
      const swell = ease(.1, 4.08, time);
      const peak = ease(3.45, 4.24, time);
      const strength = (.3 + swell * .66) * ease(0, .5, time) * (1 - ease(4.24, 4.75, time));
      flare(ctx, w * .5, h * .5, span * (.021 + swell * .13 + peak * .13), strength, -.36 + time * .27, 1 + peak * 1.5);
    }
    if (time > 4.24 && time < 14.4) {
      const burst = 1 - Math.exp(-(time - 4.24) * 1.9);
      const gather = ease(6.5, 12.1, time);
      const opacity = ease(4.24, 4.53, time) * (1 - ease(9.4, 14.4, time));
      const [fx, fy] = lights.floor;
      const centerY = h * .49 + (fy - h * .49) * gather;
      for (let i = 0; i < dust.length; i++) {
        const [a, r, z, brightness, tone, phase] = dust[i];
        const spin = a + time * .23 + gather * (1.1 + r * 2.2);
        const dx = Math.cos(spin) * r, dy = Math.sin(spin) * r;
        const x = (w * .5 + (fx - w * .5) * gather) + dx * span * burst * (.7 - .40 * gather);
        const y = centerY + (dy * .81 + z * .28) * span * burst * (.73 - .65 * gather);
        const size = (.45 + phase ** 4 * 1.65) * (1 + .6 * (1 - burst));
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = opacity * (.055 + brightness ** 3 * (.36 + .22 * Math.sin(time * 3 + tone * 12)));
        ctx.fillRect(x, y, size, Math.max(.6, size * .8));
      }
      ctx.globalAlpha = 1;
      const impact = ease(7.65, 9.1, time) * (1 - ease(10.25, 13.3, time));
      glow(ctx, fx, fy, span * .235, span * .043, '255,200,226', impact * .72);
      glow(ctx, fx, fy, span * .12, span * .023, '255,234,240', impact * .89);
    }
    if (time > 12) {
      const [x, y] = lights.apex;
      const pulse = .8 + .13 * Math.sin(ambient * 1.45) + .07 * Math.sin(ambient * 3.6);
      flare(ctx, x, y, span * .132, pulse * ease(.85, .995, lights.formed) * ease(12.4, 14.5, time), -.78 + .22 * Math.sin(ambient * .24));
      for (const [px, py, size, offset] of sparks) {
        const step = (ambient * (.017 + size * .015) + offset) % 1;
        const x = (px + Math.sin(step * 4 + py * TAU) * .017) * w;
        const y = (step * .84 + py * .13) * h;
        const a = Math.sin(step * Math.PI) * (.13 + size ** 5 * .59);
        ctx.fillStyle = `rgba(243,207,226,${a})`;
        ctx.fillRect(x, y, .65 + size * 1.44, .65 + size * .8);
      }
      const meteor = ((ambient + 5) % 22 - 16) / 2.25;
      if (meteor > 0 && meteor < 1 && mode !== 'still') {
        const x = w * (.27 - meteor * .16), y = h * (.09 + meteor * .18);
        const power = Math.sin(Math.PI * meteor) ** 1.4;
        const trail = ctx.createLinearGradient(x, y, x + span * .108, y - span * .058);
        trail.addColorStop(0, `rgba(255,212,180,${power * .75})`);
        trail.addColorStop(1, 'rgba(255,206,181,0)');
        ctx.strokeStyle = trail;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + span * .108, y - span * .058);
        ctx.stroke();
        glow(ctx, x, y, span * .061, span * .061, '255,156,109', power * .53);
        glow(ctx, x, y, 5, 5, '255,239,206', power);
      }
      if (letters?.pen) {
        const [x, y, a] = letters.pen;
        glow(ctx, x, y, 22, 22, '249,148,187', a * .53);
        flare(ctx, x, y, 9, a, -.65, 1.7);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function resize() {
    sky.resize();
    effects.resize();
    lastLayout = '';
    lastSkyTime = undefined;
  }
  resize();
  return { draw, resize };
}

function createLetter(canvas, lines) {
  const view = surface(canvas);
  const mask = document.createElement('canvas');
  const pen = mask.getContext('2d', { willReadFrequently: true });
  const type = '"STXingkai", "KaiTi", "Kaiti SC", "Songti SC", "Noto Serif CJK SC", serif';
  let particles = [], slots = [], durations = [], starts = [];
  const start = 19;

  function resize() {
    view.resize();
    const { width: w, height: h } = view;
    if (!w || !h) return;
    const mobile = matchMedia('(max-aspect-ratio: 27/25)').matches;
    const fontSize = Math.min(w * .080, h * (mobile ? .176 : .143));
    const gap = Math.min(w * .022, fontSize * .23);
    const row = h * .221;
    const random = source(51225);
    mask.width = Math.ceil(w);
    mask.height = Math.ceil(h);
    particles = [];
    slots = [];
    durations = [2.9, 3.0, 6.4, 2.8, 2.8];
    starts = durations.map((_, i) => start + durations.slice(0, i).reduce((sum, t) => sum + t + .45, 0));
    lines.forEach((line, n) => {
      const font = n === 4 ? fontSize * .52 : n === 3 ? fontSize * .66 : fontSize;
      const spacing = n >= 3 ? gap * .46 : gap;
      const text = [...line];
      pen.font = `${font}px ${type}`;
      const sizes = text.map((char) => pen.measureText(char).width);
      const total = sizes.reduce((sum, s) => sum + s, 0) + (text.length - 1) * spacing;
      const fit = Math.min(1, (w - 4) / total);
      const y = [0, 1, 2, 3.11, 3.86][n] * row + fontSize * .89;
      let x = n >= 3 ? Math.max(2, w - total * fit - 3) : 2;
      slots.push([x, y - font * .36, total * fit]);
      for (let i = 0; i < text.length; i++) {
        pen.save();
        pen.translate(x, y);
        pen.scale(fit, 1);
        pen.fillText(text[i], 0, 0);
        pen.restore();
        x += (sizes[i] + spacing) * fit;
      }
    });
    const pixels = pen.getImageData(0, 0, mask.width, mask.height).data;
    for (let y = 1; y < mask.height; y++) {
      const n = slots.findLastIndex(([, mid]) => y >= mid - fontSize * .72);
      if (n < 0) continue;
      for (let x = 1; x < mask.width; x++) {
        const coverage = pixels[(y * mask.width + x) * 4 + 3] / 255;
        if (coverage < .14 || random() > .88) continue;
        const [left, , length] = slots[n];
        const speed = clamp((x - left) / length);
        particles.push([x, y, starts[n] + speed * durations[n] + random() * .48, coverage, random(), random(), random()]);
      }
    }
  }

  function draw(time, ambient) {
    view.clear();
    if (time < start) return {};
    const { ctx } = view;
    const rect = canvas.getBoundingClientRect();
    let penPosition;
    for (let n = 0; n < slots.length; n++) {
      const t = (time - starts[n]) / durations[n];
      if (t >= 0 && t <= 1.03) {
        const [x, y, width] = slots[n];
        penPosition = [rect.left + x + width * clamp(t), rect.top + y + Math.sin(t * 65) * 3, ease(0, .055, t) * (1 - ease(.96, 1.03, t))];
      }
    }
    for (const [x, y, entry, coverage, tint, seed, s] of particles) {
      const t = time - entry;
      if (t < 0) continue;
      const flight = 1 - ease(0, .59, t);
      const alpha = ease(0, .13, t) * coverage * (.47 + .53 * seed ** 1.2) * (.89 + .11 * Math.sin(seed * 70 + ambient * (1.5 + s * 3)));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = tint > .75 ? '#ffeedc' : tint > .35 ? '#fbc6db' : '#d18da9';
      const size = .65 + s ** 4 * 1.29;
      ctx.fillRect(x + (tint - .5) * (2.2 + flight * 30), y + (seed - .5) * (1.6 + flight * 45), size, size);
    }
    ctx.globalAlpha = 1;
    return { pen: penPosition };
  }
  resize();
  document.fonts?.ready.then(resize);
  return { resize, draw };
}
return { createCinema, createLetter, ease };
})();
