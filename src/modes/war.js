import { FONTS, bandSlice, envelope, ease, polyline, text, sevenSegment, sevenSegmentWidth } from '../draw.js';

// A wall of early-80s situation-room screens: vector world and regional maps, launch tracks, detection
// rings and a tactical plot. Original design in the style of the film's command centre.
// Drum hits launch tracks between continents, each site and ring listens to its own band,
// the lamp strip between the screens is the spectrum, and loudness sets the alert level.

const INK = {
  white: '#f4f4f4',
  blue: '#5bb4ff',
  red: '#ff4a3d',
  green: '#4fd17f',
  dim: '#5d6070',
  orange: '#ff9a3c',
};

const outline = (ink, v) => ({ ink, points: v.reduce((a, _, i) => (i % 2 ? a : [...a, [v[i], v[i + 1]]]), []) });

// Hand-simplified coastlines (longitude, latitude). Coarse on purpose: this is a vector display.
const LAND = [
  outline('blue', [-168, 66, -156, 71, -141, 70, -128, 70, -110, 68, -95, 69, -94, 60, -85, 55, -80, 52, -79, 62, -65, 60, -56, 52,
    -66, 45, -70, 42, -75, 36, -81, 31, -80, 25, -83, 29, -90, 29, -97, 27, -97, 21, -91, 18, -90, 21, -87, 21,
    -88, 16, -84, 15, -83, 10, -79, 9, -77, 8, -80, 7, -85, 10, -92, 15, -97, 16, -105, 20, -109, 26, -113, 31,
    -117, 33, -124, 40, -124, 48, -131, 55, -140, 60, -152, 59, -162, 55, -166, 62]),
  outline('green', [-77, 8, -72, 12, -62, 10, -52, 5, -50, 0, -35, -6, -39, -14, -41, -22, -48, -27, -54, -34, -58, -38, -65, -42,
    -68, -52, -72, -53, -74, -45, -72, -30, -70, -18, -76, -14, -81, -5, -80, 1]),
  outline('green', [-17, 15, -16, 22, -10, 30, -6, 35, 10, 37, 11, 33, 20, 32, 32, 31, 34, 28, 37, 21, 43, 12, 51, 12, 48, 5, 40, -3,
    39, -10, 40, -16, 35, -24, 32, -29, 26, -34, 19, -34, 15, -27, 12, -17, 13, -8, 9, -1, 9, 4, 4, 6, -4, 5, -8, 4, -13, 8]),
  outline('red', [-9, 37, -9, 43, -1, 44, -4, 48, 3, 51, 8, 54, 7, 58, 5, 61, 13, 68, 25, 71, 40, 68, 44, 66, 60, 69, 70, 73, 88, 76,
    105, 78, 113, 74, 130, 71, 150, 71, 170, 70, 180, 68, 178, 65, 170, 60, 163, 58, 162, 55, 156, 51, 155, 58, 143, 59,
    135, 54, 141, 53, 140, 48, 132, 43, 128, 40, 129, 35, 126, 35, 125, 39, 121, 39, 118, 38, 122, 37, 121, 31, 118, 24,
    110, 21, 108, 18, 109, 12, 105, 9, 100, 13, 101, 7, 104, 1, 98, 8, 97, 16, 94, 18, 91, 22, 87, 21, 80, 15, 80, 9,
    77, 8, 73, 17, 72, 21, 67, 24, 57, 25, 59, 22, 52, 17, 44, 13, 39, 21, 35, 28, 36, 36, 28, 36, 26, 40, 23, 38,
    22, 37, 19, 42, 13, 45, 12, 44, 18, 40, 16, 38, 12, 42, 9, 44, 3, 43, 0, 39, -2, 37]),
  outline('green', [114, -22, 122, -17, 130, -12, 136, -12, 142, -11, 146, -19, 153, -27, 150, -37, 144, -38, 138, -35, 131, -31, 124, -33, 115, -34]),
  outline('green', [-45, 60, -22, 70, -20, 80, -35, 83, -58, 82, -70, 77, -55, 70, -52, 64]),
  outline('green', [-5, 50, 1, 51, 0, 54, -3, 58, -6, 57, -3, 54]),
  outline('red', [131, 32, 136, 34, 141, 36, 141, 41, 145, 44, 142, 46, 140, 41, 136, 36]),
];

