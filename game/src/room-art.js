// The Clockmaker's Study — every pixel of the room is drawn here with Canvas 2D vector art.

import { GEO, FONT, hexA, clamp, lerp, easeInOut } from './config.js'; import { RNG } from './random.js';

const TAU = Math.PI * 2; const BOOK_COLORS = ['#7a2b2b', '#2e4a6b', '#355c3e', '#8b6a2a', '#553468', '#2b6469', '#6a3a22', '#a58a5c', '#3e4a58', '#7b3a4a', '#495e2f', '#8a4a2a'];
const BOOK_ACCENTS = ['#e0b45c', '#eadfc6', '#c98f4a', '#d7c9a8', '#b87333', '#9fb7c9']; const BOOK_LABELS = ['XI', '47', 'IV', '7', '1', 'IX', '2', 'V', '9', '3', 'VI', '4', 'X', 'II', '1847', 'XII'];

export function createSceneData(seed = 1) {
  const rng = new RNG((seed * 2654435761 + 17) >>> 0); const stars = []; for (let i = 0; i < 64; i++) {
    stars.push({
      x: 384 + rng.next() * 140, y: 34 + rng.next() * 160,
      r: rng.range(0.5, 1.7), phase: rng.next() * TAU, speed: rng.range(0.5, 2.2),
      warm: rng.chance(0.22),
    });
  }
  const books = []; let li = 0; for (let shelf = 0; shelf < 4; shelf++) {
    let x = 30 + rng.range(0, 2); while (x < 166) {
      const labeled = li < BOOK_LABELS.length && rng.chance(0.44); const w = labeled ? rng.range(11, 15.5) : rng.range(7, 13); if (x + w > 176.5) break; const h = rng.range(27, 39); books.push({
        shelf, x, w, h, color: rng.pick(BOOK_COLORS), accent: rng.pick(BOOK_ACCENTS),
        label: labeled ? BOOK_LABELS[li++] : null, band: rng.chance(0.7), lean: 0,
        gapAfter: rng.chance(0.14) ? rng.range(2, 5) : 0.5,
      }); x += w + (labeled ? 0.7 : rng.chance(0.14) ? rng.range(2, 5) : 0.6);
    }
    // One leaning book at the end of alternating shelves.
    if (shelf % 2 === 1 && x < 160) {
      const w = rng.range(8, 11), h = rng.range(26, 34);
      books.push({ shelf, x: Math.min(x + 4, 165), w, h, color: rng.pick(BOOK_COLORS), accent: rng.pick(BOOK_ACCENTS), label: null, band: true, lean: 0.26, gapAfter: 0 });
    }
  }
  return { seed, stars, books };
}

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); ctx.beginPath(); ctx.moveTo(x + q, y); ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q); ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q); ctx.closePath();
}

function lg(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) g.addColorStop(o, c); return g;
}

function rg(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1); for (const [o, c] of stops) g.addColorStop(o, c); return g;
}

function glow(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(color, alpha)); g.addColorStop(0.45, hexA(color, alpha * 0.4));
  g.addColorStop(1, hexA(color, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}

function starPath(ctx, x, y, rOuter, rInner, points = 5, rot = -Math.PI / 2) {
  ctx.beginPath(); for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner; const a = rot + (i * Math.PI) / points; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function wood(ctx, x, y, w, h, horizontal = false) {
  return horizontal
    ? lg(ctx, x, y, x, y + h, [[0, '#8a4f2b'], [0.18, '#6a381e'], [0.6, '#4b2615'], [1, '#2a140c']])
    : lg(ctx, x, y, x + w, y, [[0, '#7a4324'], [0.25, '#5a2e19'], [0.7, '#402013'], [1, '#22100a']]);
}

// ---------- Wall, wainscot and floor ----------
function drawWall(ctx, t) {
  ctx.fillStyle = lg(ctx, 0, 0, 0, 505, [[0, '#0a1322'], [0.35, '#12233a'], [0.72, '#1a2a38'], [1, '#1c2229']]); ctx.fillRect(0, 0, 1280, 505);

  // Wallpaper stripes and damask motifs.
  ctx.save();
  for (let x = 0; x < 1280; x += 46) {
    ctx.fillStyle = (x / 46) % 2 === 0 ? 'rgba(120,170,210,0.045)' : 'rgba(0,0,0,0.07)'; ctx.fillRect(x, 24, 23, 396); ctx.fillStyle = 'rgba(210,180,120,0.05)'; ctx.fillRect(x + 22, 24, 1, 396);
  }
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 29; col++) {
      const x = 12 + col * 46 + (row % 2 ? 23 : 0); const y = 52 + row * 38; if (y > 404) continue; ctx.save(); ctx.translate(x, y); ctx.strokeStyle = 'rgba(150,190,215,0.075)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.quadraticCurveTo(7, -2, 0, 8); ctx.quadraticCurveTo(-7, -2, 0, -7); ctx.moveTo(0, -7); ctx.quadraticCurveTo(-4, 0, 0, 4); ctx.quadraticCurveTo(4, 0, 0, -7);
      ctx.stroke(); ctx.restore();
    }
  }
  ctx.restore();

  // Faint radial moonlight wash on the wallpaper.
  ctx.fillStyle = rg(ctx, 454, 150, 40, 430, [[0, 'rgba(90,145,220,0.17)'], [0.5, 'rgba(60,100,170,0.06)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(0, 24, 1280, 400);

  // Crown moulding.
  ctx.fillStyle = lg(ctx, 0, 0, 0, 24, [[0, '#1a120e'], [0.5, '#3a2a20'], [0.8, '#5a4634'], [1, '#120c0a']]); ctx.fillRect(0, 0, 1280, 24); ctx.fillStyle = 'rgba(232,184,90,0.28)';
  ctx.fillRect(0, 19, 1280, 1.5); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 24, 1280, 8);

  // Dado rail.
  ctx.fillStyle = lg(ctx, 0, 412, 0, 424, [[0, '#6b4227'], [0.4, '#3c2214'], [1, '#1c0f09']]); ctx.fillRect(0, 412, 1280, 12); ctx.fillStyle = 'rgba(255,210,140,0.16)'; ctx.fillRect(0, 413, 1280, 1.5);

  // Wainscot panels.
  ctx.fillStyle = lg(ctx, 0, 424, 0, 505, [[0, '#23150f'], [0.5, '#2e1b12'], [1, '#170d09']]); ctx.fillRect(0, 424, 1280, 81); for (let x = 8; x < 1280; x += 122) {
    const w = 106; ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x, 432, w, 58); ctx.fillStyle = lg(ctx, x, 432, x, 490, [[0, '#3c2417'], [1, '#24140d']]); ctx.fillRect(x + 4, 435, w - 8, 52);
    ctx.strokeStyle = 'rgba(255,205,140,0.13)'; ctx.lineWidth = 1; ctx.strokeRect(x + 4.5, 435.5, w - 9, 51); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.strokeRect(x + 9.5, 440.5, w - 19, 41);
  }
  ctx.fillStyle = lg(ctx, 0, 494, 0, 505, [[0, '#3d281b'], [0.4, '#22140d'], [1, '#0d0806']]); ctx.fillRect(0, 494, 1280, 11); ctx.fillStyle = 'rgba(232,184,90,0.2)'; ctx.fillRect(0, 496, 1280, 1);
}

function drawFloor(ctx) {
  ctx.fillStyle = lg(ctx, 0, 505, 0, 624, [[0, '#2b180f'], [0.35, '#3d2214'], [1, '#1c0f09']]); ctx.fillRect(0, 505, 1280, 120);
  // Planks fan toward a vanishing point above the room.
  const vx = 640, vy = 330; ctx.save(); ctx.beginPath(); ctx.rect(0, 505, 1280, 120); ctx.clip();
  const plankCols = ['rgba(255,200,130,0.05)', 'rgba(0,0,0,0.16)', 'rgba(255,190,120,0.03)', 'rgba(0,0,0,0.08)']; for (let i = -9; i <= 9; i++) {
    const bx0 = 640 + (i - 0.5) * 150, bx1 = 640 + (i + 0.5) * 150; const tx0 = vx + (bx0 - vx) * 0.2, tx1 = vx + (bx1 - vx) * 0.2; ctx.fillStyle = plankCols[(i + 20) % plankCols.length];
    ctx.beginPath(); ctx.moveTo(tx0, 505); ctx.lineTo(tx1, 505); ctx.lineTo(bx1, 630); ctx.lineTo(bx0, 630); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.42)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(tx0, 505); ctx.lineTo(bx0, 630); ctx.stroke(); ctx.strokeStyle = 'rgba(255,200,140,0.07)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tx0 + 2, 505); ctx.lineTo(bx0 + 2.5, 630); ctx.stroke();
  }
  for (const y of [527, 557, 594]) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1280, y); ctx.stroke(); ctx.strokeStyle = 'rgba(255,205,140,0.06)';
    ctx.beginPath(); ctx.moveTo(0, y + 1.5); ctx.lineTo(1280, y + 1.5); ctx.stroke();
  }
  ctx.restore();
  // Skirting shadow line.
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 505, 1280, 5);
}

// ---------- Arched moonlit window ----------
function windowArchPath(ctx, cx, top, w, bottom, inset = 0) {
  const r = w / 2 - inset; const arcCy = top + w / 2; ctx.beginPath(); ctx.moveTo(cx - r, bottom); ctx.lineTo(cx - r, arcCy); ctx.arc(cx, arcCy, r, Math.PI, 0, false); ctx.lineTo(cx + r, bottom);
  ctx.closePath();
}

