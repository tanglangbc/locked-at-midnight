// Vector icons for the eight inventory items and the eight achievement emblems.

import { FONT } from './config.js';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); ctx.beginPath(); ctx.moveTo(x + q, y); ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath();
}

function lg(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) g.addColorStop(o, c); return g;
}

function star(ctx, x, y, ro, ri, n, rot = -Math.PI / 2) {
  ctx.beginPath(); for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro, a = rot + (i * Math.PI) / n; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

const METALS = {
  brass: [[0, '#5a3812'], [0.25, '#f7d88c'], [0.5, '#d9a84a'], [0.78, '#9a6a26'], [1, '#4a2e10']],
  silver: [[0, '#4d5b6a'], [0.25, '#f6fbff'], [0.5, '#c3d0dd'], [0.78, '#8090a1'], [1, '#39434f']],
  gold: [[0, '#7a4c10'], [0.22, '#fff3b8'], [0.48, '#f4c34e'], [0.75, '#c08a24'], [1, '#5a3608']],
};

function drawKey(ctx, metal, fancy) {
  ctx.save();
  ctx.rotate(-0.72); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(-17, 3, 14, 0, TAU); ctx.fill();
  // Shaft.
  ctx.fillStyle = lg(ctx, 0, -4, 0, 4, METALS[metal]); rr(ctx, -10, -3.2, 35, 6.4, 2.5); ctx.fill();
  // Teeth.
  ctx.beginPath(); ctx.moveTo(9, 2); ctx.lineTo(9, 10); ctx.lineTo(14, 10); ctx.lineTo(14, 5); ctx.lineTo(17, 5); ctx.lineTo(17, 12); ctx.lineTo(22, 12); ctx.lineTo(22, 2); ctx.closePath(); ctx.fill();
  if (fancy) { ctx.fillRect(4, 2, 4, 7); }
  // Collar.
  ctx.fillStyle = lg(ctx, 0, -6, 0, 6, METALS[metal]); rr(ctx, -10, -5.5, 5, 11, 2); ctx.fill();
  // Bow.
  ctx.fillStyle = lg(ctx, -27, -14, -7, 14, METALS[metal]); ctx.beginPath(); ctx.arc(-18, 0, fancy ? 14 : 12, 0, TAU); ctx.fill(); if (fancy) {
    ctx.fillStyle = METALS[metal][1][1];
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.55; ctx.beginPath(); ctx.arc(-18 + Math.cos(a) * 14.5, Math.sin(a) * 14.5, 2.6, 0, TAU); ctx.fill(); }
  }
  ctx.fillStyle = '#12151d'; ctx.beginPath(); ctx.arc(-18, 0, fancy ? 6.5 : 5.2, 0, TAU); ctx.fill(); if (fancy) {
    ctx.fillStyle = '#ff5d78'; ctx.beginPath(); ctx.arc(-18, 0, 3.4, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(-19.2, -1.2, 1.1, 0, TAU); ctx.fill();
  }
  // Shine.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(-18, 0, fancy ? 11 : 9.3, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-3, -1.8); ctx.lineTo(20, -1.8); ctx.stroke(); ctx.restore();
}

export function drawItemIcon(ctx, id, cx, cy, size = 46) {
  const s = size / 64; ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; switch (id) {
    case 'brassKey': drawKey(ctx, 'brass', false); break;
    case 'silverKey': drawKey(ctx, 'silver', false); break;
    case 'goldenKey': drawKey(ctx, 'gold', true); break;
    case 'screwdriver': {
      ctx.rotate(-0.78);
      // Handle.
      ctx.fillStyle = lg(ctx, 0, -9, 0, 9, [[0, '#8a1f2a'], [0.3, '#ff7a66'], [0.55, '#d43a3a'], [1, '#6a141c']]); rr(ctx, -28, -8.5, 26, 17, 6); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.3)';
      for (let i = 0; i < 3; i++) ctx.fillRect(-24 + i * 6.5, -8.5, 2.4, 17); ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(ctx, -25, -6.5, 18, 2.4, 1.2); ctx.fill();
      // Ferrule.
      ctx.fillStyle = lg(ctx, 0, -5, 0, 5, METALS.brass); rr(ctx, -3, -5.5, 6, 11, 2); ctx.fill();
      // Shaft.
      ctx.fillStyle = lg(ctx, 0, -3.2, 0, 3.2, METALS.silver); rr(ctx, 3, -2.7, 24, 5.4, 1.5); ctx.fill();
      // Flat tip.
      ctx.beginPath(); ctx.moveTo(23, -2.7); ctx.lineTo(31, -5); ctx.lineTo(31, 5); ctx.lineTo(23, 2.7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(5, -1.8, 17, 1.1); break;
    }
    case 'tornNote': {
      ctx.rotate(-0.12); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath();
      ctx.moveTo(-21, -25); ctx.lineTo(24, -26); ctx.lineTo(26, 22); ctx.lineTo(16, 28); ctx.lineTo(6, 23); ctx.lineTo(-4, 29); ctx.lineTo(-14, 23); ctx.lineTo(-24, 27); ctx.closePath(); ctx.fill();
      ctx.fillStyle = lg(ctx, -20, -24, 22, 26, [[0, '#fff4d6'], [0.55, '#ecd9ae'], [1, '#c9ae7c']]); ctx.beginPath();
      ctx.moveTo(-22, -27); ctx.lineTo(24, -27); ctx.lineTo(26, 19); ctx.lineTo(17, 25); ctx.lineTo(8, 20); ctx.lineTo(-2, 26); ctx.lineTo(-11, 20); ctx.lineTo(-22, 25); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,86,40,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
      // Ink lines.
      ctx.strokeStyle = 'rgba(66,42,24,0.7)'; ctx.lineWidth = 1.6;
      for (const [y, x1] of [[-15, 12], [-9, 16], [-1, 8], [5, 14]]) { ctx.beginPath(); ctx.moveTo(-15, y); ctx.lineTo(x1, y + 0.6); ctx.stroke(); }
      ctx.fillStyle = '#7a1f24'; ctx.font = `bold 11px ${FONT.serif}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('11:47', -15, 14);
      ctx.strokeStyle = 'rgba(122,31,36,0.75)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-15, 20); ctx.quadraticCurveTo(0, 18.5, 15, 20); ctx.stroke(); break;
    }
    case 'brassGear': {
      const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, 28); g.addColorStop(0, '#fff0b8'); g.addColorStop(0.35, '#e0ad52'); g.addColorStop(0.72, '#a5732c'); g.addColorStop(1, '#5a3812');
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(2, 3, 26, 0, TAU); ctx.fill(); ctx.fillStyle = g; ctx.beginPath();
      for (let i = 0; i < 20; i++) { const r = i % 2 ? 24 : 19.5, a = (i / 20) * TAU + 0.1; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.fillStyle = '#8a5c24'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
      // Spokes cut-outs.
      ctx.fillStyle = '#141a24'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; ctx.beginPath(); ctx.arc(Math.cos(a) * 10.5, Math.sin(a) * 10.5, 4.6, 0, TAU); ctx.fill(); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill(); ctx.fillStyle = '#141a24'; ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,245,200,0.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 21.5, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke(); break;
    }
    case 'fuse': {
      ctx.rotate(0.5); ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, -21, -11, 46, 26, 7); ctx.fill();
      // Glass body.
      ctx.fillStyle = lg(ctx, 0, -11, 0, 11, [[0, 'rgba(200,245,255,0.95)'], [0.45, 'rgba(120,205,220,0.85)'], [1, 'rgba(50,110,135,0.9)']]); rr(ctx, -19, -10, 38, 20, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(230,252,255,0.8)'; ctx.lineWidth = 1.3; rr(ctx, -19, -10, 38, 20, 6); ctx.stroke();
      // Filament.
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2.2; ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(-7, -4); ctx.lineTo(-2, 3); ctx.lineTo(3, -4); ctx.lineTo(8, 3); ctx.lineTo(11, -2); ctx.stroke(); ctx.shadowBlur = 0;
      // Element supports.
      ctx.strokeStyle = '#8a9aa6'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(-13, -2); ctx.moveTo(13, 2); ctx.lineTo(13, -2); ctx.stroke();
      // End caps.
      ctx.fillStyle = lg(ctx, 0, -13, 0, 13, METALS.brass); rr(ctx, -26, -13, 10, 26, 3); ctx.fill(); rr(ctx, 16, -13, 10, 26, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-24, -10, 2, 18); ctx.fillRect(18, -10, 2, 18); ctx.fillStyle = 'rgba(255,255,255,0.4)'; rr(ctx, -10, -8.5, 20, 2.4, 1.2); ctx.fill(); break;
    }
    case 'uvTorch': {
      ctx.rotate(-0.32);
      // Beam.
      const beam = ctx.createLinearGradient(20, 0, 34, 0); beam.addColorStop(0, 'rgba(190,150,255,0.75)'); beam.addColorStop(1, 'rgba(150,110,255,0)');
      ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(20, -10); ctx.lineTo(33, -18); ctx.lineTo(33, 18); ctx.lineTo(20, 10); ctx.closePath(); ctx.fill();
      // Body.
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, -27, -7, 42, 18, 7); ctx.fill(); ctx.fillStyle = lg(ctx, 0, -9, 0, 9, [[0, '#6b5a9a'], [0.3, '#3b2f63'], [0.7, '#221a3d'], [1, '#120e22']]);
      rr(ctx, -28, -9, 44, 18, 6); ctx.fill(); ctx.strokeStyle = 'rgba(200,180,255,0.35)'; ctx.lineWidth = 1.2; rr(ctx, -28, -9, 44, 18, 6); ctx.stroke();
      // Head.
      ctx.fillStyle = lg(ctx, 0, -13, 0, 13, [[0, '#8a76c9'], [0.4, '#4a3a80'], [1, '#1e1638']]);
      ctx.beginPath(); ctx.moveTo(12, -9); ctx.lineTo(23, -13); ctx.lineTo(23, 13); ctx.lineTo(12, 9); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(220,200,255,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
      // Lens.
      const lens = ctx.createRadialGradient(22, -2, 1, 22, 0, 11); lens.addColorStop(0, '#ffffff'); lens.addColorStop(0.35, '#d7b8ff'); lens.addColorStop(0.7, '#8d5cff'); lens.addColorStop(1, '#3a1c86');
      ctx.fillStyle = lens; ctx.beginPath(); ctx.ellipse(23.5, 0, 4.2, 11.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#e8d8ff'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(23.5, 0, 4.2, 11.5, 0, 0, TAU); ctx.stroke();
      // Switch and grip lines.
      ctx.fillStyle = '#f0c56c'; rr(ctx, -8, -12.5, 9, 4.5, 2); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5;
      for (const gx of [-22, -18, -14]) { ctx.beginPath(); ctx.moveTo(gx, -6.5); ctx.lineTo(gx, 6.5); ctx.stroke(); }
      // UV lettering.
      ctx.fillStyle = '#e7d4ff'; ctx.font = `bold 8px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('UV', 3, 0.5);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(ctx, -24, -7, 20, 1.8, 1); ctx.fill(); break;
    }
    default: {
      ctx.strokeStyle = '#e8b85a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.stroke();
    }
  }
  ctx.restore();
}

// Small monochrome emblems for achievements (drawn inside a chip in modals.js).
export function drawAchIcon(ctx, icon, cx, cy, size, on) {
  ctx.save();
  ctx.translate(cx, cy); const s = size / 24; ctx.scale(s, s); ctx.strokeStyle = on ? '#ffe2a0' : '#6d7686'; ctx.fillStyle = on ? '#ffe2a0' : '#6d7686';
  ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; if (on) { ctx.shadowColor = 'rgba(255,200,100,0.8)'; ctx.shadowBlur = 6 / s; }
  switch (icon) {
    case 'key':
      ctx.beginPath(); ctx.arc(-5, 0, 5, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(11, 0); ctx.moveTo(8, 0); ctx.lineTo(8, 4); ctx.moveTo(11, 0); ctx.lineTo(11, 5); ctx.stroke();
      break;
    case 'gear':
      ctx.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 10 : 7.5, a = (i / 16) * TAU; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.stroke(); break;
    case 'dial':
      ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -6); ctx.moveTo(-6, 2); ctx.lineTo(-6, 2.2); ctx.moveTo(6, 2); ctx.lineTo(6, 2.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, TAU); ctx.fill(); break;
    case 'bolt':
      ctx.beginPath(); ctx.moveTo(2, -11); ctx.lineTo(-6, 1); ctx.lineTo(-1, 1); ctx.lineTo(-3, 11); ctx.lineTo(6, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill(); break;
    case 'eye':
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.quadraticCurveTo(0, -11, 11, 0); ctx.quadraticCurveTo(0, 11, -11, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, TAU); ctx.fill(); break;
    case 'door':
      ctx.beginPath(); ctx.moveTo(-6, 11); ctx.lineTo(-6, -8); ctx.quadraticCurveTo(0, -13, 6, -8); ctx.lineTo(6, 11); ctx.stroke(); ctx.beginPath(); ctx.arc(2.5, 1, 1.3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(9, -10); ctx.lineTo(12, -13); ctx.moveTo(10, -4); ctx.lineTo(13, -5); ctx.stroke(); break;
    case 'feather':
      ctx.beginPath(); ctx.moveTo(-8, 9); ctx.quadraticCurveTo(-4, -6, 9, -10); ctx.quadraticCurveTo(8, 3, -8, 9); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-9, 11); ctx.lineTo(7, -7); ctx.stroke(); break;
    case 'clock':
      ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -6); ctx.moveTo(0, 0); ctx.lineTo(5, 3); ctx.stroke(); break;
    default:
      star(ctx, 0, 0, 10, 4.5, 5); ctx.fill();
  }
  ctx.restore();
}
