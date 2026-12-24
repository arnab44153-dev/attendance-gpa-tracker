/*
  PulseTrack v4.0 — DesktopEnvironment (Upgraded Fun Atmosphere)
  60fps Canvas2D layer combining:
  - Translucent organic wind ribbons drifting continuously across the study desk
  - Multi-depth warm sand & sunlit dust motes obeying wind + cursor vortex turbulence
  - Swipe-to-Gust Wind arcs spawned by brisk pointer sweeps (also ruffles plant/paper/steam!)
  - Interactive Click Burst / Sand Ripple on open desk space (matte warm tones, zero neon)
  - Strict theme coherence between Warm Paper Light & Espresso & Sand Dark
*/
export class DesktopEnvironment {
  constructor(canvas, manager) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.manager = manager;
    this.theme = "light";
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.rafId = null;
    this.gust = 0;
    this.gustTarget = 0;
    this.gustDir = 1;
    this.lastGustAt = 0;
    this.pointer = { x: -999, y: -999, vx: 0, vy: 0, inside: false };
    this.motes = [];
    this.ribbons = [];
    this.burstMotes = [];
    this.ripples = [];
    this.windStreaks = [];
    this._onResize = () => this.resize();
    this._onBeforeUnload = () => this.destroy();

    if (manager) manager.envHandler = this;
  }

  init() {
    if (!this.canvas || !this.ctx || (this.manager && this.manager.prefersReduced)) {
      return;
    }
    this.resize();
    this._seedMotes();
    this._seedRibbons();
    window.addEventListener("resize", this._onResize, { passive: true });
    window.addEventListener("beforeunload", this._onBeforeUnload);
    this._start = performance.now();
    this._tick(this._start);
  }

  resize() {
    if (!this.canvas || !this.ctx) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setTheme(mode) {
    this.theme = mode === "dark" ? "dark" : "light";
  }

  setPointer(x, y, vx, vy, inside) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.vx = vx;
    this.pointer.vy = vy;
    this.pointer.inside = inside;

    // Swipe-to-Gust: brisk cursor movement spawns a visible graceful wind gust arc
    const speed = Math.hypot(vx, vy);
    const now = performance.now();
    if (inside && speed > 13 && now - this.lastGustAt > 240) {
      this.lastGustAt = now;
      const nx = vx / speed;
      const ny = vy / speed;
      this.windStreaks.push({
        x,
        y,
        vx: nx * Math.min(18, speed * 0.65),
        vy: ny * Math.min(10, speed * 0.45),
        len: 54 + Math.min(90, speed * 2.4),
        life: 0,
        maxLife: 520,
        curve: (Math.random() - 0.5) * 32,
      });
      if (this.windStreaks.length > 10) this.windStreaks.shift();
      this.triggerGust(Math.min(1.6, 0.75 + speed * 0.03), nx, ny);
      if (this.manager && speed > 20) {
        const stage = document.getElementById("desk-stage");
        if (stage) {
          stage.classList.add("is-gusting");
          clearTimeout(this._stageGustTimer);
          this._stageGustTimer = setTimeout(() => stage.classList.remove("is-gusting"), 650);
        }
      }
    }
  }

  triggerGust(strength = 1.2, dirX = 1) {
    this.gustTarget = Math.min(2.4, Math.max(this.gustTarget, strength));
    if (Math.abs(dirX) > 0.1) this.gustDir = dirX >= 0 ? 1 : -1;
  }

  spawnBurst(x, y) {
    if (this.manager && this.manager.prefersReduced) return;
    this.ripples.push({ x, y, r: 8, maxR: 112, alpha: 0.45 });
    if (this.ripples.length > 6) this.ripples.shift();

    const count = 16;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = 1.4 + Math.random() * 2.8;
      this.burstMotes.push({
        x,
        y,
        vx: Math.cos(ang) * spd + this.gustDir * 0.45,
        vy: Math.sin(ang) * spd - 0.35,
        r: 1.3 + Math.random() * 2.2,
        life: 0,
        maxLife: 920 + Math.random() * 480,
        paletteIdx: i % 3,
      });
    }
    if (this.burstMotes.length > 96) {
      this.burstMotes.splice(0, this.burstMotes.length - 96);
    }
  }

  _seedMotes() {
    const count = this.w < 700 ? 48 : 92;
    this.motes = Array.from({ length: count }, (_, idx) => {
      const depth = 0.35 + Math.random() * 0.98;
      return {
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        r: (0.85 + Math.random() * 2.0) * depth,
        depth,
        vx: (0.28 + Math.random() * 0.46) * depth,
        vy: (-0.09 + Math.random() * 0.14) * depth,
        swirlVx: 0,
        swirlVy: 0,
        a: (0.16 + Math.random() * 0.34) * (0.65 + depth * 0.35),
        phase: Math.random() * Math.PI * 2,
        freq: 0.0007 + Math.random() * 0.0009,
        paletteIdx: idx % 3,
      };
    });
  }

  _seedRibbons() {
    this.ribbons = [
      { yFrac: 0.22, amp: 22, speed: 0.00055, width: 1.45, phase: 0.2, lenFrac: 0.48, offset: 0.0 },
      { yFrac: 0.4, amp: 18, speed: 0.00044, width: 1.2, phase: 1.9, lenFrac: 0.4, offset: 0.35 },
      { yFrac: 0.62, amp: 26, speed: 0.00052, width: 1.35, phase: 3.7, lenFrac: 0.44, offset: 0.68 },
      { yFrac: 0.8, amp: 15, speed: 0.0004, width: 1.05, phase: 5.1, lenFrac: 0.36, offset: 0.18 },
    ];
  }

  _getMoteColor(idx, isDark) {
    if (isDark) {
      return idx === 0 ? "215, 173, 117" : idx === 1 ? "122, 154, 120" : "237, 232, 224";
    }
    return idx === 0 ? "196, 127, 94" : idx === 1 ? "111, 138, 112" : "178, 148, 116";
  }

  _drawRibbons(t, isDark, windBoost) {
    const ctx = this.ctx;
    ctx.save();
    for (let r = 0; r < this.ribbons.length; r++) {
      const rb = this.ribbons[r];
      const progress = ((t * rb.speed * (0.14 + windBoost * 0.09) + rb.offset) % 1.55) - 0.35;
      const startX = progress * this.w;
      const segLen = this.w * rb.lenFrac;
      const baseY = this.h * rb.yFrac + Math.sin(t * 0.0006 + rb.phase) * 14;

      const grad = ctx.createLinearGradient(startX, baseY, startX + segLen, baseY);
      const rgb = isDark
        ? r % 2 === 0 ? "215, 173, 117" : "122, 154, 120"
        : r % 2 === 0 ? "180, 144, 116" : "128, 152, 128";
      const peakA = (isDark ? 0.1 : 0.16) * (0.9 + windBoost * 0.45);
      grad.addColorStop(0, `rgba(${rgb}, 0)`);
      grad.addColorStop(0.28, `rgba(${rgb}, ${peakA.toFixed(3)})`);
      grad.addColorStop(0.68, `rgba(${rgb}, ${(peakA * 0.72).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);

      ctx.beginPath();
      const steps = 26;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = startX + u * segLen;
        const wave = Math.sin(u * Math.PI * 2.2 + t * 0.0014 + rb.phase) * rb.amp * (0.65 + 0.35 * Math.sin(u * Math.PI));
        const curl = Math.sin(u * Math.PI * 4.5 - t * 0.002 + r) * (rb.amp * 0.18);
        let y = baseY + wave + curl;

        if (this.pointer.inside) {
          const dx = x - this.pointer.x;
          const dy = y - this.pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 24000) {
            const d = Math.sqrt(d2) || 1;
            y += (dy / d) * (1 - d / 155) * 20;
          }
        }
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      ctx.strokeStyle = grad;
      ctx.lineWidth = rb.width + windBoost * 0.4;
      ctx.lineCap = "round";
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawWindStreaks(dt, isDark) {
    const ctx = this.ctx;
    const rgb = isDark ? "215, 173, 117" : "180, 144, 116";
    for (let i = this.windStreaks.length - 1; i >= 0; i--) {
      const s = this.windStreaks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.windStreaks.splice(i, 1);
        continue;
      }
      s.x += s.vx * (dt * 0.045);
      s.y += s.vy * (dt * 0.045);
      const p = s.life / s.maxLife;
      const alpha = Math.sin(p * Math.PI) * (isDark ? 0.24 : 0.32);
      const norm = Math.hypot(s.vx, s.vy) || 1;
      const tx = s.x - (s.vx / norm) * s.len;
      const ty = s.y - (s.vy / norm) * s.len;
      const mx = (s.x + tx) / 2 - (s.vy / norm) * s.curve;
      const my = (s.y + ty) / 2 + (s.vx / norm) * s.curve;

      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(mx, my, s.x, s.y);
      ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6 * (1 - p * 0.45);
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }

  _drawRipplesAndBursts(dt, isDark) {
    const ctx = this.ctx;
    const ringRgb = isDark ? "200, 155, 110" : "196, 127, 94";

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += dt * 0.16;
      rp.alpha *= 0.94;
      if (rp.r >= rp.maxR || rp.alpha < 0.015) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${ringRgb}, ${rp.alpha.toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    for (let i = this.burstMotes.length - 1; i >= 0; i--) {
      const b = this.burstMotes[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.burstMotes.splice(i, 1);
        continue;
      }
      b.vx += this.gustDir * 0.015;
      b.vy -= 0.008;
      b.vx *= 0.96;
      b.vy *= 0.96;
      b.x += b.vx;
      b.y += b.vy;
      const alpha = (1 - b.life / b.maxLife) * (isDark ? 0.65 : 0.72);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (1 - (b.life / b.maxLife) * 0.35), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${this._getMoteColor(b.paletteIdx, isDark)}, ${alpha.toFixed(3)})`;
      ctx.fill();
    }
  }

  _drawMotes(t, isDark, windBoost) {
    const ctx = this.ctx;
    const pInside = this.pointer.inside;
    const px = this.pointer.x;
    const py = this.pointer.y;
    const pvx = this.pointer.vx;
    const pvy = this.pointer.vy;
    const pSpeed = Math.min(30, Math.hypot(pvx, pvy));
    const influenceRadius = 120 + pSpeed * 2.8;

    for (const m of this.motes) {
      const flutter = Math.sin(t * m.freq + m.phase) * 0.25 * m.depth;
      const breezeX = m.vx * this.gustDir * (1 + windBoost * 0.92) + flutter * 0.35;
      const breezeY = m.vy + Math.cos(t * m.freq * 1.15 + m.phase) * 0.18 * m.depth;

      // Mini-vortex cursor turbulence
      if (pInside) {
        const dx = m.x - px;
        const dy = m.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist < influenceRadius && dist > 1) {
          const force = 1 - dist / influenceRadius;
          const nx = dx / dist;
          const ny = dy / dist;
          const push = force * (0.5 + pSpeed * 0.08) * m.depth;
          m.swirlVx += nx * push + pvx * force * 0.055 - ny * force * 0.28;
          m.swirlVy += ny * push + pvy * force * 0.055 + nx * force * 0.28;
        }
      }

      m.x += breezeX + m.swirlVx;
      m.y += breezeY + m.swirlVy;
      m.swirlVx *= 0.915;
      m.swirlVy *= 0.915;

      if (m.x > this.w + 18) m.x = -16;
      if (m.x < -18) m.x = this.w + 16;
      if (m.y > this.h + 18) m.y = -16;
      if (m.y < -18) m.y = this.h + 16;

      // Subtle sunbeam catch brighten when drifting through diagonal window light
      const beamCoord = (m.x / Math.max(1, this.w)) * 0.8 + (m.y / Math.max(1, this.h)) * 0.4;
      const inSunbeam = beamCoord > 0.35 && beamCoord < 0.72 ? 1.28 : 1.0;

      const shimmer = 0.72 + 0.28 * Math.sin(t * 0.0014 + m.phase);
      const alpha = Math.min(0.68, m.a * shimmer * inSunbeam * (isDark ? 0.92 : 1.0));
      const rgb = this._getMoteColor(m.paletteIdx, isDark);

      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      ctx.fill();

      const localSpeed = Math.hypot(breezeX + m.swirlVx, breezeY + m.swirlVy);
      if (localSpeed > 1.35) {
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - (breezeX + m.swirlVx) * 3.4, m.y - (breezeY + m.swirlVy) * 3.4);
        ctx.strokeStyle = `rgba(${rgb}, ${(alpha * 0.46).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.7, m.r * 0.56);
        ctx.lineCap = "round";
        ctx.stroke();
      }
    }
  }

  _tick(t) {
    if (!this.ctx) return;
    const dt = Math.min(50, Math.max(8, t - (this._lastTick || t)));
    this._lastTick = t;

    this.gust += (this.gustTarget - this.gust) * 0.07;
    this.gustTarget *= 0.955;
    const isDark = this.theme === "dark";

    this.ctx.clearRect(0, 0, this.w, this.h);
    this._drawRibbons(t, isDark, this.gust);
    this._drawWindStreaks(dt, isDark);
    this._drawMotes(t, isDark, this.gust);
    this._drawRipplesAndBursts(dt, isDark);

    this.rafId = requestAnimationFrame((now) => this._tick(now));
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this._onResize);
    window.removeEventListener("beforeunload", this._onBeforeUnload);
  }
}