function drawWindow(ctx, scene, t) {
  const { cx, top, w, bottom } = GEO.window; const x = cx - w / 2; const reduced = scene.reducedMotion;
  // Frame shadow and outer woodwork.
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; windowArchPath(ctx, cx + 4, top + 5, w + 22, bottom + 6, -11); ctx.fill();
  ctx.fillStyle = lg(ctx, x - 14, 0, x + w + 14, 0, [[0, '#2b1a12'], [0.25, '#5a3a25'], [0.5, '#3a2417'], [0.8, '#5a3a25'], [1, '#22130d']]); windowArchPath(ctx, cx, top, w + 22, bottom, -11); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.35)'; ctx.lineWidth = 1.5; windowArchPath(ctx, cx, top + 1.5, w + 16, bottom - 1, -8); ctx.stroke();

  // Sky inside the glass.
  ctx.save();
  windowArchPath(ctx, cx, top + 12, w, bottom - 4, 0); ctx.clip(); ctx.fillStyle = lg(ctx, 0, top, 0, bottom, [[0, '#050d24'], [0.4, '#0d2450'], [0.75, '#1c4275'], [1, '#3a5d86']]);
  ctx.fillRect(x, top, w, bottom - top);

  // Moon halo and moon.
  const mx = cx + 30, my = top + 78; ctx.fillStyle = rg(ctx, mx, my, 8, 92, [[0, 'rgba(200,225,255,0.5)'], [0.35, 'rgba(140,185,255,0.18)'], [1, 'rgba(80,120,220,0)']]);
  ctx.fillRect(x, top, w, bottom - top); ctx.fillStyle = rg(ctx, mx - 7, my - 8, 2, 30, [[0, '#fffdf0'], [0.55, '#e6e9e8'], [1, '#b9c6de']]); ctx.beginPath(); ctx.arc(mx, my, 21, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(120,140,170,0.25)'; ctx.beginPath(); ctx.arc(mx - 7, my + 4, 5, 0, TAU); ctx.arc(mx + 8, my - 6, 3.5, 0, TAU); ctx.arc(mx + 4, my + 9, 2.5, 0, TAU); ctx.fill();

  // Seeded twinkling stars.
  for (const s of scene.stars) {
    if (Math.hypot(s.x - mx, s.y - my) < 26) continue; const tw = 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
    ctx.fillStyle = s.warm ? `rgba(255,232,190,${0.35 + 0.6 * tw})` : `rgba(215,235,255,${0.3 + 0.65 * tw})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.8 + 0.25 * tw), 0, TAU); ctx.fill();
    if (s.r > 1.25) {
      ctx.strokeStyle = `rgba(220,238,255,${0.18 + 0.25 * tw})`; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(s.x - 4, s.y); ctx.lineTo(s.x + 4, s.y); ctx.moveTo(s.x, s.y - 4); ctx.lineTo(s.x, s.y + 4); ctx.stroke();
    }
  }
  // A thin cloud drifting past the moon.
  const cloudX = ((t * (reduced ? 1.5 : 6) + 20) % 230) + 340; ctx.fillStyle = 'rgba(160,190,235,0.10)';
  ctx.beginPath(); ctx.ellipse(cloudX, top + 92, 42, 8, 0, 0, TAU); ctx.ellipse(cloudX + 25, top + 88, 28, 7, 0, 0, TAU); ctx.fill();

  // Rooftops skyline in three depths.
  const roof = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0][0], bottom); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.lineTo(pts[pts.length - 1][0], bottom); ctx.closePath(); ctx.fill(); };
  roof([[370, 258], [370, 222], [388, 222], [388, 208], [400, 196], [412, 208], [412, 224], [432, 224], [432, 206], [446, 190], [460, 206], [460, 226], [478, 226], [478, 212], [498, 212], [498, 204], [510, 192], [524, 204], [524, 226], [538, 226], [538, 258]], '#122749');
  roof([[370, 258], [370, 236], [402, 236], [402, 220], [420, 220], [420, 238], [450, 238], [450, 216], [468, 200], [486, 216], [486, 234], [500, 234], [500, 224], [518, 224], [518, 240], [538, 240], [538, 258]], '#0b1830');
  // Spire and chimneys.
  ctx.fillStyle = '#0b1830'; ctx.beginPath(); ctx.moveTo(432, 238); ctx.lineTo(432, 184); ctx.lineTo(436, 160); ctx.lineTo(440, 184); ctx.lineTo(440, 238); ctx.fill();
  ctx.fillRect(486, 190, 7, 30); ctx.fillStyle = '#152b50'; ctx.fillRect(484, 188, 11, 3);
  // Warm lit windows.
  const wins = [[394, 232, 4, 5], [422, 240, 4, 5], [470, 238, 4, 5], [508, 234, 4, 5], [406, 218, 3, 4], [446, 204, 3, 4]]; for (let i = 0; i < wins.length; i++) {
    const [wx, wy, ww, wh] = wins[i]; const fl = 0.72 + 0.28 * Math.sin(t * 1.7 + i * 2.1); ctx.fillStyle = `rgba(255,188,96,${0.55 * fl})`; ctx.fillRect(wx, wy, ww, wh);
  }
  // Glass reflection streaks.
  ctx.fillStyle = 'rgba(180,215,255,0.05)'; ctx.beginPath(); ctx.moveTo(x + 18, top); ctx.lineTo(x + 46, top); ctx.lineTo(x + 76, bottom); ctx.lineTo(x + 48, bottom); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 58, top); ctx.lineTo(x + 66, top); ctx.lineTo(x + 94, bottom); ctx.lineTo(x + 86, bottom); ctx.closePath(); ctx.fill();

  // Mullions.
  ctx.strokeStyle = '#160e0a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx, top + 12); ctx.lineTo(cx, bottom - 4); ctx.stroke(); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, top + 112); ctx.lineTo(x + w, top + 112); ctx.moveTo(x, top + 186); ctx.lineTo(x + w, top + 186); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,184,90,0.32)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx - 2.5, top + 12); ctx.lineTo(cx - 2.5, bottom - 4); ctx.moveTo(x, top + 110); ctx.lineTo(x + w, top + 110); ctx.stroke();
  // Inner arch bar.
  ctx.strokeStyle = '#160e0a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, top + 12 + w / 2, w / 2 - 26, Math.PI, 0); ctx.stroke(); ctx.restore();

  // Window sill.
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x - 22, bottom + 6, w + 44, 6); ctx.fillStyle = lg(ctx, 0, bottom - 4, 0, bottom + 8, [[0, '#8a5a35'], [0.45, '#5a3620'], [1, '#2a170e']]);
  rr(ctx, x - 20, bottom - 4, w + 40, 12, 3); ctx.fill(); ctx.fillStyle = 'rgba(255,215,150,0.22)'; ctx.fillRect(x - 16, bottom - 3, w + 32, 1.5);
}

function drawCurtains(ctx, t) {
  const { cx, top, w, bottom } = GEO.window; const sway = Math.sin(t * 0.7) * 1.6;
  // Rod.
  ctx.strokeStyle = '#8a6428'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - 104, top + 12); ctx.lineTo(cx + 104, top + 12); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,225,150,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - 100, top + 10.5); ctx.lineTo(cx + 100, top + 10.5); ctx.stroke(); for (const fx of [cx - 108, cx + 108]) {
    ctx.fillStyle = rg(ctx, fx - 2, top + 10, 1, 8, [[0, '#ffe6a8'], [0.6, '#c9943c'], [1, '#6b4618']]); ctx.beginPath(); ctx.arc(fx, top + 12, 6, 0, TAU); ctx.fill();
  }
  const drape = (side) => {
    const dir = side === 'L' ? 1 : -1; const ox = side === 'L' ? cx - 100 : cx + 100; const inner = ox + dir * 46; const tieX = ox + dir * 20 + sway * 0.6, tieY = top + 170; ctx.save(); ctx.beginPath();
    ctx.moveTo(ox, top + 10); ctx.lineTo(inner, top + 10); ctx.bezierCurveTo(inner + dir * 4, top + 70, inner - dir * 4, top + 120, tieX + dir * 8, tieY);
    ctx.bezierCurveTo(tieX - dir * 2, tieY + 34, inner - dir * 12, bottom + 4, inner - dir * 22 + sway, bottom + 26); ctx.lineTo(ox - dir * 4, bottom + 26); ctx.closePath();
    const g = ctx.createLinearGradient(ox, 0, inner, 0);
    g.addColorStop(0, '#2a0912'); g.addColorStop(0.28, '#6b1c31'); g.addColorStop(0.55, '#8f2a42'); g.addColorStop(0.8, '#551426'); g.addColorStop(1, '#260810'); ctx.fillStyle = g; ctx.fill(); ctx.clip();
    // Velvet folds.
    for (let i = 0; i < 5; i++) {
      const fx = ox + dir * (6 + i * 9); ctx.strokeStyle = i % 2 ? 'rgba(0,0,0,0.3)' : 'rgba(255,160,170,0.13)'; ctx.lineWidth = i % 2 ? 3 : 2; ctx.beginPath(); ctx.moveTo(fx, top + 12);
      ctx.bezierCurveTo(fx + dir * 6, top + 80, tieX + dir * (i * 2 - 6), tieY - 16, tieX + dir * (i * 3 - 6), tieY);
      ctx.bezierCurveTo(tieX + dir * (i * 2 - 10), tieY + 40, inner - dir * (26 - i * 3), bottom, inner - dir * (26 - i * 3) + sway, bottom + 26); ctx.stroke();
    }
    // Tie-back rope.
    ctx.strokeStyle = '#d9a84a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(ox - dir * 4, tieY - 4); ctx.quadraticCurveTo(tieX + dir * 6, tieY + 12, tieX + dir * 15, tieY + 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,235,170,0.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(ox - dir * 4, tieY - 6); ctx.quadraticCurveTo(tieX + dir * 6, tieY + 10, tieX + dir * 15, tieY); ctx.stroke();
    ctx.fillStyle = '#e8b85a'; ctx.beginPath(); ctx.arc(tieX + dir * 15, tieY + 3, 4, 0, TAU); ctx.fill(); ctx.restore();
  }; drape('L'); drape('R');
}

// ---------- Rug ----------
function drawRug(ctx) {
  const { cx, topY, bottomY, topW, bottomW } = GEO.rug; const path = () => {
    ctx.beginPath(); ctx.moveTo(cx - topW / 2, topY); ctx.quadraticCurveTo(cx, topY - 14, cx + topW / 2, topY); ctx.lineTo(cx + bottomW / 2, bottomY + 14); ctx.lineTo(cx - bottomW / 2, bottomY + 14);
    ctx.closePath();
  }; ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, 600, bottomW / 2 - 10, 30, 0, 0, TAU); ctx.fill(); path();
  ctx.fillStyle = lg(ctx, 0, topY, 0, bottomY, [[0, '#6b1a24'], [0.5, '#541420'], [1, '#360c16']]); ctx.fill(); ctx.save(); path(); ctx.clip();
  // Inner field.
  ctx.fillStyle = '#2a1b3d'; ctx.beginPath(); ctx.ellipse(cx, 600, 270, 40, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#4a1a2c'; ctx.beginPath(); ctx.ellipse(cx, 600, 250, 34, 0, 0, TAU); ctx.fill();
  // Repeating border motifs.
  ctx.strokeStyle = 'rgba(232,184,90,0.75)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx - topW / 2 + 16, topY + 8); ctx.quadraticCurveTo(cx, topY - 4, cx + topW / 2 - 16, topY + 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - bottomW / 2 + 20, bottomY + 4); ctx.lineTo(cx + bottomW / 2 - 20, bottomY + 4); ctx.stroke(); for (let i = -7; i <= 7; i++) {
    const x = cx + i * 50; ctx.save(); ctx.translate(x, topY + 19); ctx.rotate(Math.PI / 4); ctx.fillStyle = i % 2 ? 'rgba(232,184,90,0.65)' : 'rgba(95,224,194,0.45)';
    ctx.fillRect(-4, -4, 8, 8); ctx.restore();
  }
  // Central medallion.
  ctx.strokeStyle = 'rgba(232,184,90,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, 601, 150, 23, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(18,28,48,0.9)';
  ctx.beginPath(); ctx.ellipse(cx, 601, 132, 19, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(232,184,90,0.85)';
  starPath(ctx, cx, 600, 15, 6, 8, 0); ctx.save(); ctx.translate(cx, 600); ctx.scale(1, 0.32); ctx.translate(-cx, -600); starPath(ctx, cx, 600, 42, 17, 8, Math.PI / 8); ctx.fill(); ctx.restore();
  ctx.fillStyle = 'rgba(232,184,90,0.8)'; for (let i = -3; i <= 3; i++) {
    const x = cx + i * 70; ctx.save(); ctx.translate(x, 566 + Math.abs(i) * 3); ctx.rotate(Math.PI / 4); ctx.fillRect(-3, -3, 6, 6); ctx.restore();
  }
  ctx.restore();
  // Fringe.
  ctx.strokeStyle = 'rgba(232,214,170,0.55)'; ctx.lineWidth = 1.2; for (let i = 0; i < 44; i++) {
    const x = cx - topW / 2 + 12 + i * ((topW - 24) / 43); ctx.beginPath(); ctx.moveTo(x, topY - 1); ctx.lineTo(x - 3, topY - 9); ctx.stroke();
  }
  ctx.restore();
}

// ---------- Bookshelf ----------
function drawBookshelf(ctx, scene) {
  const { x, y, w, h } = GEO.bookshelf; ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, x + 4, y + 5, w, h, 3); ctx.fill();
  // Carcass.
  rr(ctx, x, y, w, h, 2); ctx.fillStyle = lg(ctx, x, 0, x + w, 0, [[0, '#2a150d'], [0.15, '#54301c'], [0.5, '#3b2013'], [0.85, '#52301c'], [1, '#24110b']]); ctx.fill();
  // Cornice.
  ctx.fillStyle = lg(ctx, 0, y - 5, 0, y + 9, [[0, '#7a4a2a'], [0.5, '#4a2918'], [1, '#24120b']]); rr(ctx, x - 5, y - 5, w + 10, 14, 3); ctx.fill();
  ctx.fillStyle = 'rgba(232,184,90,0.32)'; ctx.fillRect(x - 2, y - 4, w + 4, 1.4);
  // Back panel and compartments.
  const compTop = y + 12, compH = 42, gap = 5; ctx.fillStyle = '#130a07'; ctx.fillRect(x + 9, compTop, w - 18, 4 * compH + 3 * gap); for (let s = 0; s < 4; s++) {
    const sy = compTop + s * (compH + gap);
    // Back gradient.
    ctx.fillStyle = lg(ctx, 0, sy, 0, sy + compH, [[0, '#0d0705'], [0.55, '#1d110b'], [1, '#120a07']]); ctx.fillRect(x + 10, sy, w - 20, compH); ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x + 10, sy, w - 20, 4);
    // Books.
    for (const b of scene.books) {
      if (b.shelf !== s) continue; const by = sy + compH - 1; ctx.save(); ctx.translate(b.x + b.w / 2, by); if (b.lean) ctx.rotate(b.lean); const bx = -b.w / 2, byy = -b.h;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(bx + 2, byy + 1, b.w, b.h);
      ctx.fillStyle = lg(ctx, bx, 0, bx + b.w, 0, [[0, hexA(b.color, 1)], [0.35, '#ffffff22'], [0.55, b.color], [1, '#00000055']]); ctx.fillRect(bx, byy, b.w, b.h);
      // Spine bands and title block.
      ctx.fillStyle = b.accent; if (b.band) { ctx.globalAlpha = 0.85; ctx.fillRect(bx + 1, byy + 3, b.w - 2, 1.6); ctx.fillRect(bx + 1, byy + b.h - 6, b.w - 2, 1.6); ctx.globalAlpha = 1; }
      ctx.fillStyle = hexA(b.accent, 0.55); ctx.fillRect(bx + 2.2, byy + 8, b.w - 4.4, 5); ctx.fillRect(bx + 2.2, byy + 17, b.w - 4.4, 1.2); if (b.h > 32) ctx.fillRect(bx + 2.2, byy + 20, b.w - 4.4, 1.2);
      if (b.label) {
        // Cream number tag — books XI, 47, IV... hide their own kind of code.
        ctx.fillStyle = '#f1e4c4'; ctx.fillRect(bx + 1, byy + 11, b.w - 2, 8.5); ctx.fillStyle = '#2a1a10'; ctx.font = `bold ${b.label.length > 2 ? 4.6 : 6.2}px ${FONT.sans}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.label, 0, byy + 15.8);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.7; ctx.strokeRect(bx + 0.4, byy + 0.4, b.w - 0.8, b.h - 0.8); ctx.restore();
    }
    // Shelf board with lip highlight.
    ctx.fillStyle = lg(ctx, 0, sy + compH, 0, sy + compH + gap, [[0, '#7a4a2a'], [0.4, '#46271a'], [1, '#1c0e09']]); ctx.fillRect(x + 8, sy + compH, w - 16, gap); ctx.fillStyle = 'rgba(255,215,150,0.22)';
    ctx.fillRect(x + 9, sy + compH + 0.5, w - 18, 1);
  }
  // Side pilasters with fluting.
  for (const px of [x + 1, x + w - 9]) {
    ctx.fillStyle = lg(ctx, px, 0, px + 8, 0, [[0, '#6a3d22'], [0.5, '#3e2114'], [1, '#1d0f09']]); ctx.fillRect(px, y + 8, 8, h - 20); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px + 4, y + 14); ctx.lineTo(px + 4, y + h - 18); ctx.stroke();
  }
  // Base plinth.
  ctx.fillStyle = lg(ctx, 0, y + h - 22, 0, y + h, [[0, '#3a2014'], [0.35, '#5a341f'], [1, '#1e0f09']]); rr(ctx, x - 4, y + h - 22, w + 8, 22, 2); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.4)'; ctx.lineWidth = 1; rr(ctx, x + 22, y + h - 18, w - 44, 11, 2); ctx.stroke();
  ctx.fillStyle = 'rgba(232,184,90,0.7)'; ctx.font = `600 6.5px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('E. VOSS · LIBRARY', x + w / 2, y + h - 12.3);
}

// ---------- Globe ----------
function drawGlobe(ctx, t, reduced) {
  const { cx, cy, r } = GEO.globe; ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(cx, 576, 40, 9, 0, 0, TAU); ctx.fill();
  // Tripod stand.
  ctx.lineCap = 'round'; const legs = [[cx, 520, cx - 32, 574], [cx, 520, cx + 32, 574], [cx, 520, cx, 580]]; for (const [x0, y0, x1, y1] of legs) {
    ctx.strokeStyle = '#24120b'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = '#6b3d22'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(x0 - 1, y0); ctx.lineTo(x1 - 1, y1); ctx.stroke();
    ctx.fillStyle = '#b8863c'; ctx.beginPath(); ctx.arc(x1, y1, 4, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = lg(ctx, cx - 6, 0, cx + 6, 0, [[0, '#8a5a30'], [0.5, '#4a2716'], [1, '#22100a']]); rr(ctx, cx - 5, 486, 10, 42, 3); ctx.fill();
  ctx.fillStyle = '#b8863c'; ctx.beginPath(); ctx.ellipse(cx, 514, 10, 3.2, 0, 0, TAU); ctx.fill();
  // Horizon ring.
  ctx.strokeStyle = '#b98336'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.ellipse(cx, cy + 2, r + 11, 9, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = 'rgba(255,230,160,0.5)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(cx, cy + 1, r + 11, 8, 0, 3.4, 6.0); ctx.stroke();

  // Sphere.
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip(); ctx.fillStyle = rg(ctx, cx - 14, cy - 16, 4, r * 1.6, [[0, '#3b93b0'], [0.4, '#1d6185'], [0.8, '#0d3554'], [1, '#061b2f']]);
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  // Continents (slowly rotating blobs).
  const shift = ((t * (reduced ? 2 : 9)) % 120) - 40; ctx.fillStyle = 'rgba(196,164,98,0.85)'; const blobs = [
    [-30 + shift * 0.7, -14, 15, 11, 0.4], [-18 + shift * 0.7, 6, 9, 13, -0.2], [12 + shift * 0.7, -18, 13, 9, 0.2],
    [20 + shift * 0.7, 4, 10, 14, 0.5], [38 + shift * 0.7, -6, 8, 8, 0], [-46 + shift * 0.7, 12, 7, 8, 0.2],
  ]; for (const [bx, by, bw, bh, rot] of blobs) {
    ctx.beginPath(); ctx.ellipse(cx + bx, cy + by, bw, bh, rot, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(84,128,74,0.55)'; ctx.beginPath(); ctx.ellipse(cx - 22 + shift * 0.7, cy - 6, 8, 6, 0.3, 0, TAU); ctx.ellipse(cx + 14 + shift * 0.7, cy + 10, 6, 5, 0, 0, TAU); ctx.fill();
  // Graticule.
  ctx.strokeStyle = 'rgba(255,240,200,0.22)'; ctx.lineWidth = 0.8; for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.ellipse(cx, cy + i * 13, Math.sqrt(Math.max(1, r * r - (i * 13) ** 2)), 3.5, 0, 0, TAU); ctx.stroke();
  }
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.ellipse(cx + i * 13, cy, Math.max(2, 12 - Math.abs(i) * 2), r, 0, 0, TAU); ctx.stroke();
  }
  // Specular highlight and shadow.
  ctx.fillStyle = rg(ctx, cx - 15, cy - 16, 2, 28, [[0, 'rgba(230,250,255,0.42)'], [1, 'rgba(255,255,255,0)']]); ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = rg(ctx, cx + 16, cy + 18, 6, 38, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,5,15,0.55)']]); ctx.fillRect(cx - r, cy - r, r * 2, r * 2); ctx.restore();
  // Brass meridian arc.
  ctx.strokeStyle = lg(ctx, cx - r, cy - r, cx + r, cy + r, [[0, '#ffe29a'], [0.35, '#c6913e'], [0.7, '#7a4d1d'], [1, '#d8a652']]); ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.arc(cx, cy, r + 4, Math.PI * 0.66, Math.PI * 2.18); ctx.stroke(); ctx.strokeStyle = 'rgba(255,240,190,0.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r + 6, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
  // Pivot finials.
  ctx.fillStyle = '#e8b85a'; ctx.beginPath(); ctx.arc(cx, cy - r - 5, 3.2, 0, TAU); ctx.arc(cx, cy + r + 5, 3.2, 0, TAU); ctx.fill();
}

// ---------- Desk, drawer and everything on it ----------
function drawDesk(ctx, state, env) {
  const { t, reduced, lampOn } = env; const d = GEO.desk; const e = env.drawerOpen; const fl = reduced ? 1 : 0.86 + 0.1 * Math.sin(t * 9.3) + 0.05 * Math.sin(t * 17.1 + 1.3);

  // Wall/floor shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, 360, 404, 304, 190, 8); ctx.fill(); ctx.beginPath(); ctx.ellipse(504, 592, 176, 12, 0, 0, TAU); ctx.fill();

  // Legs.
  for (const lx of [358, 634]) {
    ctx.fillStyle = lg(ctx, lx, 0, lx + 20, 0, [[0, '#6b3c22'], [0.5, '#442416'], [1, '#1e0f09']]); ctx.beginPath();
    ctx.moveTo(lx, 546); ctx.lineTo(lx + 20, 546); ctx.lineTo(lx + 16, 568); ctx.lineTo(lx + 21, 586); ctx.lineTo(lx + 17, 594);
    ctx.lineTo(lx + 3, 594); ctx.lineTo(lx - 1, 586); ctx.lineTo(lx + 4, 568); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(232,184,90,0.45)'; ctx.fillRect(lx + 2, 560, 16, 2);
  }
  // Back board under the kneehole.
  ctx.fillStyle = lg(ctx, 0, 420, 0, 552, [[0, '#1c0f0a'], [1, '#2c1810']]); ctx.fillRect(500, 470, 152, 82);

  // Desk body.
  ctx.fillStyle = wood(ctx, 352, 400, 304, 150, true); rr(ctx, 352, 400, 304, 150, 3); ctx.fill();
  // Grain.
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 1; for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(360, 476 + i * 11); ctx.bezierCurveTo(430, 472 + i * 11, 520, 482 + i * 11, 650, 475 + i * 11); ctx.stroke();
  }

  // Open cubby on the right with books and a small chest.
  const cx0 = 516, cy0 = 414, cw = 128, ch = 112; ctx.fillStyle = '#0c0706';
  ctx.beginPath(); ctx.moveTo(cx0, cy0 + 16); ctx.quadraticCurveTo(cx0 + 64, cy0 - 10, cx0 + cw, cy0 + 16); ctx.lineTo(cx0 + cw, cy0 + ch); ctx.lineTo(cx0, cy0 + ch); ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.moveTo(cx0, cy0 + 16); ctx.quadraticCurveTo(cx0 + 64, cy0 - 10, cx0 + cw, cy0 + 16); ctx.lineTo(cx0 + cw, cy0 + ch); ctx.lineTo(cx0, cy0 + ch); ctx.closePath(); ctx.clip();
  ctx.fillStyle = lg(ctx, 0, cy0, 0, cy0 + ch, [[0, '#0a0605'], [0.55, '#1e120c'], [1, '#332016']]); ctx.fillRect(cx0, cy0 - 8, cw, ch + 10);
  // Standing books.
  const cubBooks = [[524, 22, 70, '#7a2b2b'], [546, 18, 64, '#2e4a6b'], [564, 20, 74, '#4c5b2e'], [586, 24, 60, '#6a3a22']]; for (const [bx, bw, bh, col] of cubBooks) {
    ctx.fillStyle = col; ctx.fillRect(bx, cy0 + ch - bh, bw, bh);
    ctx.fillStyle = 'rgba(255,230,170,0.5)'; ctx.fillRect(bx + 2, cy0 + ch - bh + 7, bw - 4, 2); ctx.fillRect(bx + 2, cy0 + ch - 12, bw - 4, 1.5);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(bx + bw - 3, cy0 + ch - bh, 3, bh);
  }
  // Rolled scroll lying across.
  ctx.save(); ctx.translate(614, cy0 + ch - 64); ctx.rotate(-0.22);
  ctx.fillStyle = '#d9c391'; rr(ctx, 0, 0, 26, 52, 5); ctx.fill(); ctx.strokeStyle = '#8a2f3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(26, 18); ctx.stroke(); ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(cx0, cy0 + ch - 10, cw, 10); ctx.restore();
  // Cubby trim.
  ctx.strokeStyle = '#7a4a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx0, cy0 + 16); ctx.quadraticCurveTo(cx0 + 64, cy0 - 10, cx0 + cw, cy0 + 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,184,90,0.24)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx0 + 2, cy0 + 14); ctx.quadraticCurveTo(cx0 + 64, cy0 - 8, cx0 + cw - 2, cy0 + 14); ctx.stroke();

  // Fluted pilaster between drawer and cubby.
  ctx.fillStyle = lg(ctx, 490, 0, 510, 0, [[0, '#2a160e'], [0.5, '#6e4024'], [1, '#2a160e']]); ctx.fillRect(490, 408, 20, 136); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
  for (let x = 495; x <= 505; x += 5) { ctx.beginPath(); ctx.moveTo(x, 412); ctx.lineTo(x, 540); ctx.stroke(); }

  // Lower inset panel under the drawer.
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(ctx, 386, 476, 96, 46, 3); ctx.fill(); ctx.strokeStyle = 'rgba(232,184,90,0.35)'; ctx.lineWidth = 1.4; rr(ctx, 389, 479, 90, 40, 3); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; rr(ctx, 394, 484, 80, 30, 2); ctx.stroke(); ctx.fillStyle = 'rgba(232,184,90,0.35)'; starPath(ctx, 434, 499, 7, 3, 4, 0); ctx.fill();

  // Drawer.
  const dr = d.drawer; ctx.fillStyle = '#070403'; rr(ctx, dr.x - 2, dr.y - 2, dr.w + 4, dr.h + 4, 4); ctx.fill(); if (e > 0.03) {
    // Papers glimpsed inside the cavity.
    ctx.save();
    rr(ctx, dr.x, dr.y, dr.w, dr.h, 3); ctx.clip(); ctx.fillStyle = '#d9c79c'; ctx.save(); ctx.translate(dr.x + 42, dr.y + dr.h - 4); ctx.rotate(-0.06); ctx.fillRect(-38, -12, 62, 22); ctx.restore();
    ctx.fillStyle = '#efe2c2'; ctx.save(); ctx.translate(dr.x + 58, dr.y + dr.h - 2); ctx.rotate(0.09); ctx.fillRect(-24, -11, 50, 18); ctx.restore(); ctx.restore();
  }
  ctx.save();
  ctx.translate(dr.x + dr.w / 2, dr.y + dr.h / 2); ctx.translate(0, 15 * e); ctx.scale(1 + 0.07 * e, 1 + 0.05 * e);
  if (e > 0.03) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, -dr.w / 2 + 3, -dr.h / 2 + 4, dr.w, dr.h, 4); ctx.fill(); }
  ctx.fillStyle = lg(ctx, 0, -dr.h / 2, 0, dr.h / 2, [[0, '#9a5a32'], [0.25, '#743f21'], [0.75, '#5a2e19'], [1, '#3a1c0f']]); rr(ctx, -dr.w / 2, -dr.h / 2, dr.w, dr.h, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,150,0.35)'; ctx.lineWidth = 1.2; rr(ctx, -dr.w / 2 + 2, -dr.h / 2 + 2, dr.w - 4, dr.h - 4, 3); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,184,90,0.5)'; ctx.lineWidth = 1.2; rr(ctx, -dr.w / 2 + 8, -dr.h / 2 + 7, dr.w - 16, dr.h - 14, 2); ctx.stroke();
  // Keyhole escutcheon.
  ctx.fillStyle = '#c9963f'; ctx.beginPath(); ctx.arc(0, -3, 5.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a0d08'; ctx.beginPath(); ctx.arc(0, -4, 1.8, 0, TAU); ctx.fill(); ctx.fillRect(-1.1, -3.4, 2.2, 5.2);
  // Brass bail handle.
  ctx.fillStyle = '#b8863c'; ctx.beginPath(); ctx.arc(-15, 9, 3.4, 0, TAU); ctx.arc(15, 9, 3.4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d9a84a'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-15, 10); ctx.quadraticCurveTo(0, 24 + (e > 0.5 ? 5 : 0), 15, 10); ctx.stroke(); ctx.strokeStyle = 'rgba(255,240,190,0.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-13, 9.5); ctx.quadraticCurveTo(0, 21 + (e > 0.5 ? 5 : 0), 13, 9.5); ctx.stroke(); ctx.restore();

  // Top surface.
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(340, 397, 328, 5); ctx.fillStyle = lg(ctx, 0, 383, 0, 401, [[0, '#a0623a'], [0.28, '#7c4827'], [0.7, '#58301b'], [1, '#34190e']]);
  rr(ctx, 338, 383, 330, 18, 4); ctx.fill(); ctx.fillStyle = 'rgba(255,215,150,0.32)'; ctx.fillRect(342, 384.5, 322, 1.6);
  ctx.strokeStyle = 'rgba(232,184,90,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(342, 396.5); ctx.lineTo(664, 396.5); ctx.stroke();

  // --- Papers on the desk ---
  ctx.save();
  ctx.translate(504, 378); ctx.rotate(-0.1); ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(ctx, -38, -10, 82, 24, 2); ctx.fill(); ctx.fillStyle = '#d8c69c'; rr(ctx, -40, -14, 82, 24, 2); ctx.fill();
  ctx.rotate(0.18); ctx.fillStyle = '#f1e6ca'; rr(ctx, -34, -13, 74, 23, 2); ctx.fill(); ctx.strokeStyle = 'rgba(60,40,25,0.55)'; ctx.lineWidth = 0.8;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-27, -8 + i * 4.5); ctx.lineTo(i % 2 ? 12 : 30, -8 + i * 4.5); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(120,60,30,0.6)'; ctx.beginPath(); ctx.arc(22, 1, 5.5, 0, TAU); ctx.moveTo(22, 1); ctx.lineTo(22, -3); ctx.moveTo(22, 1); ctx.lineTo(25.5, 2.5); ctx.stroke(); ctx.restore();
  // Pen.
  ctx.save(); ctx.translate(470, 388); ctx.rotate(-0.22); ctx.strokeStyle = '#1a2230'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(18, 0); ctx.stroke(); ctx.strokeStyle = '#e8b85a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(8, -0.8); ctx.lineTo(13, -0.8); ctx.stroke(); ctx.restore();

  // --- Books stacked on the right ---
  const stack = [[590, 377, 60, 10, '#274666', '#d7b25c'], [596, 368, 52, 9, '#6e2430', '#e2c98f'], [602, 359, 42, 9, '#42562f', '#e8c36a']]; for (const [bx, by, bw, bh, col, acc] of stack) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(ctx, bx + 2, by + 2, bw, bh, 2); ctx.fill(); ctx.fillStyle = col; rr(ctx, bx, by, bw, bh, 2); ctx.fill();
    ctx.fillStyle = acc; ctx.fillRect(bx + 5, by + 2, 2, bh - 4); ctx.fillRect(bx + bw - 16, by + 2, 1.5, bh - 4); ctx.fillStyle = '#e9dfc8'; ctx.fillRect(bx + bw - 14, by + 1, bw - 8, 1.6);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(bx + 1, by + 1, bw - 2, 1.2);
  }
  // Small brass frog / paperweight on top.
  ctx.fillStyle = '#b8863c'; rr(ctx, 611, 350, 22, 9, 3); ctx.fill(); ctx.fillStyle = 'rgba(255,230,160,0.5)'; ctx.fillRect(614, 351.5, 16, 1.4);

  // --- Inkwell and quill ---
  ctx.save();
  ctx.translate(572, 383); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(2, 2, 12, 4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = lg(ctx, -10, 0, 10, 0, [[0, '#1b2d44'], [0.5, '#3a5f86'], [1, '#101a28']]); rr(ctx, -10, -10, 20, 12, 3); ctx.fill(); ctx.fillStyle = '#b8863c'; rr(ctx, -7, -14, 14, 5, 2); ctx.fill();
  // Feather.
  ctx.strokeStyle = '#c9b792'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(8, -34, 26, -46); ctx.stroke();
  ctx.fillStyle = lg(ctx, 0, -14, 26, -46, [[0, '#8fb3c9'], [0.5, '#e9e2cf'], [1, '#f8f2e2']]);
  ctx.beginPath(); ctx.moveTo(2, -15); ctx.quadraticCurveTo(2, -34, 26, -46); ctx.quadraticCurveTo(14, -28, 5, -16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(12, -27); ctx.quadraticCurveTo(20, -26, 26, -46); ctx.quadraticCurveTo(24, -32, 12, -27); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,110,130,0.5)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(5, -18); ctx.lineTo(9, -26); ctx.moveTo(8, -22); ctx.lineTo(13, -34); ctx.moveTo(12, -28); ctx.lineTo(18, -39); ctx.stroke();
  ctx.restore();

  // --- Candle on the desk ---
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(548, 388, 15, 4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = lg(ctx, 533, 0, 563, 0, [[0, '#6b4618'], [0.35, '#e8b85a'], [0.6, '#ffe7a8'], [1, '#7a501c']]); ctx.beginPath(); ctx.ellipse(548, 386, 13, 4, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(542, 385); ctx.quadraticCurveTo(543, 368, 545, 360); ctx.lineTo(551, 360); ctx.quadraticCurveTo(553, 368, 554, 385); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(548, 359, 10, 3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = lg(ctx, 541, 0, 555, 0, [[0, '#e8d7ae'], [0.5, '#fff6dd'], [1, '#bda57a']]); ctx.fillRect(543, 337, 10, 23);
  ctx.beginPath(); ctx.ellipse(548, 337, 5, 2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,248,225,0.85)'; ctx.beginPath(); ctx.moveTo(543, 340); ctx.quadraticCurveTo(541, 350, 544, 352); ctx.quadraticCurveTo(545, 346, 545, 340); ctx.fill();
  // Flame.
  const fx = 548 + (reduced ? 0 : Math.sin(t * 11) * 0.9), fh = 12 * fl; ctx.fillStyle = 'rgba(255,150,40,0.85)';
  ctx.beginPath(); ctx.moveTo(fx, 336); ctx.bezierCurveTo(fx - 6, 330, fx - 3, 336 - fh * 0.6, fx + (reduced ? 0 : Math.sin(t * 7) * 1.5), 336 - fh); ctx.bezierCurveTo(fx + 5, 336 - fh * 0.55, fx + 6, 330, fx, 336); ctx.fill();
  ctx.fillStyle = '#ffe9a0';
  ctx.beginPath(); ctx.moveTo(fx, 336); ctx.bezierCurveTo(fx - 3, 331, fx - 1, 333 - fh * 0.35, fx, 336 - fh * 0.62); ctx.bezierCurveTo(fx + 2, 333 - fh * 0.3, fx + 3, 331, fx, 336); ctx.fill();
  ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(548, 337); ctx.lineTo(fx, 334); ctx.stroke();

  // --- Banker's lamp ---
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(406, 385, 26, 5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = lg(ctx, 382, 381, 430, 388, [[0, '#7a521e'], [0.3, '#f0c56c'], [0.55, '#ffe7a8'], [1, '#6b4518']]); ctx.beginPath(); ctx.ellipse(406, 383, 23, 5.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a2712'; ctx.beginPath(); ctx.ellipse(406, 383, 12, 2.5, 0, 0, TAU); ctx.fill();
  // Stem and arm.
  ctx.strokeStyle = '#7a521e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(406, 382); ctx.quadraticCurveTo(394, 360, 405, 342); ctx.quadraticCurveTo(416, 328, 436, 328); ctx.stroke(); ctx.strokeStyle = '#e8b85a'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(406, 382); ctx.quadraticCurveTo(394, 360, 405, 342); ctx.quadraticCurveTo(416, 328, 436, 328); ctx.stroke(); ctx.strokeStyle = 'rgba(255,245,200,0.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(405, 380); ctx.quadraticCurveTo(394, 360, 405, 342); ctx.stroke();
  // Glass shade.
  const sx = 438, sy = 347; ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(sx, sy + 3, 42, 5, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(sx - 42, sy); ctx.quadraticCurveTo(sx - 36, sy - 24, sx - 14, sy - 26); ctx.lineTo(sx + 14, sy - 26); ctx.quadraticCurveTo(sx + 36, sy - 24, sx + 42, sy); ctx.quadraticCurveTo(sx, sy + 5, sx - 42, sy); ctx.closePath();
  ctx.fillStyle = lampOn
    ? rg(ctx, sx, sy - 6, 2, 54, [[0, '#fbffd8'], [0.28, '#8df0b8'], [0.62, '#1c9a68'], [1, '#0a3a29']])
    : rg(ctx, sx - 8, sy - 14, 2, 50, [[0, '#3d8068'], [0.5, '#18523e'], [1, '#0a2c21']]); ctx.fill();
  ctx.strokeStyle = lampOn ? 'rgba(210,255,200,0.8)' : 'rgba(160,210,190,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Shade ribs.
  ctx.strokeStyle = lampOn ? 'rgba(8,60,40,0.55)' : 'rgba(5,35,25,0.6)'; ctx.lineWidth = 1.5;
  for (const rx of [-27, -9, 9, 27]) { ctx.beginPath(); ctx.moveTo(sx + rx, sy - 25 + Math.abs(rx) * 0.2); ctx.quadraticCurveTo(sx + rx * 1.12, sy - 12, sx + rx * 1.18, sy - 0.5); ctx.stroke(); }
  // Glass shine.
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.ellipse(sx - 18, sy - 15, 15, 4, -0.25, 0, TAU); ctx.fill();
  // Brass cap and finial.
  ctx.fillStyle = lg(ctx, sx - 14, 0, sx + 14, 0, [[0, '#7a521e'], [0.4, '#ffe7a8'], [0.65, '#e8b85a'], [1, '#6b4518']]); rr(ctx, sx - 14, sy - 30, 28, 6, 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx, sy - 32, 3.6, 0, TAU); ctx.fill();
  // Pull chain.
  ctx.strokeStyle = '#d9b25c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(sx + 24, sy); ctx.lineTo(sx + 24, sy + 13); ctx.stroke();
  ctx.fillStyle = '#e8b85a'; ctx.beginPath(); ctx.arc(sx + 24, sy + 14, 2.2, 0, TAU); ctx.fill();
}

// ---------- Grandfather clock ----------
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

export function getClockAngles(wound, t, extraMinutes = 0) {
  const total = 11 * 60 + 47 + extraMinutes + (wound ? t * 0.32 : 0); return {
    minute: ((total % 60) / 60) * TAU,
    hour: (((total / 60) % 12) / 12) * TAU,
  };
}

export function drawClockFace(ctx, cx, cy, r, angles, opt = {}) {
  const { glowOn = false, t = 0 } = opt; ctx.save();
  // Bezel shadow and brass ring.
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.arc(cx + 2, cy + 3, r + 6, 0, TAU); ctx.fill();
  ctx.fillStyle = rg(ctx, cx - r * 0.3, cy - r * 0.35, r * 0.2, r + 7, [[0, '#fff0b8'], [0.35, '#e0ad52'], [0.7, '#8c5c22'], [1, '#4a2e10']]); ctx.beginPath(); ctx.arc(cx, cy, r + 5.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(60,36,12,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, r + 2.4, 0, TAU); ctx.stroke();
  // Dial.
  ctx.fillStyle = rg(ctx, cx - r * 0.22, cy - r * 0.25, r * 0.1, r * 1.25, [[0, '#fffadf'], [0.55, '#f0e1bf'], [0.86, '#d3b98a'], [1, '#9d8257']]); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  // Ring shading.
  ctx.strokeStyle = 'rgba(90,60,30,0.28)'; ctx.lineWidth = Math.max(1, r * 0.06); ctx.beginPath(); ctx.arc(cx, cy, r * 0.66, 0, TAU); ctx.stroke();
  // Ticks.
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU, major = i % 5 === 0; const r0 = r * (major ? 0.84 : 0.9), r1 = r * 0.96; ctx.strokeStyle = major ? '#2b1d12' : 'rgba(60,42,25,0.55)';
    ctx.lineWidth = major ? Math.max(1.4, r * 0.045) : Math.max(0.6, r * 0.018);
    ctx.beginPath(); ctx.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0); ctx.lineTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1); ctx.stroke();
  }
  // Roman numerals.
  ctx.fillStyle = '#2a1a10'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `bold ${Math.max(5.5, r * 0.215)}px ${FONT.serif}`; for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU; ctx.fillText(ROMAN[i], cx + Math.sin(a) * r * 0.71, cy - Math.cos(a) * r * 0.71 + r * 0.02);
  }
  // Ornamental centre.
  ctx.strokeStyle = 'rgba(90,60,30,0.32)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r * 0.42, 0, TAU); ctx.stroke();
  // Hands.
  const drawHand = (angle, len, w, tail) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.save(); ctx.translate(1.5, 2); ctx.beginPath(); ctx.moveTo(-w, tail); ctx.lineTo(-w, -len * 0.72); ctx.lineTo(0, -len); ctx.lineTo(w, -len * 0.72); ctx.lineTo(w, tail); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#1c120c'; ctx.beginPath(); ctx.moveTo(-w, tail); ctx.lineTo(-w, -len * 0.7); ctx.lineTo(0, -len); ctx.lineTo(w, -len * 0.7); ctx.lineTo(w, tail); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -len * 0.55, w * 1.35, 0, TAU); ctx.fill(); ctx.restore();
  }; drawHand(angles.hour, r * 0.5, Math.max(2.2, r * 0.075), r * 0.12); drawHand(angles.minute, r * 0.78, Math.max(1.5, r * 0.052), r * 0.16);
  // Centre pin.
  ctx.fillStyle = rg(ctx, cx - 1, cy - 1, 0.5, Math.max(4.5, r * 0.11), [[0, '#fff0b8'], [0.6, '#c9963f'], [1, '#5a3a12']]); ctx.beginPath(); ctx.arc(cx, cy, Math.max(3, r * 0.085), 0, TAU); ctx.fill();
  // Glass arc highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.ellipse(cx - r * 0.32, cy - r * 0.42, r * 0.42, r * 0.18, -0.55, 0, TAU); ctx.fill(); if (glowOn) {
    ctx.strokeStyle = `rgba(255,214,130,${0.35 + 0.15 * Math.sin(t * 2)})`; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy, r + 4.4, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

function drawClock(ctx, state, env) {
  const { t, reduced } = env; const g = GEO.clock, cx = 303; const wound = state.flags.clockWound; const e = env.clockDrawer;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, g.x + 6, g.y + 10, g.w, g.h - 6, 8); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx, 582, 58, 10, 0, 0, TAU); ctx.fill();

  // Hood pediment with a swan-neck crest.
  ctx.fillStyle = lg(ctx, 262, 0, 344, 0, [[0, '#3a1d11'], [0.3, '#7a4526'], [0.55, '#5a301b'], [1, '#2a130b']]); ctx.beginPath();
  ctx.moveTo(262, 98); ctx.quadraticCurveTo(266, 68, 292, 66); ctx.quadraticCurveTo(303, 54, 314, 66); ctx.quadraticCurveTo(340, 68, 344, 98); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.45)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(265, 94); ctx.quadraticCurveTo(270, 71, 293, 69); ctx.quadraticCurveTo(303, 58, 313, 69); ctx.quadraticCurveTo(336, 71, 341, 94); ctx.stroke();
  // Finial.
  ctx.fillStyle = rg(ctx, cx - 1.5, 52, 0.5, 7, [[0, '#fff0b8'], [0.55, '#d9a84a'], [1, '#6b4518']]); ctx.beginPath(); ctx.arc(cx, 56, 4.6, 0, TAU); ctx.fill(); ctx.fillRect(cx - 2, 59, 4, 8);

  // Hood body.
  ctx.fillStyle = lg(ctx, 262, 0, 344, 0, [[0, '#2a140c'], [0.18, '#6a3a20'], [0.5, '#4b2816'], [0.82, '#683a20'], [1, '#24110a']]); rr(ctx, 263, 86, 80, 144, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.4)'; ctx.lineWidth = 1.3; rr(ctx, 267, 90, 72, 136, 6); ctx.stroke();
  // Columns.
  for (const px of [265, 335]) {
    ctx.fillStyle = lg(ctx, px, 0, px + 6, 0, [[0, '#6b4518'], [0.4, '#f0c56c'], [0.7, '#b8863c'], [1, '#5a3a12']]); rr(ctx, px, 98, 6, 120, 3); ctx.fill();
    ctx.fillStyle = '#c9963f'; rr(ctx, px - 1.5, 94, 9, 6, 2); ctx.fill(); rr(ctx, px - 1.5, 216, 9, 6, 2); ctx.fill();
  }
  // Face.
  drawClockFace(ctx, cx, 150, GEO.clock.face.r, getClockAngles(wound, t), { glowOn: wound, t });
  // Brass time plaque — plain sight clue.
  ctx.fillStyle = lg(ctx, 0, 198, 0, 215, [[0, '#f0c56c'], [0.5, '#b8863c'], [1, '#7a501c']]); rr(ctx, 278, 198, 50, 17, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(50,30,10,0.7)'; ctx.lineWidth = 1; rr(ctx, 279.5, 199.5, 47, 14, 2); ctx.stroke();
  ctx.fillStyle = '#241408'; ctx.font = `bold 10.5px ${FONT.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('11:47', cx, 207.2);

  // Trunk.
  ctx.fillStyle = lg(ctx, 268, 0, 338, 0, [[0, '#26120b'], [0.16, '#62361e'], [0.5, '#4a2816'], [0.84, '#5e341d'], [1, '#22100a']]); ctx.fillRect(268, 228, 70, 242);
  ctx.fillStyle = lg(ctx, 0, 226, 0, 238, [[0, '#8a5632'], [0.5, '#4e2b18'], [1, '#24120b']]); ctx.fillRect(264, 226, 78, 11);
  ctx.fillStyle = lg(ctx, 0, 460, 0, 474, [[0, '#8a5632'], [0.5, '#4e2b18'], [1, '#24120b']]); ctx.fillRect(262, 460, 82, 13); ctx.strokeStyle = 'rgba(232,184,90,0.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(266, 228); ctx.lineTo(266, 460); ctx.moveTo(340, 228); ctx.lineTo(340, 460); ctx.stroke();
  // Carved rosettes.
  for (const [rx, ry] of [[276, 240], [330, 240], [276, 452], [330, 452]]) {
    ctx.fillStyle = '#b8863c'; ctx.beginPath(); ctx.arc(rx, ry, 3, 0, TAU); ctx.fill(); ctx.fillStyle = '#4a2c10'; ctx.beginPath(); ctx.arc(rx, ry, 1.2, 0, TAU); ctx.fill();
  }

  // Pendulum window.
  const wx = 277, wy = 248, ww = 52, wh = 188; ctx.save();
  ctx.beginPath(); ctx.moveTo(wx, wy + 26); ctx.quadraticCurveTo(wx, wy, wx + ww / 2, wy); ctx.quadraticCurveTo(wx + ww, wy, wx + ww, wy + 26); ctx.lineTo(wx + ww, wy + wh); ctx.lineTo(wx, wy + wh); ctx.closePath();
  ctx.fillStyle = lg(ctx, 0, wy, 0, wy + wh, [[0, '#080504'], [0.4, '#1a100b'], [1, '#0c0705']]); ctx.fill(); ctx.save(); ctx.clip();
  // Interior back wall glow.
  ctx.fillStyle = rg(ctx, cx, 320, 6, 110, [[0, wound ? 'rgba(255,190,90,0.25)' : 'rgba(120,90,60,0.12)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(wx, wy, ww, wh);
  // Weights on chains.
  for (const [px, top, bot] of [[287, wy + 4, 322], [319, wy + 4, 338]]) {
    ctx.strokeStyle = 'rgba(190,160,100,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, bot); ctx.stroke();
    ctx.fillStyle = lg(ctx, px - 5, 0, px + 5, 0, [[0, '#6b4518'], [0.4, '#f0c56c'], [0.7, '#b8863c'], [1, '#5a3a12']]); rr(ctx, px - 5, bot, 10, 26, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,190,0.4)'; ctx.fillRect(px - 2.5, bot + 2, 1.5, 22);
  }
  // Pendulum.
  const swing = wound ? Math.sin(t * 2.4) * 0.27 * (reduced ? 0.25 : 1) : 0; ctx.save(); ctx.translate(cx, wy + 12); ctx.rotate(swing);
  ctx.strokeStyle = '#c9963f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 122); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,235,170,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-0.7, 0); ctx.lineTo(-0.7, 122); ctx.stroke();
  ctx.fillStyle = rg(ctx, -5, 117, 1, 18, [[0, '#fff2c0'], [0.4, '#e6b655'], [0.8, '#9a6a26'], [1, '#553410']]); ctx.beginPath(); ctx.arc(0, 130, 14, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(70,42,12,0.8)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 130, 10, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(-4, 125, 4.5, 2.2, -0.5, 0, TAU); ctx.fill(); ctx.restore();
  // Glass glare.
  ctx.fillStyle = 'rgba(190,225,255,0.07)'; ctx.beginPath(); ctx.moveTo(wx + 6, wy + 10); ctx.lineTo(wx + 22, wy); ctx.lineTo(wx + 40, wy + wh); ctx.lineTo(wx + 24, wy + wh); ctx.closePath(); ctx.fill();
  ctx.restore(); ctx.strokeStyle = '#b8863c'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.strokeStyle = 'rgba(255,235,170,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(wx + 2, wy + 26); ctx.quadraticCurveTo(wx + 2, wy + 2, wx + ww / 2, wy + 2); ctx.stroke();

  // Base.
  ctx.fillStyle = lg(ctx, 258, 0, 348, 0, [[0, '#24110a'], [0.18, '#68391f'], [0.5, '#4a2715'], [0.82, '#62351d'], [1, '#1e0d08']]);
  ctx.beginPath(); ctx.moveTo(262, 582); ctx.lineTo(266, 472); ctx.lineTo(340, 472); ctx.lineTo(344, 582); ctx.closePath(); ctx.fill();
  ctx.fillStyle = lg(ctx, 0, 464, 0, 477, [[0, '#955d36'], [0.4, '#5a301b'], [1, '#28130b']]); rr(ctx, 256, 464, 94, 13, 3); ctx.fill();
  ctx.fillStyle = lg(ctx, 0, 568, 0, 584, [[0, '#7a4526'], [0.4, '#4a2615'], [1, '#1f0e08']]); rr(ctx, 257, 568, 92, 16, 3); ctx.fill();
  ctx.fillStyle = 'rgba(232,184,90,0.3)'; ctx.fillRect(260, 466, 86, 1.3);
  // Carved inset frame.
  ctx.strokeStyle = 'rgba(232,184,90,0.32)'; ctx.lineWidth = 1.3; rr(ctx, 270, 482, 66, 82, 4); ctx.stroke(); ctx.strokeStyle = 'rgba(0,0,0,0.4)'; rr(ctx, 273, 485, 60, 76, 3); ctx.stroke();

  // Little drawer cavity.
  const dw = GEO.clock.drawer; ctx.fillStyle = '#090504'; rr(ctx, dw.x - 2, dw.y - 2, dw.w + 4, dw.h + 4, 3); ctx.fill(); if (e > 0.05) {
    ctx.fillStyle = rg(ctx, cx, dw.y + dw.h / 2, 2, 34, [[0, 'rgba(255,214,120,0.85)'], [0.5, 'rgba(255,170,70,0.3)'], [1, 'rgba(0,0,0,0)']]); rr(ctx, dw.x, dw.y, dw.w, dw.h, 2); ctx.fill();
    // The drawer is empty now — just a warm afterglow where the fuse rested.
    ctx.globalAlpha = clamp(e * 1.4, 0, 1); ctx.strokeStyle = 'rgba(255,226,160,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - 12, dw.y + 22); ctx.lineTo(cx + 12, dw.y + 22); ctx.stroke();
    ctx.fillStyle = 'rgba(255,226,160,0.6)'; starPath(ctx, cx - 8, dw.y + 15, 3.2, 1.2, 4, 0.4); ctx.fill(); starPath(ctx, cx + 9, dw.y + 16, 2.4, 1, 4, 0.9); ctx.fill(); ctx.globalAlpha = 1;
  }
  // Drawer front.
  ctx.save();
  ctx.translate(cx, dw.y + dw.h / 2); ctx.translate(0, 17 * e); ctx.scale(1 + 0.1 * e, 1 + 0.08 * e);
  if (e > 0.04) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, -dw.w / 2 + 2, -dw.h / 2 + 4, dw.w, dw.h, 3); ctx.fill(); }
  ctx.fillStyle = lg(ctx, 0, -dw.h / 2, 0, dw.h / 2, [[0, '#a8683c'], [0.3, '#7c4727'], [0.7, '#5c311b'], [1, '#3a1d0f']]); rr(ctx, -dw.w / 2, -dw.h / 2, dw.w, dw.h, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.55)'; ctx.lineWidth = 1.1; rr(ctx, -dw.w / 2 + 4, -dw.h / 2 + 4, dw.w - 8, dw.h - 8, 2); ctx.stroke();
  ctx.fillStyle = '#e0ad52'; ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#5a3a12'; ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill(); ctx.restore();
  // Plaque under drawer.
  ctx.fillStyle = 'rgba(232,184,90,0.75)'; ctx.font = `600 5.8px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('E. VOSS · CLOCKMAKER', cx, 546);
}

// ---------- The portrait: "Est. 1847" ----------
export function drawPainting(ctx, state, t) {
  const p = GEO.painting; const uv = state.flags.uvRevealed; ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, p.x + 7, p.y + 9, p.w, p.h, 4); ctx.fill();
  // Carved gilded frame.
  ctx.fillStyle = lg(ctx, p.x, p.y, p.x + p.w, p.y + p.h, [[0, '#6b4518'], [0.16, '#d9a84a'], [0.32, '#8a5a20'], [0.5, '#f3cf7c'], [0.68, '#8a5a20'], [0.84, '#d9a84a'], [1, '#5a3812']]);
  rr(ctx, p.x, p.y, p.w, p.h, 5); ctx.fill(); ctx.strokeStyle = 'rgba(48,28,8,0.85)'; ctx.lineWidth = 1.5; rr(ctx, p.x + 1.5, p.y + 1.5, p.w - 3, p.h - 3, 4); ctx.stroke();
  // Frame ridges.
  const ridge = (inset, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; rr(ctx, p.x + inset, p.y + inset, p.w - inset * 2, p.h - inset * 2, 3); ctx.stroke(); };
  ridge(4, 'rgba(255,236,170,0.55)', 1.4); ridge(8, 'rgba(70,42,12,0.7)', 1.6); ridge(13, 'rgba(255,226,150,0.45)', 1.2); ridge(17, 'rgba(40,24,8,0.85)', 2.2);
  // Beading.
  ctx.fillStyle = 'rgba(255,236,170,0.65)';
  for (let x = p.x + 28; x < p.x + p.w - 20; x += 13) { ctx.beginPath(); ctx.arc(x, p.y + 10.5, 1.7, 0, TAU); ctx.arc(x, p.y + p.h - 10.5, 1.7, 0, TAU); ctx.fill(); }
  for (let y = p.y + 28; y < p.y + p.h - 20; y += 13) { ctx.beginPath(); ctx.arc(p.x + 10.5, y, 1.7, 0, TAU); ctx.arc(p.x + p.w - 10.5, y, 1.7, 0, TAU); ctx.fill(); }
  // Corner cartouches.
  for (const [cx, cy] of [[p.x + 15, p.y + 15], [p.x + p.w - 15, p.y + 15], [p.x + 15, p.y + p.h - 15], [p.x + p.w - 15, p.y + p.h - 15]]) {
    ctx.fillStyle = '#c9963f'; ctx.beginPath(); ctx.arc(cx, cy, 8.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(cx - 2, cy - 2, 2, 0, TAU); ctx.fill();
  }
  // Top crest.
  ctx.fillStyle = '#e0ad52'; ctx.beginPath(); ctx.moveTo(818, p.y - 7); ctx.quadraticCurveTo(838, p.y + 2, 818, p.y + 12); ctx.quadraticCurveTo(798, p.y + 2, 818, p.y - 7); ctx.fill();
  ctx.fillStyle = '#6b4518'; ctx.beginPath(); ctx.arc(818, p.y + 3, 3, 0, TAU); ctx.fill();

  // Canvas.
  const c = { x: p.x + 20, y: p.y + 20, w: p.w - 40, h: 182 }; ctx.save(); ctx.beginPath(); ctx.rect(c.x, c.y, c.w, c.h); ctx.clip();
  ctx.fillStyle = rg(ctx, c.x + 56, c.y + 38, 8, 240, [[0, '#6a5a42'], [0.32, '#3a3630'], [0.7, '#22222c'], [1, '#10121b']]); ctx.fillRect(c.x, c.y, c.w, c.h);
  // Workshop backdrop: panelling, shelf and a great clock.
  ctx.fillStyle = 'rgba(16,14,22,0.45)'; ctx.fillRect(c.x, c.y + 124, c.w, 60); ctx.fillStyle = 'rgba(190,160,100,0.18)'; ctx.fillRect(c.x, c.y + 122, c.w, 2);
  // Background clock on the right.
  ctx.fillStyle = 'rgba(28,20,14,0.85)'; ctx.beginPath(); ctx.arc(901, 122, 38, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(214,190,140,0.82)'; ctx.beginPath(); ctx.arc(901, 122, 31, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(901, 122); ctx.lineTo(901, 100); ctx.moveTo(901, 122); ctx.lineTo(918, 128); ctx.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ctx.fillStyle = '#2b1c10'; ctx.fillRect(901 + Math.sin(a) * 26 - 1, 122 - Math.cos(a) * 26 - 1, 2, 2); }
  ctx.strokeStyle = 'rgba(232,184,90,0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(901, 122, 35, 0, TAU); ctx.stroke();
  // Shelf at the left with jars and gears.
  ctx.fillStyle = '#3a2418'; ctx.fillRect(c.x, 116, 58, 5); ctx.fillStyle = 'rgba(120,160,170,0.55)'; rr(ctx, 8 + c.x, 98, 13, 18, 3); ctx.fill();
  ctx.fillStyle = 'rgba(200,150,70,0.8)'; ctx.beginPath(); ctx.arc(35 + c.x, 106, 9, 0, TAU); ctx.fill(); ctx.fillStyle = '#24160d'; ctx.beginPath(); ctx.arc(35 + c.x, 106, 3, 0, TAU); ctx.fill();

  // Coat / shoulders.
  ctx.fillStyle = lg(ctx, 760, 180, 880, 262, [[0, '#3a3350'], [0.5, '#26223a'], [1, '#161424']]);
  ctx.beginPath(); ctx.moveTo(748, 262); ctx.quadraticCurveTo(750, 208, 786, 192); ctx.lineTo(812, 184); ctx.lineTo(840, 192); ctx.quadraticCurveTo(876, 208, 882, 262); ctx.closePath(); ctx.fill();
  // Lapels.
  ctx.fillStyle = '#4b4366'; ctx.beginPath(); ctx.moveTo(788, 194); ctx.lineTo(806, 220); ctx.lineTo(796, 254); ctx.lineTo(772, 214); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(838, 194); ctx.lineTo(821, 220); ctx.lineTo(832, 254); ctx.lineTo(858, 214); ctx.closePath(); ctx.fill();
  // Waistcoat and cravat.
  ctx.fillStyle = '#6d2730'; ctx.beginPath(); ctx.moveTo(800, 204); ctx.lineTo(824, 204); ctx.lineTo(829, 262); ctx.lineTo(794, 262); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9c7a2'; ctx.beginPath(); ctx.moveTo(800, 194); ctx.quadraticCurveTo(812, 206, 825, 194); ctx.lineTo(820, 214); ctx.lineTo(811, 208); ctx.lineTo(803, 214); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b85a'; for (const by of [222, 236, 250]) { ctx.beginPath(); ctx.arc(812, by, 2.3, 0, TAU); ctx.fill(); }
  // Neck and head.
  ctx.fillStyle = '#b98461'; rr(ctx, 803, 168, 18, 20, 6); ctx.fill();
  // Hair behind.
  ctx.fillStyle = '#c9c6be'; ctx.beginPath(); ctx.ellipse(811, 134, 27, 32, 0, 0, TAU); ctx.fill();
  // Face.
  ctx.fillStyle = rg(ctx, 804, 126, 4, 38, [[0, '#eac09c'], [0.55, '#d4a27b'], [1, '#9c6b4c']]); ctx.beginPath(); ctx.ellipse(812, 137, 21, 28, 0, 0, TAU); ctx.fill();
  // Ears.
  ctx.fillStyle = '#c28e6a'; ctx.beginPath(); ctx.ellipse(791, 139, 4, 7, 0, 0, TAU); ctx.ellipse(833, 139, 4, 7, 0, 0, TAU); ctx.fill();
  // Hair top and sideburns.
  ctx.fillStyle = '#dfdbd2'; ctx.beginPath(); ctx.moveTo(790, 128); ctx.quadraticCurveTo(790, 98, 813, 97); ctx.quadraticCurveTo(836, 100, 835, 130); ctx.quadraticCurveTo(825, 114, 812, 113); ctx.quadraticCurveTo(798, 114, 790, 128); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(806, 106, 12, 4, -0.2, 0, TAU); ctx.fill();
  // Beard.
  ctx.fillStyle = lg(ctx, 0, 148, 0, 212, [[0, '#e9e5dc'], [0.6, '#c7c2b8'], [1, '#96928b']]);
  ctx.beginPath(); ctx.moveTo(792, 147); ctx.quadraticCurveTo(788, 174, 800, 190); ctx.quadraticCurveTo(812, 204, 824, 190); ctx.quadraticCurveTo(836, 174, 832, 147); ctx.quadraticCurveTo(824, 160, 812, 158); ctx.quadraticCurveTo(800, 160, 792, 147); ctx.fill();
  ctx.strokeStyle = 'rgba(110,106,100,0.45)'; ctx.lineWidth = 0.8;
  for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(797 + i * 5, 164 + (i % 2) * 4); ctx.quadraticCurveTo(798 + i * 5, 180, 808 + (i - 3) * 1.6, 194 - Math.abs(i - 3) * 2); ctx.stroke(); }
  // Moustache.
  ctx.fillStyle = '#f0ede5'; ctx.beginPath(); ctx.moveTo(812, 153); ctx.quadraticCurveTo(800, 147, 794, 154); ctx.quadraticCurveTo(802, 156, 812, 156); ctx.quadraticCurveTo(822, 156, 830, 154); ctx.quadraticCurveTo(824, 147, 812, 153); ctx.fill();
  // Nose, brows, eyes, spectacles.
  ctx.strokeStyle = '#96674b'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(812, 136); ctx.lineTo(810, 148); ctx.quadraticCurveTo(813, 151, 816, 148); ctx.stroke();
  ctx.strokeStyle = '#8f8b83'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(797, 128); ctx.lineTo(807, 126); ctx.moveTo(818, 126); ctx.lineTo(828, 128); ctx.stroke();
  ctx.fillStyle = '#201814'; ctx.beginPath(); ctx.arc(803, 133, 1.9, 0, TAU); ctx.arc(822, 133, 1.9, 0, TAU); ctx.fill(); ctx.strokeStyle = '#e8b85a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(803, 134, 7.2, 0, TAU); ctx.moveTo(829.2, 134); ctx.arc(822, 134, 7.2, 0, TAU); ctx.moveTo(810.2, 134); ctx.lineTo(814.8, 134); ctx.moveTo(796, 133); ctx.lineTo(791, 131); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.beginPath(); ctx.arc(801, 132, 2, 0, TAU); ctx.fill();

  // Right arm holding a pocket watch.
  ctx.fillStyle = '#332d49'; ctx.beginPath(); ctx.moveTo(858, 208); ctx.quadraticCurveTo(884, 222, 872, 250); ctx.lineTo(852, 248); ctx.quadraticCurveTo(860, 228, 846, 216); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d4a27b'; ctx.beginPath(); ctx.ellipse(860, 244, 9, 7, -0.2, 0, TAU); ctx.fill();
  // Watch chain.
  ctx.strokeStyle = '#e8b85a'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(842, 236); ctx.quadraticCurveTo(850, 252, 856, 246); ctx.stroke();
  // Pocket watch.
  ctx.fillStyle = rg(ctx, 867, 243, 1, 15, [[0, '#fff2c0'], [0.45, '#e0ad52'], [0.85, '#8a5a20'], [1, '#4a2e10']]); ctx.beginPath(); ctx.arc(870, 250, 11.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f4ead2'; ctx.beginPath(); ctx.arc(870, 250, 8, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(870, 250); ctx.lineTo(870, 244); ctx.moveTo(870, 250); ctx.lineTo(875, 252); ctx.stroke();
  ctx.fillStyle = '#e0ad52'; ctx.beginPath(); ctx.arc(870, 237.5, 2.5, 0, TAU); ctx.fill();

  // Left side desk with gears.
  ctx.fillStyle = '#3a2518'; ctx.fillRect(c.x, 226, 92, 36); ctx.fillStyle = '#5a3a24'; ctx.fillRect(c.x, 224, 92, 3); const gear = (gx, gy, gr, teeth, rot) => {
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(rot);
    ctx.fillStyle = '#c9963f'; ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) { const rr2 = i % 2 ? gr : gr * 0.78; const a = (i / (teeth * 2)) * TAU; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
    ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(0, 0, gr * 0.32, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#7a501c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, gr * 0.58, 0, TAU); ctx.stroke(); ctx.restore();
  }; gear(738, 212, 13, 10, 0.2); gear(754, 224, 8, 8, 0.6); gear(724, 222, 6, 7, 0.1);
  // Painterly modelling: cheek shadow, brow shade, coat folds, warm glaze.
  ctx.fillStyle = 'rgba(90,50,30,0.20)'; ctx.beginPath(); ctx.ellipse(826, 142, 10, 18, 0.25, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,200,0.16)'; ctx.beginPath(); ctx.ellipse(802, 122, 9, 13, -0.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,55,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(800, 116); ctx.quadraticCurveTo(812, 113, 824, 116); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(798, 144); ctx.quadraticCurveTo(802, 150, 799, 154); ctx.moveTo(826, 144); ctx.quadraticCurveTo(822, 150, 825, 154); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1.2;
  for (const fx of [762, 778, 846, 862]) { ctx.beginPath(); ctx.moveTo(fx, 216); ctx.quadraticCurveTo(fx + 3, 240, fx - 2, 262); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(210,190,160,0.14)';
  for (const fx of [770, 854]) { ctx.beginPath(); ctx.moveTo(fx, 214); ctx.quadraticCurveTo(fx + 3, 238, fx - 1, 260); ctx.stroke(); }
  ctx.fillStyle = 'rgba(70,20,26,0.35)'; ctx.beginPath(); ctx.ellipse(812, 246, 13, 17, 0, 0, TAU); ctx.fill();
  // Curtain drape + book spines behind the sitter (scholar's study, not blank).
  ctx.fillStyle = 'rgba(88,26,38,0.5)'; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + 30, c.y); ctx.quadraticCurveTo(c.x + 16, c.y + 70, c.x + 24, c.y + 128); ctx.lineTo(c.x, c.y + 128); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(c.x + 7 + i * 8, c.y); ctx.quadraticCurveTo(c.x + 4 + i * 8, c.y + 64, c.x + 9 + i * 8, c.y + 126); ctx.stroke(); }
  // Paint texture strokes and ageing varnish.
  ctx.strokeStyle = 'rgba(255,220,160,0.06)'; ctx.lineWidth = 2; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(c.x + 8 + i * 24, c.y); ctx.lineTo(c.x + i * 24 - 8, c.y + c.h); ctx.stroke(); }
  ctx.fillStyle = rg(ctx, 812, 150, 60, 190, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(8,6,10,0.48)']]); ctx.fillRect(c.x, c.y, c.w, c.h);

  // Hidden UV ink: 7291.
  if (uv) {
    ctx.fillStyle = 'rgba(110,70,220,0.16)'; ctx.fillRect(c.x, c.y, c.w, c.h); ctx.fillStyle = 'rgba(120,240,255,0.10)'; ctx.beginPath(); ctx.ellipse(818, 168, 84, 45, -0.06, 0, TAU); ctx.fill();
    ctx.save();
    ctx.translate(818, 170); ctx.rotate(-0.07); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const pulse = 0.86 + 0.14 * Math.sin(t * 3.1); ctx.font = `bold 54px ${FONT.display}`;
    ctx.shadowColor = '#5fe6ff'; ctx.shadowBlur = 26 * pulse; ctx.fillStyle = `rgba(110,230,255,${0.35 + 0.15 * pulse})`; ctx.fillText('7291', 0, 0); ctx.shadowBlur = 10;
    ctx.strokeStyle = '#f2ffff'; ctx.lineWidth = 1.6; ctx.strokeText('7291', 0, 0); ctx.shadowBlur = 0; ctx.fillStyle = '#d7fbff'; ctx.fillText('7291', 0, 0); ctx.restore();
    // Fingerprint smudges under the glowing digits.
    ctx.strokeStyle = 'rgba(140,235,255,0.22)'; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(760 + i * 36, 200 + (i % 2) * 6, 14, 8, 0.2 * i, 0, TAU); ctx.stroke(); }
  }
  ctx.restore();
  // Canvas inner shadow & glass glare.
  ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 4; ctx.strokeRect(c.x - 1, c.y - 1, c.w + 2, c.h + 2);
  ctx.strokeStyle = 'rgba(20,12,6,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(c.x - 4, c.y - 4, c.w + 8, c.h + 8); ctx.save(); ctx.beginPath(); ctx.rect(c.x, c.y, c.w, c.h); ctx.clip();
  ctx.fillStyle = 'rgba(210,230,255,0.055)';
  ctx.beginPath(); ctx.moveTo(c.x + 22, c.y); ctx.lineTo(c.x + 70, c.y); ctx.lineTo(c.x + 140, c.y + c.h); ctx.lineTo(c.x + 92, c.y + c.h); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(c.x + 92, c.y); ctx.lineTo(c.x + 106, c.y); ctx.lineTo(c.x + 176, c.y + c.h); ctx.lineTo(c.x + 162, c.y + c.h); ctx.closePath(); ctx.fill(); ctx.restore();

  // Plaque — Est. 1847.
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, 784, 268, 74, 18, 3); ctx.fill(); ctx.fillStyle = lg(ctx, 0, 266, 0, 284, [[0, '#ffe9a8'], [0.4, '#d9a84a'], [0.75, '#a5732c'], [1, '#6b4514']]);
  rr(ctx, 782, 266, 72, 18, 3); ctx.fill(); ctx.strokeStyle = 'rgba(50,30,10,0.8)'; ctx.lineWidth = 1; rr(ctx, 784, 268, 68, 14, 2); ctx.stroke();
  ctx.fillStyle = '#fff2cf'; ctx.beginPath(); ctx.arc(787, 275, 1.6, 0, TAU); ctx.arc(849, 275, 1.6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a180a'; ctx.font = `bold 10.5px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Est. 1847', 818, 275.8);
}

// ---------- Wall safe ----------
function drawSafe(ctx, state, env) {
  const g = GEO.safe, e = easeInOut(clamp(env.safeOpen, 0, 1)); const cx = g.dialX, cy = g.dialY; ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, g.x - 2, g.y + 4, g.w + 12, g.h + 8, 8); ctx.fill();
  // Wall frame and recess.
  ctx.fillStyle = lg(ctx, g.x - 8, g.y - 8, g.x + g.w + 8, g.y + g.h + 8, [[0, '#8a6a34'], [0.35, '#4a3517'], [0.7, '#6e5527'], [1, '#2e2008']]);
  rr(ctx, g.x - 9, g.y - 9, g.w + 18, g.h + 18, 8); ctx.fill(); ctx.strokeStyle = 'rgba(255,226,160,0.45)'; ctx.lineWidth = 1.4; rr(ctx, g.x - 7, g.y - 7, g.w + 14, g.h + 14, 6); ctx.stroke();
  ctx.fillStyle = '#0a0c10'; rr(ctx, g.x, g.y, g.w, g.h, 5); ctx.fill();
  // Cavity interior.
  if (e > 0.02) {
    ctx.save();
    rr(ctx, g.x, g.y, g.w, g.h, 5); ctx.clip(); ctx.fillStyle = lg(ctx, g.x, g.y, g.x + g.w, g.y + g.h, [[0, '#07090c'], [0.55, '#161b22'], [1, '#0a0c10']]); ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.fillStyle = rg(ctx, g.x + g.w * 0.58, cy, 2, 72, [[0, 'rgba(255,214,120,0.42)'], [0.55, 'rgba(255,180,90,0.13)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(g.x, g.y + 62, g.w, 4); ctx.fillStyle = 'rgba(255,215,130,0.28)'; ctx.fillRect(g.x, g.y + 62, g.w, 1);
    // Tiny velvet cushion where the treasure rested.
    ctx.fillStyle = 'rgba(100,30,40,0.5)'; rr(ctx, g.x + 38, g.y + 66, 46, 12, 3); ctx.fill(); ctx.restore();
  }
  // Safe door, hinged on its left edge; it foreshortens as it swings open.
  ctx.save();
  const sx = Math.max(0.12, 1 - 0.88 * e); ctx.translate(g.x, -3 * e); ctx.scale(sx, 1); ctx.translate(-g.x, 0);
  if (e > 0.03) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, g.x + 2, g.y + 3, g.w - 2, g.h - 2, 5); ctx.fill(); }
  // Door slab.
  rr(ctx, g.x, g.y, g.w, g.h, 5); ctx.fillStyle = lg(ctx, g.x, g.y, g.x + g.w, g.y + g.h, [[0, '#5a4a38'], [0.25, '#3d3122'], [0.6, '#2c2318'], [0.85, '#3a2e1e'], [1, '#1c1409']]); ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,160,0.5)'; ctx.lineWidth = 1.5; rr(ctx, g.x + 2, g.y + 2, g.w - 4, g.h - 4, 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.4; rr(ctx, g.x + 6.5, g.y + 6.5, g.w - 13, g.h - 13, 3); ctx.stroke();
  // Brushed steel streaks.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.moveTo(g.x + 8, g.y + 10 + i * 8.4); ctx.lineTo(g.x + g.w - 8, g.y + 10 + i * 8.4); ctx.stroke(); }
  // Rivets.
  for (const [rx, ry] of [[g.x + 11, g.y + 11], [g.x + g.w - 11, g.y + 11], [g.x + 11, g.y + g.h - 11], [g.x + g.w - 11, g.y + g.h - 11]]) {
    ctx.fillStyle = '#e8b85a'; ctx.beginPath(); ctx.arc(rx, ry, 3.3, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,246,220,0.75)'; ctx.beginPath(); ctx.arc(rx - 0.8, ry - 0.8, 1.5, 0, TAU); ctx.fill();
  }
  // Hinges.
  for (const hy of [g.y + 24, g.y + g.h - 34]) {
    ctx.fillStyle = '#141a21'; rr(ctx, g.x - 2, hy, 8, 18, 2); ctx.fill(); ctx.fillStyle = 'rgba(190,210,235,0.35)'; ctx.fillRect(g.x + 1, hy + 2, 1.5, 14);
  }
  // Label plate.
  ctx.fillStyle = lg(ctx, 0, g.y + 10, 0, g.y + 24, [[0, '#ffe9a8'], [0.5, '#c9963f'], [1, '#7a521e']]); rr(ctx, cx - 22, g.y + 10, 44, 14, 2); ctx.fill();
  ctx.fillStyle = '#2a1a08'; ctx.font = `bold 8.5px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SAFE', cx, g.y + 17.6);
  // Status LED.
  const led = state.flags.safeOpened ? '#62e08a' : '#ff6b5e';
  ctx.fillStyle = led; ctx.shadowColor = led; ctx.shadowBlur = 6; ctx.beginPath(); ctx.arc(g.x + g.w - 16, g.y + 15, 2.6, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
  // Dial.
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(cx + 1.5, cy + 2.5, 26, 0, TAU); ctx.fill();
  ctx.fillStyle = rg(ctx, cx - 8, cy - 9, 2, 29, [[0, '#fff3c4'], [0.35, '#e0ad52'], [0.72, '#8a5c24'], [1, '#3a2610']]); ctx.beginPath(); ctx.arc(cx, cy, 25, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#151b22'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, 25, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#222a34'; ctx.lineWidth = 1.6; for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, r0 = 19.5, r1 = 23.5; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke();
  }
  ctx.fillStyle = rg(ctx, cx - 5, cy - 6, 1, 18, [[0, '#a5732c'], [0.45, '#4a3517'], [1, '#1c1206']]); ctx.beginPath(); ctx.arc(cx, cy, 16.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(cx, cy, 13.5, 3.5, 5.0); ctx.stroke();
  // Dial pointer notch.
  ctx.fillStyle = '#e8b85a'; ctx.beginPath(); ctx.moveTo(cx, cy - 18); ctx.lineTo(cx - 3.5, cy - 24); ctx.lineTo(cx + 3.5, cy - 24); ctx.closePath(); ctx.fill();
  // Handle below dial.
  ctx.fillStyle = '#0f141a'; rr(ctx, cx - 22, cy + 34, 44, 8, 3); ctx.fill(); ctx.fillStyle = lg(ctx, 0, cy + 34, 0, cy + 42, [[0, '#ffe7a8'], [0.45, '#c9963f'], [1, '#6b4518']]);
  rr(ctx, cx - 20, cy + 35, 40, 6, 3); ctx.fill(); ctx.fillStyle = '#3a2610'; ctx.beginPath(); ctx.arc(cx - 15, cy + 38, 2.2, 0, TAU); ctx.arc(cx + 15, cy + 38, 2.2, 0, TAU); ctx.fill(); ctx.restore();
  if (e > 0.02) {
    // Bright lip on the opened doorway.
    ctx.strokeStyle = `rgba(255,220,140,${0.35 * e})`; ctx.lineWidth = 2.5; rr(ctx, g.x, g.y, g.w, g.h, 5); ctx.stroke();
  }
}

// ---------- Vent panel & fuse box ----------
function drawVent(ctx, state, env) {
  const g = GEO.vent, e = easeInOut(clamp(env.ventOpen, 0, 1)); ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, g.x - 2, g.y + 2, g.w + 6, g.h + 6, 3); ctx.fill();
  ctx.fillStyle = '#080b10'; rr(ctx, g.x, g.y, g.w, g.h, 2); ctx.fill(); if (e > 0.02) {
    ctx.fillStyle = lg(ctx, g.x, g.y, g.x + g.w, g.y + g.h, [[0, '#04060a'], [0.5, '#131c26'], [1, '#070a0f']]); ctx.fillRect(g.x + 2, g.y + 2, g.w - 4, g.h - 4);
    ctx.fillStyle = 'rgba(90,180,200,0.12)'; ctx.beginPath(); ctx.ellipse(g.x + 27, g.y + 34, 18, 22, 0, 0, TAU); ctx.fill();
  }
  ctx.save();
  // Panel swings from its bottom-left hinge.
  ctx.translate(g.x, g.y + g.h - 2); ctx.rotate(-0.62 * e); ctx.translate(-2 * e, -g.h * (1 - e) - 2 * e); if (e > 0.03) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, 2, 3, g.w, g.h, 3); ctx.fill(); }
  ctx.fillStyle = lg(ctx, 0, 0, g.w, g.h, [[0, '#8a6a34'], [0.4, '#5e471f'], [0.75, '#42300f'], [1, '#6e5527']]); rr(ctx, 0, 0, g.w, g.h, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,160,0.45)'; ctx.lineWidth = 1.2; rr(ctx, 1.5, 1.5, g.w - 3, g.h - 3, 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; rr(ctx, 5, 5, g.w - 10, g.h - 10, 2); ctx.stroke();
  // Louvres.
  for (let i = 0; i < 6; i++) {
    const ly = 11 + i * 7.2; ctx.fillStyle = 'rgba(0,0,0,0.65)'; rr(ctx, 9, ly, g.w - 18, 4.4, 2); ctx.fill(); ctx.fillStyle = 'rgba(255,226,160,0.5)'; ctx.fillRect(10, ly + 3.5, g.w - 20, 1.3);
  }
  // Screws.
  for (const [sx, sy] of [[6, 6], [g.w - 6, 6], [6, g.h - 6], [g.w - 6, g.h - 6]]) {
    ctx.fillStyle = '#c9963f'; ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a2610'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx - 1.6, sy - 1); ctx.lineTo(sx + 1.6, sy + 1); ctx.stroke();
  }
  ctx.restore();
}

function drawFuseBox(ctx, state, t) {
  const g = GEO.fusebox, on = state.flags.powerOn; ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, g.x + 3, g.y + 5, g.w, g.h, 4); ctx.fill();
  // Wooden cabinet carcass with a brass inner plate (matches the study).
  ctx.fillStyle = lg(ctx, g.x, g.y, g.x + g.w, g.y + g.h, [[0, '#7a4a26'], [0.3, '#54331a'], [0.7, '#3a2210'], [1, '#241408']]); rr(ctx, g.x, g.y, g.w, g.h, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.4)'; ctx.lineWidth = 1.3; rr(ctx, g.x + 1.5, g.y + 1.5, g.w - 3, g.h - 3, 3); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(g.x + 3, g.y + 14 + i * 20); ctx.quadraticCurveTo(g.x + g.w / 2, g.y + 17 + i * 20, g.x + g.w - 3, g.y + 14 + i * 20); ctx.stroke(); }
  ctx.fillStyle = lg(ctx, g.x + 6, g.y + 6, g.x + g.w - 6, g.y + g.h - 6, [[0, '#8a6a34'], [0.5, '#5e471f'], [1, '#6e5527']]); rr(ctx, g.x + 6, g.y + 6, g.w - 12, g.h - 12, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(255,236,180,0.35)'; ctx.lineWidth = 1; rr(ctx, g.x + 7.5, g.y + 7.5, g.w - 15, g.h - 15, 2.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; rr(ctx, g.x + 6, g.y + 6, g.w - 12, g.h - 12, 3); ctx.stroke();
  // Label.
  ctx.fillStyle = on ? '#eaffef' : '#ffe9b8'; ctx.font = `bold 8.5px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('FUSE BOX', g.x + g.w / 2, g.y + 17);
  ctx.strokeStyle = 'rgba(232,184,90,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(g.x + 11, g.y + 24); ctx.lineTo(g.x + g.w - 11, g.y + 24); ctx.stroke();
  // Fuse window.
  const vx = g.x + 16, vy = g.y + 34, vw = 26, vh = 28; ctx.fillStyle = '#070b0e'; rr(ctx, vx, vy, vw, vh, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,160,0.65)'; ctx.lineWidth = 1.6; rr(ctx, vx, vy, vw, vh, 4); ctx.stroke(); if (on) {
    ctx.fillStyle = rg(ctx, vx + vw / 2, vy + vh / 2, 1, 20, [[0, 'rgba(180,255,210,0.95)'], [0.45, 'rgba(60,200,150,0.55)'], [1, 'rgba(10,40,40,0.2)']]);
    rr(ctx, vx + 2, vy + 2, vw - 4, vh - 4, 3); ctx.fill();
  }
  // Fuse inside.
  ctx.save();
  ctx.translate(vx + vw / 2, vy + vh / 2); ctx.rotate(0.0); ctx.fillStyle = on ? '#f2efe0' : '#8d8a80'; rr(ctx, -6, -12, 12, 24, 3); ctx.fill();
  ctx.fillStyle = on ? '#74f0d0' : '#3c4a4c'; rr(ctx, -4, -6, 8, 12, 2); ctx.fill();
  ctx.fillStyle = on ? '#ffe2a0' : '#7a6a4a'; rr(ctx, -8, -14, 16, 5, 2); ctx.fill(); rr(ctx, -8, 9, 16, 5, 2); ctx.fill();
  if (on) { ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(0, -1); ctx.lineTo(-1, 1); ctx.lineTo(2, 4); ctx.stroke(); }
  ctx.restore();
  if (!on) { ctx.strokeStyle = 'rgba(255,90,80,0.65)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(vx + 7, vy + 8); ctx.lineTo(vx + 19, vy + 20); ctx.moveTo(vx + 19, vy + 8); ctx.lineTo(vx + 7, vy + 20); ctx.stroke(); }
  // Breaker lever on the right.
  const lx = g.x + 50, ly = g.y + 52; ctx.fillStyle = '#0a0d11'; rr(ctx, lx - 6, ly - 18, 12, 36, 5); ctx.fill();
  ctx.fillStyle = lg(ctx, lx - 4, 0, lx + 4, 0, [[0, '#8a5a20'], [0.4, '#ffe2a0'], [1, '#7a501c']]); rr(ctx, lx - 4, on ? ly - 16 : ly + 2, 8, 14, 3); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(lx - 4, on ? ly : ly + 3, 8, 2);
  // Status LEDs.
  const l1 = on ? '#62e08a' : '#ff6b5e', l2 = on ? '#7fe7ff' : '#57302c'; for (const [px, py, col] of [[g.x + 14, g.y + g.h - 16, l1], [g.x + 26, g.y + g.h - 16, l2]]) {
    ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = on ? 7 : 3; ctx.beginPath(); ctx.arc(px, py, 2.6, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
  }
  // Engraved brass lightning plate (no modern warning sticker).
  ctx.fillStyle = lg(ctx, 0, g.y + g.h - 28, 0, g.y + g.h - 9, [[0, '#ffe9a8'], [0.5, '#c9963f'], [1, '#7a521e']]);
  ctx.beginPath(); ctx.arc(g.x + g.w - 20, g.y + g.h - 18, 9.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(58,38,12,0.85)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(g.x + g.w - 20, g.y + g.h - 18, 8.6, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#3a2610'; ctx.beginPath();
  const bx0 = g.x + g.w - 20, by0 = g.y + g.h - 18;
  ctx.moveTo(bx0 + 2.5, by0 - 6); ctx.lineTo(bx0 - 3, by0 + 1); ctx.lineTo(bx0 - 0.2, by0 + 1); ctx.lineTo(bx0 - 2.5, by0 + 6); ctx.lineTo(bx0 + 3, by0 - 1); ctx.lineTo(bx0 + 0.2, by0 - 1); ctx.closePath(); ctx.fill();
  // Corner screws.
  for (const [sx, sy] of [[g.x + 5, g.y + 5], [g.x + g.w - 5, g.y + 5], [g.x + 5, g.y + g.h - 5], [g.x + g.w - 5, g.y + g.h - 5]]) {
    ctx.fillStyle = '#e8b85a'; ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a2610'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(sx - 1.4, sy); ctx.lineTo(sx + 1.4, sy); ctx.stroke();
  }
  if (on) {
    ctx.strokeStyle = `rgba(123,224,138,${0.35 + 0.15 * Math.sin(t * 3)})`; ctx.lineWidth = 1.8; rr(ctx, g.x, g.y, g.w, g.h, 4); ctx.stroke();
  }
}

// ---------- Telescope ----------
function drawTelescope(ctx, env) {
  const { t, reduced } = env; const hub = { x: 938, y: 458 }; ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(938, 600, 62, 10, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(938, 596, 44, 7, 0, 0, TAU); ctx.fill();
  // Tripod legs.
  const drawLeg = (x0, y0, x1, y1, w0, w1, dark) => {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len; ctx.beginPath(); ctx.moveTo(x0 + nx * w0, y0 + ny * w0); ctx.lineTo(x1 + nx * w1, y1 + ny * w1);
    ctx.lineTo(x1 - nx * w1, y1 - ny * w1); ctx.lineTo(x0 - nx * w0, y0 - ny * w0); ctx.closePath();
    ctx.fillStyle = dark ? lg(ctx, x0, y0, x1, y1, [[0, '#22120b'], [1, '#3a2013']]) : lg(ctx, x0 - 4, 0, x0 + 8, 0, [[0, '#3a1e12'], [0.45, '#8a5631'], [1, '#2a140c']]); ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,150,0.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.fillStyle = '#c9963f'; ctx.beginPath(); ctx.ellipse(x1, y1 + 1, 6, 3.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,235,180,0.5)'; ctx.beginPath(); ctx.ellipse(x1 - 1.5, y1, 2.5, 1.2, 0, 0, TAU); ctx.fill();
  }; drawLeg(hub.x, hub.y + 4, 938, 594, 4.5, 2.6, true); drawLeg(hub.x, hub.y + 4, 902, 590, 5.5, 3.2, false); drawLeg(hub.x, hub.y + 4, 976, 590, 5.5, 3.2, false);
  // Cross brace and hub.
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(915, 540); ctx.lineTo(963, 540); ctx.stroke();
  ctx.fillStyle = rg(ctx, hub.x - 3, hub.y - 15, 1, 11, [[0, '#fff0b8'], [0.5, '#d9a84a'], [1, '#5a3812']]); ctx.beginPath(); ctx.arc(hub.x, hub.y + 12, 7, 0, TAU); ctx.fill();
  // Barrel.
  const cx = 933, cy = 432, ang = Math.atan2(-0.94, -0.35); ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(ctx, -108, -8, 224, 30, 14); ctx.fill();
  // Main tube.
  ctx.fillStyle = lg(ctx, 0, -13, 0, 13, [[0, '#5a3a16'], [0.2, '#f7d88c'], [0.45, '#d9a84a'], [0.75, '#8a5c24'], [1, '#3a2410']]); rr(ctx, -102, -12, 204, 24, 6); ctx.fill();
  // Objective bell.
  ctx.fillStyle = lg(ctx, 0, -17, 0, 17, [[0, '#6b4518'], [0.22, '#ffe7a8'], [0.5, '#d0a04a'], [0.8, '#7a501c'], [1, '#34200c']]); rr(ctx, -114, -16, 36, 32, 5); ctx.fill();
  // Eyepiece.
  ctx.fillStyle = lg(ctx, 0, -9, 0, 9, [[0, '#4a2e10'], [0.3, '#e8b85a'], [0.7, '#8a5c24'], [1, '#2a1a0c']]); rr(ctx, 94, -8, 22, 16, 3); ctx.fill(); rr(ctx, 108, -10, 12, 20, 3); ctx.fill();
  // Bands and rivets.
  for (const bx of [-62, 8, 62]) {
    ctx.fillStyle = lg(ctx, 0, -14, 0, 14, [[0, '#8a5c24'], [0.3, '#fff0b8'], [0.6, '#c9963f'], [1, '#4a2e10']]); rr(ctx, bx - 5, -14, 10, 28, 3); ctx.fill();
    ctx.fillStyle = '#3a2610'; ctx.beginPath(); ctx.arc(bx, -9, 1.5, 0, TAU); ctx.arc(bx, 9, 1.5, 0, TAU); ctx.fill();
  }
  // Specular streak along the tube.
  ctx.fillStyle = 'rgba(255,250,220,0.35)'; rr(ctx, -90, -9.5, 176, 3.2, 2); ctx.fill();
  // Finder scope.
  ctx.fillStyle = '#8a5c24'; rr(ctx, -34, -24, 70, 6, 3); ctx.fill(); ctx.fillStyle = '#ffe2a0'; ctx.fillRect(-38, -25.5, 8, 9); ctx.fillRect(42, -25.5, 8, 9);
  ctx.fillStyle = '#c9963f'; ctx.fillRect(-18, -18, 3, 7); ctx.fillRect(20, -18, 3, 7);
  // Lens glass at objective end.
  ctx.fillStyle = rg(ctx, -111, -4, 1, 18, [[0, '#d9f4ff'], [0.4, '#5a9fc4'], [0.8, '#1a3a5a'], [1, '#081522']]); ctx.beginPath(); ctx.ellipse(-114, 0, 4.5, 15, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#f7d88c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(-114, 0, 4.5, 15, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.beginPath(); ctx.ellipse(-115.5, -6, 1.5, 4.5, 0.2, 0, TAU); ctx.fill();
  // Focus knob.
  ctx.fillStyle = '#6b4518'; rr(ctx, 28, 12, 10, 7, 2); ctx.fill(); ctx.fillStyle = '#f0c56c'; ctx.beginPath(); ctx.arc(33, 20, 4.5, 0, TAU); ctx.fill();
  // Twinkle on lens (suggests looking skyward / at the painting).
  const tw = 0.5 + 0.5 * Math.sin(t * 2.2 + 1); ctx.strokeStyle = `rgba(220,245,255,${0.25 + 0.5 * tw})`; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-124, -4); ctx.lineTo(-104, -4); ctx.moveTo(-114, -14); ctx.lineTo(-114, 6); ctx.stroke(); ctx.restore();
  // Yoke connecting hub to tube.
  ctx.strokeStyle = '#7a521e'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(933, 442); ctx.lineTo(938, 468); ctx.stroke(); ctx.strokeStyle = '#e8b85a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(933, 442); ctx.lineTo(938, 468); ctx.stroke();
}

// ---------- Potted plant ----------
function drawPlant(ctx, state, env) {
  const { t, reduced } = env; const g = GEO.plant, cx = g.cx; ctx.fillStyle = 'rgba(0,0,0,0.52)'; ctx.beginPath(); ctx.ellipse(cx + 3, 603, 40, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(cx, 599, 28, 6, 0, 0, TAU); ctx.fill(); const leaves = [
    { a: -162, l: 46, w: 12, back: true }, { a: -146, l: 60, w: 14, back: true },
    { a: -104, l: 76, w: 18, back: true }, { a: -34, l: 52, w: 13, back: true },
    { a: -16, l: 42, w: 11, back: true }, { a: -130, l: 68, w: 15 },
    { a: -80, l: 80, w: 18 }, { a: -54, l: 70, w: 15 }, { a: -114, l: 58, w: 14 },
    { a: -66, l: 52, w: 13 }, { a: -44, l: 44, w: 11 },
  ]; ctx.save(); ctx.translate(cx, g.y + 2); leaves.forEach((lf, i) => {
    const sway = Math.sin(t * 1.15 + i * 1.37) * 0.045 * (reduced ? 0.25 : 1); const a = (lf.a * Math.PI) / 180 + sway; const L = lf.l, W = lf.w; ctx.save(); ctx.rotate(a);
    const gx = ctx.createLinearGradient(0, 0, L, 0); if (lf.back) { gx.addColorStop(0, '#0e3a24'); gx.addColorStop(0.55, '#1c5a36'); gx.addColorStop(1, '#14442c'); }
    else { gx.addColorStop(0, '#164a2a'); gx.addColorStop(0.35, '#2c8a4d'); gx.addColorStop(0.75, '#4bb365'); gx.addColorStop(1, '#2a7a46'); }
    ctx.fillStyle = gx; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(L * 0.25, -W * 0.95, L * 0.72, -W * 0.8, L, 0); ctx.bezierCurveTo(L * 0.72, W * 0.8, L * 0.25, W * 0.95, 0, 0); ctx.fill();
    // Rib and veins.
    ctx.strokeStyle = lf.back ? 'rgba(120,190,140,0.28)' : 'rgba(190,235,170,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.quadraticCurveTo(L * 0.5, -W * 0.12, L * 0.97, 0); ctx.stroke();
    ctx.lineWidth = 0.8; ctx.strokeStyle = lf.back ? 'rgba(120,190,140,0.16)' : 'rgba(180,230,160,0.3)'; for (let k = 1; k <= 4; k++) {
      const px = (k / 5) * L; ctx.beginPath(); ctx.moveTo(px, 0); ctx.quadraticCurveTo(px + L * 0.08, -W * 0.42, px + L * 0.17, -W * 0.66); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.quadraticCurveTo(px + L * 0.08, W * 0.42, px + L * 0.17, W * 0.66); ctx.stroke();
    }
    // Highlight.
    ctx.fillStyle = 'rgba(230,255,200,0.12)';
    ctx.beginPath(); ctx.moveTo(L * 0.2, -W * 0.55); ctx.quadraticCurveTo(L * 0.5, -W * 0.75, L * 0.8, -W * 0.25); ctx.quadraticCurveTo(L * 0.5, -W * 0.4, L * 0.2, -W * 0.55); ctx.fill(); ctx.restore();
  }); ctx.restore();
  // Pot.
  ctx.fillStyle = lg(ctx, cx - 34, 0, cx + 34, 0, [[0, '#5a2816'], [0.28, '#c26a3e'], [0.5, '#e08a58'], [0.78, '#9c4a28'], [1, '#4a1f10']]);
  ctx.beginPath(); ctx.moveTo(cx - 27, g.y + 10); ctx.lineTo(cx + 27, g.y + 10); ctx.lineTo(cx + 20, g.y + g.h - 2); ctx.quadraticCurveTo(cx, g.y + g.h + 4, cx - 20, g.y + g.h - 2); ctx.closePath(); ctx.fill();
  // Decorative band.
  ctx.fillStyle = 'rgba(60,24,12,0.55)'; ctx.beginPath(); ctx.moveTo(cx - 25, g.y + 30); ctx.lineTo(cx + 25, g.y + 30); ctx.lineTo(cx + 23.5, g.y + 40); ctx.lineTo(cx - 23.5, g.y + 40); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(240,200,120,0.6)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx - 24, g.y + 35); ctx.lineTo(cx + 24, g.y + 35); ctx.stroke();
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(cx + i * 6.5, g.y + 35, 1.6, 0, TAU); ctx.stroke(); }
  // Rim.
  ctx.fillStyle = lg(ctx, cx - 36, 0, cx + 36, 0, [[0, '#6b311b'], [0.3, '#e08a58'], [0.55, '#f0a070'], [0.8, '#a8502c'], [1, '#5a2816']]); rr(ctx, cx - 34, g.y, 68, 13, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,180,0.3)'; rr(ctx, cx - 30, g.y + 1.6, 42, 2.4, 1.2); ctx.fill();
  // Soil.
  ctx.fillStyle = '#2a1810'; ctx.beginPath(); ctx.ellipse(cx, g.y + 2.5, 26, 4.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(110,74,48,0.6)'; ctx.beginPath(); ctx.ellipse(cx - 8, g.y + 1.5, 12, 2, 0, 0, TAU); ctx.fill();
  // Little clue glimmer before the key is found.
  if (!state.flags.plantSearched) {
    const p = 0.55 + 0.45 * Math.sin(t * 2.6); ctx.save(); ctx.globalAlpha = 0.45 + 0.5 * p; ctx.fillStyle = '#ffe2a0'; ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = 8;
    starPath(ctx, cx - 10, g.y - 2, 4.5, 1.5, 4, t * 0.6); ctx.fill(); ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx - 4, g.y + 2, 9, 2.6, 0, 0, TAU); ctx.fill();
  }
}

// ---------- Wall sconce ----------
function drawSconce(ctx, env) {
  const { t, reduced } = env, { x, y } = GEO.sconce;
  // Backplate.
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 20, 15, 28, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = lg(ctx, x - 14, 0, x + 14, 0, [[0, '#5a3812'], [0.35, '#f3cf7c'], [0.6, '#c9963f'], [1, '#6b4514']]);
  ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.quadraticCurveTo(x + 16, y + 12, x + 11, y + 26); ctx.quadraticCurveTo(x + 6, y + 42, x, y + 46); ctx.quadraticCurveTo(x - 6, y + 42, x - 11, y + 26); ctx.quadraticCurveTo(x - 16, y + 12, x, y + 2); ctx.fill();
  ctx.strokeStyle = 'rgba(70,42,12,0.7)'; ctx.lineWidth = 1; ctx.stroke();
  // Scroll arms.
  ctx.strokeStyle = '#c9963f'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 10, y + 24); ctx.quadraticCurveTo(x - 24, y + 30, x - 14, y + 12); ctx.moveTo(x + 10, y + 24); ctx.quadraticCurveTo(x + 24, y + 30, x + 14, y + 12); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,190,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 10, y + 23); ctx.quadraticCurveTo(x - 22, y + 28, x - 14, y + 13); ctx.stroke();
  for (const [fx, fy] of [[x - 14, y + 12], [x + 14, y + 12]]) {
    // Cup and candle.
    ctx.fillStyle = '#c9963f'; ctx.beginPath(); ctx.ellipse(fx, fy + 1, 8, 3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = lg(ctx, fx - 5, 0, fx + 5, 0, [[0, '#c9b58a'], [0.5, '#fff6dd'], [1, '#a58c62']]);
    ctx.fillRect(fx - 4, fy - 22, 8, 22); ctx.beginPath(); ctx.ellipse(fx, fy - 22, 4, 1.6, 0, 0, TAU); ctx.fill();
    // Flame.
    const wob = reduced ? 0 : Math.sin(t * 10 + fx) * 0.8, fh = 11 + (reduced ? 0 : Math.sin(t * 13 + fx * 2) * 1.2); ctx.fillStyle = 'rgba(255,150,40,0.9)';
    ctx.beginPath(); ctx.moveTo(fx, fy - 22); ctx.bezierCurveTo(fx - 5.5, fy - 28, fx - 2.5, fy - 22 - fh * 0.6, fx + wob, fy - 22 - fh); ctx.bezierCurveTo(fx + 4.5, fy - 22 - fh * 0.55, fx + 5.5, fy - 28, fx, fy - 22); ctx.fill();
    ctx.fillStyle = '#ffeaa4';
    ctx.beginPath(); ctx.moveTo(fx, fy - 22); ctx.bezierCurveTo(fx - 2.6, fy - 26, fx - 1, fy - 25 - fh * 0.3, fx + wob * 0.5, fy - 22 - fh * 0.62); ctx.bezierCurveTo(fx + 2, fy - 26, fx + 2.6, fy - 26, fx, fy - 22); ctx.fill();
    // Drip pan.
    ctx.fillStyle = '#e8b85a'; ctx.beginPath(); ctx.ellipse(fx, fy, 7, 2.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,245,200,0.55)'; ctx.beginPath(); ctx.ellipse(fx - 1.5, fy - 0.8, 3.5, 1, 0, 0, TAU); ctx.fill();
  }
  // Wax drips.
  ctx.fillStyle = 'rgba(255,246,220,0.8)'; ctx.beginPath(); ctx.ellipse(x - 14, y - 12, 2, 4, 0, 0, TAU); ctx.ellipse(x + 15, y - 15, 1.6, 3.5, 0, 0, TAU); ctx.fill();
}

// ---------- Heavy door with three locks ----------
function drawLockPlate(ctx, kind, open, t) {
  const L = GEO.doorLocks[kind], cx = L.cx, cy = L.cy, w = L.w, h = L.h, x = cx - w / 2, y = cy - h / 2; const silver = kind === 'silver'; ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x + 2, y + 3, w, h, 7); ctx.fill(); ctx.fillStyle = silver
    ? lg(ctx, x, y, x + w, y + h, [[0, '#6c7886'], [0.22, '#eef3f8'], [0.48, '#b6c3d0'], [0.75, '#7c8997'], [1, '#3e4854']])
    : lg(ctx, x, y, x + w, y + h, [[0, '#7a501c'], [0.22, '#ffe8a4'], [0.48, '#e0ad52'], [0.75, '#b07a2c'], [1, '#573810']]); rr(ctx, x, y, w, h, 7); ctx.fill();
  ctx.strokeStyle = silver ? 'rgba(255,255,255,0.65)' : 'rgba(255,246,200,0.65)'; ctx.lineWidth = 1.3; rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 6); ctx.stroke();
  ctx.strokeStyle = 'rgba(20,16,12,0.65)'; ctx.lineWidth = 1.1; rr(ctx, x + 5, y + 5, w - 10, h - 10, 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(20,16,12,0.28)'; rr(ctx, x + 8.5, y + 8.5, w - 17, h - 17, 3); ctx.stroke();
  // Corner screws.
  for (const [sx, sy] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) {
    ctx.fillStyle = 'rgba(30,26,22,0.65)'; ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(sx - 0.6, sy - 0.6, 0.8, 0, TAU); ctx.fill();
  }
  // Label.
  const ink = silver ? '#1d2732' : '#2e1c08'; ctx.fillStyle = ink; ctx.font = `bold 7px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(silver ? 'SILVER' : 'GOLD', cx, cy - 16.5);
  ctx.strokeStyle = hexA(ink, 0.4); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(cx - 18, cy - 11.5); ctx.lineTo(cx + 18, cy - 11.5); ctx.stroke();
  // Keyhole.
  const ky = cy + 5; ctx.fillStyle = 'rgba(15,14,18,0.7)'; ctx.beginPath(); ctx.arc(cx, ky, 6.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#0a0c12'; ctx.beginPath(); ctx.arc(cx, ky, 4.8, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - 2.7, ky + 2); ctx.lineTo(cx + 2.7, ky + 2); ctx.lineTo(cx + 3.8, ky + 11); ctx.lineTo(cx - 3.8, ky + 11); ctx.closePath(); ctx.fill(); if (open) {
    ctx.strokeStyle = 'rgba(123,224,138,0.95)'; ctx.lineWidth = 1.7; ctx.shadowColor = '#62e08a'; ctx.shadowBlur = 7; ctx.beginPath(); ctx.arc(cx, ky, 7.2, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 3, ky + 7); ctx.lineTo(cx + 3, ky + 7); ctx.lineTo(cx + 4.2, ky + 12.5); ctx.lineTo(cx - 4.2, ky + 12.5); ctx.closePath(); ctx.stroke(); ctx.shadowBlur = 0;
  } else {
    // Closed lock glints gently to draw the eye.
    const gl = 0.45 + 0.35 * Math.sin(t * (silver ? 2.3 : 2.0) + (silver ? 0 : 1.4)); ctx.strokeStyle = silver ? `rgba(230,244,255,${gl})` : `rgba(255,224,150,${gl})`;
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, ky, 7, 3.4, 5.4); ctx.stroke();
  }
  // Status bolt on the right edge.
  const bx = x + w - 13, by = y + 30; ctx.fillStyle = '#15191f'; rr(ctx, bx - 4, by - 9, 8, 18, 3); ctx.fill(); ctx.fillStyle = open ? '#6ee68c' : (silver ? '#ff6558' : '#ff8a5c');
  if (open) { ctx.shadowColor = '#62e08a'; ctx.shadowBlur = 8; }
  ctx.beginPath(); ctx.arc(bx, by + (open ? -4 : 4), 2.8, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.restore();
}

function drawKeypadLock(ctx, open, powered, t) {
  const L = GEO.doorLocks.keypad, cx = L.cx, x = cx - 43, y = 310, w = 86, h = 98; ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x + 2, y + 3, w, h, 9); ctx.fill();
  ctx.fillStyle = lg(ctx, x, y, x + w, y + h, [[0, '#596270'], [0.25, '#2e3640'], [0.6, '#1b2028'], [1, '#39424e']]); rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(200,220,240,0.4)'; ctx.lineWidth = 1.4; rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 8); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 5, y + 5, w - 10, h - 10, 6); ctx.stroke();
  // Screws.
  for (const [sx, sy] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) {
    ctx.fillStyle = 'rgba(160,180,200,0.5)'; ctx.beginPath(); ctx.arc(sx, sy, 2, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(sx - 1.6, sy - 0.4, 3.2, 0.8);
  }
  // LCD screen.
  const sx = x + 10, sy = y + 10, sw = w - 20, sh = 29; ctx.fillStyle = '#050a0c'; rr(ctx, sx, sy, sw, sh, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(120,160,180,0.4)'; ctx.lineWidth = 1.3; rr(ctx, sx, sy, sw, sh, 5); ctx.stroke(); if (powered) {
    const col = open ? '#7dffb2' : '#7fe7ff'; ctx.fillStyle = lg(ctx, 0, sy, 0, sy + sh, open ? [[0, '#0d3b2c'], [1, '#082018']] : [[0, '#0c3140'], [1, '#061a22']]);
    rr(ctx, sx + 2, sy + 2, sw - 4, sh - 4, 4); ctx.fill(); ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 6 + 3 * Math.sin(t * 2.6);
    ctx.fillStyle = col; ctx.font = `bold 11px ${FONT.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(open ? 'OPEN' : 'LOCKED', cx, sy + 11); ctx.font = `bold 8px ${FONT.mono}`;
    ctx.fillText(open ? '✓ ✓ ✓ ✓' : '• • • •', cx, sy + 22); ctx.restore();
    // Screen glass glare.
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.moveTo(sx + 4, sy + 2); ctx.lineTo(sx + 20, sy + 2); ctx.lineTo(sx + 12, sy + sh - 2); ctx.lineTo(sx - 4 + 4, sy + sh - 2); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#0a0d11'; rr(ctx, sx + 2, sy + 2, sw - 4, sh - 4, 4); ctx.fill(); ctx.fillStyle = '#6b2a26'; ctx.beginPath(); ctx.arc(sx + 9, sy + 9, 2.2, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(130,145,160,0.35)'; ctx.font = `bold 7px ${FONT.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('- - - -', cx + 4, sy + 15);
  }
  // 12 keys.
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']; const kw = 16, kh = 9.5, gx = 6, gy = 3.2, startX = cx - (3 * kw + 2 * gx) / 2, startY = y + 44;
  for (let i = 0; i < 12; i++) {
    const col = i % 3, row = Math.floor(i / 3); const kx = startX + col * (kw + gx), ky = startY + row * (kh + gy);
    ctx.fillStyle = powered ? lg(ctx, 0, ky, 0, ky + kh, [[0, '#7f95a2'], [0.25, '#465a66'], [1, '#26343d']]) : '#1b222a'; rr(ctx, kx, ky, kw, kh, 2.4); ctx.fill(); if (powered) {
      ctx.fillStyle = 'rgba(190,240,255,0.28)'; ctx.fillRect(kx + 1.5, ky + 0.8, kw - 3, 1);
      ctx.fillStyle = '#0b161c'; ctx.font = `bold 6.5px ${FONT.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(digits[i], kx + kw / 2, ky + kh / 2 + 0.6);
    }
  }
  // Tiny label.
  ctx.fillStyle = powered ? 'rgba(190,235,245,0.85)' : 'rgba(130,145,160,0.55)'; ctx.font = `bold 5.8px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('KEYPAD · LOCK 3', cx, y + h - 8.5); ctx.restore();
}

function drawDoorHandle(ctx) {
  const hx = 1228; ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, hx - 9, 322, 22, 82, 9); ctx.fill();
  ctx.fillStyle = lg(ctx, hx - 12, 0, hx + 12, 0, [[0, '#5a3812'], [0.35, '#f3cf7c'], [0.6, '#c9963f'], [1, '#6b4514']]); rr(ctx, hx - 11, 320, 22, 80, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(50,30,10,0.7)'; ctx.lineWidth = 1; rr(ctx, hx - 8.5, 322.5, 17, 75, 7); ctx.stroke();
  ctx.fillStyle = '#4a2e10'; ctx.beginPath(); ctx.arc(hx, 328, 2, 0, TAU); ctx.arc(hx, 392, 2, 0, TAU); ctx.fill();
  // Lever.
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, hx - 2, 340, 10, 48, 5); ctx.fill(); ctx.fillStyle = lg(ctx, hx - 4, 0, hx + 8, 0, [[0, '#7a501c'], [0.3, '#fff0b8'], [0.55, '#e0ad52'], [1, '#6b4514']]);
  rr(ctx, hx - 4, 336, 11, 50, 5); ctx.fill(); ctx.beginPath(); ctx.arc(hx + 1.5, 346, 8.5, 0, TAU); ctx.fill();
  ctx.fillStyle = rg(ctx, hx - 1, 343, 0.5, 5, [[0, '#fff6d6'], [0.6, '#d9a84a'], [1, '#7a501c']]); ctx.beginPath(); ctx.arc(hx + 1.5, 346, 4.6, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,250,220,0.5)'; rr(ctx, hx + 1, 354, 1.6, 28, 1); ctx.fill();
}

function paintDoorPortal(ctx, open, t) {
  const d = GEO.door, x = d.slabX, y = d.slabY, w = d.slabW, h = d.slabH; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.globalAlpha = clamp(open * 1.2, 0, 1);
  ctx.fillStyle = lg(ctx, x, y, x + w, y + h, [[0, '#3c2a20'], [0.22, '#d99a4e'], [0.5, '#fff4cf'], [0.72, '#ffd47e'], [1, '#7d4a22']]); ctx.fillRect(x, y, w, h);
  // Bright heart of the doorway.
  ctx.fillStyle = rg(ctx, 1184, 318, 6, 210, [[0, 'rgba(255,255,245,0.95)'], [0.35, 'rgba(255,240,190,0.75)'], [0.7, 'rgba(255,200,110,0.25)'], [1, 'rgba(255,180,90,0)']]); ctx.fillRect(x, y, w, h);
  // A hint of the street beyond: rooftops, far spire, horizon glow.
  ctx.fillStyle = 'rgba(84,48,24,0.5)';
  ctx.beginPath(); ctx.moveTo(x, 442); ctx.lineTo(x + 18, 426); ctx.lineTo(x + 38, 436); ctx.lineTo(x + 56, 412); ctx.lineTo(x + 72, 428); ctx.lineTo(x + 92, 420); ctx.lineTo(x + 108, 438); ctx.lineTo(x + 128, 416); ctx.lineTo(x + 148, 430); ctx.lineTo(x + w, 426); ctx.lineTo(x + w, 506); ctx.lineTo(x, 506); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,244,205,0.65)'; ctx.fillRect(x, 440, w, 2); ctx.fillStyle = 'rgba(110,64,30,0.35)';
  ctx.beginPath(); ctx.moveTo(1142, 470); ctx.lineTo(1222, 470); ctx.lineTo(1258, 600); ctx.lineTo(1106, 600); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(255,240,200,0.25)'; ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(1182 + i * 8, 470); ctx.lineTo(1182 + i * 30, 600); ctx.stroke(); }
  // Radiating shafts of light.
  ctx.globalCompositeOperation = 'lighter'; const shafts = [-2.85, -2.5, -2.15, -1.8, -1.42, -1.05, -0.7, -0.35]; for (let i = 0; i < shafts.length; i++) {
    const a = shafts[i] + Math.sin(t * 0.7 + i) * 0.04; const spread = 0.05 + (i % 3) * 0.02; ctx.fillStyle = `rgba(255,238,190,${0.10 + 0.06 * Math.sin(t * 2 + i * 1.7)})`;
    ctx.beginPath(); ctx.moveTo(1184, 318); ctx.lineTo(1184 + Math.cos(a - spread) * 330, 318 + Math.sin(a - spread) * 330); ctx.lineTo(1184 + Math.cos(a + spread) * 330, 318 + Math.sin(a + spread) * 330);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function paintDoorSlab(ctx, state, env) {
  const { t } = env, d = GEO.door, x = d.slabX, y = d.slabY, w = d.slabW, h = d.slabH;
  // Base mahogany.
  ctx.fillStyle = lg(ctx, x, y, x + w, y + h, [[0, '#5b301b'], [0.28, '#3a1c10'], [0.55, '#2c130b'], [0.8, '#422012'], [1, '#1c0c07']]); ctx.fillRect(x, y, w, h);
  // Vertical planks.
  for (const px of [x + 39, x + 78, x + 117]) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(px - 1, y, 2.2, h); ctx.fillStyle = 'rgba(255,200,140,0.1)'; ctx.fillRect(px + 1.2, y, 1.2, h);
  }
  // Wood grain swirls.
  ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1.2; for (let i = 0; i < 6; i++) {
    const gy = y + 36 + i * 84; ctx.beginPath(); ctx.moveTo(x + 8, gy); ctx.bezierCurveTo(x + 46, gy - 10, x + 88, gy + 14, x + w - 8, gy - 2); ctx.stroke();
  }
  // Frame shading around the slab.
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 5; ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
  ctx.strokeStyle = 'rgba(232,184,90,0.22)'; ctx.lineWidth = 1.4; ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  // Iron corner brackets and studs.
  for (const [bx, by, bw, bh] of [[x + 6, y + 6, 30, 16], [x + w - 36, y + 6, 30, 16], [x + 6, y + 10, 16, 28], [x + w - 22, y + 10, 16, 28]]) {
    ctx.fillStyle = lg(ctx, bx, by, bx + bw, by + bh, [[0, '#3a3f46'], [0.5, '#1a1d22'], [1, '#2b3037']]); rr(ctx, bx, by, bw, bh, 3); ctx.fill();
    ctx.fillStyle = 'rgba(200,215,230,0.4)'; ctx.beginPath(); ctx.arc(bx + 6, by + bh / 2, 1.5, 0, TAU); ctx.arc(bx + bw - 6, by + bh / 2, 1.5, 0, TAU); ctx.fill();
  }
  // Upper arched panel with a clockmaker's seal.
  const ux = x + 20, uy = y + 18, uw = w - 40, uh = 66; ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, ux + 1.5, uy + 2.5, uw, uh, 8); ctx.fill();
  ctx.fillStyle = lg(ctx, ux, uy, ux, uy + uh, [[0, '#1b0c07'], [0.5, '#30170d'], [1, '#1a0b06']]); rr(ctx, ux, uy, uw, uh, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.5)'; ctx.lineWidth = 1.6; rr(ctx, ux + 1, uy + 1, uw - 2, uh - 2, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; rr(ctx, ux + 5, uy + 5, uw - 10, uh - 10, 5); ctx.stroke();
  // Emblem: brass gear + clock hands.
  ctx.save();
  ctx.translate(x + w / 2, uy + uh / 2 + 1); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(2, 3, 17, 0, TAU); ctx.fill(); ctx.fillStyle = '#b8863c'; ctx.beginPath();
  for (let i = 0; i < 24; i++) { const rr2 = i % 2 ? 14.5 : 19, a = (i / 24) * TAU; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
  ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2a170d'; ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#e8b85a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-1, -8.5); ctx.moveTo(0, 0); ctx.lineTo(6.5, 3); ctx.stroke(); ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, TAU); ctx.fill();
  ctx.restore();
  // Side columns of studs.
  ctx.fillStyle = 'rgba(190,205,220,0.45)'; for (const sy of [112, 148, 178, 320, 470, 496, 522]) {
    ctx.beginPath(); ctx.arc(x + 14, sy, 2, 0, TAU); ctx.arc(x + w - 14, sy, 2, 0, TAU); ctx.fill();
  }
  // Lower inset panel.
  const lx = x + 18, ly = y + 344, lw = w - 36, lh = 120; ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, lx + 1.5, ly + 2.5, lw, lh, 6); ctx.fill();
  ctx.fillStyle = lg(ctx, lx, ly, lx + lw, ly + lh, [[0, '#2c160d'], [0.5, '#3d1f12'], [1, '#210f09']]); rr(ctx, lx, ly, lw, lh, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.42)'; ctx.lineWidth = 1.6; rr(ctx, lx + 1, ly + 1, lw - 2, lh - 2, 5); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; rr(ctx, lx + 6, ly + 6, lw - 12, lh - 12, 4); ctx.stroke(); ctx.strokeStyle = 'rgba(232,184,90,0.2)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x + w / 2, ly + 20); ctx.lineTo(lx + lw - 20, ly + lh / 2); ctx.lineTo(x + w / 2, ly + lh - 20); ctx.lineTo(lx + 20, ly + lh / 2); ctx.closePath(); ctx.stroke();
  // Iron kick strap.
  ctx.fillStyle = lg(ctx, 0, y + 474, 0, y + 494, [[0, '#4a525c'], [0.35, '#1c2026'], [0.7, '#2c323a'], [1, '#14171c']]); rr(ctx, x + 8, y + 474, w - 16, 20, 4); ctx.fill();
  ctx.fillStyle = 'rgba(200,215,230,0.45)'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(x + 18 + i * 20, y + 484, 2.1, 0, TAU); ctx.fill(); }
  // Hinges on the left.
  for (const hy of [y + 28, y + 228, y + 432]) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, x - 2, hy + 2, 26, 26, 3); ctx.fill(); ctx.fillStyle = lg(ctx, 0, hy, 0, hy + 24, [[0, '#565f6a'], [0.4, '#262c33'], [1, '#12151a']]);
    rr(ctx, x, hy, 24, 24, 3); ctx.fill(); ctx.fillStyle = 'rgba(200,220,240,0.5)'; ctx.beginPath(); ctx.arc(x + 7, hy + 12, 2, 0, TAU); ctx.arc(x + 17, hy + 12, 2, 0, TAU); ctx.fill();
  }
  // The three locks.
  drawLockPlate(ctx, 'silver', state.locks.silver, t); drawLockPlate(ctx, 'gold', state.locks.gold, t); drawKeypadLock(ctx, state.locks.keypad, state.flags.powerOn, t);
  // Handle.
  drawDoorHandle(ctx);
}

