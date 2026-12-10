import { FONTS, bandSlice, envelope, ease, polyline, text, sevenSegment, sevenSegmentWidth, hash } from '../draw.js';

// Three late-70s / 80s vector displays, each an original design in the style of a film's screen.

// ---------------------------------------------------------------------------------------------
// Trench run: a targeting computer flying down a trench. Wall sections are cut from the music as it
// plays (bass sets the left wall, treble the right) and rush toward you; drum hits snap the brackets shut.

export function trench() {
  const sections = 14;
  let walls = Array.from({ length: sections }, () => [0.4, 0.4]);
  let phase = 0;
  let pulse = 0;
  let level = 0;
  let range = 99999;
  let time = 0;

  return {
    id: 'trench',
    label: 'STAR WARS (1977)',
    look: { bloom: 0.9, bloomBlur: 6, crt: 0.65, footer: 'rgba(255,200,80,0.6)' },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      time += dt;
      pulse = envelope(pulse, f.kick, dt, 0.18);
      level = ease(level, f.level, dt, 0.3);
      phase += dt * (1.4 + 4 * level);
      while (phase >= 1) {
        phase -= 1;
        walls.pop();
        walls.unshift([0.2 + 1.1 * f.bass, 0.2 + 1.4 * f.high]);
      }
      range -= dt * (900 + 7000 * level);
      if (range < 0) range = 99999;

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      const m = Math.min(w, h) * 0.04;
      const readH = Math.max(60, h * 0.12);
      const vx = m;
      const vy = m;
      const vw = w - 2 * m;
      const vh = h - 2 * m - readH - 24;
      ctx.strokeStyle = '#ff9a28';
      ctx.lineWidth = 2;
      ctx.strokeRect(vx, vy, vw, vh);

      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, vy, vw, vh);
      ctx.clip();
      const vanish = [vx + vw / 2, vy + vh * 0.42];
      // Each section is a U: left wall, floor, right wall. Index 0 is the farthest.
      const frames = [];
      for (let k = 0; k < sections; k++) {
        const z = Math.pow(0.08, (k + phase) / sections);
        const half = (vw * 0.07) / z;
        const floor = vanish[1] + (vh * 0.06) / z;
        const lift = 0.75 + 0.5 * pulse;
        const lt = floor - (walls[k][0] * lift * vh * 0.14) / z;
        const rt = floor - (walls[k][1] * lift * vh * 0.14) / z;
        frames.push({ z, pts: [[vanish[0] - half, lt], [vanish[0] - half, floor], [vanish[0] + half, floor], [vanish[0] + half, rt]] });
      }
      ctx.strokeStyle = 'rgba(255,180,40,0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
      polyline(ctx, [[vanish[0], vy], [vanish[0], vy + vh]]);
      polyline(ctx, [[vx, vanish[1]], [vx + vw, vanish[1]]]);
      ctx.setLineDash([]);
      for (let k = 0; k < sections; k++) {
        const near = k / sections;
        const lit = pulse > 0.6 && k % 2 === 0;
        ctx.strokeStyle = lit ? '#fff6dc' : `rgba(255,${190 + near * 30},${50 + near * 40},${0.35 + near * 0.65})`;
        ctx.lineWidth = 1 + near * 2.4;
        polyline(ctx, frames[k].pts);
        if (k + 1 < sections) {
          for (let c = 0; c < 4; c++) polyline(ctx, [frames[k].pts[c], frames[k + 1].pts[c]]);
          // Panel lines on the walls.
          const a = frames[k].pts;
          const b = frames[k + 1].pts;
          ctx.lineWidth = 0.6 + near;
          for (const t of [0.33, 0.66]) {
            polyline(ctx, [[a[0][0], a[1][1] + (a[0][1] - a[1][1]) * t], [b[0][0], b[1][1] + (b[0][1] - b[1][1]) * t]]);
            polyline(ctx, [[a[3][0], a[2][1] + (a[3][1] - a[2][1]) * t], [b[3][0], b[2][1] + (b[3][1] - b[2][1]) * t]]);
          }
        }
      }

      // Targeting brackets close in with each hit.
      const gap = vw * (0.05 + 0.14 * (1 - pulse));
      const reach = vh * 0.13;
      const locked = pulse > 0.45;
      ctx.strokeStyle = locked ? '#ff3b2f' : '#ffb02e';
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        const x = vanish[0] + side * gap;
        polyline(ctx, [[x - side * 14, vanish[1] - reach], [x, vanish[1] - reach], [x, vanish[1] + reach], [x - side * 14, vanish[1] + reach]]);
      }
      for (let k = -3; k <= 3; k++) {
        if (!k) continue;
        const y = vanish[1] + k * reach * 0.3;
        polyline(ctx, [[vanish[0] - 5, y], [vanish[0] + 5, y]]);
      }
      ctx.strokeStyle = '#ff3b2f';
      polyline(ctx, [[vanish[0] - 10, vanish[1]], [vanish[0] + 10, vanish[1]]]);
      polyline(ctx, [[vanish[0], vanish[1] - 10], [vanish[0], vanish[1] + 10]]);
      ctx.restore();

      // Range readout.
      const ry = vy + vh + 12;
      ctx.strokeStyle = '#ff9a28';
      ctx.lineWidth = 2;
      ctx.strokeRect(vx, ry, vw, readH);
      text(ctx, 'RANGE', vx + 22, ry + readH * 0.62, { size: readH * 0.3, font: FONTS.wide, weight: '700', color: '#ffc23a', spacing: 4 });
      const digits = String(Math.floor(range)).padStart(5, '0');
      const dh = readH * 0.62;
      const dw = sevenSegmentWidth(digits, dh);
      sevenSegment(ctx, digits, vx + vw / 2 - dw / 2, ry + readH * 0.19, dh, '#ff3b2f', { dim: 0.12 });
      const status = locked ? 'TARGET LOCK' : 'TRACKING';
      text(ctx, status, vx + vw - 22, ry + readH * 0.62, { size: readH * 0.26, font: FONTS.wide, weight: '700', color: locked ? '#ff3b2f' : '#ffc23a', align: 'right', spacing: 3 });
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Wireframe city glide: a glider's navigation display. Each of the eight building columns is a slice
// of the spectrum, so the skyline rises and falls with the music; drum hits light the rooftops.