// Inland sector boundaries for the regional maps, with sector numbers.
const SECTORS = {
  lines: [
    [[-125, 42], [-111, 42], [-111, 49]],
    [[-111, 42], [-104, 42], [-104, 49]],
    [[-111, 42], [-111, 31]],
    [[-104, 42], [-95, 42], [-95, 49]],
    [[-104, 42], [-104, 29]],
    [[-95, 42], [-88, 42], [-88, 30]],
    [[-88, 42], [-82, 42], [-82, 47]],
    [[-82, 42], [-76, 39]],
  ],
  labels: [[-118, 44, '26'], [-107, 45, '25'], [-100, 46, '24'], [-114, 37, '27'], [-99, 36, '28'], [-91, 38, '20'], [-85, 44, '22'], [-79, 41, '21']],
};

const WEST_SITES = [[-122, 47], [-118, 34], [-105, 40], [-97, 33], [-101, 48], [-97, 48], [-104, 44], [-90, 39], [-84, 34], [-77, 39], [-74, 41], [-71, 43], [-96, 41], [-112, 34]];
const EAST_SITES = [[37, 56], [30, 60], [61, 55], [83, 55], [104, 52], [132, 43], [30, 50], [50, 53], [73, 55], [158, 53], [116, 40], [44, 41], [69, 41], [92, 67]];
const CONTACTS = [
  [[-129, 46], [-104, 44]], [[-127, 38], [-97, 48]], [[-123, 30], [-105, 40]], [[-118, 23], [-97, 33]],
  [[-64, 42], [-90, 39]], [[-66, 34], [-96, 41]], [[-70, 27], [-84, 34]], [[-88, 24], [-112, 34]],
];
const CITIES = Array.from({ length: 90 }, (_, i) => {
  const s = Math.sin(i * 91.7) * 1000;
  const lon = (s - Math.floor(s)) * 300 - 130;
  const t = Math.sin(i * 47.3) * 1000;
  const lat = (t - Math.floor(t)) * 90 - 20;
  return [lon, lat];
});

const REGIONS = {
  world: { lon0: -170, lon1: 182, lat0: -58, lat1: 84 },
  west: { lon0: -132, lon1: -60, lat0: 12, lat1: 56 },
  east: { lon0: 10, lon1: 160, lat0: 25, lat1: 80 },
};