function drawDoor(ctx, state, env) {
  const d = GEO.door, open = clamp(env.doorOpen, 0, 1); const sx = d.slabX, sy = d.slabY, sw = d.slabW, sh = d.slabH;
  // Shadow on wall.
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, d.x + 6, d.y + 8, d.w, d.h, 8); ctx.fill();
  // Heavy carved architrave.
  ctx.fillStyle = lg(ctx, d.x, d.y, d.x + d.w, d.y + 60, [[0, '#2a160d'], [0.3, '#6e4024'], [0.55, '#4a2817'], [1, '#22100a']]); rr(ctx, d.x, d.y, d.w, d.h, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.38)'; ctx.lineWidth = 1.6; rr(ctx, d.x + 2, d.y + 2, d.w - 4, d.h - 4, 7); ctx.stroke();
  // Cornice blocks and dentils along lintel.
  ctx.fillStyle = lg(ctx, 0, d.y, 0, d.y + 14, [[0, '#8a5632'], [0.45, '#4e2b18'], [1, '#1e0f09']]); rr(ctx, d.x - 6, d.y - 4, d.w + 12, 15, 3); ctx.fill(); ctx.fillStyle = '#2a150c';
  for (let i = 0; i < 12; i++) ctx.fillRect(d.x + 8 + i * 14.2, d.y + 9, 8, 6); ctx.fillStyle = 'rgba(232,184,90,0.55)'; ctx.fillRect(d.x + 4, d.y - 2.5, d.w - 8, 1.5);
  // Jambs.
  for (const jx of [d.x + 2, d.x + d.w - 14]) {
    ctx.fillStyle = lg(ctx, jx, 0, jx + 12, 0, [[0, '#6e4024'], [0.5, '#3c2013'], [1, '#1e0f09']]); ctx.fillRect(jx, d.y + 12, 12, d.h - 24);
    ctx.strokeStyle = 'rgba(232,184,90,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(jx + 6, d.y + 22); ctx.lineTo(jx + 6, d.y + d.h - 26); ctx.stroke();
  }
  // Keystone above.
  ctx.fillStyle = lg(ctx, 0, d.y + 2, 0, d.y + 22, [[0, '#d9a84a'], [0.5, '#8a5a20'], [1, '#4a2e10']]);
  ctx.beginPath(); ctx.moveTo(1168, d.y + 4); ctx.lineTo(1196, d.y + 4); ctx.lineTo(1191, d.y + 22); ctx.lineTo(1173, d.y + 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2410'; ctx.beginPath(); ctx.arc(1182, d.y + 13, 3.2, 0, TAU); ctx.fill();

  // Doorway interior.
  ctx.fillStyle = '#04060a'; ctx.fillRect(sx, sy, sw, sh); if (open > 0.005) paintDoorPortal(ctx, open, env.t);
  // Door slab swinging inward on the left hinge.
  ctx.save();
  ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip(); ctx.translate(sx, 0); ctx.scale(1 - 0.86 * open, 1); ctx.translate(-sx, 0); paintDoorSlab(ctx, state, env);
  // Darken the door slightly as it turns away from the light.
  if (open > 0) { ctx.fillStyle = `rgba(10,6,8,${0.35 * open})`; ctx.fillRect(sx, sy, sw, sh); }
  ctx.restore();
  // Visible thickness of the open door.
  if (open > 0.01) {
    const edgeX = sx + sw * (1 - 0.86 * open); ctx.fillStyle = lg(ctx, 0, sy, 0, sy + sh, [[0, '#d9a85a'], [0.4, '#8a5a28'], [0.75, '#5a3418'], [1, '#c9963f']]); ctx.fillRect(edgeX - 1, sy, 7.5, sh);
    ctx.fillStyle = 'rgba(255,240,200,0.5)'; ctx.fillRect(edgeX, sy, 1.5, sh);
    // Inner jamb reveal catching the light.
    ctx.fillStyle = `rgba(255,225,150,${0.32 * open})`; ctx.fillRect(sx, sy, 5, sh);
  }
  // Inner doorway shadow line.
  ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 3; ctx.strokeRect(sx - 1.5, sy - 1.5, sw + 3, sh + 3);
  // Threshold step.
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, d.x - 8, 603, d.w + 16, 15, 3); ctx.fill(); ctx.fillStyle = lg(ctx, 0, 592, 0, 610, [[0, '#6a4a32'], [0.4, '#3a2618'], [1, '#1a100a']]);
  rr(ctx, d.x - 4, 594, d.w + 8, 14, 3); ctx.fill(); if (open > 0.02) {
    ctx.fillStyle = lg(ctx, 0, 594, 0, 600, [[0, `rgba(255,240,190,${0.8 * open})`], [1, 'rgba(255,220,150,0)']]); ctx.fillRect(sx, 594, sw * (1 - 0.86 * open), 6);
  }
  ctx.fillStyle = 'rgba(255,220,160,0.18)'; ctx.fillRect(d.x - 2, 595, d.w + 4, 1.2);
}

