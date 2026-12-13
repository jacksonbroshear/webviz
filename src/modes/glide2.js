import { FONTS, bandSlice, envelope, ease, hash, text } from '../draw.js';

// Glide path II: one long approach on a wireframe island city. It starts high and far out over the
// river with the whole island in view, sinks into a street canyon between lit towers with a collision
// countdown, pulls up over a tall tower and switches to a turning down view as it settles onto the
// roof, then loops. Original design in the style of the film's glider display.
// Every building listens to a band of the spectrum picked by where it stands across the island, so the
// city rises and falls with the music; drum hits flash the edges.

const GREEN = [93, 255, 150];
const BLUE = '#5cb2ff';
const LOOP = 52;
const NEAR = 0.12;

// The island in plan (x east, z north), long and narrow with a tapered southern tip.
const ISLAND = [[-0.5, -2], [2.5, -0.5], [5.5, 3.5], [7.5, 10], [8.8, 20], [9.3, 35], [9.8, 50], [10.2, 64], [8, 71], [-7, 66],
  [-8.8, 52], [-9, 36], [-8.4, 20], [-7, 9], [-4.5, 2]];

function inside([x, z], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

// The street grid: avenues every PITCH units with the main avenue on x = 0, cross streets the same.
const PITCH = 3;
const HALF = 0.9;
const TOWER = { x: 0, z: 49, half: 1.4, height: 15 };

const BLOCKS = [];
const BUILDINGS = [];
for (let i = -3; i <= 2; i++) {
  for (let j = -1; j <= 23; j++) {
    const cx = (i + 0.5) * PITCH;
    const cz = (j + 0.5) * PITCH;
    const corners = [[cx - HALF, cz - HALF], [cx + HALF, cz - HALF], [cx + HALF, cz + HALF], [cx - HALF, cz + HALF]];
    if (!corners.every((c) => inside(c, ISLAND))) continue;
    if (Math.abs(cx) < 2 && Math.abs(cz - TOWER.z) < 3.5) continue;
    BLOCKS.push(corners);
    const seed = i * 101 + j * 7;
    const split = hash(seed);
    const xs = split < 0.3 || split > 0.82 ? [[cx - HALF, cx + HALF]] : [[cx - HALF, cx - 0.05], [cx + 0.05, cx + HALF]];
    const zs = split > 0.3 && split < 0.5 ? [[cz - HALF, cz + HALF]] : [[cz - HALF, cz - 0.05], [cz + 0.05, cz + HALF]];
    const parts = xs.flatMap(([x0, x1]) => zs.map(([z0, z1]) => [x0, x1, z0, z1]));
    parts.forEach(([x0, x1, z0, z1], k) => {
      const zc = (z0 + z1) / 2;
      const skyline = 2.5 + 8 * Math.exp(-(((zc - 6) / 7) ** 2)) + 7 * Math.exp(-(((zc - 32) / 9) ** 2)) + 4 * Math.exp(-(((zc - 49) / 7) ** 2));
      const base = Math.max(1.2, skyline * (0.45 + hash(seed * 3 + k + 11)));
      const band = Math.min(15, Math.max(0, Math.floor(((cx + 9) / 18) * 13 + hash(seed + k * 5) * 3)));
      const inset = 0.08;
      BUILDINGS.push({ x0: x0 + inset, x1: x1 - inset, z0: z0 + inset, z1: z1 - inset, base, band, height: base });
    });
  }
}
BUILDINGS.push({ x0: -TOWER.half, x1: TOWER.half, z0: TOWER.z - TOWER.half, z1: TOWER.z + TOWER.half, base: TOWER.height, band: -1, height: TOWER.height, tower: true });

// Ground lines beyond the island: the two far shores with piers and a street grid, two bridges, a small island.
const GROUND = [];
{
  const west = [];
  for (let z = -60; z <= 100; z += 4) west.push([-17 - Math.sin(z * 0.08) * 1.5, z]);
  GROUND.push({ points: west });
  for (let z = -40; z <= 90; z += 3.5) {
    const x = -17 - Math.sin(z * 0.08) * 1.5;
    GROUND.push({ points: [[x, z], [x + 2.2, z]] });
  }
  const east = [];
  for (let z = -60; z <= 100; z += 4) east.push([17 + Math.sin(z * 0.06 + 1) * 2, z]);
  GROUND.push({ points: east });
  for (let z = -48; z <= 92; z += 5) GROUND.push({ points: [[19 + Math.sin(z * 0.06 + 1) * 2, z], [60, z]], dim: true });
  for (let x = 24; x <= 60; x += 6) GROUND.push({ points: [[x, -48], [x, 92]], dim: true });
  for (const z of [4, 11]) {
    GROUND.push({ points: [[5, z - 0.4], [17.5, z + 2 - 0.4]] });
    GROUND.push({ points: [[5, z + 0.4], [17.5, z + 2 + 0.4]] });
  }
  const isle = [];
  for (let a = 0; a <= 16; a++) isle.push([-2 + Math.cos((a / 16) * Math.PI * 2) * 4, -14 + Math.sin((a / 16) * Math.PI * 2) * 2.4]);
  GROUND.push({ points: isle });
}

const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function bezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return p0.map((_, i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]);
}

