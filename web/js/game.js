/* Game state machine: title, world map, level phases, boss battle, ending. */
(function (global) {
  'use strict';
  const G = global.GAME;
  const S = global.SIMS;
  const LEVELS = global.LEVELS;

  // ------------------------------------------------------------- save
  const SAVE_KEY = 'nnag_save_v1';
  const save = {
    completed: [],
    muted: false,
    load() {
      try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d) { this.completed = d.completed || []; this.muted = !!d.muted; } } catch (e) { }
    },
    persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ completed: this.completed, muted: this.muted })); } catch (e) { } },
  };
  save.load();
  G.AudioSys.muted = save.muted;

  const isCompleted = (i) => save.completed.includes(i);
  const isUnlocked = (i) => i === 0 || isCompleted(i - 1);

  // ------------------------------------------------------------- shared UI
  function drawDialStrip(s) {
    const dials = s.dials || [];
    const n = dials.length;
    if (!n) return;
    const w = G.W - 160, x = 80, y = 610, bw = w / n - 16;
    dials.forEach((d, i) => {
      const bx = x + i * (w / n);
      const sel = i === (s.selDial || 0);
      ctx.strokeStyle = sel ? '#ffd93d' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = sel ? 3 : 1.5;
      ctx.fillStyle = sel ? 'rgba(255,217,61,0.08)' : 'rgba(255,255,255,0.03)';
      ctx.fillRect(bx, y, bw, 90);
      ctx.strokeRect(bx, y, bw, 90);
      G.text(d.name, bx + 12, y + 22, 16, sel ? '#ffd93d' : '#8fa8d0');
      const frac = (d.value - d.min) / (d.max - d.min);
      G.bar(bx + 12, y + 40, bw - 24, 14, frac, '#6bcbff');
      G.text(String(Math.round(d.value * 100) / 100), bx + 12, y + 68, 19, '#fff');
    });
    if (n) G.text('LEFT/RIGHT select dial   UP/DOWN adjust', 80, y + 112, 14, '#8fa8d0');
  }

  function adjustDial(s, dir) {
    if (!s.dials || !s.dials.length) return false;
    const d = s.dials[s.selDial || 0];
    if (!d) return false;
    d.value = S.clamp(Math.round((d.value + dir * d.step) / (d.step / 2)) * (d.step / 2), d.min, d.max);
    return true;
  }

  function selectDial(s, dir) {
    if (!s.dials || !s.dials.length) return false;
    s.selDial = ((s.selDial || 0) + dir + s.dials.length) % s.dials.length;
    return true;
  }

  function centerFooter(hint) {
    G.text(hint, G.W / 2, G.H - 26, 16, '#8fa8d0', 'center');
  }

  // ------------------------------------------------------------- state
  let scene = 'title';
  let current = 0;   // level index
  let L = null;      // level def
  let ph = null;     // phase: story|theory|practice|boss|victory
  let storyI = 0, typeT = 0;
  let P = null;      // practice state
  let B = null;      // boss state
  let mapSel = 0;
  let msg = '';
  let titleT = 0;

  function enterLevel(i) {
    current = i;
    L = LEVELS[i];
    ph = 'story';
    storyI = 0; typeT = 0;
    P = { selDial: 0, msg: '' };
    L.practice.init(P);
    B = null;
    scene = 'level';
    G.tint = L.tint;
    G.AudioSys.unlock();
    G.Music.stop();  // puzzle levels keep the mix clear for feedback SFX
  }

  function startBoss() {
    ph = 'boss';
    B = {
      hp: 100, maxHp: 100, dispHp: 100,
      playerHp: 100, dispPlayer: 100,
      qi: 0, sel: 0, msg: '', flashT: 0,
    };
    G.tint = '#1a0a0a';
    GAME.msg = '';
    G.AudioSys.hit();
  }

  function completeLevel() {
    if (!isCompleted(current)) {
      save.completed.push(current);
      save.persist();
      G.AudioSys.victory();
      G.confetti();
    }
    ph = 'victory';
  }

  // ------------------------------------------------------------- input
  G.Input.onKey((code) => {
    if (code === 'KeyM') {
      G.AudioSys.muted = !G.AudioSys.muted;
      save.muted = G.AudioSys.muted; save.persist();
      return;
    }
    if (scene === 'title') {
      if (code === 'Enter' || code === 'Space') { scene = 'map'; G.AudioSys.unlock(); G.Music.start(); }
      return;
    }
    if (scene === 'map') {
      if (code === 'ArrowLeft' || code === 'ArrowUp') { mapSel = (mapSel + LEVELS.length - 1) % LEVELS.length; G.AudioSys.select(); }
      else if (code === 'ArrowRight' || code === 'ArrowDown') { mapSel = (mapSel + 1) % LEVELS.length; G.AudioSys.select(); }
      else if (code === 'Enter') {
        if (isUnlocked(mapSel)) enterLevel(mapSel);
        else { G.AudioSys.wrong(); G.shake(6); msg = 'Locked! Complete the previous level first.'; }
      }
      else if (code === 'Escape') scene = 'title';
      return;
    }
    if (scene === 'level') {
      if (ph === 'story') {
        if (code === 'Space' || code === 'Enter') {
          if (typeT < L.story[storyI].length) typeT = L.story[storyI].length; // skip typewriter
          else if (storyI < L.story.length - 1) { storyI++; typeT = 0; G.AudioSys.click(); }
          else { ph = 'theory'; G.AudioSys.click(); }
        }
      } else if (ph === 'theory') {
        if (code === 'Space' || code === 'Enter') { ph = 'practice'; G.AudioSys.click(); }
      } else if (ph === 'practice') {
        const before = JSON.stringify(dialValues(P));
        let handled = false;
        if (code === 'ArrowLeft') handled = (P.dials && P.dials.length > 1) ? (selectDial(P, -1), true) : false;
        else if (code === 'ArrowRight') handled = (P.dials && P.dials.length > 1) ? (selectDial(P, 1), true) : false;
        else if (code === 'ArrowUp') handled = adjustDial(P, 1);
        else if (code === 'ArrowDown') handled = adjustDial(P, -1);
        if (!handled) L.practice.onKey && L.practice.onKey(P, code);
        else if (L.practice.onDial) L.practice.onDial(P);
        if (JSON.stringify(dialValues(P)) !== before) {
          if (L.practice.onDial) L.practice.onDial(P);
          G.AudioSys.click();
        }
        if (L.practice.update) L.practice.update(P);
        if (code === 'Enter' && L.practice.ready(P)) startBoss();
      } else if (ph === 'boss') {
        if (code === 'ArrowUp') { B.sel = (B.sel + 3) % 4; G.AudioSys.select(); }
        else if (code === 'ArrowDown') { B.sel = (B.sel + 1) % 4; G.AudioSys.select(); }
        else if (code === 'Enter') answerBoss();
      } else if (ph === 'victory') {
        if (code === 'Space' || code === 'Enter' || code === 'Escape') {
          scene = 'map'; mapSel = current; G.tint = '#0a0e1a';
          if (current === LEVELS.length - 1 && save.completed.length === LEVELS.length) scene = 'ending';
          G.Music.start();
        }
      }
      if (code === 'Escape' && ph !== 'victory') { scene = 'map'; G.tint = '#0a0e1a'; G.Music.start(); }
      return;
    }
    if (scene === 'ending') {
      if (code === 'Enter' || code === 'Space') { scene = 'map'; mapSel = 0; }
    }
  });

  function dialValues(p) { return (p.dials || []).map((d) => d.value); }

  function answerBoss() {
    const q = L.questions[B.qi];
    if (B.sel === q.correct) {
      B.hp -= 35;
      B.msg = q.why;
      G.AudioSys.correct();
      G.burst(G.W / 2 + 320, 210, '#ffd93d', 26);
      G.shake(5, 0.25);
      if (B.hp <= 0) { B.hp = 0; completeLevel(); return; }
    } else {
      B.playerHp -= 15;
      B.msg = 'Not quite. ' + q.why;
      G.AudioSys.wrong();
      G.shake(10, 0.35);
      G.burst(G.W / 2 - 320, 620, '#ff6b9d', 20);
      if (B.playerHp <= 0) { B.playerHp = 0; B.msg = 'You are overwhelmed! The boss regains strength. Study the theory and try again.'; B.hp = B.maxHp; B.playerHp = 100; B.qi = 0; B.sel = 0; return; }
    }
    B.qi = (B.qi + 1) % L.questions.length;
    B.sel = 0;
  }

  // ------------------------------------------------------------- mouse
  function pointInRect(x, y, rx, ry, rw, rh) { return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh; }
  function handleMouse() {
    const m = G.Input.mouse;
    if (!m.clicked) return;
    const x = m.x, y = m.y;
    if (scene === 'map') {
      LEVELS.forEach((lv, i) => {
        const nx = lv.pos[0] * G.W, ny = lv.pos[1] * G.H;
        if ((x - nx) ** 2 + (y - ny) ** 2 < 40 ** 2) {
          if (isUnlocked(i)) { enterLevel(i); } else { G.AudioSys.wrong(); msg = 'Locked!'; }
        }
      });
    } else if (scene === 'level' && ph === 'boss') {
      const q = L.questions[B.qi];
      for (let i = 0; i < 4; i++) {
        const oy = 420 + i * 56;
        if (pointInRect(x, y, 180, oy - 22, 900, 48)) { B.sel = i; answerBoss(); }
      }
    } else if (scene === 'level' && ph === 'practice' && P.dials && P.dials.length) {
      const w = G.W - 160, bx = 80, by = 610, bw = w / P.dials.length - 16;
      P.dials.forEach((d, i) => {
        const rx = bx + i * (w / P.dials.length);
        if (pointInRect(x, y, rx, by, bw, 90)) {
          if (i === P.selDial) { adjustDial(P, 1); if (L.practice.onDial) L.practice.onDial(P); G.AudioSys.click(); }
          else { P.selDial = i; G.AudioSys.select(); }
        }
      });
    }
  }

  // ------------------------------------------------------------- scenes
  function drawTitle(dt) {
    titleT += dt;
    const bob = Math.sin(titleT * 2) * 8;
    G.glowText('NEURAL NET GAME', G.W / 2, 240 + bob, 64, '#ff6b9d', 'center');
    G.glowText('AGENT TEAM ACADEMY', G.W / 2, 320 + bob, 40, '#6bcbff', 'center');
    G.text(LEVELS.length + ' levels: from a single neuron to LLM internals and agent teams', G.W / 2, 400, 20, '#8fa8d0', 'center');
    if (save.completed.length) G.text('progress: ' + save.completed.length + '/' + LEVELS.length + ' levels completed', G.W / 2, 440, 17, '#95e06c', 'center');
    if (Math.floor(titleT * 2) % 2 === 0) G.text('PRESS ENTER', G.W / 2, 560, 28, '#ffd93d', 'center');
    G.text('ARROWS: move    ENTER: choose    ESC: back    on touch: keypad appears on first tap', G.W / 2, 620, 15, '#8fa8d0', 'center');
    G.text('M: mute   progress saved automatically', G.W / 2, G.H - 60, 15, '#8fa8d0', 'center');
  }

  function drawMap(dt) {
    G.glowText('WORLD MAP', G.W / 2, 50, 40, '#ffd93d', 'center');
    G.text(save.completed.length + ' / ' + LEVELS.length + ' levels completed', G.W / 2, 90, 17, '#8fa8d0', 'center');
    // path
    ctx.strokeStyle = 'rgba(107,203,255,0.2)';
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 8]);
    ctx.beginPath();
    LEVELS.forEach((lv, i) => {
      const x = lv.pos[0] * G.W, y = lv.pos[1] * G.H;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke(); ctx.setLineDash([]);
    LEVELS.forEach((lv, i) => {
      const x = lv.pos[0] * G.W, y = lv.pos[1] * G.H;
      const unlocked = isUnlocked(i), done = isCompleted(i);
      const selected = i === mapSel;
      if (selected) {
        const pulse = 1 + Math.sin(titleT * 4) * 0.15;
        ctx.strokeStyle = '#ffd93d'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 40 * pulse, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.save();
      ctx.shadowColor = done ? '#95e06c' : unlocked ? '#6bcbff' : '#444';
      ctx.shadowBlur = done || unlocked ? 18 : 4;
      ctx.fillStyle = done ? '#1d3a24' : unlocked ? '#14203a' : '#16161e';
      ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = done ? '#95e06c' : unlocked ? '#6bcbff' : '#3a3a52';
      ctx.lineWidth = 2.5; ctx.stroke();
      G.text(String(i + 1), x, y, 18, unlocked ? '#fff' : '#555', 'center');
      G.text(lv.title, x, y + 46, 13, selected ? '#ffd93d' : (unlocked ? '#8fa8d0' : '#444'), 'center');
      if (done) G.text('\u2713', x + 20, y - 20, 18, '#95e06c');
    });
    const lv = LEVELS[mapSel];
    G.text(lv.title + '  \u2014  ' + lv.concept, G.W / 2, G.H - 110, 24, '#ffd93d', 'center');
    G.text('boss: ' + lv.boss, G.W / 2, G.H - 76, 17, '#ff6b9d', 'center');
    centerFooter(isUnlocked(mapSel) ? 'ENTER: enter level    ESC: title    M: mute' : 'locked: finish the previous level first');
    if (msg) { G.text(msg, G.W / 2, G.H - 140, 15, '#ff6b9d', 'center'); }
  }

  function drawStoryPhase(dt) {
    typeT += dt * 40;
    G.glowText(L.title.toUpperCase(), 80, 80, 40, '#ffd93d');
    G.text('boss ahead: ' + L.boss, 80, 126, 18, '#ff6b9d');
    L.story.slice(0, storyI + 1).forEach((line, i) => {
      const shown = i < storyI ? line : line.slice(0, Math.floor(typeT));
      if (i === storyI && typeT < line.length && Math.floor(typeT) % 3 === 0) { /* typing tick */ }
      G.wrapText(shown, 80, 220 + i * 62, G.W - 260, 22, i === storyI ? '#e8ecf5' : '#8fa8d0', 34);
    });
    centerFooter('SPACE: continue');
  }

  function drawTheoryPhase(dt) {
    G.glowText('THEORY', 80, 80, 40, '#6bcbff');
    L.theory.forEach((line, i) => {
      G.wrapText('\u2022 ' + line, 80, 150 + i * 74, G.W - 260, 21, '#e8ecf5', 34);
    });
    centerFooter('SPACE: begin practice');
  }

  function drawPracticePhase(dt) {
    G.glowText('PRACTICE: ' + L.title, 80, 70, 34, '#95e06c');
    const area = { x: 80, y: 110, w: G.W - 160, h: 470 };
    L.practice.draw(ctx, P, area);
    drawDialStrip(P);
    const ready = L.practice.ready(P);
    if (P.msg) G.text(P.msg, G.W / 2, 745, 17, '#ffd93d', 'center');
    centerFooter(ready ? 'ENTER: face ' + L.boss + '!' : 'experiment with the dials' + (P.dials && P.dials.length ? ' (click a dial to raise it)' : ''));
    if (ready && Math.floor(titleT * 2) % 2 === 0) {
      ctx.strokeStyle = '#95e06c'; ctx.lineWidth = 4;
      ctx.strokeRect(G.W / 2 - 260, G.H - 52, 520, 34);
    }
  }

  function drawBossPhase(dt) {
    if (!B) return;
    // tween HP bars
    B.dispHp += (B.hp - B.dispHp) * Math.min(1, dt * 8);
    B.dispPlayer += (B.playerHp - B.dispPlayer) * Math.min(1, dt * 8);
    // boss figure
    const bx = G.W / 2, by = 160 + Math.sin(titleT * 1.5) * 6;
    ctx.save();
    ctx.shadowColor = '#ff6b9d'; ctx.shadowBlur = 24;
    ctx.fillStyle = '#2a1220';
    ctx.beginPath(); ctx.arc(bx, by, 52, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#ff6b9d'; ctx.lineWidth = 3; ctx.stroke();
    // eyes
    ctx.fillStyle = '#ff6b9d';
    ctx.beginPath(); ctx.arc(bx - 18, by - 10, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(bx + 18, by - 10, 7, 0, Math.PI * 2); ctx.fill();
    G.glowText(L.boss.toUpperCase(), bx, by + 78, 26, '#ff6b9d', 'center');
    // boss hp
    G.text('BOSS', 80, 60, 16, '#ff6b9d');
    G.bar(80, 74, 400, 22, B.dispHp / B.maxHp, '#ff6b9d');
    G.text(Math.max(0, Math.round(B.dispHp)) + ' HP', 490, 74, 16, '#ff6b9d');
    // player hp
    G.text('YOU', G.W - 480, 60, 16, '#6bcbff', 'right');
    G.bar(G.W - 480, 74, 400, 22, B.dispPlayer / 100, '#6bcbff');
    G.text(Math.max(0, Math.round(B.dispPlayer)) + ' HP', G.W - 490, 74, 16, '#6bcbff', 'right');
    // question
    const q = L.questions[B.qi];
    G.wrapText(q.q, 180, 330, 900, 26, '#fff', 40);
    q.options.forEach((opt, i) => {
      const oy = 420 + i * 56;
      const sel = i === B.sel;
      ctx.fillStyle = sel ? 'rgba(255,217,61,0.12)' : 'rgba(255,255,255,0.03)';
      ctx.fillRect(180, oy - 22, 900, 48);
      ctx.strokeStyle = sel ? '#ffd93d' : 'rgba(255,255,255,0.15)';
      ctx.lineWidth = sel ? 3 : 1;
      ctx.strokeRect(180, oy - 22, 900, 48);
      G.text((sel ? '> ' : '  ') + opt, 196, oy, 20, sel ? '#ffd93d' : '#e8ecf5');
    });
    if (B.msg) G.wrapText(B.msg, 180, 700, 900, 17, '#95e06c', 26);
    centerFooter('UP/DOWN: choose   ENTER: answer   ESC: retreat to map');
  }

  function drawVictoryPhase(dt) {
    G.glowText('VICTORY!', G.W / 2, 200, 60, '#95e06c', 'center');
    G.text(L.boss + ' is defeated.', G.W / 2, 280, 24, '#e8ecf5', 'center');
    G.text('concept mastered: ' + L.concept, G.W / 2, 330, 19, '#8fa8d0', 'center');
    const next = current + 1;
    if (next < LEVELS.length && isUnlocked(next)) G.text(LEVELS[next].title + ' is now unlocked on the world map!', G.W / 2, 400, 20, '#ffd93d', 'center');
    else if (current === LEVELS.length - 1) G.text('You have completed all ' + LEVELS.length + ' levels. Agent Team Academy: CERTIFIED.', G.W / 2, 400, 20, '#ffd93d', 'center');
    if (Math.floor(titleT * 2) % 2 === 0) G.text('SPACE: continue', G.W / 2, 520, 22, '#fff', 'center');
  }

  function drawEnding(dt) {
    G.glowText('CERTIFIED', G.W / 2, 220, 70, '#ffd93d', 'center');
    G.glowText('AGENT TEAM ACADEMY', G.W / 2, 300, 36, '#6bcbff', 'center');
    G.text('Neurons, gradients, prompts, tools, teams, verification,', G.W / 2, 400, 20, '#e8ecf5', 'center');
    G.text('and the cascade that survives correction: all mastered.', G.W / 2, 430, 20, '#e8ecf5', 'center');
    G.text('Thank you for playing.', G.W / 2, 500, 18, '#8fa8d0', 'center');
    if (Math.floor(titleT * 2) % 2 === 0) G.text('ENTER: back to map', G.W / 2, 600, 20, '#fff', 'center');
  }

  // ------------------------------------------------------------- wiring
  const ctx = G.ctx;
  const GAME = G;
  GAME.msg = '';

  G.setScene(
    (dt) => { titleT += dt; handleMouse(); if (scene === 'level') { if (ph === 'practice' && L.practice.update) L.practice.update(P); } },
    (dt) => {
      if (scene === 'title') drawTitle(dt);
      else if (scene === 'map') drawMap(dt);
      else if (scene === 'level') {
        if (ph === 'story') drawStoryPhase(dt);
        else if (ph === 'theory') drawTheoryPhase(dt);
        else if (ph === 'practice') drawPracticePhase(dt);
        else if (ph === 'boss') drawBossPhase(dt);
        else if (ph === 'victory') drawVictoryPhase(dt);
      } else if (scene === 'ending') drawEnding(dt);
    },
    '#0a0e1a'
  );

  G.start();

  // debug/testing hook: lets automated harnesses jump to levels and phases
  window.NNAG = {
    save,
    goto(i, phase) { enterLevel(i); if (phase === 'boss') startBoss(); else if (phase) ph = phase; },
    state() { return { scene, ph, current, mapSel }; },
    practice: () => P,
    boss: () => B,
    touch: () => G.Input.touchPad,
    audio: () => ({ muted: G.AudioSys.muted, music: G.Music.active }),
  };
})(window);
