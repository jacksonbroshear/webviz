import { FONTS, bandSlice, envelope, ease, polyline, text, sevenSegment, hsl } from '../draw.js';

// Late-90s desktop visualizers. The frame around the classic analyzer is an original design;
// the MilkDrop and AVS modes use the same feedback technique those plug-ins were built on.

// ---------------------------------------------------------------------------------------------
// Classic analyzer: segmented bars running green through yellow to red, pale peak caps that hang
// then fall, and an oscilloscope line, inside a bevelled player-style window.

const SEGMENT_COLORS = ['#18b42a', '#2ac52e', '#3fd231', '#62dc33', '#8ae036', '#b4e03a', '#d8dc3c', '#ecc93a', '#f0a632', '#ee822c', '#e85a26', '#e0331e'];

export function classic() {
  const barCount = 32;
  let peaks = new Array(barCount).fill(0);
  let ages = new Array(barCount).fill(0);
  let time = 0;

  return {
    id: 'winamp',
    label: 'WINAMP (1997)',
    look: { bloom: 0.35, bloomBlur: 6, crt: 0.2, footer: 'rgba(200,210,220,0.6)' },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      time += dt;
      ctx.fillStyle = '#0d0f14';
      ctx.fillRect(0, 0, w, h);

      // Window.
      const ww = Math.min(w * 0.9, h * 1.55);
      const wh = Math.min(h * 0.84, ww * 0.62);
      const wx = (w - ww) / 2;
      const wy = (h - wh) / 2 - 8;
      const metal = ctx.createLinearGradient(0, wy, 0, wy + wh);
      metal.addColorStop(0, '#3a3f4c');
      metal.addColorStop(1, '#22252e');
      ctx.fillStyle = metal;
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, 6);
      ctx.fill();
      ctx.strokeStyle = '#5a6070';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Title bar with grip lines.
      const barH = Math.max(18, wh * 0.045);
      const title = ctx.createLinearGradient(0, wy, 0, wy + barH);
      title.addColorStop(0, '#4a5674');
      title.addColorStop(1, '#283048');
      ctx.fillStyle = title;
      ctx.fillRect(wx + 4, wy + 4, ww - 8, barH);
      ctx.strokeStyle = 'rgba(200,210,240,0.35)';
      ctx.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        const y = wy + 4 + barH * (0.3 + k * 0.14);
        polyline(ctx, [[wx + 12, y], [wx + ww * 0.36, y]]);
        polyline(ctx, [[wx + ww * 0.64, y], [wx + ww - 50, y]]);
      }
      text(ctx, 'WEBVIZ', wx + ww / 2, wy + 4 + barH * 0.74, { size: barH * 0.62, font: FONTS.sans, weight: '700', color: '#e6ebf5', align: 'center', spacing: 3 });
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = '#1b1f2a';
        ctx.fillRect(wx + ww - 44 + k * 13, wy + 4 + barH * 0.2, 10, barH * 0.6);
      }

      // Display panel.
      const px = wx + 14;
      const py = wy + barH + 16;
      const pw = ww - 28;
      const ph = wh * 0.74;
      ctx.fillStyle = '#000';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = '#11141b';
      ctx.lineWidth = 3;
      ctx.strokeRect(px, py, pw, ph);

      // Clock and scrolling title.
      const seconds = Math.floor(time);
      const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
      const ch = ph * 0.13;
      sevenSegment(ctx, clock, px + 18, py + 14, ch, '#30e060', { dim: 0.08 });
      const msg = 'webviz  ·  live input  ·  48 kHz stereo  ***  ';
      ctx.save();
      ctx.beginPath();
      ctx.rect(px + pw * 0.3, py + 10, pw * 0.67, ch * 0.7);
      ctx.clip();
      ctx.font = `700 ${ch * 0.42}px ${FONTS.mono}`;
      const mw = ctx.measureText(msg).width;
      const offset = (time * 40) % mw;
      for (let k = 0; k < 4; k++) text(ctx, msg, px + pw * 0.3 - offset + k * mw, py + 10 + ch * 0.5, { size: ch * 0.42, weight: '700', color: '#30e060' });
      ctx.restore();
      text(ctx, '320 kbps   48 kHz   stereo', px + pw * 0.3, py + 14 + ch, { size: ch * 0.3, weight: '700', color: '#2aa850' });

      // Oscilloscope.
      const scopeY = py + ch + 34;
      const scopeH = ph * 0.2;
      ctx.strokeStyle = '#c9d6ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const n = 512;
      for (let i = 0; i < n; i++) {
        const x = px + 12 + ((pw - 24) * i) / (n - 1);
        const y = scopeY + scopeH / 2 - f.wave[i * 2] * scopeH * 1.6;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();

      // Segmented analyzer.
      const ay = scopeY + scopeH + 10;
      const ah = py + ph - ay - 12;
      const rows = 24;
      const pitch = (pw - 24) / barCount;
      const bw = pitch * 0.78;
      const rh = ah / rows;
      for (let i = 0; i < barCount; i++) {
        const v = Math.min(1, bandSlice(f.bands, i, barCount) * 1.12);
        if (v >= peaks[i]) {
          peaks[i] = v;
          ages[i] = 0;
        } else {
          ages[i] += dt;
          if (ages[i] > 0.5) peaks[i] = Math.max(v, peaks[i] - dt * 0.55);
        }
        const lit = Math.round(v * rows);
        const x = px + 12 + i * pitch;
        for (let r = 0; r < rows; r++) {
          const y = ay + ah - (r + 1) * rh;
          ctx.fillStyle = SEGMENT_COLORS[Math.min(SEGMENT_COLORS.length - 1, Math.floor((r / rows) * SEGMENT_COLORS.length))];
          ctx.globalAlpha = r < lit ? 1 : 0.07;
          ctx.fillRect(x, y + 1, bw, rh - 2);
        }
        ctx.globalAlpha = 1;
        const pr = Math.min(rows - 1, Math.floor(peaks[i] * rows));
        if (peaks[i] > 0.02) {
          ctx.fillStyle = '#d7dbe3';
          ctx.fillRect(x, ay + ah - (pr + 1) * rh + 1, bw, rh * 0.45);
        }
      }

      // Transport buttons and position slider.
      const by = py + ph + 14;
      const bh = Math.max(18, wy + wh - by - 14);
      const icons = ['◀◀', '▶', '❚❚', '■', '▶▶'];
      icons.forEach((icon, i) => {
        const bx = wx + 14 + i * (bh * 1.5 + 6);
        const grad = ctx.createLinearGradient(0, by, 0, by + bh);
        grad.addColorStop(0, '#59607a');
        grad.addColorStop(1, '#2c3142');
        ctx.fillStyle = grad;
        ctx.fillRect(bx, by, bh * 1.5, bh);
        text(ctx, icon, bx + bh * 0.75, by + bh * 0.7, { size: bh * 0.45, font: FONTS.sans, color: i === 1 ? '#7dff9a' : '#c8cfe0', align: 'center' });
      });
      const sx = wx + 14 + 5 * (bh * 1.5 + 6) + 14;
      const sw = wx + ww - 18 - sx;
      ctx.fillStyle = '#12151c';
      ctx.fillRect(sx, by + bh * 0.35, sw, bh * 0.3);
      ctx.fillStyle = '#8ea0c8';
      ctx.fillRect(sx + ((time / 180) % 1) * (sw - 26), by + bh * 0.15, 26, bh * 0.7);
    },
  };
}

