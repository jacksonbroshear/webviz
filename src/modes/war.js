import { FONTS, bandSlice, envelope, ease, hash, polyline, text, sevenSegment, sevenSegmentWidth } from '../draw.js';

// A wall of early-80s situation-room screens over a red-lit floor of consoles: three big vector maps
// (missile warning, continental track, sub-launch detection), a strip of lamps, a lower row of smaller
// screens running off both edges, and the operators' consoles below. Original design in the style of
// the film's command centre.
// Kicks launch fans of tracks across the world map, snares bring re-entry streaks onto the US map,
// each submarine contact and site listens to its own band, the lamps and console monitors are the
// spectrum, and loudness sets the alert level.

const INK = {
  white: '#f4f6ff',
  bezel: '#eef4ff',
  halo: 'rgba(130,185,255,0.55)',
  blue: '#3f8cff',
  square: '#86c2ff',
  cyan: '#8fe4ff',
  teal: '#2f9a78',
  red: '#ff2c4a',
  pink: '#ff6f9a',
  orange: '#ff9a3c',
  green: '#4fd17f',
};

const pairs = (v) => v.reduce((a, _, i) => (i % 2 ? a : [...a, [v[i], v[i + 1]]]), []);

// Hand-simplified coastlines (longitude, latitude). Coarse on purpose: this is a vector display.
const NORTH_AMERICA = pairs([-168, 66, -156, 71, -141, 70, -128, 70, -110, 68, -95, 69, -94, 60, -85, 55, -80, 52, -79, 62, -65, 60, -56, 52,
  -66, 45, -70, 42, -75, 36, -81, 31, -80, 25, -83, 29, -90, 29, -97, 27, -97, 21, -91, 18, -90, 21, -87, 21,
  -88, 16, -84, 15, -83, 10, -79, 9, -77, 8, -80, 7, -85, 10, -92, 15, -97, 16, -105, 20, -109, 26, -113, 31,
  -117, 33, -124, 40, -124, 48, -131, 55, -140, 60, -152, 59, -162, 55, -166, 62]);
const OTHER_LAND = [
  pairs([-77, 8, -72, 12, -62, 10, -52, 5, -50, 0, -35, -6, -39, -14, -41, -22, -48, -27, -54, -34, -58, -38, -65, -42,
    -68, -52, -72, -53, -74, -45, -72, -30, -70, -18, -76, -14, -81, -5, -80, 1]),
  pairs([-17, 15, -16, 22, -10, 30, -6, 35, 10, 37, 11, 33, 20, 32, 32, 31, 34, 28, 37, 21, 43, 12, 51, 12, 48, 5, 40, -3,
    39, -10, 40, -16, 35, -24, 32, -29, 26, -34, 19, -34, 15, -27, 12, -17, 13, -8, 9, -1, 9, 4, 4, 6, -4, 5, -8, 4, -13, 8]),
  pairs([-9, 37, -9, 43, -1, 44, -4, 48, 3, 51, 8, 54, 7, 58, 5, 61, 13, 68, 25, 71, 40, 68, 44, 66, 60, 69, 70, 73, 88, 76,
    105, 78, 113, 74, 130, 71, 150, 71, 170, 70, 180, 68, 178, 65, 170, 60, 163, 58, 162, 55, 156, 51, 155, 58, 143, 59,
    135, 54, 141, 53, 140, 48, 132, 43, 128, 40, 129, 35, 126, 35, 125, 39, 121, 39, 118, 38, 122, 37, 121, 31, 118, 24,
    110, 21, 108, 18, 109, 12, 105, 9, 100, 13, 101, 7, 104, 1, 98, 8, 97, 16, 94, 18, 91, 22, 87, 21, 80, 15, 80, 9,
    77, 8, 73, 17, 72, 21, 67, 24, 57, 25, 59, 22, 52, 17, 44, 13, 39, 21, 35, 28, 36, 36, 28, 36, 26, 40, 23, 38,
    22, 37, 19, 42, 13, 45, 12, 44, 18, 40, 16, 38, 12, 42, 9, 44, 3, 43, 0, 39, -2, 37]),
  pairs([114, -22, 122, -17, 130, -12, 136, -12, 142, -11, 146, -19, 153, -27, 150, -37, 144, -38, 138, -35, 131, -31, 124, -33, 115, -34]),
  pairs([-45, 60, -22, 70, -20, 80, -35, 83, -58, 82, -70, 77, -55, 70, -52, 64]),
  pairs([-5, 50, 1, 51, 0, 54, -3, 58, -6, 57, -3, 54]),
  pairs([131, 32, 136, 34, 141, 36, 141, 41, 145, 44, 142, 46, 140, 41, 136, 36]),
];
// The eastern bloc's border, drawn over the Eurasian coastline in red.
const BLOC = pairs([21, 56, 24, 52, 23, 48, 28, 46, 30, 45, 36, 45, 40, 43, 47, 42, 50, 40, 54, 37, 61, 36, 67, 37, 71, 38, 75, 40,
  80, 43, 83, 47, 87, 49, 92, 50, 97, 50, 104, 50, 110, 49, 116, 50, 119, 53, 126, 53, 131, 48, 131, 43, 135, 44, 138, 47,
  141, 53, 135, 54, 143, 59, 155, 58, 156, 51, 162, 55, 163, 58, 170, 60, 178, 65, 180, 67, 170, 70, 150, 71, 130, 71,
  113, 74, 105, 78, 88, 76, 70, 73, 60, 69, 44, 66, 40, 68, 33, 69, 30, 66, 31, 62, 28, 60, 27, 57]);
