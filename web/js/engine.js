/* Engine: loop, input, canvas scaling, particles, screen shake, procedural audio. */
(function (global) {
  'use strict';
  const W = 1280, H = 800;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;

  function resize() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = (W * scale) + 'px';
    canvas.style.height = (H * scale) + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------- input
  const Input = {
    keys: {},
    mouse: { x: 0, y: 0, clicked: false, down: false },
    handlers: [],
    onKey(fn) { this.handlers.push(fn); },
    press(code) { this.keys[code] = true; for (const fn of this.handlers) fn(code); },
    release(code) { this.keys[code] = false; },
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(e.code)) e.preventDefault();
    if (!e.repeat) Input.press(e.code);
  });
  window.addEventListener('keyup', (e) => Input.release(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    Input.mouse.x = (e.clientX - r.left) * (W / r.width);
    Input.mouse.y = (e.clientY - r.top) * (H / r.height);
  });
  canvas.addEventListener('mousedown', () => { Input.mouse.down = true; Input.mouse.clicked = true; });
  window.addEventListener('mouseup', () => { Input.mouse.down = false; });

  // ------------------------------------------------------------- audio
  const AudioSys = {
    ctx: null, muted: false,
    ensure() {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ } }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(freq, dur, type, vol, delay) {
      if (this.muted) return;
      const ac = this.ensure();
      if (!ac) return;
      const t0 = ac.currentTime + (delay || 0);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol || 0.08, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    },
    click() { this.tone(660, 0.05, 'square', 0.04); },
    select() { this.tone(440, 0.05, 'triangle', 0.05); },
    correct() { this.tone(523, 0.09, 'square', 0.07); this.tone(784, 0.14, 'square', 0.07, 0.09); },
    wrong() { this.tone(180, 0.2, 'sawtooth', 0.06); this.tone(120, 0.25, 'sawtooth', 0.06, 0.1); },
    hit() { this.tone(220, 0.06, 'square', 0.1); this.tone(110, 0.2, 'sawtooth', 0.1, 0.04); },
    unlock() { this.tone(392, 0.12, 'triangle', 0.07); this.tone(523, 0.12, 'triangle', 0.07, 0.12); this.tone(659, 0.2, 'triangle', 0.07, 0.24); },
    victory() {
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'square', 0.08, i * 0.13));
    },
  };

  // ------------------------------------------------------------- juice
  let shakeT = 0, shakeMag = 0;
  function shake(mag, dur) { shakeMag = mag; shakeT = dur || 0.3; }
  const particles = [];
  function burst(x, y, color, n, speed) {
    for (let i = 0; i < (n || 24); i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random()) * (speed || 260);
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
        life: 0.5 + Math.random() * 0.5, max: 1,
        color, size: 2 + Math.random() * 3,
      });
    }
    for (const p of particles) p.max = Math.max(p.max, p.life);
  }
  function confetti() {
    for (let i = 0; i < 90; i++) {
      particles.push({
        x: Math.random() * W, y: -10 - Math.random() * 200,
        vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 180,
        life: 2 + Math.random() * 2, max: 3,
        color: ['#ff6b9d', '#ffd93d', '#6bcbff', '#95e06c', '#c792ea'][i % 5],
        size: 3 + Math.random() * 4,
      });
    }
  }
  function updateJuice(dt) {
    if (shakeT > 0) shakeT -= dt;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 480 * dt;
    }
  }
  function drawJuice() {
    for (const p of particles) {
      ctx.globalAlpha = Math.min(1, p.life / 0.4);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------- starfield bg
  const stars = [];
  for (let i = 0; i < 90; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 0.4, tw: Math.random() * Math.PI * 2 });
  let bgTime = 0;
  function drawBackground(tint, dt) {
    bgTime += dt;
    ctx.fillStyle = tint || '#0a0e1a';
    ctx.fillRect(0, 0, W, H);
    // subtle grid
    ctx.strokeStyle = 'rgba(90,120,200,0.06)';
    ctx.lineWidth = 1;
    const off = (bgTime * 12) % 64;
    ctx.beginPath();
    for (let x = -64 + off; x < W; x += 64) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = -64 + off; y < H; y += 64) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    for (const s of stars) {
      const a = 0.3 + 0.5 * Math.abs(Math.sin(bgTime + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#bcd0ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------- text helpers
  function text(str, x, y, size, color, align, weight, font) {
    ctx.font = (weight || '') + ' ' + (size || 20) + 'px ' + (font || "'Courier New', monospace");
    ctx.fillStyle = color || '#e8ecf5';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  function wrapText(str, x, y, maxW, size, color, lineH, align) {
    ctx.font = size + "px 'Courier New', monospace";
    const words = str.split(' ');
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { text(line, x, yy, size, color, align || 'left'); line = w; yy += lineH || (size + 10); }
      else line = test;
    }
    if (line) text(line, x, yy, size, color, align || 'left');
    return yy + (lineH || size + 10);
  }
  function glowText(str, x, y, size, color, align) {
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = 18;
    text(str, x, y, size, color, align, 'bold');
    ctx.restore();
  }
  function bar(x, y, w, h, frac, fg, bg) {
    ctx.fillStyle = bg || 'rgba(255,255,255,0.1)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fg;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(x, y, w, h);
  }

  // ------------------------------------------------------------- loop
  let update = null, draw = null;
  let last = 0;
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    updateJuice(dt);
    if (update) update(dt);
    ctx.save();
    if (shakeT > 0) {
      const m = shakeMag * (shakeT / 0.3);
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    drawBackground(GAME.tint, dt);
    if (draw) draw(dt);
    drawJuice();
    ctx.restore();
    Input.mouse.clicked = false;
    requestAnimationFrame(frame);
  }

  const GAME = {
    W, H, ctx, Input, AudioSys,
    shake, burst, confetti, text, wrapText, glowText, bar,
    setScene(upd, drw, tint) { update = upd; draw = drw; GAME.tint = tint; },
    start() { requestAnimationFrame(frame); },
    tint: '#0a0e1a',
    time: 0,
  };
  global.GAME = GAME;
})(window);