// Where the camera is and where it points for a point `s` (0...1) through the loop.
function flight(s) {
  const A = 0.36;
  const B = 0.7;
  const C = 0.78;
  if (s < A) {
    const u = smooth(s / A);
    const pos = bezier([16, 30, -26], [12, 22, -20], [0, 6, -14], [0, 2.4, -2], u);
    const look = mix([0, 0, 26], [0, 2.4, 40], u * u);
    const d = look.map((v, i) => v - pos[i]);
    return { pos, yaw: Math.atan2(d[0], d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), view: 'nose', stage: 'approach' };
  }
  if (s < B) {
    const u = (s - A) / (B - A);
    const z = -2 + 44 * Math.pow(u, 1.5);
    return { pos: [Math.sin(u * 9) * 0.12, 2.4 + Math.sin(u * 5) * 0.2, z], yaw: Math.sin(u * 9 + 0.6) * 0.03, pitch: -0.02, view: 'nose', stage: 'canyon' };
  }
  if (s < C) {
    const u = (s - B) / (C - B);
    return { pos: [0, 2.4 + 22.6 * Math.sin((u * Math.PI) / 2), 42 + 7 * (1 - (1 - u) * (1 - u))], yaw: 0, pitch: (-Math.PI / 2) * smooth(u), view: 'nose', stage: 'climb' };
  }
  const u = (s - C) / (1 - C);
  const drop = 1 - (1 - u) * (1 - u);
  return { pos: [0, 25 - 8.4 * drop, TOWER.z], yaw: 1.4 * u, pitch: -Math.PI / 2, view: 'down', stage: 'down' };
}