// The lower 48 on their own, for the regional screens.
const STATES = pairs([-124, 48, -123, 46, -124, 42, -124, 40, -122, 37, -120, 34, -117, 33, -114, 32, -111, 31, -108, 31, -106, 32,
  -103, 29, -101, 30, -99, 27, -97, 26, -97, 28, -94, 29.7, -90, 29, -89, 30, -85, 29.8, -83, 29, -82, 26, -80, 25.2, -80, 27,
  -81, 30, -81, 32, -79, 33, -76, 35, -76, 37, -75, 39, -74, 40.5, -72, 41, -70, 41.7, -70.6, 43, -69, 44, -67, 45, -68, 47,
  -70, 46, -71, 45, -75, 45, -77, 44, -79, 43, -79, 42.5, -82, 41.7, -83, 42, -82.5, 43, -82.5, 45, -84.5, 46, -89, 48, -95, 49]);

// State-style lines and sector numbers for the regional maps.
const SECTORS = {
  lines: [
    [[-117, 49], [-117, 42]], [[-124, 42], [-111, 42]], [[-111, 49], [-111, 31]], [[-104, 49], [-104, 32]],
    [[-114, 42], [-114, 35]], [[-120, 42], [-120, 39], [-114, 35]], [[-111, 41], [-104, 41]], [[-111, 37], [-94, 37]],
    [[-104, 45], [-96, 45]], [[-104, 43], [-96, 43]], [[-102, 40], [-95, 40]], [[-97, 49], [-97, 43], [-95, 40], [-94, 37], [-94, 33]],
    [[-103, 37], [-103, 32]], [[-100, 37], [-100, 34.5], [-94, 33.5]], [[-91, 43], [-91, 37], [-89, 35], [-90, 31]],
    [[-91, 37], [-84, 37], [-82, 38.5]], [[-87.5, 42], [-87.5, 37.8]], [[-85, 35], [-85, 42]], [[-88, 35], [-81, 35], [-79, 34]],
    [[-80.5, 42], [-80.5, 39.7], [-75, 39.7]], [[-79.5, 39.7], [-78, 37], [-75.5, 37.9]], [[-73.5, 45], [-73.5, 41]],
  ],
  labels: [[-119, 45, '26'], [-108, 45, '25'], [-100, 45.5, '24'], [-115, 38, '27'], [-99, 38.5, '28'], [-90, 40, '20'], [-85.5, 44.5, '22'], [-79, 40.8, '21']],
};

const SQUARES = [[-120, 46], [-117, 47.5], [-114, 43.5], [-112, 46.5], [-108, 47.5], [-106, 44], [-103, 47], [-101, 45], [-99, 47.5], [-98, 44],
  [-96, 46], [-104, 41], [-102, 39], [-99, 40], [-97, 38.5], [-95, 39], [-93, 41.5], [-91, 44], [-89, 46], [-110, 40.5], [-108, 37.5],
  [-104, 35], [-100, 35.5], [-96, 35], [-92, 35], [-88, 37], [-86, 40], [-84, 43], [-82, 39], [-80, 35.5], [-78, 42], [-75, 44],
  [-118, 38.5], [-115, 35.5]];
const TRIANGLES = [[-116, 44], [-107, 33], [-94, 31], [-89, 33], [-85, 37], [-113, 40], [-100, 42]];
const SHIPS = [[-129, 45], [-128, 40.5], [-126, 36], [-123, 31], [-119, 27], [-65, 41], [-67, 36.5], [-72, 32], [-78, 28.5], [-90, 25.5], [-61, 45.5]];
const PLACES = [[-97.4, 47.9, 'GRAND FORKS'], [-68, 46.9, 'LORING']];

