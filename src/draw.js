// Small drawing helpers shared by the modes.

export const FONTS = {
  mono: '"SF Mono", "Menlo", "Consolas", "DejaVu Sans Mono", monospace',
  sans: '"Helvetica Neue", "Helvetica", "Arial", sans-serif',
  wide: '"Eurostile", "Microgramma", "Bank Gothic", "Arial Black", "Helvetica Neue", sans-serif',
};

/// Average of one slice of the spectrum when it is cut into `count` equal parts.
export function bandSlice(bands, index, count) {
  if (!bands.length || count <= 0) return 0;
  const lower = Math.min(bands.length - 1, Math.floor((Math.max(0, index) * bands.length) / count));
  const upper = Math.max(lower + 1, Math.min(bands.length, Math.floor(((index + 1) * bands.length) / count)));
  let sum = 0;
  for (let i = lower; i < upper; i++) sum += bands[i];
  return sum / (upper - lower);
}

/// A repeatable pseudo-random number in 0...1 for an integer seed.
export function hash(n) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/// Decays `value` toward 0 with the given time constant, then raises it to `hit` if that is larger.
export function envelope(value, hit, dt, seconds) {
  return Math.max(value * Math.exp(-dt / seconds), hit);
}

export function ease(value, target, dt, seconds) {
  return value + (target - value) * (1 - Math.exp(-dt / seconds));
}

export function polyline(ctx, points, closed = false) {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  if (closed) ctx.closePath();
  ctx.stroke();
}

export function circle(ctx, x, y, r, fill = false) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  fill ? ctx.fill() : ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function text(ctx, str, x, y, { size = 14, font = FONTS.mono, weight = '', italic = false, color = '#fff', align = 'left', baseline = 'alphabetic', spacing = 0 } = {}) {
  ctx.font = `${italic ? 'italic ' : ''}${weight ? weight + ' ' : ''}${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

// Seven-segment digits. Segments: a top, b upper right, c lower right, d bottom, e lower left, f upper left, g middle.
const SEGMENTS = {
  0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  '-': 'g', ' ': '', A: 'abcefg', E: 'adefg', F: 'aefg', C: 'adef', L: 'def', P: 'abefg', r: 'eg', o: 'cdeg', n: 'ceg', d: 'bcdeg',
};

/// Draws a seven-segment readout with its height `h`, starting at x, top at y. Unlit segments show faintly.
export function sevenSegment(ctx, str, x, y, h, color, { dim = 0.1, slant = 0.12, gap = 0.28 } = {}) {
  const w = h * 0.52;
  const t = h * 0.11;
  let cx = x;
  for (const ch of String(str)) {
    if (ch === '.' || ch === ':') {
      ctx.fillStyle = color;
      const r = t * 0.6;
      if (ch === '.') circle(ctx, cx - w * gap * 0.5 - slant * 0, y + h - r, r, true);
      else {
        circle(ctx, cx + r - slant * h * 0.3, y + h * 0.3, r, true);
        circle(ctx, cx + r - slant * h * 0.7, y + h * 0.7, r, true);
        cx += r * 3;
      }
      continue;
    }
    const lit = SEGMENTS[ch] ?? '';
    const skew = (px, py) => [px + (h - (py - y)) * slant, py];
    const seg = (name, x0, y0, x1, y1) => {
      const on = lit.includes(name);
      if (!on && dim <= 0) return;
      ctx.globalAlpha = on ? 1 : dim;
      ctx.fillStyle = color;
      const horizontal = y0 === y1;
      const half = t / 2;
      const pts = horizontal
        ? [[x0 + half, y0], [x0 + t, y0 - half], [x1 - t, y0 - half], [x1 - half, y0], [x1 - t, y0 + half], [x0 + t, y0 + half]]
        : [[x0, y0 + half], [x0 + half, y0 + t], [x0 + half, y1 - t], [x0, y1 - half], [x0 - half, y1 - t], [x0 - half, y0 + t]];
      ctx.beginPath();
      pts.map(([px, py]) => skew(px, py)).forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
      ctx.fill();
    };
    const l = cx + t / 2;
    const r = cx + w - t / 2;
    const top = y + t / 2;
    const mid = y + h / 2;
    const bot = y + h - t / 2;
    seg('a', l, top, r, top);
    seg('g', l, mid, r, mid);
    seg('d', l, bot, r, bot);
    seg('f', l, top, l, mid);
    seg('b', r, top, r, mid);
    seg('e', l, mid, l, bot);
    seg('c', r, mid, r, bot);
    ctx.globalAlpha = 1;
    cx += w * (1 + gap);
  }
  return cx - x;
}

export function sevenSegmentWidth(str, h, gap = 0.28) {
  let n = 0;
  for (const ch of String(str)) if (ch !== '.') n += ch === ':' ? 0.3 : 1 + gap;
  return n * h * 0.52;
}

/// Hue (0...1, wrapping) to an rgb() string at the given lightness.
export function hsl(h, s = 100, l = 55, a = 1) {
  return `hsla(${(((h % 1) + 1) % 1) * 360}, ${s}%, ${l}%, ${a})`;
}
