import { bandSlice } from '../draw.js';

export const THEMES = [
  { name: 'aurora', stops: ['#00beaa', '#3c8cff', '#af5fff'] },
  { name: 'sunset', stops: ['#5f28aa', '#eb3c82', '#ff8c32', '#ffdc64'] },
  { name: 'ember', stops: ['#961414', '#f05014', '#ffd246'] },
  { name: 'ice', stops: ['#1e50dc', '#3cc8f0', '#ebfaff'] },
  { name: 'spectrum', stops: ['#ff465a', '#ffbe32', '#50dc6e', '#32beff', '#aa64ff'], horizontal: true },
  { name: 'mono', stops: ['#d8d8d8', '#ffffff'] },
];

/// Spectrum bars with falling peak caps. `mirror` grows them up and down from a centre line.
export function bars(mirror) {
  let peaks = [];
  let ages = [];
  return {
    id: mirror ? 'mirror' : 'bars',
    label: mirror ? 'webviz · mirror' : 'webviz · bars',
    themes: true,
    look: { bloom: 0.55, bloomBlur: 9, crt: 0.25 },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      const theme = g.theme;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w / 2, h * 0.9, 0, w / 2, h * 0.9, w * 0.7);
      glow.addColorStop(0, 'rgba(40,60,110,0.25)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      const pitch = Math.max(10, Math.min(26, w / 70));
      const count = Math.floor((w - 40) / pitch);
      const barW = pitch * 0.72;
      const left = (w - count * pitch + (pitch - barW)) / 2;
      if (peaks.length !== count) {
        peaks = new Array(count).fill(0);
        ages = new Array(count).fill(0);
      }

      const base = mirror ? h * 0.5 : h * 0.8;
      const span = mirror ? h * 0.42 : h * 0.7;
      const gradientFor = (x, top, bottom, i) => {
        if (theme.horizontal) {
          const stops = theme.stops;
          const t = i / Math.max(1, count - 1);
          const k = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)));
          return stops[t >= 1 ? stops.length - 1 : k];
        }
        const grad = ctx.createLinearGradient(0, bottom, 0, top);
        theme.stops.forEach((c, k) => grad.addColorStop(k / (theme.stops.length - 1), c));
        return grad;
      };
      const full = ctx.createLinearGradient(0, base, 0, base - span);
      theme.stops.forEach((c, k) => full.addColorStop(k / (theme.stops.length - 1), c));

      for (let i = 0; i < count; i++) {
        const v = Math.min(1, bandSlice(f.bands, i, count) * 1.05);
        if (v >= peaks[i]) {
          peaks[i] = v;
          ages[i] = 0;
        } else {
          ages[i] += dt;
          if (ages[i] > 0.4) peaks[i] = Math.max(v, peaks[i] - dt * (0.5 + (ages[i] - 0.4) * 2.5));
        }
        const x = left + i * pitch;
        const height = Math.max(2, v * span);
        const fill = theme.horizontal ? gradientFor(x, 0, 0, i) : full;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.roundRect(x, base - height, barW, height, [barW * 0.25, barW * 0.25, 0, 0]);
        ctx.fill();
        if (mirror) {
          ctx.beginPath();
          ctx.roundRect(x, base, barW, height, [0, 0, barW * 0.25, barW * 0.25]);
          ctx.fill();
        } else {
          // Reflection on the floor.
          ctx.globalAlpha = 0.18;
          ctx.fillRect(x, base + 3, barW, height * 0.35);
          ctx.globalAlpha = 1;
          if (peaks[i] > 0.02) {
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.fillRect(x, base - peaks[i] * span - 4, barW, 2.5);
          }
        }
      }
      if (!mirror) {
        const fade = ctx.createLinearGradient(0, base, 0, h);
        fade.addColorStop(0, 'rgba(0,0,0,0.2)');
        fade.addColorStop(1, 'rgba(0,0,0,1)');
        ctx.fillStyle = fade;
        ctx.fillRect(0, base + 2, w, h - base);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(0, base - 0.5, w, 1);
      }
      if (f.silent) waiting(ctx, w, h);
    },
  };
}

export function waiting(ctx, w, h) {
  ctx.font = '13px "SF Mono", Menlo, monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.textAlign = 'right';
  ctx.fillText('waiting for audio…', w - 16, h - 12);
  ctx.textAlign = 'left';
}
