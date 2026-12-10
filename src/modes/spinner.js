import { FONTS, bandSlice, envelope, ease, polyline, text, hash } from '../draw.js';

// A flying car's dashboard screen: a teal six-pane display with a pink flight corridor down the middle
// and the city streaming past on either side. Original design in the style of the film's dashboard.
// Corridor lines flow outward at the speed of the music, drum hits send a gate expanding from the
// centre, and the city blocks are the spectrum.

const PINK = '#ff8ae6';
const CYAN = '#9af4ff';

export function spinner() {
  let time = 0;
  let flow = 0;
  let cityFlow = 0;
  let pulse = 0;
  let bass = 0;
  let mid = 0;
  let level = 0;
  let gates = [];
  let sinceGate = 0;
  let blips = [];
  let grain = null;

  function makeGrain() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 22;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  return {
    id: 'spinner',
    label: 'BLADE RUNNER (1982)',
    look: { bloom: 0.55, bloomBlur: 8, bloomContrast: 2.2, crt: 0.75, footer: 'rgba(200,250,255,0.7)' },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      time += dt;
      pulse = envelope(pulse, f.kick, dt, 0.18);
      bass = ease(bass, f.bass, dt, 0.12);
      mid = ease(mid, f.mid, dt, 0.25);
      level = ease(level, f.level, dt, 0.3);
      flow += dt * (0.2 + 1.3 * level);
      cityFlow += dt * (2 + 14 * level);
      sinceGate += dt;
      if (f.kick > 0 || sinceGate > 1.6) {
        gates.push(0);
        sinceGate = 0;
      }
      gates = gates.map((a) => a + dt / 1.1).filter((a) => a < 1);
      if (!grain) grain = makeGrain();

      // Teal glass.
      const bg = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
      bg.addColorStop(0, '#1a8193');
      bg.addColorStop(0.7, '#106574');
      bg.addColorStop(1, '#073c47');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const horizon = h / 2;
      const centre = w / 2 + Math.sin(time * 0.35) * w * 0.012 + (mid - 0.3) * w * 0.05;
      const innerL = w * 0.29;
      const innerR = w * 0.71;

      // City debris either side: jagged cyan blocks growing from the horizon, streaming outward.
      const pitch = Math.max(6, w * 0.0075);
      const count = Math.floor(innerL / pitch);
      const shift = Math.floor(cityFlow);
      const sub = cityFlow - shift;
      for (let j = 0; j < count; j++) {
        const character = hash(j - shift);
        if (character < 0.3) continue;
        const v = bandSlice(f.bands, j, count);
        const reach = (0.08 + v) * h * 0.42 * (0.45 + 0.55 * character);
        const width = pitch * (0.4 + hash(j - shift + 99) * 1.1);
        ctx.fillStyle = v > 0.65 ? '#f2feff' : character > 0.7 ? CYAN : 'rgba(110,220,235,0.7)';
        for (const side of [-1, 1]) {
          const x = side < 0 ? innerL - 10 - (j + sub) * pitch : innerR + 10 + (j + sub) * pitch;
          const jag = hash(j - shift + 7) * reach * 0.3;
          ctx.fillRect(x - width / 2, horizon - reach + jag, width, reach * 1.8 - jag * 1.5);
          if (character > 0.85) ctx.fillRect(x - width * 1.4, horizon - reach * 0.4, width * 2.8, 2);
        }
      }
      // Long diagonal streaks: towers sliding past the glass.
      ctx.strokeStyle = 'rgba(170,250,255,0.75)';
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        const drift = (time * 0.05 + k * 0.33) % 1;
        const top = innerL * (0.95 - drift * 0.9);
        polyline(ctx, [[top, 0], [top - w * 0.07, h]]);
        polyline(ctx, [[w - top, 0], [w - top + w * 0.07, h]]);
      }

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Side circles breathing with the bass.
      const circleR = h * 0.3 * (1 + 0.18 * bass + 0.1 * pulse);
      ctx.strokeStyle = PINK;
      ctx.lineWidth = 3;
      for (const x of [w * 0.27, w * 0.73]) {
        ctx.beginPath();
        ctx.arc(x, horizon, circleR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Corridor lines, mirrored above and below the horizon, each dipping into the centre spine.
      const lines = 5;
      const phase = flow - Math.floor(flow);
      for (let k = 0; k < lines; k++) {
        const u = (k + phase) / lines;
        const dist = Math.pow(u, 1.6) * h * 0.47 + 6;
        const wide = u > 0.78;
        const notchW = 10 + dist * 0.16;
        const notchD = Math.min(dist - 3, 6 + dist * 0.28);
        ctx.strokeStyle = wide && pulse > 0.5 ? '#ffffff' : PINK;
        ctx.lineWidth = 2.5 + u * 2;
        for (const side of [-1, 1]) {
          const y = horizon + side * dist;
          const dip = y - side * notchD;
          const l = wide ? 0 : innerL;
          const r = wide ? w : innerR;
          polyline(ctx, [[l, y], [centre - notchW, y], [centre - 3, dip]]);
          polyline(ctx, [[r, y], [centre + notchW, y], [centre + 3, dip]]);
        }
      }
      ctx.lineWidth = 3;
      ctx.strokeStyle = PINK;
      for (const side of [-1, 1]) for (const dx of [-3, 3]) polyline(ctx, [[centre + dx, horizon + side * 8], [centre + dx, horizon + side * h * 0.47]]);

      // Gates: rounded frames around the horizon; each drum hit sends another one outward.
      const gate = (size, color, width) => {
        const halfH = h * (0.05 + 0.2 * size);
        const halfW = Math.max(halfH, w * (0.07 + 0.15 * size));
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.roundRect(centre - halfW, horizon - halfH, halfW * 2, halfH * 2, halfH);
        ctx.stroke();
      };
      gate(0.3 + 0.08 * bass, PINK, 3);
      gate(0.62 + 0.1 * bass, PINK, 3);
      for (const a of gates) gate(a, a < 0.25 ? '#ffffff' : PINK, 2.5 + (1 - a) * 2);

      // Heading arrow.
      const tipY = h - h * 0.1;
      ctx.fillStyle = PINK;
      ctx.beginPath();
      ctx.moveTo(centre, tipY);
      ctx.lineTo(centre - h * 0.02, tipY + h * 0.045);
      ctx.lineTo(centre + h * 0.02, tipY + h * 0.045);
      ctx.fill();

      // Contacts thrown outward by sharp high hits.
      if (f.snap > 0) {
        const side = Math.random() < 0.5 ? -1 : 1;
        blips.push({ x: centre + side * w * 0.2, y: horizon + (Math.random() - 0.5) * h * 0.6, vx: side * w * 0.25, vy: (Math.random() - 0.5) * h * 0.2 });
        if (blips.length > 10) blips.shift();
      }
      blips = blips.map((b) => ({ ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt })).filter((b) => b.x > 0 && b.x < w);
      ctx.strokeStyle = PINK;
      ctx.lineWidth = 2;
      for (const b of blips) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Pane seams.
      ctx.fillStyle = 'rgba(2,22,28,0.92)';
      const seam = Math.max(4, w * 0.004);
      ctx.fillRect(0, horizon - seam / 2, w, seam);
      for (const x of [w / 3, (w * 2) / 3]) ctx.fillRect(x - seam / 2, 0, seam, h);

      // Corner readouts.
      for (let k = 0; k < 3; k++) {
        text(ctx, String(Math.round(bandSlice(f.bands, k, 6) * 9999)).padStart(4, '0'), 22, 34 + k * 20, { size: 15, weight: '700', color: CYAN });
        text(ctx, String(Math.round(bandSlice(f.bands, k + 3, 6) * 9999)).padStart(4, '0'), w - 22, 34 + k * 20, { size: 15, weight: '700', color: CYAN, align: 'right' });
      }

      // Grain and glass sheen.
      ctx.globalAlpha = 0.9;
      const pattern = ctx.createPattern(grain, 'repeat');
      ctx.save();
      ctx.translate(Math.random() * 256, Math.random() * 256);
      ctx.fillStyle = pattern;
      ctx.fillRect(-256, -256, w + 512, h + 512);
      ctx.restore();
      ctx.globalAlpha = 1;
      const sheen = ctx.createLinearGradient(0, 0, w, h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
      sheen.addColorStop(0.4, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);
    },
  };
}