// ---------------------------------------------------------------------------------------------
// MilkDrop style: the live waveform drawn into an image that keeps zooming, turning and rippling
// into itself, with slowly cycling colour.

export function milkdrop() {
  let time = 0;
  let colour = 0;
  let pulse = 0;
  let bass = 0;
  let mid = 0;
  let circular = false;
  let spin = 1;
  let presetTimer = 0;

  return {
    id: 'milkdrop',
    label: 'MILKDROP (2001)',
    look: { bloom: 0.45, bloomBlur: 10, bloomContrast: 1.2, crt: 0.1 },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      const fb = g.feedback();
      time += dt;
      presetTimer += dt;
      pulse = envelope(pulse, f.kick, dt, 0.2);
      bass = ease(bass, f.bass, dt, 0.12);
      mid = ease(mid, f.mid, dt, 0.12);
      colour += dt * 0.05 + f.kick * 0.09;
      if (f.kick > 0.8 && presetTimer > 6) {
        circular = !circular;
        spin = -spin;
        presetTimer = 0;
      }

      const o = fb.overlayCtx;
      const ow = fb.width;
      const oh = fb.height;
      o.lineWidth = 2 + 2 * pulse;
      o.lineJoin = 'round';
      const n = 220;
      const step = Math.floor(f.wave.length / n);
      o.beginPath();
      for (let i = 0; i <= n; i++) {
        const s = f.wave[Math.min(f.wave.length - 1, i * step)];
        const t = i / n;
        let x;
        let y;
        if (circular) {
          const a = t * Math.PI * 2 + time * 0.4;
          const r = oh * (0.22 + s * 0.35);
          x = ow / 2 + Math.cos(a) * r;
          y = oh / 2 + Math.sin(a) * r;
        } else {
          x = ow * (0.1 + 0.8 * t);
          y = oh / 2 - s * oh * 0.45;
        }
        i ? o.lineTo(x, y) : o.moveTo(x, y);
      }
      o.strokeStyle = hsl(colour, 100, 62 + 20 * pulse);
      o.shadowColor = hsl(colour + 0.1, 100, 60);
      o.shadowBlur = 12;
      o.stroke();
      o.shadowBlur = 0;

      const frames = dt * 60;
      fb.step({
        zoom: Math.pow(1.012 + 0.03 * bass + 0.05 * pulse, frames),
        turn: spin * (0.006 + 0.025 * mid) * frames,
        ripple: 0.006 + 0.01 * mid,
        decay: Math.pow(0.965, frames),
        blur: 0.35,
        hue: 0.012 * frames,
      }, time);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(fb.canvas, 0, 0, w, h);
    },
  };
}