const WEST_SITES = [[-122, 47], [-118, 34], [-105, 40], [-97, 33], [-101, 48], [-97, 48], [-104, 44], [-90, 39], [-84, 34], [-77, 39], [-74, 41], [-71, 43], [-96, 41], [-112, 34], [-87, 42], [-80, 26]];
const EAST_SITES = [[37, 56], [30, 60], [61, 55], [83, 55], [104, 52], [132, 43], [30, 50], [50, 53], [73, 55], [158, 53], [116, 40], [44, 41], [69, 41], [92, 67], [13, 52], [2, 48], [40, 47], [127, 38]];
const WEST_LAUNCH = [[-101, 48], [-104, 44], [-97, 47.5], [-105, 41], [-150, 42], [-142, 25], [-40, 42], [-28, 58], [-10, 66]];
const EAST_LAUNCH = [[60, 55], [85, 54], [104, 52], [45, 52], [-165, 45], [-55, 36], [-140, 52]];

const SUBS = [[-131, 48], [-131.5, 44], [-130, 40], [-128, 36], [-125, 32], [-121.5, 28.5], [-117, 25],
  [-63.5, 44.5], [-63, 40.5], [-65.5, 36.5], [-69, 33], [-72, 29.5], [-75, 26.5], [-79, 23.5], [-87, 24.5], [-62, 33]];
const SUB_TARGETS = [[-104, 44.5], [-97.5, 47.5], [-105, 40.5], [-96.5, 41], [-90.5, 39], [-84, 34], [-112, 34], [-77, 39.5]];

const REGIONS = {
  world: { lon0: -168, lon1: 188, lat0: -48, lat1: 82 },
  states: { lon0: -129, lon1: -62, lat0: 21, lat1: 53 },
  subs: { lon0: -136, lon1: -56, lat0: 19, lat1: 54 },
  west: { lon0: -128, lon1: -90, lat0: 27, lat1: 50.5 },
  usa: { lon0: -132, lon1: -60, lat0: 14, lat1: 58 },
  eurasia: { lon0: -12, lon1: 165, lat0: 5, lat1: 80 },
};

