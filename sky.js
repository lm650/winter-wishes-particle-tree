const SKY_COLORS = ['233, 241, 222', '247, 225, 171', '174, 220, 211', '209, 219, 244'];
const TAU = Math.PI * 2;

function generator(seed) {
  return () => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
    return seed / 4_294_967_296;
  };
}

function tint(color, opacity) {
  return `rgba(${color},${Math.min(1, Math.max(0, opacity)).toFixed(3)})`;
}

function speck(ctx, x, y, radius, color, opacity) {
  ctx.fillStyle = tint(color, opacity);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

function haze(ctx, x, y, width, height, angle, color, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(width, height);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [stop, gain] of [[0, 1], [.32, .67], [.62, .28], [.85, .07], [1, 0]]) {
    glow.addColorStop(stop, tint(color, opacity * gain));
  }
  ctx.fillStyle = glow;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function flare(ctx, x, y, size, color, opacity) {
  haze(ctx, x, y, size * 3.2, size * 3.2, 0, color, opacity * .15);
  ctx.fillStyle = tint(color, opacity);
  ctx.beginPath();
  ctx.moveTo(x - size * .8, y);
  ctx.quadraticCurveTo(x - size * .09, y - size * .15, x, y - size);
  ctx.quadraticCurveTo(x + size * .09, y - size * .15, x + size * .8, y);
  ctx.quadraticCurveTo(x + size * .09, y + size * .15, x, y + size);
  ctx.quadraticCurveTo(x - size * .09, y + size * .15, x - size * .8, y);
  ctx.fill();
  speck(ctx, x, y, size * .16, '255, 250, 229', opacity * .83);
}

function attenuation(x, y) {
  // Keep the center readable while letting the edge of the sky feel expansive.
  const title = Math.exp(-(((x - .5) / .27) ** 2 + ((y - .115) / .12) ** 2));
  const tree = Math.exp(-(((x - .5) / .19) ** 2 + ((y - .58) / .29) ** 2));
  const horizon = Math.max(0, (y - .79) / .21);
  return (1 - .74 * title) * (1 - .55 * tree) * (1 - .71 * horizon);
}

function drawSky(ctx, width, height) {
  const random = generator(0x451b15a9);
  const aspect = width / height;
  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'screen';

  haze(ctx, width * .20, height * .38, width * .47, height * .25, -.36, '64, 116, 104', .17);
  haze(ctx, width * .82, height * .25, width * .35, height * .15, -.28, '86, 121, 108', .11);
  haze(ctx, width * .77, height * .65, width * .41, height * .15, -.32, '99, 120, 83', .072);
  haze(ctx, width * .15, height * .71, width * .36, height * .13, -.27, '54, 95, 105', .13);
  haze(ctx, width * .4, height * .77, width * .42, height * .16, -.14, '141, 108, 62', .062);

  const cols = Math.min(42, Math.max(19, Math.round(width / 41)));
  const rows = Math.min(24, Math.max(17, Math.round(height / 39)));
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const nx = (ix + random()) / cols;
      const ny = (iy + random()) / rows;
      if (random() < .14) continue;
      const strength = random();
      const radius = .29 + strength ** 3 * 1.07;
      const opacity = (.17 + strength ** 2 * .57) * attenuation(nx, ny);
      const color = SKY_COLORS[Math.floor(random() * SKY_COLORS.length)];
      const x = nx * width;
      const y = ny * height;
      if (strength > .9) haze(ctx, x, y, radius * 4, radius * 4, 0, color, opacity * .17);
      speck(ctx, x, y, radius, color, opacity);
    }
  }

  // A loose dust stream curves up behind the tree, with much dimmer stars.
  for (let i = 0; i < (aspect < .65 ? 220 : 440); i++) {
    const x = random();
    const scatter = (random() + random() + random() - 1.5) * .24;
    const y = .75 - x * .56 + Math.sin(x * Math.PI) * .12 + scatter;
    const strength = random();
    const color = SKY_COLORS[i % SKY_COLORS.length];
    speck(ctx, x * width, y * height, .22 + strength * .42, color, (.05 + strength ** 2 * .23) * attenuation(x, y));
  }

  const accents = [
    [.13,.18,.72], [.24,.29,.86], [.08,.41,.88], [.18,.58,.78], [.32,.47,.54], [.13,.73,.47],
    [.75,.23,.75], [.88,.18,.59], [.89,.39,.89], [.77,.47,.59], [.85,.63,.77], [.71,.74,.57], [.91,.79,.44],
  ];
  const sizeFactor = Math.min(1.16, .83 + width / 2500);
  for (const [x, y, strength] of accents) {
    const color = SKY_COLORS[Math.floor(random() * SKY_COLORS.length)];
    flare(ctx, x * width, y * height, (2.1 + strength * 4.5) * sizeFactor, color, strength * attenuation(x, y));
  }
  ctx.globalCompositeOperation = 'source-over';
}

// Static depth layer. The animated snow and tree remain separate.
export function createSky(canvas) {
  const ctx = canvas?.getContext('2d');
  if (!ctx) return { destroy() {} };
  let last = '';
  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(1.6, window.devicePixelRatio || 1);
    const key = `${width}:${height}:${ratio}`;
    if (key === last) return;
    last = key;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawSky(ctx, width, height);
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  window.addEventListener('resize', resize, { passive: true });
  resize();
  return {
    destroy() {
      observer?.disconnect();
      window.removeEventListener('resize', resize);
    },
  };
}