// ---------------------------------------------------------------------------------------------
// AVS style: a ring traced from the waveform, pulled into a spiral by a rotating blur, flashing on the beat.

export function avs() {
  let time = 0;
  let pulse = 0;
  let bass = 0;
  let hot = false;
  let sparks = [];

  return {
    id: 'avs',
    label: 'WINAMP AVS',
    look: { bloom: 0.5, bloomBlur: 9, bloomContrast: 1.3, crt: 0.15 },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      const fb = g.feedback();
      time += dt;
      pulse = envelope(pulse, f.kick, dt, 0.2);
      bass = ease(bass, f.bass, dt, 0.12);
      if (f.kick > 0) hot = !hot;

      const o = fb.overlayCtx;
      const ow = fb.width;
      const oh = fb.height;
      const n = 260;
      const step = Math.floor(f.wave.length / n);
      const base = oh * (0.3 + 0.06 * bass + 0.05 * pulse);
      o.lineWidth = 2.2;
      o.beginPath();
      for (let i = 0; i <= n; i++) {
        const s = f.wave[Math.min(f.wave.length - 1, i * step)];
        const a = (i / n) * Math.PI * 2;
        const r = base + s * oh * 0.22;
        const x = ow / 2 + Math.cos(a) * r;
        const y = oh / 2 + Math.sin(a) * r;
        i ? o.lineTo(x, y) : o.moveTo(x, y);
      }
      o.closePath();
      const ring = o.createLinearGradient(0, oh * 0.2, 0, oh * 0.8);
      ring.addColorStop(0, hot ? '#ffd27a' : '#7ad8ff');
      ring.addColorStop(1, hot ? '#ff5a28' : '#2864ff');
      o.strokeStyle = ring;
      o.stroke();

      if (f.snap > 0) {
        for (let k = 0; k < 8; k++) {
          const a = Math.random() * Math.PI * 2;
          const v = 0.4 + Math.random() * 0.6;
          sparks.push({ x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v });
        }
        if (sparks.length > 80) sparks.splice(0, sparks.length - 80);
      }
      sparks = sparks.map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt })).filter((s) => Math.abs(s.x) < 1 && Math.abs(s.y) < 1);
      o.fillStyle = '#fff';
      for (const s of sparks) o.fillRect(ow / 2 + s.x * oh - 1.5, oh / 2 + s.y * oh - 1.5, 3, 3);

      const frames = dt * 60;
      fb.step({
        zoom: Math.pow(1 / (1.03 + 0.03 * bass), frames),
        turn: 0.03 * frames,
        decay: Math.pow(0.93, frames),
        blur: 0.6,
        flash: f.kick > 0 ? 0.1 * f.kick : 0,
      }, time);
      ctx.drawImage(fb.canvas, 0, 0, w, h);
    },
  };
}
