import { FONTS, bandSlice, envelope, ease, polyline, text } from '../draw.js';

// A late-70s navigation screen: a slowly turning wireframe planet, a parking orbit, and a corridor of
// nested frames along the approach path. Original design in the style of the film's ship computer.

const BLUE = '#3d6bff';
const FRAME = '#2f55e0';
const LABEL = '#8fd0ff';
const CYAN = '#5ad7ff';
const GREEN = '#78ffbe';
const LIME = '#d7ff8c';
const TEAL = '#2a9fb2';
const RED = '#ff5546';
const ORANGE = '#ff9646';

export function approach() {
  let time = 0;
  let flow = 0;
  let bass = 0;
  let mid = 0;
  let high = 0;
  let pulse = 0;

  function frameBox(ctx, x, y, w, h, color = FRAME, width = 2.2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.strokeRect(x, y, w, h);
  }

  function label(ctx, str, x, y, size, color = LABEL, boxed = false) {
    ctx.font = `700 ${size}px ${FONTS.mono}`;
    const width = ctx.measureText(str).width + size * 0.08 * str.length;
    if (boxed) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x - 4, y - size * 0.95, width + 8, size * 1.25);
    }
    text(ctx, str, x, y, { size, weight: '700', color, spacing: size * 0.08 });
    return width;
  }

  return {
    id: 'approach',
    label: 'ALIEN (1979)',
    look: { bloom: 0.85, bloomBlur: 6, crt: 0.7, footer: 'rgba(140,200,255,0.65)' },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      time += dt;
      bass = ease(bass, f.bass, dt, 0.14);
      mid = ease(mid, f.mid, dt, 0.14);
      high = ease(high, f.high, dt, 0.14);
      pulse = envelope(pulse, f.kick, dt, 0.16);
      flow += dt * (0.05 + (0.3 * (bass + mid)) / 2 + 0.25 * pulse);

      ctx.fillStyle = '#02040d';
      ctx.fillRect(0, 0, w, h);

      // Screen furniture: outer frame, header strip, right-hand panel.
      const m = Math.round(Math.min(w, h) * 0.025);
      const header = Math.max(40, h * 0.085);
      const panelW = w >= 760 ? Math.max(180, w * 0.19) : 0;
      const viewX = m;
      const viewY = m + header;
      const viewW = w - 2 * m - panelW;
      const viewH = h - 2 * m - header - 18;
      frameBox(ctx, m - 4, m - 4, w - 2 * m + 8, h - 2 * m - 10, FRAME, 1.4);
      frameBox(ctx, m, m, w - 2 * m, h - 2 * m - 18);
      frameBox(ctx, m, m, viewW, header);
      const titleSize = Math.min(34, header * 0.55);
      const tw = label(ctx, 'ORBITAL APPROACH', m + 18, m + header * 0.68, titleSize);
      label(ctx, 'CONTINUOUS', m + 40 + tw, m + header * 0.44, titleSize * 0.42, LABEL, true);
      text(ctx, `SYSTEM ${String(Math.floor(time) % 100).padStart(2, '0')} - TRK ${(bass * 99).toFixed(0).padStart(2, '0')}.${(mid * 99).toFixed(0).padStart(2, '0')}`, m + 40 + tw, m + header * 0.84, { size: titleSize * 0.36, weight: '700', color: LABEL, spacing: 1 });

      ctx.save();
      ctx.beginPath();
      ctx.rect(viewX + 2, viewY + 2, viewW - 4, viewH - 4);
      ctx.clip();
      const readout = drawView(ctx, viewX, viewY, viewW, viewH, f.bands);
      ctx.restore();
      frameBox(ctx, viewX, viewY, viewW, viewH);

      if (panelW) drawPanel(ctx, w - m - panelW, m, panelW, h - 2 * m - 18, readout, f);
    },
  };

  function drawPanel(ctx, x, y, pw, ph, r, f) {
    frameBox(ctx, x, y, pw, ph);
    frameBox(ctx, x + 6, y + 6, pw - 12, ph - 12, FRAME, 1);
    const size = Math.max(11, Math.min(17, pw * 0.075));
    const left = x + 18;
    let row = y + size * 3;
    const line = (str, color = LABEL, boxed = false) => {
      label(ctx, str, left, row, size, color, boxed);
      row += size * 1.55;
    };
    const seconds = Math.floor(r.secondsToOrbit);
    line('TIME TO ORBIT');
    line(`T-00:${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`, CYAN, true);
    row += size * 0.8;
    line('PRESENT');
    line('VELOCITY');
    line(`${r.velocity.toFixed(2)} KM/S`, CYAN, true);
    row += size * 0.8;
    line('ATTITUDE');
    line('CORRECTION');
    line(r.correction >= 0 ? 'COMPLETE' : 'IN PROGRESS', LIME, true);
    line(`${r.correction >= 0 ? '+' : ''}${r.correction.toFixed(1)} DEG`, LIME, true);
    row += size * 0.8;
    line('RETRO BURN');
    line(`${r.burn.toFixed(2)} SECS`, ORANGE, true);
    row += size * 0.8;
    line('SIGNAL');
    const meterW = pw - 64;
    [['LO', f.bass, RED], ['MD', f.mid, GREEN], ['HI', f.high, CYAN]].forEach(([name, v, color]) => {
      text(ctx, name, left, row, { size: size * 0.85, weight: '700', color });
      const cells = 12;
      for (let i = 0; i < cells; i++) {
        ctx.fillStyle = color;
        ctx.globalAlpha = i < Math.round(v * cells) ? 1 : 0.15;
        ctx.fillRect(left + size * 2 + (i * meterW) / cells, row - size * 0.75, meterW / cells - 3, size * 0.75);
      }
      ctx.globalAlpha = 1;
      row += size * 1.35;
    });
    row = Math.max(row + size, y + ph - size * 2);
    if (row < y + ph - 6) line('AUTO-NAV ENGAGED', LABEL, true);
  }

  function drawView(ctx, ox, oy, w, h, bands) {
    const P = (x, y) => [ox + x, oy + y];
    const unit = Math.min(w, h);

    // Registration crosses.
    ctx.strokeStyle = BLUE;
    ctx.lineWidth = 3.5;
    const arm = unit * 0.06;
    for (const [cx, cy] of [[0.1, 0.13], [0.86, 0.13], [0.1, 0.88], [0.86, 0.88]]) {
      for (const d of [-3, 3]) {
        polyline(ctx, [P(cx * w - arm, cy * h + d), P(cx * w + arm, cy * h + d)]);
        polyline(ctx, [P(cx * w + d, cy * h - arm), P(cx * w + d, cy * h + arm)]);
      }
    }

    // Planet: a large sphere mostly off the right edge.
    const radius = h * 0.9;
    const centre = [w * 0.64 + radius, h * 0.48];
    const rotation = (time * 2 * Math.PI) / 420;
    const tilt = 0.35;
    const surface = (lat, lon) => {
      const x = Math.cos(lat) * Math.sin(lon + rotation);
      const y = Math.sin(lat);
      const z = Math.cos(lat) * Math.cos(lon + rotation);
      const ty = y * Math.cos(tilt) - z * Math.sin(tilt);
      const tz = y * Math.sin(tilt) + z * Math.cos(tilt);
      return tz > 0 ? P(centre[0] + radius * x, centre[1] - radius * ty) : null;
    };
    const drawSurface = (coords, color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      let run = [];
      for (const [lat, lon] of coords) {
        const p = surface(lat, lon);
        if (p) run.push(p);
        else {
          polyline(ctx, run);
          run = [];
        }
      }
      polyline(ctx, run);
    };
    const deg = Math.PI / 180;
    for (let k = 0; k < 12; k++) {
      const lon = k * 30 * deg;
      const pts = [];
      for (let lat = -88; lat <= 88; lat += 3) pts.push([lat * deg, lon]);
      drawSurface(pts, TEAL, 1.2);
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const pts = [];
      for (let lon = 0; lon <= 360; lon += 3) pts.push([lat * deg, lon * deg]);
      drawSurface(pts, TEAL, 1.2);
    }
    for (let k = 0; k < 9; k++) {
      const seed = k * 2.4;
      const lat0 = Math.sin(seed * 1.7) * 38 * deg;
      const lon0 = k * 40 * deg;
      for (const ring of [1, 0.62]) {
        const size = (5 + 2.5 * Math.sin(seed * 3.1)) * deg * ring;
        const loop = [];
        for (let s = 0; s <= 30; s++) {
          const a = (s / 30) * 2 * Math.PI;
          const r = size * (0.75 + 0.2 * Math.sin(3 * a + seed) + 0.12 * Math.sin(5 * a + seed * 2));
          loop.push([lat0 + r * Math.sin(a), lon0 + (r * Math.cos(a)) / Math.cos(lat0)]);
        }
        drawSurface(loop, k % 3 === 0 ? ORANGE : RED, 1.6);
      }
    }
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#2547c0';
    ctx.beginPath();
    ctx.arc(ox + centre[0], oy + centre[1], radius * 1.045, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox + centre[0], oy + centre[1], radius, 0, Math.PI * 2);
    ctx.stroke();

    // Parking orbit, hidden where the planet covers it.
    const orbitA = radius * 1.14;
    const orbitB = radius * 0.3;
    const orbitTilt = -0.16;
    const orbit = (a) => {
      const x = orbitA * Math.cos(a);
      const y = orbitB * Math.sin(a);
      return [centre[0] + x * Math.cos(orbitTilt) - y * Math.sin(orbitTilt), centre[1] + x * Math.sin(orbitTilt) + y * Math.cos(orbitTilt)];
    };
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -time * 12;
    let run = [];
    for (let i = 0; i <= 240; i++) {
      const a = (i / 240) * 2 * Math.PI;
      const p = orbit(a);
      const dx = p[0] - centre[0];
      const dy = p[1] - centre[1];
      if (Math.sin(a) < 0 || dx * dx + dy * dy > radius * radius) run.push(P(...p));
      else {
        polyline(ctx, run);
        run = [];
      }
    }
    polyline(ctx, run);
    ctx.setLineDash([]);

    // Approach curve, bent by the music.
    const insertion = orbit(Math.PI);
    const start = [-w * 0.04, h * 0.74];
    const swayX = Math.sin(time * 0.45) * 0.025 + (mid - 0.25) * 0.34 + (high - 0.15) * 0.2;
    const swayY = Math.cos(time * 0.31) * 0.03 - bass * 0.34 - pulse * 0.06;
    const control = [insertion[0] - w * (0.16 - swayX), insertion[1] - h * (0.5 + swayY)];
    const along = (u) => {
      const v = 1 - u;
      return [
        start[0] * v * v + control[0] * 2 * u * v + insertion[0] * u * u,
        start[1] * v * v + control[1] * 2 * u * v + insertion[1] * u * u,
      ];
    };
    const heading = [control[0] - start[0], control[1] - start[1]];
    ctx.strokeStyle = '#2547c0';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 8]);
    polyline(ctx, [P(...start), P(start[0] + heading[0] * 3, start[1] + heading[1] * 3)]);

    // Corridor of nested, twisting frames.
    const frames = 11;
    const phase = flow - Math.floor(flow);
    const twist = 0.9 + 2.6 * mid + 0.25 * Math.sin(time * 0.23);
    ctx.setLineDash([]);
    for (let i = 0; i < frames; i++) {
      const depth = (i + phase) / frames;
      const band = bandSlice(bands, i, frames);
      const side = h * 0.06 * Math.pow(13, depth) * (1 + 0.16 * pulse + 0.22 * band);
      const middle = along(1 - 0.56 * depth);
      const angle = time * 0.07 + (1 - depth) * twist + band * 0.9;
      const c = (Math.cos(angle) * side) / 2;
      const s = (Math.sin(angle) * side) / 2;
      const corners = [
        [middle[0] + c - s, middle[1] + s + c],
        [middle[0] - c - s, middle[1] - s + c],
        [middle[0] - c + s, middle[1] - s - c],
        [middle[0] + c + s, middle[1] + s - c],
      ].map((p) => P(...p));
      let color = depth < 0.07 || depth > 0.95 ? '#2547c0' : depth < 0.4 ? CYAN : depth < 0.72 ? GREEN : LIME;
      if (band > 0.7 || (pulse > 0.6 && i % 3 === 0)) color = '#f0fff5';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4 + depth * 1.6;
      ctx.globalAlpha = Math.min(1, 0.35 + depth * 1.4) * (depth > 0.95 ? (1 - depth) * 20 : 1);
      polyline(ctx, corners, true);
    }
    ctx.globalAlpha = 1;

    // The approach vector, dashes marching toward the planet.
    const vector = [];
    for (let i = 0; i <= 60; i++) vector.push(P(...along(i / 60)));
    ctx.strokeStyle = '#f2fff8';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -time * 28;
    polyline(ctx, vector);
    ctx.setLineDash([]);

    const progress = (time / 32) % 1;
    const ship = P(...along(progress));
    const size = unit * 0.012 + (Math.sin(time * 6) > 0 ? 2 : 0) + 8 * pulse;
    ctx.strokeStyle = LIME;
    ctx.lineWidth = 2.2;
    polyline(ctx, [[ship[0], ship[1] - size], [ship[0] + size, ship[1]], [ship[0], ship[1] + size], [ship[0] - size, ship[1]]], true);

    return {
      secondsToOrbit: (1 - progress) * 32,
      correction: swayX * 60,
      velocity: 7.2 + (1.6 * (bass + mid + high)) / 3,
      burn: bass,
    };
  }
}