export function glide() {
  const columns = [-7.5, -5.5, -3.5, -1.5, 1.5, 3.5, 5.5, 7.5];
  const depthRows = 10;
  let blocks = Array.from({ length: depthRows }, (_, r) => columns.map((_, c) => 0.5 + hash(r * 13 + c) * 0.9));
  let rowSeed = depthRows;
  let time = 0;
  let phase = 0;
  let pulse = 0;
  let level = 0;

  return {
    id: 'glide',
    label: 'ESCAPE FROM NEW YORK (1981)',
    look: { bloom: 0.85, bloomBlur: 5, crt: 0.6, footer: 'rgba(110,255,160,0.6)' },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      time += dt;
      pulse = envelope(pulse, f.kick, dt, 0.18);
      level = ease(level, f.level, dt, 0.3);
      phase += dt * (0.5 + 1.8 * level);
      while (phase >= 1) {
        phase -= 1;
        blocks.shift();
        rowSeed++;
        blocks.push(columns.map((_, c) => 0.5 + hash(rowSeed * 13 + c) * 0.9));
      }

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      const green = '#3dff7a';
      const dimGreen = 'rgba(40,160,80,0.8)';
      const centre = w / 2 + Math.sin(time * 0.2) * w * 0.04;
      const horizon = h * 0.36;
      const focal = w * 0.5;
      const eye = 2.8;
      const project = (x, y, z) => [centre + (x * focal) / z, horizon + ((eye - y) * focal) / z];

      // Ground grid.
      ctx.strokeStyle = 'rgba(40,160,80,0.45)';
      ctx.lineWidth = 1;
      for (let x = -12; x <= 12; x += 2) polyline(ctx, [project(x, 0, 0.9), project(x, 0, 40)]);
      for (let z = 1 - phase * 3 + 3; z < 40; z += 3) polyline(ctx, [project(-12, 0, z), project(12, 0, z)]);
      ctx.strokeStyle = dimGreen;
      polyline(ctx, [[0, horizon], [w, horizon]]);

      // Far rows first; faces are filled black so nearer buildings hide the ones behind (hidden-line look).
      ctx.lineJoin = 'round';
      for (let row = depthRows - 1; row >= 0; row--) {
        const near = (row + 1 - phase) * 3 + 0.4;
        if (near <= 0.9) continue;
        const far = near + 1.6;
        const order = columns.map((x, i) => i).sort((a, b) => Math.abs(columns[b]) - Math.abs(columns[a]));
        for (const c of order) {
          const x = columns[c];
          const live = bandSlice(f.bands, c, columns.length);
          const height = blocks[row][c] * (0.5 + 2.4 * live);
          const l = x - 0.7;
          const r = x + 0.7;
          const front = [project(l, 0, near), project(l, height, near), project(r, height, near), project(r, 0, near)];
          const back = [project(l, 0, far), project(l, height, far), project(r, height, far), project(r, 0, far)];
          const fade = Math.max(0.25, 1 - row / depthRows);
          ctx.fillStyle = '#000';
          // Roof and the visible side face, then the front.
          const side = x < 0 ? [front[2], back[2], back[3], front[3]] : [front[1], back[1], back[0], front[0]];
          for (const face of [[front[1], back[1], back[2], front[2]], side, front]) {
            ctx.beginPath();
            face.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = `rgba(61,255,122,${fade})`;
            ctx.lineWidth = 0.8 + fade * 1.4;
            ctx.stroke();
          }
          // Floor lines on the front face.
          ctx.lineWidth = 0.6;
          const floors = Math.min(8, Math.floor(height * 2));
          for (let k = 1; k < floors; k++) {
            const t = k / floors;
            polyline(ctx, [[front[0][0], front[0][1] + (front[1][1] - front[0][1]) * t], [front[3][0], front[3][1] + (front[2][1] - front[3][1]) * t]]);
          }
          if (pulse > 0.5 || live > 0.75) {
            ctx.strokeStyle = '#eafff0';
            ctx.lineWidth = 2;
            polyline(ctx, [front[1], front[2], back[2], back[1]], true);
          }
        }
      }

      // Flight path and target box.
      ctx.strokeStyle = green;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -time * 40;
      polyline(ctx, [[w / 2, h], [centre, horizon + 8]]);
      ctx.setLineDash([]);
      const box = 26 + 18 * pulse;
      ctx.strokeStyle = pulse > 0.4 ? '#eafff0' : green;
      ctx.lineWidth = 2;
      ctx.strokeRect(centre - box, horizon - box * 0.6 - h * 0.05, box * 2, box * 1.2);

      // Readouts.
      const size = Math.max(12, Math.min(20, w * 0.014));
      text(ctx, 'GLIDE PATH', 24, 34, { size, weight: '700', color: pulse > 0.5 ? '#eafff0' : green, spacing: 2 });
      text(ctx, `ALT ${String(400 + Math.round(Math.sin(time * 0.3) * 40)).padStart(4, '0')}`, 24, 34 + size * 1.5, { size, weight: '700', color: green });
      text(ctx, `SPD ${String(Math.round(40 + 160 * level)).padStart(3, '0')}`, 24, 34 + size * 3, { size, weight: '700', color: '#ffbe46' });
      text(ctx, `HDG ${String((Math.round(180 + Math.sin(time * 0.2) * 12) + 360) % 360).padStart(3, '0')}`, w - 24, 34, { size, weight: '700', color: green, align: 'right' });
      text(ctx, 'TARGET  BLDG 16', w - 24, 34 + size * 1.5, { size, weight: '700', color: green, align: 'right' });
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Motion tracker: a hand-held tracker's screen. Every drum hit sends a ping out across the range arcs,
// sharp high hits drop in new contacts that close on you faster as the music gets louder.

export function tracker() {
  let contacts = [];
  let pings = [];
  let pulse = 0;
  let level = 0;
  let idle = 0;
  let time = 0;

  return {
    id: 'tracker',
    label: 'ALIENS (1986)',
    look: { bloom: 0.9, bloomBlur: 9, crt: 0.7, footer: 'rgba(140,200,255,0.6)' },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      time += dt;
      pulse = envelope(pulse, f.kick, dt, 0.18);
      level = ease(level, f.level, dt, 0.3);
      idle += dt;
      if (f.kick > 0) {
        pings.push(0);
        idle = 0;
      }
      if (f.snap > 0 || (f.kick > 0 && contacts.length < 3)) {
        contacts.push({ angle: 0.3 + Math.random() * 2.5, distance: 0.85 + Math.random() * 0.15 });
        if (contacts.length > 12) contacts.shift();
      }
      pings = pings.map((p) => p + dt / 0.6).filter((p) => p < 1);
      contacts = contacts.map((c) => ({ ...c, distance: c.distance - dt * (0.04 + 0.3 * level) })).filter((c) => c.distance > 0.07);

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      const readH = Math.max(70, h * 0.13);
      const origin = [w / 2, h - readH - 40];
      const reach = Math.min(w * 0.46, origin[1] - 30);
      const polar = (a, r) => [origin[0] - Math.cos(a) * r, origin[1] - Math.sin(a) * r];

      // Fan-shaped screen with a soft blue-green glow.
      const fan = ctx.createRadialGradient(origin[0], origin[1], 0, origin[0], origin[1], reach * 1.1);
      fan.addColorStop(0, 'rgba(30,90,110,0.55)');
      fan.addColorStop(1, 'rgba(5,20,35,0.35)');
      ctx.fillStyle = fan;
      ctx.beginPath();
      ctx.moveTo(...origin);
      ctx.arc(origin[0], origin[1], reach * 1.08, Math.PI, 2 * Math.PI);
      ctx.closePath();
      ctx.fill();

      // Static from the treble.
      ctx.fillStyle = 'rgba(160,220,255,0.35)';
      for (let i = 0; i < f.high * 260; i++) {
        const a = Math.PI + Math.random() * Math.PI;
        const r = Math.random() * reach;
        ctx.fillRect(origin[0] + Math.cos(a) * r, origin[1] + Math.sin(a) * r, 1.5, 1.5);
      }

      // Range arcs and spokes. The outer arc carries the spectrum.
      ctx.strokeStyle = 'rgba(110,170,230,0.45)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 7]);
      for (let s = 1; s < 6; s++) polyline(ctx, [polar((s * Math.PI) / 6, reach * 0.1), polar((s * Math.PI) / 6, reach)]);
      ctx.setLineDash([]);
      for (let arc = 1; arc <= 4; arc++) {
        const outer = arc === 4;
        const pts = [];
        for (let i = 0; i <= 120; i++) {
          const swell = outer ? 1 + 0.12 * bandSlice(f.bands, i, 121) : 1;
          pts.push(polar((i / 120) * Math.PI, ((reach * arc) / 4) * swell));
        }
        ctx.strokeStyle = outer ? '#7fc4ff' : 'rgba(120,180,240,0.6)';
        ctx.lineWidth = outer ? 2.5 : 1.4;
        polyline(ctx, pts);
      }

      // Pings: a bright wavefront with a fading wake.
      for (const p of pings) {
        const r = reach * p;
        const wake = ctx.createRadialGradient(origin[0], origin[1], Math.max(0, r - reach * 0.18), origin[0], origin[1], r);
        wake.addColorStop(0, 'rgba(120,255,210,0)');
        wake.addColorStop(1, `rgba(120,255,210,${0.35 * (1 - p)})`);
        ctx.fillStyle = wake;
        ctx.beginPath();
        ctx.moveTo(...origin);
        ctx.arc(origin[0], origin[1], r, Math.PI, 2 * Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(170,255,225,${1 - p * 0.6})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(origin[0], origin[1], r, Math.PI, 2 * Math.PI);
        ctx.stroke();
      }

      // Contacts: soft blobs that flare as a ping passes over.
      for (const c of contacts) {
        const [x, y] = polar(c.angle, c.distance * reach);
        const lit = pulse > 0.6 || pings.some((p) => Math.abs(p - c.distance) < 0.08);
        const r = lit ? 26 : 14;
        const blob = ctx.createRadialGradient(x, y, 0, x, y, r);
        blob.addColorStop(0, lit ? 'rgba(255,255,255,1)' : 'rgba(190,225,255,0.85)');
        blob.addColorStop(0.35, lit ? 'rgba(220,240,255,0.7)' : 'rgba(120,180,255,0.45)');
        blob.addColorStop(1, 'rgba(80,140,255,0)');
        ctx.fillStyle = blob;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distance readout.
      const nearest = contacts.length ? Math.min(...contacts.map((c) => c.distance)) : null;
      const close = nearest !== null && nearest < 0.3;
      const digits = nearest === null ? '--.--' : (nearest * 20).toFixed(2).padStart(5, '0');
      const dh = readH * 0.7;
      const dw = sevenSegmentWidth(digits, dh, 0.42);
      sevenSegment(ctx, digits, w / 2 - dw / 2, h - readH - 14, dh, close ? '#ff4a3a' : '#9fe0ff', { dim: 0.1, gap: 0.42 });
      text(ctx, 'M', w / 2 + dw / 2 + 12, h - readH - 14 + dh, { size: dh * 0.4, weight: '700', color: close ? '#ff4a3a' : '#9fe0ff' });
      text(ctx, `CONTACTS ${contacts.length}`, 28, h - 30, { size: 14, weight: '700', color: '#7fc4ff', spacing: 2 });
      const state = close ? 'PROXIMITY' : idle < 0.3 ? 'PING' : 'SCANNING';
      text(ctx, state, w - 28, h - 30, { size: 14, weight: '700', color: close ? '#ff4a3a' : '#7fc4ff', align: 'right', spacing: 2 });
    },
  };
}
