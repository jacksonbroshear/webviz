import { FONTS, bandSlice, envelope, ease, polyline, text, sevenSegment } from '../draw.js';

// An early-90s park control console: grey bevelled panels on a workstation desktop, a floor plan with
// door locks, a tour-vehicle panel and a system checklist. Original design in the style of the film's screens.
// The music runs the park: each door and checklist line listens to its own band, drum hits send tremor
// rings across the plan, and loudness drives the tour car.

const GREY = '#9a9d9f';
const LIGHT = '#d4d6d7';
const DARK = '#5d6062';
const RED = '#e8221c';
const GREEN = '#59d65f';
const YELLOW = '#eef04a';
const SANS = FONTS.sans;

export function park() {
  let time = 0;
  let bass = 0;
  let level = 0;
  let pulse = 0;
  let tremor = 0;
  let distance = 0;
  let cooldown = 0;
  let ripples = [];
  const doorHold = new Array(7).fill(0);
  const checkHold = new Array(6).fill(0);
  const checks = ['Security Grid', 'Door Locks', 'Perimeter Fence', 'Phone Lines', 'Backup Power', 'Tour Program'];

  const contact = () => [0.5 + 0.32 * Math.sin(time * 0.11), 0.52 + 0.3 * Math.sin(time * 0.17 + 1)];

  function bevel(ctx, x, y, w, h, raised = true, fill = GREY, depth = 3) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = raised ? LIGHT : DARK;
    ctx.fillRect(x, y, w, depth);
    ctx.fillRect(x, y, depth, h);
    ctx.fillStyle = raised ? DARK : LIGHT;
    ctx.fillRect(x, y + h - depth, w, depth);
    ctx.fillRect(x + w - depth, y, depth, h);
  }

  function tag(ctx, str, x, y, size, { fg = '#fff', bg = '#000', italic = true, pad = 6, w = null } = {}) {
    ctx.font = `${italic ? 'italic ' : ''}700 ${size}px ${SANS}`;
    const width = w ?? ctx.measureText(str).width + pad * 2;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, width, size * 1.35);
    text(ctx, str, x + pad, y + size * 1.05, { size, font: SANS, weight: '700', italic, color: fg });
    return width;
  }

  return {
    id: 'park',
    label: 'JURASSIC PARK (1993)',
    look: { bloom: 0.12, bloomBlur: 5, crt: 0.25, footer: 'rgba(20,20,20,0.75)' },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      time += dt;
      cooldown -= dt;
      if (f.kick > 0 && cooldown <= 0) {
        ripples.push({ at: contact(), age: 0 });
        if (ripples.length > 6) ripples.shift();
        cooldown = 0.2;
      }
      pulse = envelope(pulse, f.kick, dt, 0.16);
      bass = ease(bass, f.bass, dt, 0.14);
      level = ease(level, f.level, dt, 0.25);
      tremor = Math.max(tremor * Math.exp(-dt / 0.5), pulse);
      distance += dt * (20 + 260 * level);
      ripples = ripples.map((r) => ({ ...r, age: r.age + dt })).filter((r) => r.age < 1.4);
      doorHold.forEach((_, i) => (doorHold[i] = bandSlice(f.bands, i, 7) > 0.4 ? 0.3 : Math.max(0, doorHold[i] - dt)));
      checkHold.forEach((_, i) => (checkHold[i] = bandSlice(f.bands, i, 6) > 0.45 ? 0.45 : Math.max(0, checkHold[i] - dt)));

      // Desktop and outer casing.
      ctx.fillStyle = '#a7aaab';
      ctx.fillRect(0, 0, w, h);
      const m = Math.round(Math.min(w, h) * 0.03);
      bevel(ctx, m, m, w - 2 * m, h - 2 * m - 16, true, '#8f9294', 4);
      const pad = Math.max(10, m * 0.6);
      const ix = m + pad;
      const iy = m + pad;
      const iw = w - 2 * m - pad * 2;
      const ih = h - 2 * m - 16 - pad * 2;
      const leftW = iw * 0.56;
      const rightX = ix + leftW + pad;
      const rightW = iw - leftW - pad;
      const bottomH = Math.max(46, ih * 0.09);

      drawPlanPanel(ctx, ix, iy, leftW, ih - bottomH - pad, f);
      drawVehiclePanel(ctx, rightX, iy, rightW, ih * 0.42, f);
      drawButtons(ctx, rightX, iy + ih * 0.42 + pad * 0.6, rightW, ih * 0.13);
      drawChecklist(ctx, rightX, iy + ih * 0.55 + pad * 1.2, rightW, ih * 0.45 - bottomH - pad * 2.2, f);
      drawBottom(ctx, ix, iy + ih - bottomH, iw, bottomH, leftW, f);
    },
  };

  function drawPlanPanel(ctx, x, y, w, h, f) {
    bevel(ctx, x, y, w, h, false, '#7b7e80', 3);
    const bannerH = Math.max(54, h * 0.13);
    const sideW = Math.max(70, w * 0.11);
    const keysW = Math.max(56, w * 0.085);
    const planX = x + sideW + 12;
    const planY = y + 12;
    const planW = w - sideW - keysW - 36;
    const planH = h - bannerH - 30;
    const size = Math.max(10, Math.min(14, h * 0.022));

    // Left readout column.
    ctx.fillStyle = '#000';
    ctx.fillRect(x + 8, y + 12, sideW, planH);
    let row = y + 22;
    const put = (str, opts = {}) => {
      if (opts.box) tag(ctx, str, x + 12, row, size, { fg: opts.alarm ? '#fff' : '#000', bg: opts.alarm ? RED : '#fff', w: sideW - 8 });
      else text(ctx, str, x + 14 + (opts.indent ?? 0), row + size, { size, font: SANS, weight: '700', italic: true, color: opts.color ?? '#fff' });
      row += size * (opts.box ? 1.8 : 1.4);
    };
    const [cx, cy] = contact();
    put('location', { box: true });
    put('main:', { indent: 8 });
    put(`x=${Math.round(cx * 99)}`, { indent: 8 });
    put(`y=${Math.round(cy * 99)}`, { indent: 8 });
    put(`z=${Math.round(40 + tremor * 50)}`, { indent: 8 });
    row += size;
    put('security', { box: true, alarm: doorHold.some((d) => d > 0) });
    put('power', { box: true });
    put('fence', { box: true, alarm: tremor > 0.45 });
    put('area', { box: true });
    put('entry:', { indent: 8 });
    for (let i = 0; row < y + planH - size; i++) {
      const hot = bandSlice(f.bands, i, 16) > 0.5;
      put(`t${String(99 - i * 3).padStart(3, '0')}`, { indent: 8, color: hot ? YELLOW : '#fff' });
    }

    // Plan: black field, white survey grid, building outline, doors.
    ctx.save();
    ctx.beginPath();
    ctx.rect(planX, planY, planW, planH);
    ctx.clip();
    ctx.fillStyle = '#000';
    ctx.fillRect(planX, planY, planW, planH);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1;
    const spacing = Math.max(22, planW / 18);
    for (let gx = planX; gx < planX + planW; gx += spacing) polyline(ctx, [[gx + 0.5, planY], [gx + 0.5, planY + planH]]);
    for (let gy = planY; gy < planY + planH; gy += spacing) polyline(ctx, [[planX, gy + 0.5], [planX + planW, gy + 0.5]]);
    ctx.setLineDash([3, 6]);
    polyline(ctx, [[planX + planW * 0.2, planY + planH], [planX + planW * 0.75, planY]]);
    ctx.setLineDash([]);
    drawBuilding(ctx, planX, planY, planW, planH, size);
    ctx.restore();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.strokeRect(planX, planY, planW, planH);

    // Keys column on the right.
    const kx = planX + planW + 10;
    ctx.fillStyle = '#000';
    ctx.fillRect(kx, planY, keysW, planH * 0.62);
    tag(ctx, 'keys', kx + 4, planY + 6, size, { fg: '#000', bg: '#fff', w: keysW - 8 });
    for (let i = 0; i < 14; i++) {
      const hot = bandSlice(f.bands, i, 14) > 0.55;
      text(ctx, `ra ${['t09', 't06', 't08', 't11', 't60', 'vc1', 'vc4', 'vc8', 'vc0', 'm0', 'mm', 'jh9', 'rm7', 'pp9'][i]}`, kx + 8, planY + size * 3.6 + i * size * 1.35, { size: size * 0.92, font: SANS, weight: '700', italic: true, color: hot ? YELLOW : '#fff' });
    }
    const lvY = planY + planH * 0.66;
    ctx.fillStyle = '#000';
    ctx.fillRect(kx, lvY, keysW, planH * 0.34);
    tag(ctx, 'LEVEL', kx + 4, lvY + 6, size, { fg: '#000', bg: '#fff', w: keysW - 8 });
    ['B', '1', '2', 'FF', 'GG'].forEach((s, i) => text(ctx, s, kx + keysW / 2, lvY + size * 3.8 + i * size * 1.7, { size: size * 1.3, font: SANS, weight: '700', italic: true, color: i === 2 ? YELLOW : '#fff', align: 'center' }));

    // Yellow title banner.
    const by = y + h - bannerH - 8;
    ctx.fillStyle = YELLOW;
    ctx.fillRect(x + 8, by, w - 16, bannerH);
    const box = bannerH - 12;
    for (const bx of [x + 16, x + w - 16 - box * 1.1]) {
      ctx.fillStyle = '#000';
      ctx.fillRect(bx, by + 6, box * 1.1, box);
      text(ctx, 'LEVEL', bx + box * 0.55, by + 6 + box * 0.28, { size: box * 0.2, font: SANS, weight: '700', color: '#fff', align: 'center' });
      ctx.fillStyle = '#fff';
      ctx.fillRect(bx + 4, by + 6 + box * 0.36, box * 1.1 - 8, box * 0.6);
      text(ctx, '2', bx + box * 0.55, by + 6 + box * 0.88, { size: box * 0.55, font: SANS, weight: '700', color: '#000', align: 'center' });
    }
    const tx = x + 26 + box * 1.1;
    const tw = w - 52 - box * 2.2;
    ctx.fillStyle = '#000';
    ctx.fillRect(tx, by + 6, tw, box * 0.62);
    text(ctx, 'Visitor Complex / Plan View', tx + tw / 2, by + 6 + box * 0.47, { size: Math.min(box * 0.42, tw / 15), font: SANS, weight: '700', italic: true, color: '#fff', align: 'center' });
    ctx.fillRect(tx, by + 8 + box * 0.66, tw, box * 0.34);
    const meter = '■'.repeat(Math.round(tremor * 8)).padEnd(8, '·');
    text(ctx, `drawing number - 2B-${Math.floor(time * 7) % 1000} · tremor ${meter}`, tx + tw / 2, by + 8 + box * 0.92, { size: box * 0.22, font: SANS, weight: '700', italic: true, color: '#fff', align: 'center' });
  }

  function drawBuilding(ctx, x, y, w, h, size) {
    const unit = Math.min(w, h);
    const P = (u, v) => [x + u * w, y + v * h];
    const hub = P(0.02, 1.08);
    const polar = (r, a) => [hub[0] + Math.cos((a * Math.PI) / 180) * r, hub[1] - Math.sin((a * Math.PI) / 180) * r];
    const rings = [h * 0.3, h * 0.52, h * 0.74];

    // Tremor rings first, so the walls draw over them.
    const [cx, cy] = contact();
    for (const r of ripples) {
      ctx.strokeStyle = r.age < 0.45 ? 'rgba(255,240,90,0.9)' : `rgba(255,150,60,${(1.4 - r.age) * 0.7})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + r.at[0] * w, y + r.at[1] * h, r.age * unit * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = Math.max(3, unit * 0.008);
    // Thick ring walls, drawn as filled black bands with white edges.
    for (let k = 0; k < rings.length; k++) {
      const r = rings[k];
      ctx.beginPath();
      ctx.arc(hub[0], hub[1], r, (-88 * Math.PI) / 180, (-2 * Math.PI) / 180);
      ctx.stroke();
      if (k < rings.length - 1) {
        ctx.save();
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(hub[0], hub[1], r + (rings[k + 1] - r) * 0.5, (-86 * Math.PI) / 180, (-4 * Math.PI) / 180);
        ctx.stroke();
        ctx.restore();
      }
    }
    for (const a of [28, 62]) polyline(ctx, [polar(rings[0], a), polar(rings[1], a)]);
    for (const a of [18, 44, 70]) polyline(ctx, [polar(rings[1], a), polar(rings[2], a)]);

    // Rooms in the corridors.
    ctx.lineWidth = 2;
    for (const [r, a] of [[0.63, 30], [0.63, 55], [0.4, 40], [0.85, 25], [0.85, 60]]) {
      const [px, py] = polar(h * r, a);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((-a * Math.PI) / 180 + Math.PI / 2);
      ctx.strokeRect(-unit * 0.04, -unit * 0.018, unit * 0.08, unit * 0.036);
      ctx.restore();
    }

    // Round hall with fittings.
    const hall = P(0.36, 0.2);
    const hallR = unit * 0.17;
    ctx.lineWidth = Math.max(3, unit * 0.008);
    ctx.beginPath();
    ctx.arc(hall[0], hall[1], hallR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hall[0], hall[1], hallR * 0.82, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const a = k * 1.6 + 0.5;
      ctx.save();
      ctx.translate(hall[0] + Math.cos(a) * hallR * 0.5, hall[1] + Math.sin(a) * hallR * 0.5);
      ctx.rotate(a);
      ctx.strokeRect(-unit * 0.035, -unit * 0.015, unit * 0.07, unit * 0.03);
      ctx.restore();
    }

    // Stair room and passage.
    const room = { l: x + w * 0.72, r: x + w * 0.95, t: y + h * 0.08, b: y + h * 0.36 };
    ctx.lineWidth = Math.max(3, unit * 0.008);
    ctx.strokeRect(room.l, room.t, room.r - room.l, room.b - room.t);
    ctx.lineWidth = 1.5;
    for (let s = room.l + (room.r - room.l) * 0.45; s < room.r - 4; s += 6) polyline(ctx, [[s, room.t + 4], [s, room.t + (room.b - room.t) * 0.5]]);
    ctx.lineWidth = Math.max(3, unit * 0.008);
    polyline(ctx, [[hall[0] + hallR, hall[1] - 8], [room.l, y + h * 0.17]]);
    polyline(ctx, [[hall[0] + hallR * 0.95, hall[1] + 12], [room.l, y + h * 0.27]]);

    // Doors: a red bar on the wall, a marker with an arrow, and a lock label. Each listens to its band.
    const doors = [
      [polar(rings[2], 33), [0.6, -0.6]],
      [polar(rings[2], 78), [0.2, -1]],
      [polar(rings[1], 52), [0.6, -0.7]],
      [polar(rings[1], 12), [1, -0.2]],
      [polar(rings[0], 45), [0.7, -0.7]],
      [[hall[0], hall[1] + hallR], [0.3, 1]],
      [[room.l, y + h * 0.22], [-0.4, 1]],
    ];
    doors.forEach(([[dx, dy], [ox, oy]], i) => {
      const open = doorHold[i] > 0;
      const len = Math.hypot(ox, oy);
      const ux = ox / len;
      const uy = oy / len;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(Math.atan2(uy, ux));
      ctx.fillStyle = open ? RED : GREEN;
      ctx.fillRect(-3, -unit * 0.022, 6, unit * 0.044);
      ctx.restore();
      const wobble = open ? Math.sin(time * 16) * 2 : 0;
      const mx = dx + ux * unit * (0.085 + (open ? 0.01 : 0)) + wobble;
      const my = dy + uy * unit * 0.085;
      ctx.strokeStyle = open ? RED : GREEN;
      ctx.fillStyle = open ? RED : GREEN;
      ctx.lineWidth = 2.5;
      polyline(ctx, [[mx - ux * unit * 0.02, my - uy * unit * 0.02], [dx + ux * 8, dy + uy * 8]]);
      ctx.beginPath();
      ctx.moveTo(dx + ux * 4, dy + uy * 4);
      ctx.lineTo(dx + ux * 14 - uy * 5, dy + uy * 14 + ux * 5);
      ctx.lineTo(dx + ux * 14 + uy * 5, dy + uy * 14 - ux * 5);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mx, my, unit * 0.022, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(mx, my - unit * 0.004, unit * 0.007, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(mx - unit * 0.003, my, unit * 0.006, unit * 0.01);
      text(ctx, open ? 'UNLOCKED' : 'LOCKED', mx + unit * 0.03, my + unit * 0.03, { size: size * 0.95, font: SANS, italic: true, weight: '700', color: open ? RED : GREEN });
    });

    // Tracked motion contact.
    const sx = x + cx * w;
    const sy = y + cy * h;
    const s = unit * 0.014 + unit * 0.012 * pulse;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2.5;
    polyline(ctx, [[sx, sy - s], [sx + s, sy], [sx, sy + s], [sx - s, sy]], true);
    text(ctx, 'MOTION', sx + s + 6, sy - s, { size: size * 0.95, font: SANS, weight: '700', italic: true, color: '#ff9a3c' });
  }

  function tabs(ctx, x, y, w, labels, size) {
    const tabW = (w - 8) / labels.length;
    labels.forEach((l, i) => {
      bevel(ctx, x + 4 + i * tabW, y, tabW - 4, size * 1.9, i !== 0, i === 0 ? '#b6b9ba' : GREY, 2);
      text(ctx, l, x + 4 + i * tabW + (tabW - 4) / 2, y + size * 1.35, { size, font: SANS, weight: '700', color: i === 0 ? '#3d3f40' : '#6f7273', align: 'center' });
    });
    return size * 1.9;
  }

  function drawVehiclePanel(ctx, x, y, w, h, f) {
    bevel(ctx, x, y, w, h, false, '#7b7e80', 3);
    const size = Math.max(10, Math.min(16, h * 0.05));
    const tabH = tabs(ctx, x + 6, y + 8, w - 12, ['VEHICLE', 'TOUR', 'POWER', 'TIME'], size);
    const sx = x + 14;
    const sy = y + 14 + tabH;
    const sw = w - 28;
    const sh = h - tabH - 26;
    ctx.fillStyle = '#000';
    ctx.fillRect(sx, sy, sw, sh);
    const head = size * 1.9;
    tag(ctx, 'vehicle status', sx + 8, sy + 6, size * 1.1, { fg: '#fff', bg: '#111' });
    const lamps = pulse > 0.3 ? 'high beams' : 'headlights on';
    tag(ctx, lamps, sx + sw - 8 - (ctx.measureText(lamps).width + 22), sy + 6, size * 1.1, { fg: pulse > 0.3 ? YELLOW : '#fff', bg: '#111' });

    // Road scene.
    const rx = sx + 8;
    const ry = sy + head + 10;
    const rw = sw - 16;
    const rh = sh * 0.56;
    const road = ctx.createLinearGradient(rx, 0, rx + rw, 0);
    road.addColorStop(0, '#606357');
    road.addColorStop(1, '#3e4039');
    ctx.fillStyle = road;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.clip();
    const mid = ry + rh / 2;
    ctx.fillStyle = YELLOW;
    ctx.fillRect(rx, mid - rh * 0.07, rw, rh * 0.14);
    ctx.fillStyle = '#fff';
    const dash = rh * 0.5;
    for (let d = -((distance % (dash * 2)) ); d < rw; d += dash * 2) ctx.fillRect(rx + d, mid - rh * 0.035, dash * 0.4, rh * 0.07);

    // Car from above, nose left, with headlight beams that reach further with the bass.
    const carL = rw * 0.42;
    const carW = rh * 0.62;
    const front = rx + rw * 0.36;
    const top = mid - carW / 2;
    const reach = front - rx;
    const beam = Math.min(1, 0.4 + 0.6 * bass + 0.35 * pulse);
    for (const lamp of [top + carW * 0.18, top + carW * 0.82]) {
      const grad = ctx.createLinearGradient(front, 0, front - reach, 0);
      grad.addColorStop(0, `rgba(255,255,240,${0.85 * beam})`);
      grad.addColorStop(1, 'rgba(255,255,240,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(front, lamp - 3);
      ctx.lineTo(front - reach * beam, lamp - rh * 0.32 * beam);
      ctx.lineTo(front - reach * beam, lamp + rh * 0.32 * beam);
      ctx.lineTo(front, lamp + 3);
      ctx.fill();
    }
    ctx.fillStyle = '#f2f2f2';
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(front, top, carL, carW, carW * 0.16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cfd1d2';
    ctx.beginPath();
    ctx.roundRect(front + carL * 0.3, top + carW * 0.12, carL * 0.55, carW * 0.76, carW * 0.08);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b2d30';
    ctx.beginPath();
    ctx.moveTo(front + carL * 0.3, top + carW * 0.12);
    ctx.lineTo(front + carL * 0.21, top + carW * 0.05);
    ctx.lineTo(front + carL * 0.21, top + carW * 0.95);
    ctx.lineTo(front + carL * 0.3, top + carW * 0.88);
    ctx.fill();
    ctx.strokeStyle = '#999';
    for (let k = 1; k < 6; k++) polyline(ctx, [[front + carL * (0.34 + k * 0.08), top + carW * 0.2], [front + carL * (0.34 + k * 0.08), top + carW * 0.8]]);
    ctx.fillStyle = RED;
    for (const ty of [top + carW * 0.2, top + carW * 0.8]) {
      ctx.beginPath();
      ctx.moveTo(front + carL + 16, ty);
      ctx.lineTo(front + carL + 4, ty - 5);
      ctx.lineTo(front + carL + 4, ty + 5);
      ctx.fill();
      ctx.fillRect(front + carL + 14, ty - 1.5, 14, 3);
    }
    ctx.restore();
    // Signal wire, like the console's route line.
    ctx.strokeStyle = '#4a8bff';
    ctx.lineWidth = 2;
    polyline(ctx, [[rx + rw - 12, ry + 6], [rx + rw - 12, ry + rh * 0.12], [rx + rw * 0.2, ry + rh * 0.12], [rx + rw * 0.12, ry + rh * 0.3]]);

    // Speed bubble.
    const mph = Math.round(4 + 48 * level);
    const by = ry + rh + 8;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(rx + rw * 0.34, by + size * 1.2, size * 1.8, size * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(mph), rx + rw * 0.34, by + size * 1.75, { size: size * 1.6, font: SANS, weight: '700', color: '#fff', align: 'center' });
    text(ctx, 'mph', rx + rw * 0.34 + size * 2, by + size * 1.65, { size: size * 1.1, font: SANS, weight: '700', italic: true, color: '#fff' });

    // Tour cars with status lamps.
    const ly = by + size * 3;
    for (let i = 0; i < 4; i++) {
      const hot = bandSlice(f.bands, i, 4) > 0.5;
      const yy = ly + i * size * 1.7;
      if (yy + size * 1.5 > sy + sh) break;
      ctx.fillStyle = hot ? RED : GREEN;
      ctx.beginPath();
      ctx.arc(rx + size, yy + size * 0.7, size * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hot ? '#3b6ee0' : '#10131a';
      ctx.beginPath();
      ctx.moveTo(rx + size * 2.4, yy);
      ctx.lineTo(rx + size * 8.4, yy);
      ctx.lineTo(rx + size * 9.2, yy + size * 0.7);
      ctx.lineTo(rx + size * 8.4, yy + size * 1.4);
      ctx.lineTo(rx + size * 2.4, yy + size * 1.4);
      ctx.fill();
      text(ctx, `CAR ${i + 4}`, rx + size * 3, yy + size * 1.1, { size: size * 1.05, font: SANS, weight: '700', italic: true, color: '#fff' });
    }
    // Side view of the car.
    const vx = rx + rw * 0.46;
    const vy = ly;
    const vw = rw * 0.5;
    const vh = Math.min(size * 6.6, sy + sh - vy - 6);
    if (vh > 30) {
      ctx.fillStyle = '#000';
      ctx.fillRect(vx, vy, vw, vh);
      text(ctx, 'Vehicle type:', vx + vw * 0.08, vy + size, { size: size * 0.75, font: SANS, weight: '700', italic: true, color: '#fff' });
      text(ctx, 'tour explorer', vx + vw * 0.08, vy + size * 1.9, { size: size * 0.75, font: SANS, weight: '700', italic: true, color: '#fff' });
      const bx = vx + vw * 0.15;
      const bw = vw * 0.75;
      const ground = vy + vh - 8;
      const wheel = vh * 0.15;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, ground - wheel);
      ctx.lineTo(bx, ground - vh * 0.42);
      ctx.lineTo(bx + bw * 0.22, ground - vh * 0.45);
      ctx.lineTo(bx + bw * 0.32, ground - vh * 0.68);
      ctx.lineTo(bx + bw * 0.98, ground - vh * 0.68);
      ctx.lineTo(bx + bw, ground - wheel);
      ctx.closePath();
      ctx.stroke();
      for (const k of [0.36, 0.52, 0.7, 0.86]) polyline(ctx, [[bx + bw * k, ground - vh * 0.66], [bx + bw * k, ground - vh * 0.47]]);
      polyline(ctx, [[bx + bw * 0.28, ground - vh * 0.47], [bx + bw * 0.97, ground - vh * 0.47]]);
      for (const k of [0.2, 0.8]) {
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(bx + bw * k, ground - wheel * 0.6, wheel, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(bx + bw * k, ground - wheel * 0.6, wheel * 0.45, distance / 20, distance / 20 + 5);
        ctx.stroke();
      }
    }
  }

  function drawButtons(ctx, x, y, w, h) {
    const labels = [['HOLD', 'QUIT', 'NEW'], ['NEXT', '◀◀', '▶▶', '▶', '■']];
    const rowH = (h - 6) / 2;
    labels.forEach((row, r) => {
      const bw = w / row.length;
      row.forEach((l, i) => {
        const pressed = (l === '▶' && pulse > 0.4) || (l === 'NEXT' && pulse > 0.85);
        bevel(ctx, x + i * bw, y + r * (rowH + 6), bw - 4, rowH, !pressed, pressed ? '#8a8d8f' : '#a5a8a9', 3);
        text(ctx, l, x + i * bw + (bw - 4) / 2 + 1, y + r * (rowH + 6) + rowH * 0.66 + 1, { size: rowH * 0.42, font: SANS, weight: '700', color: '#c3c5c6', align: 'center' });
        text(ctx, l, x + i * bw + (bw - 4) / 2, y + r * (rowH + 6) + rowH * 0.66, { size: rowH * 0.42, font: SANS, weight: '700', color: pressed ? '#1f4dc4' : '#77797a', align: 'center' });
      });
    });
  }

  function drawChecklist(ctx, x, y, w, h, f) {
    bevel(ctx, x, y, w, h, false, '#7b7e80', 3);
    const size = Math.max(10, Math.min(17, h * 0.07));
    const tabH = tabs(ctx, x + 6, y + 8, w - 12, ['SYSTEM', 'MAPS', 'POWER', 'EMERG.'], size * 0.85);
    const lx = x + 14;
    const ly = y + 14 + tabH;
    const lw = w - 28;
    const lh = h - tabH - 26;
    ctx.fillStyle = '#fbfbf8';
    ctx.fillRect(lx, ly, lw, lh);
    const rowH = Math.min(size * 1.85, (lh - 10) / checks.length);
    checks.forEach((name, i) => {
      const alarm = checkHold[i] > 0;
      const yy = ly + 8 + i * rowH;
      ctx.fillStyle = alarm ? RED : GREEN;
      ctx.fillRect(lx + 8, yy, rowH * 2.8, rowH * 0.82);
      text(ctx, alarm ? 'CHECK' : 'CLEAR', lx + 8 + rowH * 1.4, yy + rowH * 0.64, { size: rowH * 0.55, font: SANS, weight: '700', italic: true, color: '#fff', align: 'center' });
      const pct = Math.round(bandSlice(f.bands, i, checks.length) * 100);
      text(ctx, `- ${name} = ${String(pct).padStart(3, '0')}%`, lx + 16 + rowH * 2.8, yy + rowH * 0.64, { size: rowH * 0.5, font: SANS, weight: '700', italic: true, color: '#000' });
    });
  }

  function drawBottom(ctx, x, y, w, h, leftW, f) {
    bevel(ctx, x, y, leftW, h, false, '#7b7e80', 3);
    const size = h * 0.36;
    const t = tag(ctx, 'SCREEN', x + 14, y + h * 0.22, size, { fg: '#fff', bg: '#000', pad: 10 });
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(x + 14 + t, y + h * 0.22);
    ctx.lineTo(x + 14 + t + h * 0.3, y + h * 0.5);
    ctx.lineTo(x + 14 + t, y + h * 0.22 + size * 1.35);
    ctx.lineTo(x + leftW - 14, y + h * 0.22 + size * 1.35);
    ctx.lineTo(x + leftW - 14, y + h * 0.22);
    ctx.fill();
    text(ctx, 'Park Systems Online', x + (leftW + t) / 2 + 20, y + h * 0.22 + size * 1.05, { size, font: SANS, weight: '700', color: '#000', align: 'center' });

    const rx = x + leftW + 10;
    const rw = w - leftW - 10;
    bevel(ctx, rx, y, rw, h, false, '#7b7e80', 3);
    const t2 = tag(ctx, 'POWER', rx + 14, y + h * 0.22, size, { fg: '#fff', bg: '#000', pad: 10 });
    ctx.fillStyle = '#fff';
    ctx.fillRect(rx + 20 + t2, y + h * 0.22, rw - t2 - 34, size * 1.35);
    const cells = 24;
    const cw = (rw - t2 - 46) / cells;
    for (let i = 0; i < cells; i++) {
      const v = bandSlice(f.bands, i, cells);
      ctx.fillStyle = v > 0.7 ? RED : v > 0.45 ? '#e0b800' : GREEN;
      const bh = Math.max(2, v * size * 1.1);
      ctx.fillRect(rx + 26 + t2 + i * cw, y + h * 0.22 + size * 1.25 - bh, cw - 2, bh);
    }
  }
}