// ---------- Lighting pass & full room ----------
function drawLighting(ctx, state, env) {
  const { t, reduced, lampOn, doorOpen } = env; const fl = reduced ? 1 : 0.86 + 0.1 * Math.sin(t * 9.3) + 0.05 * Math.sin(t * 17.1 + 1.3); const fl2 = reduced ? 1 : 0.88 + 0.08 * Math.sin(t * 8.1 + 2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Moonlight halo and the shaft falling through the window.
  glow(ctx, 454, 136, 230, '#4d82d8', 0.15); const shaft = ctx.createLinearGradient(454, 264, 470, 624); shaft.addColorStop(0, 'rgba(140,185,255,0.17)'); shaft.addColorStop(0.55, 'rgba(110,155,235,0.07)');
  shaft.addColorStop(1, 'rgba(90,130,220,0)'); ctx.fillStyle = shaft; ctx.beginPath(); ctx.moveTo(388, 266); ctx.lineTo(520, 266); ctx.lineTo(672, 624); ctx.lineTo(318, 624); ctx.closePath(); ctx.fill();
  // Candle flames.
  glow(ctx, 548, 328, 105 * fl, '#ffae45', 0.26 * fl); glow(ctx, 548, 384, 70, '#ffc56e', 0.12 * fl); glow(ctx, 598, 184, 70 * fl2, '#ffae45', 0.24 * fl2);
  glow(ctx, 626, 184, 70 * fl2, '#ffae45', 0.24 * fl2); glow(ctx, 612, 200, 130, '#ff9d3d', 0.08);
  // Clock face warmth once it is running.
  if (state.flags.clockWound) glow(ctx, 303, 150, 92, '#ffcf7a', 0.18);
  // Desk lamp.
  if (lampOn) {
    glow(ctx, 438, 338, 190, '#ffd27a', 0.19); glow(ctx, 438, 340, 82, '#86ffc4', 0.34); const cone = ctx.createLinearGradient(438, 348, 470, 590); cone.addColorStop(0, 'rgba(150,255,200,0.24)');
    cone.addColorStop(0.5, 'rgba(255,225,150,0.09)'); cone.addColorStop(1, 'rgba(255,220,140,0)'); ctx.fillStyle = cone;
    ctx.beginPath(); ctx.moveTo(402, 350); ctx.lineTo(474, 350); ctx.lineTo(640, 590); ctx.lineTo(320, 590); ctx.closePath(); ctx.fill(); glow(ctx, 438, 386, 80, '#ffe1a0', 0.2);
  }
  // Fuse box status glow.
  if (state.flags.powerOn) glow(ctx, 1022, 182, 58, '#62e08a', 0.14 + 0.04 * Math.sin(t * 3));
  // Open safe glow.
  if (env.safeOpen > 0.1) glow(ctx, 842, 388, 92 * env.safeOpen, '#ffd27a', 0.32 * env.safeOpen);
  // Open door: the light of the way out.
  if (doorOpen > 0.01) {
    glow(ctx, 1184, 330, 430, '#ffd98a', 0.58 * doorOpen); glow(ctx, 1184, 330, 190, '#fff6dc', 0.5 * doorOpen); const spill = ctx.createLinearGradient(1180, 600, 760, 650);
    spill.addColorStop(0, `rgba(255,224,150,${0.42 * doorOpen})`); spill.addColorStop(0.55, `rgba(255,200,110,${0.16 * doorOpen})`); spill.addColorStop(1, 'rgba(255,190,100,0)'); ctx.fillStyle = spill;
    ctx.beginPath(); ctx.moveTo(1104, 600); ctx.lineTo(1260, 600); ctx.lineTo(1010, 680); ctx.lineTo(690, 660); ctx.closePath(); ctx.fill(); ctx.fillStyle = `rgba(255,236,180,${0.10 * doorOpen})`;
    for (let i = 0; i < 5; i++) {
      const a = -2.65 + i * 0.33 + Math.sin(t * 0.9 + i) * 0.03; ctx.beginPath(); ctx.moveTo(1184, 326); ctx.lineTo(1184 + Math.cos(a - 0.045) * 620, 326 + Math.sin(a - 0.045) * 620);
      ctx.lineTo(1184 + Math.cos(a + 0.045) * 620, 326 + Math.sin(a + 0.045) * 620); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();

  // Cinematic vignette and top darkening so the HUD stays readable.
  ctx.fillStyle = rg(ctx, 640, 310, 250, 780, [[0, 'rgba(0,0,0,0)'], [0.7, 'rgba(3,5,12,0.26)'], [1, 'rgba(1,2,8,0.72)']]); ctx.fillRect(0, 0, 1280, 624);
  ctx.fillStyle = lg(ctx, 0, 0, 0, 150, [[0, 'rgba(3,5,12,0.42)'], [1, 'rgba(3,5,12,0)']]); ctx.fillRect(0, 0, 1280, 150);
}

let _fallbackScene = null;

export function drawRoom(ctx, state, env = {}) {
  if (!_fallbackScene) _fallbackScene = createSceneData(1); const e = {
    t: 0, reduced: false, drawerOpen: 0, clockDrawer: 0, safeOpen: 0, ventOpen: 0, doorOpen: 0,
    ...env, scene: env.scene || _fallbackScene,
  }; e.lampOn = state.flags.powerOn; drawWall(ctx, e.t); drawFloor(ctx); drawWindow(ctx, { stars: e.scene.stars, reducedMotion: e.reduced }, e.t); drawCurtains(ctx, e.t); drawRug(ctx);
  // Contact shadows ground every piece of furniture on the floorboards.
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.42)';
  for (const [sx, sy, sw, sh] of [[103, 568, 96, 10], [303, 588, 52, 9], [506, 556, 176, 12], [712, 582, 54, 9], [1181, 618, 92, 10]]) {
    ctx.beginPath(); ctx.ellipse(sx, sy, sw, sh, 0, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (const [sx, sy, sw, sh] of [[103, 562, 76, 7], [506, 550, 140, 8], [712, 576, 40, 6]]) {
    ctx.beginPath(); ctx.ellipse(sx, sy, sw, sh, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
  drawBookshelf(ctx, e.scene); drawGlobe(ctx, e.t, e.reduced); drawSafe(ctx, state, e); drawPainting(ctx, state, e.t); drawVent(ctx, state, e); drawFuseBox(ctx, state, e.t); drawSconce(ctx, e);
  drawDesk(ctx, state, e); drawClock(ctx, state, e); drawTelescope(ctx, e); drawPlant(ctx, state, e); drawDoor(ctx, state, e); drawLighting(ctx, state, e);
}