function inside([x, y], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

// Lit cities: scattered points that fall on land, those inside the eastern bloc marked.
const CITIES = [];
for (let i = 0; CITIES.length < 220 && i < 4000; i++) {
  const p = [hash(i * 2 + 1) * 330 - 150, hash(i * 2 + 2) * 110 - 40];
  const land = [NORTH_AMERICA, ...OTHER_LAND.slice(0, 4), OTHER_LAND[6]];
  if (!land.some((poly) => inside(p, poly)) || p[1] > 72) continue;
  CITIES.push({ at: p, bloc: inside(p, BLOC), band: i % 24 });
}

export function wargames() {
  let time = 0;
  let bass = 0;
  let level = 0;
  let pulse = 0;
  let cooldown = 0;
  let tracks = [];
  let streaks = [];
  let blips = [];
  const subHold = new Array(SUBS.length).fill(0);
  const subReach = new Array(SUBS.length).fill(0);
  const subPing = new Array(SUBS.length).fill(1);
  const flight = 1.1;
  const life = 4.2;

  const AIRWAYS = [[[0, 0.25], [1, 0.8]], [[0, 0.45], [1, 0.62]], [[0.05, 1], [0.75, 0]], [[0.35, 0], [1, 0.45]], [[0, 0.7], [1, 0.95]]];

  function salvo() {
    const fromWest = Math.random() < 0.72;
    const origin = (fromWest ? WEST_LAUNCH : EAST_LAUNCH)[Math.floor(Math.random() * (fromWest ? WEST_LAUNCH : EAST_LAUNCH).length)];
    const targets = fromWest ? EAST_SITES : WEST_SITES;
    const count = 3 + Math.floor(level * 12 + Math.random() * 3);
    for (let k = 0; k < count; k++) {
      const to = targets[Math.floor(Math.random() * targets.length)];
      const jitter = [origin[0] + (Math.random() - 0.5) * 4, origin[1] + (Math.random() - 0.5) * 3];
      tracks.push({ from: jitter, to, bulge: 12 + Math.random() * 26, age: -k * 0.035, ink: fromWest ? INK.cyan : INK.pink });
    }
    if (tracks.length > 160) tracks.splice(0, tracks.length - 160);
  }

  function incoming() {
    const to = SQUARES[Math.floor(Math.random() * SQUARES.length)];
    const fromTop = Math.random() < 0.75;
    streaks.push({ start: fromTop ? [Math.random() * 0.9 - 0.1, -0.05] : [-0.05, Math.random() * 0.6], to, age: 0 });
    if (streaks.length > 24) streaks.shift();
  }

  return {
    id: 'wargames',
    label: 'WARGAMES (1983)',
    look: { bloom: 0.95, bloomBlur: 7, bloomContrast: 1.5, crt: 0.45, footer: 'rgba(220,225,240,0.6)' },

    frame(g, f, dt) {
      const { ctx, w, h } = g;
      time += dt;
      cooldown -= dt;
      if (f.kick > 0 && cooldown <= 0) {
        salvo();
        cooldown = 0.12;
      }
      if (f.snap > 0 || (f.kick > 0 && Math.random() < 0.5)) incoming();
      if (f.kick > 0 || f.snap > 0) {
        blips.push({ line: Math.floor(Math.random() * AIRWAYS.length), along: 0 });
        if (blips.length > 14) blips.shift();
      }
      blips = blips.map((b) => ({ ...b, along: b.along + dt * 0.9 })).filter((b) => b.along < 1);
      pulse = envelope(pulse, f.kick, dt, 0.16);
      bass = ease(bass, f.bass, dt, 0.14);
      level = ease(level, f.level, dt, 0.4);
      tracks = tracks.map((t) => ({ ...t, age: t.age + dt })).filter((t) => t.age < life);
      streaks = streaks.map((s) => ({ ...s, age: s.age + dt })).filter((s) => s.age < 3);
      SUBS.forEach((_, i) => {
        const v = bandSlice(f.bands, i, SUBS.length);
        if (v > 0.4) {
          if (subHold[i] <= 0) subPing[i] = 0;
          subHold[i] = 2.4;
        } else subHold[i] = Math.max(0, subHold[i] - dt);
        subReach[i] = subHold[i] > 0 ? Math.min(1, subReach[i] + dt * 1.6) : Math.max(0, subReach[i] - dt * 0.8);
        subPing[i] = Math.min(1, subPing[i] + dt * 1.4);
      });

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);

      const pad = Math.max(12, w * 0.014);
      const colW = (w - pad * 4) / 3;
      const topH = Math.min(h * 0.4, colW * 0.78);
      const stripH = Math.max(36, h * 0.065);
      const botH = h * 0.2;
      const topY = pad;
      const stripY = topY + topH;
      const botY = stripY + stripH;
      const roomY = botY + botH + pad * 0.8;

      drawRoom(ctx, roomY, w, h - roomY, f);

      const big = [
        [drawWorld, 'MISSILE WARNING', 'bottom'],
        [drawStates, '', ''],
        [drawSubs, 'SUB-LAUNCH DETECTION', 'top'],
      ];
      big.forEach(([draw, title, where], i) => screen(ctx, pad + i * (colW + pad), topY, colW, topH, draw, title, where, f));

      const bw = w / 4.15;
      const bgap = bw * 0.13;
      const startX = (w - (bw * 5 + bgap * 4)) / 2;
      const bh = Math.min(botH, bw * 0.72);
      [drawUsa, drawWest, drawWorldDots, drawTactical, drawEurasia].forEach((draw, i) =>
        screen(ctx, startX + i * (bw + bgap), botY + (botH - bh) / 2, bw, bh, draw, '', '', f));

      drawStrip(ctx, 0, stripY + stripH * 0.18, w, stripH * 0.64, f, pad, colW);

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

  // One monitor: dark glass, its picture, then a glowing tube-white bezel.
  function screen(ctx, x, y, sw, sh, draw, title, where, f) {
    const r = Math.min(8, sw * 0.02);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, sw, sh, r);
    ctx.clip();
    ctx.fillStyle = '#01030a';
    ctx.fillRect(x, y, sw, sh);
    ctx.translate(x, y);
    draw(ctx, sw, sh, f);
    ctx.restore();
    const lw = Math.max(3, sw * 0.008);
    ctx.save();
    ctx.shadowColor = 'rgba(120,180,255,0.9)';
    ctx.shadowBlur = lw * 4;
    ctx.strokeStyle = INK.halo;
    ctx.lineWidth = lw * 2.4;
    ctx.beginPath();
    ctx.roundRect(x, y, sw, sh, r);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = pulse > 0.8 ? '#ffffff' : INK.bezel;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.roundRect(x, y, sw, sh, r);
    ctx.stroke();
    if (title) {
      const size = Math.min(24, sw * 0.05);
      const ty = where === 'top' ? y + size * 1.9 : y + sh - size * 1.1;
      text(ctx, title, x + sw / 2, ty, { size, font: FONTS.mono, color: INK.white, align: 'center', spacing: size * 0.18 });
    }
  }

  function project(region, [lon, lat], w, h) {
    return [((lon - region.lon0) / (region.lon1 - region.lon0)) * w, ((region.lat1 - lat) / (region.lat1 - region.lat0)) * h];
  }

  function stroke(ctx, region, w, h, points, color, width, closed = true) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    polyline(ctx, points.map((p) => project(region, p, w, h)), closed);
  }

  // The world as the big boards draw it: dim green-teal coasts, the bloc ringed in red.
  function drawGlobe(ctx, region, w, h, width) {
    stroke(ctx, region, w, h, NORTH_AMERICA, INK.teal, width);
    for (const land of OTHER_LAND) stroke(ctx, region, w, h, land, INK.teal, width);
    stroke(ctx, region, w, h, BLOC, INK.red, width * 1.5);
  }

  function drawCities(ctx, region, w, h, f, size = 2) {
    for (const c of CITIES) {
      const [x, y] = project(region, c.at, w, h);
      if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue;
      const v = bandSlice(f.bands, c.band, 24);
      ctx.fillStyle = c.bloc ? INK.pink : v > 0.55 ? '#ffffff' : 'rgba(225,240,255,0.7)';
      const s = size * (v > 0.55 ? 1.5 : 1);
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }

  // The lower 48 in bright blue with their inner lines and sector numbers.
  function drawUsMap(ctx, region, w, h, numbers = true) {
    const width = Math.max(1.2, w * 0.0035);
    stroke(ctx, region, w, h, NORTH_AMERICA, 'rgba(63,140,255,0.45)', width);
    stroke(ctx, region, w, h, STATES, INK.blue, width * 1.2);
    ctx.globalAlpha = 0.75;
    for (const line of SECTORS.lines) stroke(ctx, region, w, h, line, INK.blue, width * 0.8, false);
    ctx.globalAlpha = 1;
    if (!numbers) return;
    for (const [lon, lat, n] of SECTORS.labels) {
      const [x, y] = project(region, [lon, lat], w, h);
      text(ctx, n, x, y, { size: Math.max(9, w * 0.028), font: FONTS.mono, color: INK.white, align: 'center' });
    }
  }

  function drawSquares(ctx, region, w, h, f, scale = 1) {
    const s = Math.max(3, w * 0.012) * scale;
    SQUARES.forEach((p, i) => {
      const v = bandSlice(f.bands, i, SQUARES.length);
      const [x, y] = project(region, p, w, h);
      const lit = v > 0.5;
      ctx.fillStyle = lit ? '#e8f3ff' : INK.square;
      ctx.fillRect(x - s, y - s * 0.8, s * 2, s * 1.6);
      if (i % 3 === 0 && !lit) {
        ctx.fillStyle = '#01030a';
        ctx.fillRect(x - s * 0.45, y - s * 0.35, s * 0.9, s * 0.7);
      }
    });
    ctx.strokeStyle = INK.square;
    ctx.lineWidth = 1.2;
    for (const p of TRIANGLES) {
      const [x, y] = project(region, p, w, h);
      polyline(ctx, [[x, y - s], [x + s, y + s * 0.8], [x - s, y + s * 0.8]], true);
    }
  }

  function drawShips(ctx, region, w, h, f) {
    const s = w * 0.022;
    SHIPS.forEach((p, i) => {
      const v = bandSlice(f.bands, 40 + i, 96);
      const [x, y] = project(region, p, w, h);
      ctx.fillStyle = v > 0.5 ? '#ff7a8c' : INK.red;
      ctx.beginPath();
      ctx.roundRect(x - s, y - s * 0.22, s * 2, s * 0.44, s * 0.2);
      ctx.fill();
      ctx.fillStyle = INK.white;
      ctx.fillRect(x - s * 1.45, y - 1, s * 0.3, 2);
    });
  }

  function glowDot(ctx, x, y, r, alpha = 1) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
    grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
    grad.addColorStop(0.4, `rgba(235,245,255,${alpha})`);
    grad.addColorStop(0.42, `rgba(160,210,255,${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- The top row ----

  function drawWorld(ctx, w, h, f) {
    const region = REGIONS.world;
    drawGlobe(ctx, region, w, h, Math.max(1, w * 0.0025));
    drawCities(ctx, region, w, h, f, Math.max(1.5, w * 0.005));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = Math.max(1, w * 0.0028);
    for (const t of tracks) {
      if (t.age <= 0) continue;
      const progress = Math.min(1, t.age / flight);
      const steps = 36;
      const reached = Math.max(1, Math.floor(steps * progress));
      const pts = [];
      for (let k = 0; k <= reached; k++) {
        const u = k / steps;
        const lon = t.from[0] + (t.to[0] - t.from[0]) * u;
        const lat = t.from[1] + (t.to[1] - t.from[1]) * u + t.bulge * Math.sin(Math.PI * u);
        pts.push(project(region, [lon, lat], w, h));
      }
      ctx.globalAlpha = t.age > flight ? Math.max(0, 1 - (t.age - flight) / (life - flight)) * 0.85 : 1;
      ctx.strokeStyle = t.ink;
      polyline(ctx, pts);
      const [hx, hy] = pts[pts.length - 1];
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(hx - 1.5, hy - 1.5, 3, 3);
    }
    ctx.restore();
  }

  function drawStates(ctx, w, h, f) {
    const region = REGIONS.states;
    drawUsMap(ctx, region, w, h);
    drawShips(ctx, region, w, h, f);
    drawSquares(ctx, region, w, h, f);
    for (const [lon, lat, name] of PLACES) {
      const [x, y] = project(region, [lon, lat], w, h);
      text(ctx, name, x + w * 0.015, y - w * 0.012, { size: Math.max(7, w * 0.019), font: FONTS.mono, weight: '700', color: INK.white });
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const travel = 0.55;
    for (const s of streaks) {
      const [tx, ty] = project(region, s.to, w, h);
      const sx = s.start[0] * w;
      const sy = s.start[1] * h;
      const u = Math.min(1, s.age / travel);
      const fade = s.age > travel ? Math.max(0, 1 - (s.age - travel) / 2.4) : 1;
      ctx.globalAlpha = fade * 0.9;
      ctx.strokeStyle = INK.cyan;
      ctx.lineWidth = Math.max(1.2, w * 0.004);
      polyline(ctx, [[sx, sy], [sx + (tx - sx) * u, sy + (ty - sy) * u]]);
      if (s.age > travel) glowDot(ctx, tx, ty, w * 0.02 * (1 + Math.max(0, 0.4 - (s.age - travel))), fade);
    }
    ctx.restore();
  }

  function drawSubs(ctx, w, h, f) {
    const region = REGIONS.subs;
    ctx.globalAlpha = 0.7;
    drawUsMap(ctx, region, w, h);
    drawSquares(ctx, region, w, h, f, 0.8);
    ctx.globalAlpha = 1;
    const ring = w * 0.026;
    const hits = new Set();
    SUBS.forEach((p, i) => {
      const [x, y] = project(region, p, w, h);
      const target = SUB_TARGETS[i % SUB_TARGETS.length];
      const [tx, ty] = project(region, target, w, h);
      const reach = subReach[i];
      if (reach > 0) {
        ctx.strokeStyle = INK.white;
        ctx.lineWidth = Math.max(1.5, w * 0.004);
        polyline(ctx, [[x, y], [x + (tx - x) * reach, y + (ty - y) * reach]]);
        if (reach >= 1) hits.add(i % SUB_TARGETS.length);
      }
      if (subPing[i] < 1) {
        ctx.strokeStyle = `rgba(255,255,255,${1 - subPing[i]})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, ring * (1 + subPing[i] * 2.5), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = INK.white;
      ctx.lineWidth = Math.max(1.5, w * 0.005);
      ctx.beginPath();
      ctx.arc(x, y, ring, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = INK.red;
      ctx.beginPath();
      ctx.arc(x, y, ring * 0.38, 0, Math.PI * 2);
      ctx.fill();
    });
    for (const k of hits) {
      const [tx, ty] = project(region, SUB_TARGETS[k], w, h);
      glowDot(ctx, tx, ty, w * 0.02);
    }
  }

  // ---- The lower row ----

  function drawUsa(ctx, w, h, f) {
    const region = REGIONS.usa;
    drawUsMap(ctx, region, w, h, false);
    drawCities(ctx, region, w, h, f, Math.max(2, w * 0.008));
  }

  function drawWest(ctx, w, h, f) {
    const region = REGIONS.west;
    drawUsMap(ctx, region, w, h);
    drawShips(ctx, region, w, h, f);
    drawSquares(ctx, region, w, h, f, 1.3);
  }

  function drawWorldDots(ctx, w, h, f) {
    const region = REGIONS.world;
    drawGlobe(ctx, region, w, h, Math.max(1, w * 0.003));
    drawCities(ctx, region, w, h, f, Math.max(1.5, w * 0.006));
  }

  function drawEurasia(ctx, w, h, f) {
    const region = REGIONS.eurasia;
    drawGlobe(ctx, region, w, h, Math.max(1, w * 0.004));
    drawCities(ctx, region, w, h, f, Math.max(2, w * 0.009));
  }

  function drawTactical(ctx, w, h, f) {
    const unit = Math.min(w, h);
    const P = ([u, v]) => [u * w, v * h];
    // Airspace boundaries in blue.
    ctx.strokeStyle = INK.blue;
    ctx.lineWidth = 1.4;
    for (const line of [
      [[0, 0.12], [0.12, 0.2], [0.18, 0.1], [0.3, 0.22], [0.27, 0.38], [0.4, 0.5], [0.36, 0.66], [0.5, 0.72], [0.48, 0.9], [0.6, 1]],
      [[0.3, 0.22], [0.55, 0.12], [0.7, 0.2], [0.85, 0], [0.78, 0.3], [1, 0.4]],
      [[0.4, 0.5], [0.62, 0.8], [0.8, 0.75], [0.9, 1]],
      [[0, 0.6], [0.2, 0.55], [0.36, 0.66]],
    ]) polyline(ctx, line.map(P));

    const centre = P([0.58, 0.48]);
    const reach = unit * 0.2 * (1 + 0.3 * bass + 0.35 * pulse);
    const shape = [1, 0.8, 1.1, 0.9, 0.75, 0.95];
    const zone = (scale) => shape.map((r, k) => {
      const a = 0.3 + (k / shape.length) * 2 * Math.PI;
      return [centre[0] + Math.cos(a) * r * reach * scale, centre[1] + Math.sin(a) * r * reach * scale];
    });
    ctx.strokeStyle = INK.red;
    ctx.lineWidth = 2;
    polyline(ctx, zone(1), true);
    polyline(ctx, zone(0.5), true);

    // Intercept vectors in white.
    ctx.strokeStyle = INK.white;
    ctx.lineWidth = 1.8;
    for (const [a, b] of AIRWAYS.slice(0, 3)) polyline(ctx, [P(a), P(b)]);
    const heading = -0.7 + 0.5 * Math.sin(time * 0.3);
    const dx = Math.cos(heading);
    const dy = Math.sin(heading);
    polyline(ctx, [centre, [centre[0] + dx * unit * 0.45, centre[1] + dy * unit * 0.45]]);

    [[0, 0.3], [1, 0.25], [2, 0.6], [0, 0.7], [1, 0.8]].forEach(([line, along], i) => {
      const [a, b] = AIRWAYS[line];
      const p = P([a[0] + (b[0] - a[0]) * along, a[1] + (b[1] - a[1]) * along]);
      const v = bandSlice(f.bands, i * 3, 15);
      text(ctx, `${['SB', 'DF', 'BR', 'KC', 'EF'][i]}${27 + i} ${String(Math.round(v * 9999)).padStart(4, '0')}`, p[0] + 5, p[1] - 4,
        { size: Math.max(7, unit * 0.06), font: FONTS.mono, weight: '700', color: v > 0.5 ? '#ffd0d6' : INK.red });
    });
    for (const b of blips) {
      const [a, c] = AIRWAYS[b.line];
      const p = P([a[0] + (c[0] - a[0]) * b.along, a[1] + (c[1] - a[1]) * b.along]);
      ctx.fillStyle = INK.white;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- Between and below the screens ----

  function drawStrip(ctx, x, y, w, h, f, pad, colW) {
    // Short lamp bars in red, white and blue, gathered in clusters under the big screens, with red readouts.
    const colours = ['#ff3346', '#f4f4f4', '#4d9dff', '#ff3346', '#f4f4f4'];
    const perScreen = 7;
    let n = 0;
    for (let s = 0; s < 3; s++) {
      const left = pad + s * (colW + pad);
      const cw = colW / perScreen;
      for (let c = 0; c < perScreen; c++, n++) {
        const v = bandSlice(f.bands, n, perScreen * 3);
        const cx = left + c * cw + cw * 0.18;
        const lw = cw * 0.64;
        if (c === 3) {
          const digits = String(Math.round(v * 999)).padStart(3, '0');
          const dh = h * 0.55;
          const dw = sevenSegmentWidth(digits, dh);
          sevenSegment(ctx, digits, cx + lw / 2 - dw / 2, y + h * 0.22, dh, v > 0.7 ? '#ffb04a' : '#ff3a3a', { dim: 0.12 });
          continue;
        }
        for (let r = 0; r < 3; r++) {
          const on = v > 0.12 + r * 0.22 || (pulse > 0.6 && r === 0);
          ctx.fillStyle = on ? colours[(c + r * 2) % colours.length] : '#1a1a1e';
          ctx.fillRect(cx + (r === 1 ? lw * 0.1 : 0), y + h * (0.05 + r * 0.33), lw * (r === 1 ? 0.8 : 1), h * 0.2);
        }
      }
    }
  }

  // The floor of the room in red light: rows of consoles with small monitors, operators in silhouette.
  function drawRoom(ctx, y, w, h, f) {
    if (h < 20) return;
    const haze = ctx.createLinearGradient(0, y, 0, y + h);
    haze.addColorStop(0, '#000000');
    haze.addColorStop(0.3, '#0c0102');
    haze.addColorStop(1, '#1c0305');
    ctx.fillStyle = haze;
    ctx.fillRect(0, y, w, h);

    const rows = [
      { top: 0.08, height: 0.22, count: Math.max(9, Math.round(w / 120)), shade: 0.55 },
      { top: 0.34, height: 0.28, count: Math.max(7, Math.round(w / 160)), shade: 0.75 },
      { top: 0.66, height: 0.34, count: Math.max(5, Math.round(w / 230)), shade: 1 },
    ];
    let n = 0;
    rows.forEach((row, r) => {
      const ry = y + h * row.top;
      const rh = h * row.height;
      const unit = w / row.count;
      const offset = r % 2 ? unit * 0.5 : 0;
      for (let k = -1; k <= row.count; k++, n++) {
        const ux = k * unit + offset - unit * 0.25;
        const uw = unit * 0.92;
        const v = bandSlice(f.bands, n % 32, 32);
        // Console body with a slanted desk.
        const red = Math.round(62 * row.shade);
        ctx.fillStyle = `rgb(${red},${Math.round(red * 0.16)},${Math.round(red * 0.2)})`;
        ctx.beginPath();
        ctx.moveTo(ux, ry + rh * 0.35);
        ctx.lineTo(ux + uw, ry + rh * 0.35);
        ctx.lineTo(ux + uw, ry + rh);
        ctx.lineTo(ux, ry + rh);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(${Math.round(170 * row.shade)},${Math.round(36 * row.shade)},${Math.round(46 * row.shade)},0.85)`;
        ctx.fillRect(ux, ry + rh * 0.35, uw, Math.max(1.5, rh * 0.05));
        // Monitors on the back of the desk.
        const mw = uw * 0.26;
        const mh = rh * 0.32;
        for (let m = 0; m < 2; m++) {
          const mx = ux + uw * (0.18 + m * 0.4);
          const my = ry + rh * 0.02;
          ctx.fillStyle = `rgb(${Math.round(60 * row.shade)},${Math.round(10 * row.shade)},${Math.round(14 * row.shade)})`;
          ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
          const glow = 0.12 + 0.6 * (m ? v : bandSlice(f.bands, (n * 7) % 32, 32));
          ctx.fillStyle = (n + m) % 3 === 0 ? `rgba(120,230,170,${glow * row.shade})` : `rgba(200,215,255,${glow * row.shade})`;
          ctx.fillRect(mx, my, mw, mh);
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          for (let l = 1; l < 4; l++) ctx.fillRect(mx + mw * 0.12, my + (mh * l) / 4.2, mw * (0.4 + 0.4 * hash(n * 5 + l + m)), Math.max(1, mh * 0.06));
        }
        // Indicator lamps along the desk.
        for (let l = 0; l < 4; l++) {
          ctx.fillStyle = v > 0.2 + l * 0.18 ? (l % 2 ? '#ffd9a0' : '#ff3346') : '#3a0a0e';
          ctx.fillRect(ux + uw * (0.12 + l * 0.2), ry + rh * 0.5, uw * 0.08, Math.max(1.5, rh * 0.05));
        }
        // An operator in silhouette in front of some desks.
        if (hash(n * 13 + 3) < 0.55) {
          const px = ux + uw * (0.3 + 0.4 * hash(n * 17));
          const sway = Math.sin(time * 0.6 + n) * rh * 0.02;
          const head = rh * 0.16;
          ctx.fillStyle = '#080102';
          ctx.beginPath();
          ctx.ellipse(px + sway, ry + rh * 0.62, head * 0.8, head, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(px + sway * 0.5, ry + rh * 1.05, head * 2.2, head * 1.4, 0, Math.PI, 0);
          ctx.fill();
        }
      }
    });
    // A faint red glow thrown up from the floor.
    const glow = ctx.createLinearGradient(0, y + h, 0, y);
    glow.addColorStop(0, `rgba(255,30,50,${0.05 + 0.05 * bass})`);
    glow.addColorStop(1, 'rgba(255,40,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, y, w, h);
  }
}