export function wargames() {
  let time = 0;
  let bass = 0;
  let mid = 0;
  let level = 0;
  let pulse = 0;
  let cooldown = 0;
  let tracks = [];
  let blips = [];
  const contactHold = new Array(8).fill(0);
  const flight = 0.6;
  const life = 1.5;

  const AIRWAYS = [[[0, 0.25], [1, 0.8]], [[0, 0.45], [1, 0.62]], [[0.05, 1], [0.75, 0]], [[0.35, 0], [1, 0.45]], [[0, 0.7], [1, 0.95]]];

  return {
    id: 'wargames',
    label: 'WARGAMES (1983)',
    look: { bloom: 0.8, bloomBlur: 6, crt: 0.5, footer: 'rgba(200,210,230,0.6)' },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      time += dt;
      cooldown -= dt;
      if (f.kick > 0 || f.snap > 0) {
        blips.push({ line: Math.floor(Math.random() * AIRWAYS.length), along: 0 });
        if (blips.length > 14) blips.shift();
      }
      blips = blips.map((b) => ({ ...b, along: b.along + dt * 0.9 })).filter((b) => b.along < 1);
      if (f.kick > 0 && cooldown <= 0) {
        for (let k = 0; k < 1 + Math.floor(level * 4); k++) {
          const west = WEST_SITES[Math.floor(Math.random() * WEST_SITES.length)];
          const east = EAST_SITES[Math.floor(Math.random() * EAST_SITES.length)];
          const out = Math.random() < 0.5;
          tracks.push({ from: out ? west : east, to: out ? east : west, bulge: 22 + Math.random() * 18, age: 0 });
        }
        if (tracks.length > 40) tracks.splice(0, tracks.length - 40);
        cooldown = 0.1;
      }
      pulse = envelope(pulse, f.kick, dt, 0.16);
      bass = ease(bass, f.bass, dt, 0.14);
      mid = ease(mid, f.mid, dt, 0.14);
      level = ease(level, f.level, dt, 0.4);
      tracks = tracks.map((t) => ({ ...t, age: t.age + dt })).filter((t) => t.age < life);
      contactHold.forEach((_, i) => (contactHold[i] = bandSlice(f.bands, i, 8) > 0.42 ? 0.35 : Math.max(0, contactHold[i] - dt)));

      ctx.fillStyle = '#030303';
      ctx.fillRect(0, 0, w, h);

      const gap = Math.max(14, w * 0.012);
      const stripH = Math.max(54, h * 0.1);
      const usable = h - 24 - stripH - gap * 2;
      const topH = usable * 0.52;
      const botH = usable - topH;
      const colW = (w - gap * 4) / 3;
      const screens = [
        [gap, gap, colW, topH, 'MISSILE WARNING', drawWorld, 'bottom'],
        [gap * 2 + colW, gap, colW, topH, 'CONTINENTAL TRACK', drawWest, 'none'],
        [gap * 3 + colW * 2, gap, colW, topH, 'SUB-LAUNCH DETECTION', drawContacts, 'top'],
        [gap, gap + topH + stripH + gap, colW, botH, 'FORWARD SITES', drawEast, 'bottom'],
        [gap * 2 + colW, gap + topH + stripH + gap, colW, botH, 'GLOBAL STATUS', drawStatus, 'bottom'],
        [gap * 3 + colW * 2, gap + topH + stripH + gap, colW, botH, 'TACTICAL PLOT', drawTactical, 'bottom'],
      ];
      for (const [x, y, sw, sh, title, draw, where] of screens) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, sw, sh, 10);
        ctx.clip();
        ctx.fillStyle = '#000';
        ctx.fillRect(x, y, sw, sh);
        ctx.translate(x, y);
        draw(ctx, sw, sh, f);
        ctx.restore();
        // Thick pale bezel.
        ctx.strokeStyle = pulse > 0.75 ? '#ffd2a6' : '#e9e6df';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(x, y, sw, sh, 10);
        ctx.stroke();
        if (where !== 'none') {
          const size = Math.min(26, sw * 0.055);
          text(ctx, title, where === 'top' ? x + sw - 18 : x + 20, where === 'top' ? y + size * 1.6 : y + sh - size * 0.8, { size, font: FONTS.mono, color: INK.white, align: where === 'top' ? 'right' : 'left', spacing: size * 0.12 });
        }
      }
      drawStrip(ctx, 0, gap + topH + 6, w, stripH - 6, f);

      const alert = Math.max(1, Math.min(5, 5 - Math.floor(level * 6)));
      const color = alert <= 2 ? INK.red : alert === 3 ? INK.orange : INK.green;
      const label = `DEFCON ${alert}`;
      ctx.font = `700 13px ${FONTS.mono}`;
      const lw = ctx.measureText(label).width + 16;
      ctx.fillStyle = color;
      ctx.fillRect(w - lw - 10, h - 22, lw, 18);
      text(ctx, label, w - lw / 2 - 10, h - 8.5, { size: 13, weight: '700', color: '#000', align: 'center' });
    },
  };

  function project(region, [lon, lat], w, h) {
    return [((lon - region.lon0) / (region.lon1 - region.lon0)) * w, ((region.lat1 - lat) / (region.lat1 - region.lat0)) * h];
  }

  function drawLand(ctx, region, w, h, width = 1.5) {
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    for (const shape of LAND) {
      ctx.strokeStyle = INK[shape.ink];
      polyline(ctx, shape.points.map((p) => project(region, p, w, h)), true);
    }
  }

  function drawCities(ctx, region, w, h) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const c of CITIES) {
      const [x, y] = project(region, c, w, h);
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  function drawSites(ctx, region, w, h, sites, color, f) {
    sites.forEach((s, i) => {
      const v = bandSlice(f.bands, i, sites.length);
      const [x, y] = project(region, s, w, h);
      const half = v > 0.5 ? 6 : 3.5;
      ctx.fillStyle = v > 0.5 ? INK.white : color;
      ctx.fillRect(x - half, y - half, half * 2, half * 2);
      ctx.fillStyle = '#000';
      ctx.fillRect(x - half * 0.45, y - half * 0.45, half * 0.9, half * 0.9);
    });
  }

  function drawSectors(ctx, region, w, h) {
    ctx.strokeStyle = 'rgba(91,180,255,0.6)';
    ctx.lineWidth = 1.2;
    for (const line of SECTORS.lines) polyline(ctx, line.map((p) => project(region, p, w, h)));
    for (const [lon, lat, n] of SECTORS.labels) {
      const [x, y] = project(region, [lon, lat], w, h);
      text(ctx, n, x, y, { size: Math.max(10, w * 0.03), font: FONTS.mono, weight: '700', color: INK.white, align: 'center' });
    }
  }

  function drawOffshore(ctx, region, w, h) {
    // Red markers off the coasts: picket ships.
    ctx.fillStyle = INK.red;
    for (const [lon, lat] of [[-128, 44], [-127, 37], [-124, 31], [-120, 26], [-63, 40], [-66, 33], [-71, 26], [-90, 23], [-60, 46]]) {
      const [x, y] = project(region, [lon, lat], w, h);
      ctx.fillRect(x - w * 0.018, y - 1.5, w * 0.036, 3);
      ctx.fillRect(x - w * 0.012, y - 4.5, w * 0.012, 2);
    }
  }

  function drawTracks(ctx, region, w, h) {
    for (const t of tracks) {
      const progress = Math.min(1, t.age / flight);
      const steps = 40;
      const reached = Math.max(1, Math.floor(steps * progress));
      const pts = [];
      for (let k = 0; k <= reached; k++) {
        const u = k / steps;
        const lon = t.from[0] + (t.to[0] - t.from[0]) * u;
        const lat = t.from[1] + (t.to[1] - t.from[1]) * u + t.bulge * Math.sin(Math.PI * u);
        pts.push(project(region, [lon, lat], w, h));
      }
      const landed = t.age > flight;
      ctx.strokeStyle = INK.white;
      ctx.globalAlpha = landed ? Math.max(0, 1 - (t.age - flight) / (life - flight)) : 1;
      ctx.lineWidth = 2.2;
      polyline(ctx, pts);
      ctx.globalAlpha = 1;
      if (t.age < 0.2) {
        const [x, y] = project(region, t.from, w, h);
        ctx.strokeStyle = INK.white;
        ctx.beginPath();
        ctx.arc(x, y, 3 + t.age * 60, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (landed) {
        const [x, y] = project(region, t.to, w, h);
        ctx.strokeStyle = INK.red;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 3 + (t.age - flight) * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = INK.white;
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawWorld(ctx, w, h) {
    drawLand(ctx, REGIONS.world, w, h, 1.3);
    drawCities(ctx, REGIONS.world, w, h);
    drawTracks(ctx, REGIONS.world, w, h);
  }

  function drawWest(ctx, w, h, f) {
    drawLand(ctx, REGIONS.west, w, h, 1.8);
    drawSectors(ctx, REGIONS.west, w, h);
    drawOffshore(ctx, REGIONS.west, w, h);
    drawSites(ctx, REGIONS.west, w, h, WEST_SITES, INK.blue, f);
    drawTracks(ctx, REGIONS.west, w, h);
  }

  function drawEast(ctx, w, h, f) {
    drawLand(ctx, REGIONS.east, w, h, 1.8);
    drawSites(ctx, REGIONS.east, w, h, EAST_SITES, INK.orange, f);
    drawTracks(ctx, REGIONS.east, w, h);
  }

  function drawStatus(ctx, w, h, f) {
    drawLand(ctx, REGIONS.world, w, h, 1.3);
    drawCities(ctx, REGIONS.world, w, h);
    drawSites(ctx, REGIONS.world, w, h, [...WEST_SITES, ...EAST_SITES], INK.white, f);
    const sweep = ((time * 0.12) % 1) * w;
    const grad = ctx.createLinearGradient(sweep - 60, 0, sweep, 0);
    grad.addColorStop(0, 'rgba(90,180,255,0)');
    grad.addColorStop(1, 'rgba(90,180,255,0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(sweep - 60, 0, 60, h);
  }

  function drawContacts(ctx, w, h, f) {
    const region = REGIONS.west;
    drawLand(ctx, region, w, h, 1.8);
    drawSectors(ctx, region, w, h);
    CONTACTS.forEach(([at, target], i) => {
      const v = bandSlice(f.bands, i, CONTACTS.length);
      const [x, y] = project(region, at, w, h);
      const live = contactHold[i] > 0;
      const r = w * 0.025 * (1 + 0.6 * v);
      ctx.strokeStyle = INK.white;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = live ? INK.white : INK.red;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      if (live) {
        const [tx, ty] = project(region, target, w, h);
        ctx.strokeStyle = INK.white;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 5]);
        ctx.lineDashOffset = -time * 40;
        polyline(ctx, [[x, y], [tx, ty]]);
        ctx.setLineDash([]);
        ctx.fillStyle = INK.white;
        ctx.beginPath();
        ctx.arc(tx, ty, w * 0.022, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function drawTactical(ctx, w, h, f) {
    const unit = Math.min(w, h);
    const P = ([u, v]) => [u * w, v * h];
    ctx.strokeStyle = INK.white;
    ctx.lineWidth = 1.6;
    polyline(ctx, [[0, 0.12], [0.12, 0.2], [0.18, 0.1], [0.3, 0.22], [0.27, 0.38], [0.4, 0.5], [0.36, 0.66], [0.5, 0.72], [0.48, 0.9], [0.6, 1]].map(P));
    ctx.strokeStyle = 'rgba(230,230,230,0.55)';
    ctx.lineWidth = 1.2;
    for (const [a, b] of AIRWAYS) polyline(ctx, [P(a), P(b)]);

    const centre = P([0.62, 0.42]);
    const reach = unit * 0.2 * (1 + 0.3 * bass + 0.35 * pulse);
    const shape = [1, 0.8, 1.1, 0.9, 0.75];
    const zone = (scale) => shape.map((r, k) => {
      const a = 0.3 + (k / shape.length) * 2 * Math.PI;
      return [centre[0] + Math.cos(a) * r * reach * scale, centre[1] + Math.sin(a) * r * reach * scale];
    });
    ctx.strokeStyle = INK.red;
    ctx.lineWidth = 2.4;
    polyline(ctx, zone(1), true);
    polyline(ctx, zone(0.55), true);
    const heading = -0.7 + 0.5 * Math.sin(time * 0.3);
    const dx = Math.cos(heading);
    const dy = Math.sin(heading);
    const tail = [centre[0] + dx * reach * 0.6, centre[1] + dy * reach * 0.6];
    const tip = [tail[0] + dx * unit * 0.3, tail[1] + dy * unit * 0.3];
    polyline(ctx, [tail, tip]);
    polyline(ctx, [[tip[0] - dx * 14 - dy * 8, tip[1] - dy * 14 + dx * 8], tip, [tip[0] - dx * 14 + dy * 8, tip[1] - dy * 14 - dx * 8]], true);

    [[0, 0.55], [1, 0.3], [2, 0.6], [3, 0.5], [4, 0.75]].forEach(([line, along], i) => {
      const [a, b] = AIRWAYS[line];
      const p = P([a[0] + (b[0] - a[0]) * along, a[1] + (b[1] - a[1]) * along]);
      const v = bandSlice(f.bands, i, 5);
      ctx.strokeStyle = v > 0.5 ? INK.white : INK.blue;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 4, 0, Math.PI * 2);
      ctx.stroke();
      text(ctx, `${String(Math.round(v * 9999)).padStart(4, '0')} ${String(27 + i)}`, p[0] + 8, p[1] - 6, { size: Math.max(10, unit * 0.045), font: FONTS.mono, weight: '700', color: v > 0.5 ? INK.orange : INK.red });
    });
    for (const b of blips) {
      const [a, c] = AIRWAYS[b.line];
      const p = P([a[0] + (c[0] - a[0]) * b.along, a[1] + (c[1] - a[1]) * b.along]);
      ctx.fillStyle = INK.white;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK.white;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawStrip(ctx, x, y, w, h, f) {
    // Clusters of lamps and red readouts between the two rows of screens.
    const clusters = Math.max(8, Math.floor(w / 110));
    const cw = w / clusters;
    const lampColors = ['#f4f4f4', '#9fc9ff', '#ff6b5e', '#f0d2b0'];
    for (let c = 0; c < clusters; c++) {
      const v = bandSlice(f.bands, c, clusters);
      const cx = x + c * cw + cw * 0.2;
      const lw = cw * 0.6;
      if (c % 3 === 1) {
        const digits = String(Math.round(v * 9999)).padStart(4, '0');
        const dh = h * 0.42;
        const dw = sevenSegmentWidth(digits, dh);
        ctx.fillStyle = 'rgba(255,90,60,0.15)';
        ctx.fillRect(cx + lw / 2 - dw / 2 - 4, y + h * 0.3, dw + 8, dh + 8);
        sevenSegment(ctx, digits, cx + lw / 2 - dw / 2, y + h * 0.3 + 4, dh, v > 0.7 ? '#ffb04a' : '#ff5a3c', { dim: 0.12 });
        ctx.fillStyle = v > 0.35 ? '#f4f4f4' : '#555';
        ctx.fillRect(cx + lw * 0.2, y + h * 0.08, lw * 0.6, h * 0.14);
      } else {
        for (let r = 0; r < 3; r++) {
          const on = v > 0.15 + r * 0.2 || (pulse > 0.6 && r === 0);
          ctx.fillStyle = on ? lampColors[(c + r) % lampColors.length] : '#202020';
          ctx.beginPath();
          ctx.roundRect(cx, y + h * (0.08 + r * 0.3), lw, h * 0.2, 3);
          ctx.fill();
        }
      }
    }
  }
}
