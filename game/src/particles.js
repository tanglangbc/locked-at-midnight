// Ambient dust motes, pickup sparkles and the golden light burst when the door opens.

const TAU = Math.PI * 2;

function star(ctx, x, y, ro, ri, n, rot) {
  ctx.beginPath(); for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro, a = rot + (i * Math.PI) / n; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

export class ParticleSystem {
  constructor(rng, reduced = false) {
    this.rng = rng; this.reduced = reduced; this.dust = []; this.sparks = []; this.rays = null; this.flash = 0; const count = reduced ? 14 : 62; for (let i = 0; i < count; i++) {
      const front = i % 4 === 0; const warm = i % 7 === 0; this.dust.push({
        x: rng.range(8, 1272), y: rng.range(34, 612),
        r: front ? rng.range(1.4, 2.4) : rng.range(0.6, 1.5),
        vx: rng.range(-5, 5), vy: rng.range(-8, -1.5),
        phase: rng.next() * TAU, tw: rng.range(0.6, 1.9),
        warm, front, alpha: front ? rng.range(0.22, 0.42) : rng.range(0.12, 0.3),
      });
    }
  }

  burst(x, y, opts = {}) {
    const o = {
      count: 18, colors: ['#ffe2a0', '#fff6da', '#e8b85a'], speed: 150, gravity: 150,
      size: 3.2, life: 0.85, up: 0, spread: TAU, angle: 0, shape: 'star', ...opts,
    }; const n = this.reduced ? Math.ceil(o.count * 0.45) : o.count; for (let i = 0; i < n; i++) {
      const a = o.angle + (this.rng.next() - 0.5) * o.spread; const sp = o.speed * (0.35 + this.rng.next() * 0.85); const life = o.life * (0.65 + this.rng.next() * 0.6); this.sparks.push({
        x: x + (this.rng.next() - 0.5) * 14, y: y + (this.rng.next() - 0.5) * 14,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - o.up,
        g: o.gravity, drag: 1.6, life, max: life,
        size: o.size * (0.55 + this.rng.next() * 0.8),
        color: o.colors[Math.floor(this.rng.next() * o.colors.length) % o.colors.length],
        shape: o.shape, rot: this.rng.next() * TAU, vr: (this.rng.next() - 0.5) * 9,
      });
    }
  }

  ring(x, y, opts = {}) {
    this.burst(x, y, { count: 12, speed: 210, gravity: 30, size: 2.6, life: 0.7, shape: 'dot', ...opts });
  }

  lightBurst(x, y) {
    this.burst(x, y, { count: 90, colors: ['#fff6da', '#ffe2a0', '#ffc56e', '#9fe6ff', '#ffffff'], speed: 430, gravity: 40, size: 4.2, life: 1.7, angle: Math.PI, spread: 2.4, shape: 'star', up: 30 });
    this.burst(x, y, { count: 36, colors: ['#ffe2a0', '#ffd27a', '#fff'], speed: 130, gravity: -30, size: 2.4, life: 2.2, angle: Math.PI * 0.75, spread: 2.6, shape: 'dot', up: 40 });
    this.rays = { x, y, life: 2.4, max: 2.4, rot: this.rng.next() * TAU }; this.flash = 1;
  }

  update(dt, t) {
    const speed = this.reduced ? 0.35 : 1; for (const p of this.dust) {
      p.x += (p.vx + Math.sin(t * 0.5 + p.phase) * 5) * dt * speed; p.y += (p.vy + Math.cos(t * 0.4 + p.phase) * 2.5) * dt * speed; if (p.y < 26) { p.y = 616; p.x = 20 + ((p.x * 7.13 + 91) % 1240); }
      if (p.x < -10) p.x = 1290; else if (p.x > 1290) p.x = -10;
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]; s.life -= dt; if (s.life <= 0) { this.sparks.splice(i, 1); continue; }
      s.vy += s.g * dt; s.vx *= Math.max(0, 1 - s.drag * dt); s.vy *= Math.max(0, 1 - s.drag * 0.35 * dt); s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt;
    }
    if (this.rays) { this.rays.life -= dt; if (this.rays.life <= 0) this.rays = null; }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.6);
  }

  draw(ctx, t) {
    ctx.save();
    // Light burst rays from the open door (behind everything else in this layer).
    if (this.rays) {
      const r = this.rays, k = r.life / r.max; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(r.x, r.y); ctx.rotate(r.rot + (1 - k) * 0.5); for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, w = 0.035 + (i % 3) * 0.02, len = (1 - k * 0.35) * 640; ctx.fillStyle = `rgba(255,236,180,${0.16 * k * (i % 2 ? 0.7 : 1)})`; ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len); ctx.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = `rgba(255,244,205,${0.26 * k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, (1 - k) * 520 + 40, 0, TAU); ctx.stroke();
      ctx.strokeStyle = `rgba(255,214,130,${0.14 * k})`; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, (1 - k) * 380 + 20, 0, TAU); ctx.stroke(); ctx.restore();
    }
    ctx.restore();

    // Dust motes.
    ctx.save();
    for (const p of this.dust) {
      const tw = 0.55 + 0.45 * Math.sin(t * p.tw + p.phase); ctx.fillStyle = p.warm ? `rgba(255,224,170,${p.alpha * tw})` : `rgba(205,228,255,${p.alpha * tw})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); if (p.front) {
        ctx.fillStyle = p.warm ? `rgba(255,210,140,${p.alpha * 0.16 * tw})` : `rgba(180,215,255,${p.alpha * 0.16 * tw})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.2, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();

    // Sparkles.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; for (const s of this.sparks) {
      const k = Math.max(0, s.life / s.max); const a = Math.min(1, k * 1.6); ctx.globalAlpha = a; ctx.fillStyle = s.color; if (s.shape === 'star') {
        ctx.shadowColor = s.color; ctx.shadowBlur = 8; star(ctx, s.x, s.y, s.size * (0.6 + k * 0.8), s.size * 0.32, 4, s.rot); ctx.fill(); ctx.shadowBlur = 0;
      } else {
        ctx.beginPath(); ctx.arc(s.x, s.y, s.size * (0.4 + k * 0.7), 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  drawFlash(ctx) {
    if (this.flash <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,232,180,${this.flash * 0.35})`; ctx.fillRect(0, 0, 1280, 720); ctx.restore();
  }
}