export function glide2() {
  let progress = 0;
  let pulse = 0;
  let level = 0;
  let time = 0;

  return {
    id: 'glide2',
    label: 'ESCAPE FROM NEW YORK (1981) · II',
    look: { bloom: 0.9, bloomBlur: 6, crt: 0.6, footer: 'rgba(110,255,160,0.6)' },
    // Jumps to a point in the flight (0...1), for checking each stage from the console.
    seek(s) {
      progress = ((s % 1) + 1) % 1;
    },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      time += dt;
      pulse = envelope(pulse, f.kick, dt, 0.18);
      level = ease(level, f.level, dt, 0.4);
      progress = (progress + (dt / LOOP) * (0.85 + 0.5 * level)) % 1;

      for (const b of BUILDINGS) {
        if (b.tower) continue;
        const target = b.base * (0.6 + 1.0 * bandSlice(f.bands, b.band, 16));
        b.height = ease(b.height, target, dt, 0.08);
      }

      const cam = flight(progress);
      const [px, py, pz] = cam.pos;
      const cy = Math.cos(cam.yaw);
      const sy = Math.sin(cam.yaw);
      const cp = Math.cos(cam.pitch);
      const sp = Math.sin(cam.pitch);
      const right = [cy, 0, -sy];
      const up = [-sy * sp, cp, -cy * sp];
      const forward = [sy * cp, sp, cy * cp];
      const focal = h * 0.85;
      const toCamera = ([x, y, z]) => {
        const dx = x - px;
        const dy = y - py;
        const dz = z - pz;
        return [dx * right[0] + dy * right[1] + dz * right[2], dx * up[0] + dy * up[1] + dz * up[2], dx * forward[0] + dy * forward[1] + dz * forward[2]];
      };
      const toScreen = ([x, y, z]) => [w / 2 + (x * focal) / z, h / 2 - (y * focal) / z];

      const line = (a, b) => {
        let p = toCamera(a);
        let q = toCamera(b);
        if (p[2] < NEAR && q[2] < NEAR) return;
        if (p[2] < NEAR) p = cut(p, q);
        else if (q[2] < NEAR) q = cut(q, p);
        const [x0, y0] = toScreen(p);
        const [x1, y1] = toScreen(q);
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      };

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      const flash = pulse > 0.5 ? (pulse - 0.5) * 2 : 0;
      const edge = (alpha) => `rgba(${Math.round(GREEN[0] + (230 - GREEN[0]) * flash)},${GREEN[1]},${Math.round(GREEN[2] + (230 - GREEN[2]) * flash)},${alpha})`;

      // Ground: shores, piers, bridges, the island's edge and every block's kerb.
      ctx.lineCap = 'round';
      ctx.strokeStyle = edge(0.7);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const gnd of GROUND) {
        if (gnd.dim) continue;
        for (let k = 1; k < gnd.points.length; k++) line([gnd.points[k - 1][0], 0, gnd.points[k - 1][1]], [gnd.points[k][0], 0, gnd.points[k][1]]);
      }
      ctx.stroke();
      ctx.strokeStyle = edge(0.35);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const gnd of GROUND) {
        if (!gnd.dim) continue;
        line([gnd.points[0][0], 0, gnd.points[0][1]], [gnd.points[1][0], 0, gnd.points[1][1]]);
      }
      for (const block of BLOCKS) for (let k = 0; k < 4; k++) line([block[k][0], 0, block[k][1]], [block[(k + 1) % 4][0], 0, block[(k + 1) % 4][1]]);
      ctx.stroke();
      ctx.strokeStyle = edge(0.9);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ISLAND.forEach((p, k) => {
        const q = ISLAND[(k + 1) % ISLAND.length];
        line([p[0], 0, p[1]], [q[0], 0, q[1]]);
      });
      ctx.stroke();

      // Buildings, far to near, each face filled so nearer ones hide what is behind them.
      const order = BUILDINGS.map((b) => {
        const dx = (b.x0 + b.x1) / 2 - px;
        const dy = b.height / 2 - py;
        const dz = (b.z0 + b.z1) / 2 - pz;
        return { b, d: dx * dx + dy * dy + dz * dz };
      }).sort((a, b) => b.d - a.d);

      ctx.lineJoin = 'round';
      for (const { b, d } of order) {
        const dist = Math.sqrt(d);
        if (dist > 160) continue;
        const H = b.height;
        const corners = [[b.x0, 0, b.z0], [b.x1, 0, b.z0], [b.x1, 0, b.z1], [b.x0, 0, b.z1], [b.x0, H, b.z0], [b.x1, H, b.z0], [b.x1, H, b.z1], [b.x0, H, b.z1]];
        const cc = corners.map(toCamera);
        if (cc.every((c) => c[2] < NEAR)) continue;
        const faces = [];
        if (pz < b.z0) faces.push({ idx: [0, 1, 5, 4], shade: 0.5, axis: 'x', span: b.x1 - b.x0 });
        if (pz > b.z1) faces.push({ idx: [2, 3, 7, 6], shade: 0.5, axis: 'x', span: b.x1 - b.x0 });
        if (px < b.x0) faces.push({ idx: [3, 0, 4, 7], shade: 0.34, axis: 'z', span: b.z1 - b.z0 });
        if (px > b.x1) faces.push({ idx: [1, 2, 6, 5], shade: 0.34, axis: 'z', span: b.z1 - b.z0 });
        if (py > H) faces.push({ idx: [4, 5, 6, 7], shade: 0.16, roof: true });
        const nearness = Math.max(0.12, Math.min(1, 1.15 - dist / 40));
        const alpha = Math.max(0.45, Math.min(1, 1.5 - dist / 80));
        ctx.lineWidth = Math.max(0.7, Math.min(2.6, 34 / dist));
        for (const face of faces) {
          const poly = clip(face.idx.map((i) => cc[i]));
          if (poly.length < 3) continue;
          const pts = poly.map(toScreen);
          const k = face.shade * nearness;
          ctx.fillStyle = `rgb(${Math.round(18 * k)},${Math.round(190 * k)},${Math.round(85 * k)})`;
          ctx.beginPath();
          pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = edge(alpha);
          ctx.stroke();
          // Window grid on faces close enough to read.
          if (dist < 22 && !face.roof) {
            const [i0, i1, i2, i3] = face.idx;
            const a = corners[i0];
            const bb = corners[i1];
            ctx.strokeStyle = edge(alpha * 0.75);
            ctx.lineWidth = Math.max(0.6, Math.min(1.6, 20 / dist));
            ctx.beginPath();
            const floors = Math.max(2, Math.round(H * 1.7));
            for (let n = 1; n < floors; n++) {
              const y = (H * n) / floors;
              line([a[0], y, a[2]], [bb[0], y, bb[2]]);
            }
            const cols = Math.max(2, Math.round(face.span * 3));
            for (let n = 1; n < cols; n++) {
              const t = n / cols;
              const x = a[0] + (bb[0] - a[0]) * t;
              const z = a[2] + (bb[2] - a[2]) * t;
              line([x, 0, z], [x, H, z]);
            }
            ctx.stroke();
            void i2;
            void i3;
          }
          if (face.roof && b.tower) {
            const [x0, x1, z0, z1] = [b.x0, b.x1, b.z0, b.z1];
            const m = 0.25;
            ctx.strokeStyle = edge(1);
            ctx.lineWidth = Math.max(1.2, Math.min(4, 40 / dist));
            ctx.beginPath();
            line([x0 + m, H, z0 + m], [x1 - m, H, z1 - m]);
            line([x1 - m, H, z0 + m], [x0 + m, H, z1 - m]);
            line([(x0 + x1) / 2, H, z0 + m], [(x0 + x1) / 2, H, z1 - m]);
            line([x0 + m, H, (z0 + z1) / 2], [x1 - m, H, (z0 + z1) / 2]);
            for (let k2 = 0; k2 < 4; k2++) {
              const c = [[x0 + m, z0 + m], [x1 - m, z0 + m], [x1 - m, z1 - m], [x0 + m, z1 - m]];
              line([c[k2][0], H, c[k2][1]], [c[(k2 + 1) % 4][0], H, c[(k2 + 1) % 4][1]]);
            }
            ctx.stroke();
          }
        }
      }

      drawHud(ctx, w, h, cam);

      const fade = progress < 0.025 ? 1 - progress / 0.025 : progress > 0.975 ? (progress - 0.975) / 0.025 : 0;
      if (fade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${fade})`;
        ctx.fillRect(0, 0, w, h);
      }
    },
  };

  function drawHud(ctx, w, h, cam) {
    const size = Math.max(14, Math.min(30, w * 0.022));
    const style = { size, font: FONTS.mono, weight: '700', italic: true, color: BLUE, align: 'center', spacing: size * 0.18 };
    const lit = pulse > 0.6 ? { ...style, color: '#cfe8ff' } : style;
    // Crosshair.
    ctx.strokeStyle = 'rgba(92,178,255,0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.5);
    ctx.lineTo(w * 0.82, h * 0.5);
    ctx.moveTo(w * 0.5, h * 0.36);
    ctx.lineTo(w * 0.5, h * 0.64);
    ctx.stroke();
    ctx.strokeRect(w * 0.5 - size * 0.7, h * 0.5 - size * 0.45, size * 1.4, size * 0.9);

    const alt = (cam.pos[1] / 5).toFixed(2);
    const air = `.${String(Math.min(99, Math.round(60 + 35 * level))).padStart(2, '0')}`;
    if (cam.stage === 'canyon' && cam.pos[2] > 14) {
      const dist = Math.max(0, TOWER.z - TOWER.half - cam.pos[2]);
      const speed = 44 / ((0.34 * LOOP) / (0.85 + 0.5 * level));
      text(ctx, `COLLISION ${(dist / speed).toFixed(2)}s`, w / 2, h * 0.2, lit);
      text(ctx, `DIST ${(dist / 4).toFixed(2)}`, w / 2, h * 0.82, style);
    } else {
      text(ctx, cam.view === 'down' ? 'DOWN VIEW' : 'NOSE VIEW', w / 2, h * 0.2, lit);
      text(ctx, `ALT: ${alt}     AIR: ${air}`, w / 2, h * 0.82, style);
    }
    void time;
  }
}

// Moves a camera-space point that is behind the near plane onto it, along the segment toward `other`.
function cut(p, other) {
  const t = (NEAR - p[2]) / (other[2] - p[2]);
  return [p[0] + (other[0] - p[0]) * t, p[1] + (other[1] - p[1]) * t, NEAR];
}

// Clips a camera-space polygon to the part in front of the near plane.
function clip(poly) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ain = a[2] >= NEAR;
    const bin = b[2] >= NEAR;
    if (ain) out.push(a);
    if (ain !== bin) out.push(cut(ain ? b : a, ain ? a : b));
  }
  return out;
}
