/* Level definitions: stories, theory, practice phases, boss questions.
 * Practice contract: init(S), onKey(S, code), ready(S), draw(ctx, S, area).
 * Dials (if present) are rendered + navigated by game.js. */
(function (global) {
  'use strict';
  const S = global.SIMS;

  // ============================================================ L1 NEURON
  const neuron = {
    id: 'neuron', title: 'Neuron Academy', boss: 'The Weight Master', tint: '#0a1220',
    concept: 'Neurons & Weights', pos: [0.08, 0.82],
    story: [
      'Welcome to the Neuron Academy, brave learner!',
      'Here lies the foundation of all neural networks.',
      'Every AI system starts with understanding a single neuron.',
      'Master weights, bias, and computation to proceed.',
      'The Weight Master awaits your challenge!',
    ],
    theory: [
      'A neuron computes: output = sigmoid( w1*x1 + w2*x2 + w3*x3 + bias ).',
      'Weights amplify or suppress each input.',
      'Bias shifts the activation threshold.',
      'Tune the dials until the output lands in the glowing target band.',
    ],
    practice: {
      init(s) {
        s.dials = [
          { name: 'w1', min: -2, max: 2, step: 0.1, value: 0.2 },
          { name: 'w2', min: -2, max: 2, step: 0.1, value: 0.7 },
          { name: 'w3', min: -2, max: 2, step: 0.1, value: -0.4 },
          { name: 'bias', min: -2, max: 2, step: 0.1, value: 0.1 },
        ];
        s.targets = [
          { label: 'Fire strongly (0.75 - 0.95)', lo: 0.75, hi: 0.95, done: false },
          { label: 'Stay silent (0.00 - 0.15)', lo: 0, hi: 0.15, done: false },
          { label: 'Half-fire (0.45 - 0.55)', lo: 0.45, hi: 0.55, done: false },
        ];
        s.ti = 0;
      },
      update(s) {
        const t = s.targets[s.ti];
        if (!t) return;
        const out = S.neuronOutput([s.dials[0].value, s.dials[1].value, s.dials[2].value], s.dials[3].value);
        if (!t.done && out >= t.lo && out <= t.hi) {
          t.done = true; s.ti++; GAME.AudioSys.correct(); GAME.burst(640, 300, '#95e06c', 20);
          if (s.ti < s.targets.length) GAME.msg = 'Target hit! Next target unlocked.';
        }
      },
      ready(s) { return s.ti >= s.targets.length; },
      draw(ctx, s, a) {
        const xs = S.NEURON_INPUTS;
        const wv = [s.dials[0].value, s.dials[1].value, s.dials[2].value];
        const bias = s.dials[3].value;
        const out = S.neuronOutput(wv, bias);
        const cx = a.x + a.w / 2;
        for (let i = 0; i < 3; i++) {
          const y = a.y + 90 + i * 130;
          GAME.text('x' + (i + 1) + ' = ' + xs[i], a.x + 40, y, 18, '#8fa8d0');
          ctx.strokeStyle = wv[i] > 0 ? '#ff6b9d' : '#6bcbff';
          ctx.lineWidth = 1 + Math.abs(wv[i]) * 2;
          ctx.beginPath(); ctx.moveTo(a.x + 170, y); ctx.lineTo(cx - 90, a.y + 240); ctx.stroke();
          GAME.text('w' + (i + 1) + ' = ' + wv[i].toFixed(1), (a.x + 170 + cx - 90) / 2, y - 22, 15, '#ffd93d');
          ctx.fillStyle = '#182238'; ctx.beginPath(); ctx.arc(a.x + 140, y, 26, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#5a7abf'; ctx.stroke();
        }
        ctx.save();
        ctx.shadowColor = Math.abs(out - 0.5) < 0.45 ? '#ff6b9d' : '#95e06c';
        ctx.shadowBlur = 20 * out + 4;
        ctx.fillStyle = '#24182e'; ctx.beginPath(); ctx.arc(cx, a.y + 240, 46, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        GAME.text('+' + bias.toFixed(1), cx + 90, a.y + 180, 15, '#ffd93d');
        const t = s.targets[s.ti];
        // output bar + target band
        const bx = a.x + a.w - 320, by = a.y + 150, bw = 220, bh = 30;
        GAME.text('output', bx, by - 20, 16, '#8fa8d0');
        GAME.bar(bx, by, bw, bh, out, '#ff6b9d');
        if (t) {
          ctx.fillStyle = 'rgba(149,224,108,0.25)';
          ctx.fillRect(bx + bw * t.lo, by - 4, bw * (t.hi - t.lo), bh + 8);
          GAME.text('TARGET ' + (s.ti + 1) + '/3: ' + t.label, bx, by + 60, 17, t.done ? '#95e06c' : '#ffd93d');
        }
        GAME.text('output = ' + out.toFixed(3), bx, by + 90, 20, '#fff');
      },
    },
    questions: [
      {
        q: 'What happens when you increase a positive weight?',
        options: ['Output decreases', 'Output increases', 'No change', 'Becomes negative'],
        correct: 1,
        why: 'Positive weights amplify their inputs: higher weight means stronger influence!',
      },
      {
        q: 'What is the role of bias in a neuron?',
        options: ['Multiplies inputs', 'Shifts the threshold', 'Activates the neuron', 'Stores memory'],
        correct: 1,
        why: 'Bias shifts the activation threshold, allowing neurons to fire even with zero input!',
      },
      {
        q: 'If all weights are zero, what determines the output?',
        options: ['Random value', 'Input values', 'Only the bias', 'Always zero'],
        correct: 2,
        why: 'With zero weights, inputs are ignored: only bias affects the output!',
      },
    ],
  };

  // ============================================================ L2 BIAS
  const bias = {
    id: 'bias', title: 'Bias Battlefield', boss: 'The Bias Baron', tint: '#120a20',
    concept: 'Bias & Thresholds', pos: [0.17, 0.75],
    story: [
      'You enter the Bias Battlefield, where thresholds are everything!',
      'The Bias Baron controls the power of neural activation.',
      'Without bias, neurons can only activate at zero threshold.',
      'Master bias to shift decision boundaries at will!',
      'Prepare for battle against the threshold tyrant!',
    ],
    theory: [
      'The sigmoid fires around z = 0 and saturates near z = +/-5.',
      'Bias moves the whole activation curve left or right.',
      'Same inputs, different bias: a totally different decision.',
      'Fulfill each firing mission by moving only the bias dial.',
    ],
    practice: {
      init(s) {
        s.dials = [{ name: 'bias', min: -5, max: 5, step: 0.1, value: 0 }];
        s.missions = [
          { label: 'Make it FIRE: output > 0.9', check: (o) => o > 0.9, done: false },
          { label: 'Silence it: output < 0.1', check: (o) => o < 0.1, done: false },
          { label: 'Edge of firing: 0.45 < output < 0.55', check: (o) => o > 0.45 && o < 0.55, done: false },
        ];
        s.mi = 0;
        s.weights = [0.8, -0.5, 0.6];
      },
      update(s) {
        const m = s.missions[s.mi];
        if (!m) return;
        const out = S.neuronOutput(s.weights, s.dials[0].value);
        if (m && !m.done && m.check(out)) {
          m.done = true; s.mi++;
          GAME.AudioSys.correct(); GAME.burst(640, 300, '#c792ea', 20);
        }
      },
      ready(s) { return s.mi >= s.missions.length; },
      draw(ctx, s, a) {
        const bias = s.dials[0].value;
        const z = S.neuronZ(s.weights, bias);
        const out = S.sigmoid(z);
        // activation curve
        ctx.strokeStyle = '#c792ea'; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let px = 0; px <= a.w * 0.62; px += 4) {
          const zz = -6 + (px / (a.w * 0.62)) * 12;
          const y = a.y + a.h - 60 - S.sigmoid(zz) * (a.h - 120);
          if (px === 0) ctx.moveTo(a.x + px, y); else ctx.lineTo(a.x + px, y);
        }
        ctx.stroke();
        GAME.text('sigmoid(z)', a.x + 10, a.y + 40, 15, '#c792ea');
        // marker for current z
        const zx = a.x + ((z + 6) / 12) * (a.w * 0.62);
        const zy = a.y + a.h - 60 - out * (a.h - 120);
        ctx.strokeStyle = '#ffd93d'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(zx, a.y + a.h - 60); ctx.lineTo(zx, zy); ctx.lineTo(a.x, zy); ctx.stroke();
        ctx.setLineDash([]);
        GAME.text('z = ' + z.toFixed(2), zx + 8, a.y + a.h - 40, 16, '#ffd93d');
        const m = s.missions[s.mi];
        if (m) GAME.text('MISSION ' + (s.mi + 1) + '/3: ' + m.label, a.x + a.w * 0.66, a.y + 60, 19, '#ffd93d');
        GAME.text('output = ' + out.toFixed(3), a.x + a.w * 0.66, a.y + 110, 22, '#fff');
        GAME.bar(a.x + a.w * 0.66, a.y + 140, 280, 26, out, '#c792ea');
      },
    },
    questions: [
      {
        q: 'Without bias, when can a sigmoid neuron fire strongly?',
        options: ['Whenever inputs are negative', 'Only when weighted inputs are positive', 'Always', 'Never'],
        correct: 1,
        why: 'With bias fixed at zero, the weighted sum itself must be positive to push past the threshold.',
      },
      {
        q: 'You keep the inputs and weights the same but raise bias a lot. Output will...',
        options: ['stay the same', 'drop to zero', 'rise toward 1', 'oscillate'],
        correct: 2,
        why: 'Bias adds directly to the weighted sum, pushing z up and the sigmoid toward 1.',
      },
      {
        q: 'Bias effectively shifts...',
        options: ['the learning rate', 'the decision boundary / threshold', 'the inputs', 'the loss'],
        correct: 1,
        why: 'The decision boundary is where z = 0; bias moves that line.',
      },
    ],
  };

  // ============================================================ L3 ACTIVATION
  const activation = {
    id: 'activation', title: 'Activation Peaks', boss: 'The Sigmoid Sorcerer', tint: '#0a2018',
    concept: 'Activation Functions', pos: [0.26, 0.69],
    story: [
      'You ascend the treacherous Activation Peaks!',
      'Here dwells the Sigmoid Sorcerer, master of non-linear transformations.',
      'Linear functions are weak; only activation brings true neural power!',
      'ReLU, Sigmoid, Tanh: each function has its sacred purpose.',
      'Prove you understand the magic of non-linearity!',
    ],
    theory: [
      'Without non-linear activation, stacked layers collapse into one linear map.',
      'ReLU passes positives, blocks negatives: fast, sparse, degrades gently.',
      'Sigmoid squashes to (0,1); Tanh to (-1,1): both saturate.',
      'SPACE cycles the active function; the dials move x.',
    ],
    practice: {
      init(s) {
        s.dials = [{ name: 'x', min: -5, max: 5, step: 0.2, value: 0 }];
        s.fns = ['relu', 'sigmoid', 'tanh'];
        s.fi = 0;
        s.visited = {};
        s.hitLow = false; s.hitHigh = false;
      },
      update(s) {
        const key = s.fns[s.fi];
        s.visited[key] = true;
        if (s.dials[0].value <= -4) s.hitLow = true;
        if (s.dials[0].value >= 4) s.hitHigh = true;
      },
      onKey(s, code) {
        if (code === 'Space') { s.fi = (s.fi + 1) % s.fns.length; GAME.AudioSys.select(); }
      },
      ready(s) {
        return Object.keys(s.visited).length === 3 && s.hitLow && s.hitHigh;
      },
      draw(ctx, s, a) {
        const key = s.fns[s.fi];
        const fn = S.ACTIVATIONS[key];
        const x = s.dials[0].value;
        const y = fn.f(x);
        const px = (v) => a.x + ((v + 5) / 10) * a.w * 0.6;
        const py = (v) => a.y + a.h / 2 - v * (a.h / 3);
        // axes
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.beginPath(); ctx.moveTo(a.x, py(0)); ctx.lineTo(a.x + a.w * 0.62, py(0));
        ctx.moveTo(px(0), a.y); ctx.lineTo(px(0), a.y + a.h); ctx.stroke();
        ctx.strokeStyle = '#6bcbff'; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let xx = -5; xx <= 5.01; xx += 0.1) {
          const yy = fn.f(xx);
          if (xx === -5) ctx.moveTo(px(xx), py(yy)); else ctx.lineTo(px(xx), py(yy));
        }
        ctx.stroke();
        GAME.glowText(fn.name, a.x + a.w * 0.66, a.y + 60, 34, '#6bcbff', 'left');
        GAME.text('f(' + x.toFixed(1) + ') = ' + y.toFixed(3), a.x + a.w * 0.66, a.y + 120, 22, '#fff');
        GAME.text('range: ' + (fn.range[0]) + ' to ' + fn.range[1], a.x + a.w * 0.66, a.y + 160, 16, '#8fa8d0');
        // marker
        ctx.save(); ctx.shadowColor = '#ffd93d'; ctx.shadowBlur = 16;
        ctx.fillStyle = '#ffd93d';
        ctx.beginPath(); ctx.arc(px(x), py(y), 8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        const seen = Object.keys(s.visited).length;
        GAME.text('explored: ' + seen + '/3 functions' + (s.hitLow && s.hitHigh ? ', both extremes' : ''), a.x + a.w * 0.66, a.y + 210, 16, seen === 3 ? '#95e06c' : '#8fa8d0');
      },
    },
    questions: [
      {
        q: 'Why do neural networks need non-linear activations?',
        options: ['To run faster', 'Without them stacked layers collapse into one linear map', 'To use less memory', 'To avoid bias'],
        correct: 1,
        why: 'Composing linear maps yields another linear map: no depth without non-linearity.',
      },
      {
        q: 'ReLU(-3) = ?',
        options: ['-3', '0', '0.047', '3'],
        correct: 1,
        why: 'ReLU passes positives only: everything below zero becomes zero.',
      },
      {
        q: 'Which is a real danger of sigmoid/tanh at extreme inputs?',
        options: ['Exploding outputs', 'Saturation: gradients vanish and learning stalls', 'Overflow to NaN always', 'Nothing'],
        correct: 1,
        why: 'Saturated activations have near-zero slope, so the chain rule throttles learning.',
      },
    ],
  };

  // ============================================================ L4 CHAIN RULE
  const chain = {
    id: 'chain', title: 'Chain Rule Caverns', boss: 'The Derivative Dragon', tint: '#20120a',
    concept: 'Chain Rule & Gradients', pos: [0.35, 0.63],
    story: [
      'Deep in the Chain Rule Caverns lurks the Derivative Dragon!',
      'This ancient beast guards the secrets of backpropagation.',
      'The chain rule flows through every gradient calculation.',
      'dL/dw = dL/dy * dy/dz * dz/dw',
      'Face the dragon and master the mathematics of learning!',
    ],
    theory: [
      'A prediction y = sigmoid(w*x + b) chases target t; loss L = (y - t)^2.',
      'Backprop multiplies local derivatives along the chain: dL/dw = dL/dy * dy/dz * dz/dw.',
      'A gradient STEP moves each parameter against its gradient scaled by the learning rate.',
      'SPACE takes one step. Small lr: slow but sure. Big lr: the dragon of divergence.',
    ],
    practice: {
      init(s) {
        s.dials = [
          { name: 'w', min: -3, max: 3, step: 0.1, value: -1.5 },
          { name: 'b', min: -3, max: 3, step: 0.1, value: 0.5 },
          { name: 'learning rate', min: 0.05, max: 3, step: 0.05, value: 0.3 },
        ];
        s.x = 1; s.t = 1;
        s.diverged = false; s.converged = false;
      },
      onKey(s, code) {
        if (code === 'Space') {
          const lr = s.dials[2].value;
          const g = S.lossAndGrads(s.dials[0].value, s.x, s.dials[1].value, s.t);
          s.dials[0].value = S.clamp(s.dials[0].value - lr * g.dLdw, -3, 3);
          s.dials[1].value = S.clamp(s.dials[1].value - lr * g.dLdb, -3, 3);
          if (g.loss < 0.005) { s.converged = true; GAME.AudioSys.correct(); GAME.burst(640, 300, '#95e06c', 18); }
          if (g.loss > 5) { s.diverged = true; GAME.AudioSys.wrong(); GAME.shake(8); }
          GAME.msg = 'loss = ' + g.loss.toFixed(4) + (g.loss < 0.005 ? '  converged!' : g.loss > 5 ? '  diverging!!' : '');
        }
      },
      ready(s) { return s.converged && s.diverged; },
      draw(ctx, s, a) {
        const g = S.lossAndGrads(s.dials[0].value, s.x, s.dials[1].value, s.t);
        const rows = [
          ['dL/dy', g.dLdy], ['dy/dz', g.dydz],
          ['dz/dw = x', s.x], ['chain: dL/dw', g.dLdw], ['chain: dL/db', g.dLdb],
        ];
        GAME.text('THE CHAIN (x = ' + s.x + ', target t = ' + s.t + ')', a.x, a.y + 10, 18, '#ff9d6b');
        rows.forEach((r, i) => {
          const y = a.y + 60 + i * 52;
          GAME.text(r[0], a.x + 40, y, 20, '#ffd93d');
          GAME.bar(a.x + 220, y - 12, 300, 24, Math.min(1, Math.abs(r[1])), r[1] > 0 ? '#ff9d6b' : '#6bcbff');
          GAME.text(r[1].toFixed(4), a.x + 540, y, 18, '#fff');
        });
        GAME.text('loss L', a.x + a.w - 320, a.y + 80, 20, '#ff6b9d');
        GAME.bar(a.x + a.w - 320, a.y + 100, 260, 30, Math.min(1, g.loss), '#ff6b9d');
        GAME.text(g.loss.toFixed(4), a.x + a.w - 320, a.y + 160, 26, '#fff');
        GAME.text('SPACE = one gradient step', a.x + a.w - 320, a.y + 220, 17, '#8fa8d0');
        GAME.text(s.converged ? 'converged: YES' : 'converged: no (loss < 0.005)', a.x + a.w - 320, a.y + 260, 17, s.converged ? '#95e06c' : '#8fa8d0');
        GAME.text(s.diverged ? 'diverged: YES' : 'diverged: no (loss > 5 with a big lr)', a.x + a.w - 320, a.y + 290, 17, s.diverged ? '#ff6b9d' : '#8fa8d0');
      },
    },
    questions: [
      {
        q: 'dL/dw = dL/dy * dy/dz * dz/dw is an application of...',
        options: ['the product rule', 'the chain rule', 'L\u2019Hopital\u2019s rule', 'Bayes rule'],
        correct: 1,
        why: 'Gradients flow along the computation chain by multiplying local derivatives.',
      },
      {
        q: 'A very large learning rate usually causes...',
        options: ['guaranteed convergence', 'overshooting and divergence', 'slower learning', 'nothing'],
        correct: 1,
        why: 'Steps overshoot the minimum; loss bounces up instead of shrinking.',
      },
      {
        q: 'If dy/dz is nearly zero (saturated neuron), the gradient reaching w is...',
        options: ['huge', 'nearly zero', 'unchanged', 'infinite'],
        correct: 1,
        why: 'The chain multiplies by dy/dz, so saturation throttles the whole gradient: vanishing gradients.',
      },
    ],
  };

  // ============================================================ L5 PERCEPTRON
  const perceptron = {
    id: 'perceptron', title: 'Perceptron Plains', boss: 'The Linear Separatrix', tint: '#101a0a',
    concept: 'Training Perceptrons', pos: [0.44, 0.56],
    story: [
      'Welcome to the vast Perceptron Plains!',
      'The Linear Separatrix rules these lands with decision boundaries.',
      'Here you must train a complete perceptron from scratch.',
      'Train it, tune it, make it learn the patterns of data!',
      'Only then can you claim mastery over linear classification!',
    ],
    theory: [
      'A perceptron predicts +1 or -1 by the sign of w1*x + w2*y + b.',
      'Training: for every misclassified point, nudge the boundary toward correctness.',
      'One epoch = one full pass over the data. SPACE runs an epoch.',
      'If the data is linearly separable, the perceptron converges. Watch the line settle.',
    ],
    practice: {
      init(s) {
        s.dials = [{ name: 'learning rate', min: 0.05, max: 1, step: 0.05, value: 0.5 }];
        s.w = [0.1, 0.1, 0];
        s.epochs = 0;
        s.accuracy = 0;
        s.wasPerfect = false;
      },
      onKey(s, code) {
        if (code === 'Space') {
          const r = S.perceptronEpoch(s.w, S.PERCEPTRON_DATA, s.dials[0].value);
          s.w = r.w; s.epochs++; s.accuracy = r.accuracy;
          if (r.accuracy === 1) {
            s.wasPerfect = true;
            GAME.AudioSys.correct(); GAME.burst(640, 300, '#95e06c', 22);
          }
        }
      },
      ready(s) { return s.wasPerfect && s.epochs >= 2; },
      draw(ctx, s, a) {
        const gx = (v) => a.x + a.w / 2 + v * (a.w / 12);
        const gy = (v) => a.y + a.h / 2 - v * (a.h / 12);
        // boundary: w1*x + w2*y + b = 0
        const [w1, w2, b] = s.w;
        ctx.strokeStyle = '#ffd93d'; ctx.lineWidth = 3;
        if (Math.abs(w2) > 1e-6) {
          const y1 = (-w1 * -5 - b) / w2, y2 = (-w1 * 5 - b) / w2;
          ctx.beginPath(); ctx.moveTo(gx(-5), gy(S.clamp(y1, -5, 5))); ctx.lineTo(gx(5), gy(S.clamp(y2, -5, 5))); ctx.stroke();
        }
        for (const p of S.PERCEPTRON_DATA) {
          const pred = (w1 * p.x + w2 * p.y + b) > 0 ? 1 : -1;
          const ok = pred === p.label;
          ctx.fillStyle = p.label === 1 ? (ok ? '#95e06c' : '#ff6b9d') : (ok ? '#6bcbff' : '#ffd93d');
          ctx.beginPath(); ctx.arc(gx(p.x), gy(p.y), 7, 0, Math.PI * 2); ctx.fill();
        }
        GAME.text('epochs: ' + s.epochs, a.x + a.w - 260, a.y + 50, 20, '#fff');
        GAME.text('accuracy: ' + (s.accuracy * 100).toFixed(0) + '%', a.x + a.w - 260, a.y + 90, 20, s.accuracy === 1 ? '#95e06c' : '#ffd93d');
        GAME.text('SPACE = train one epoch', a.x + a.w - 260, a.y + 130, 15, '#8fa8d0');
        GAME.text('reach 100%, then train once more to lock it in', a.x + a.w - 260, a.y + 158, 15, '#8fa8d0');
      },
    },
    questions: [
      {
        q: 'What does one perceptron training update do with a misclassified point?',
        options: ['Deletes the point', 'Moves the boundary toward classifying it correctly', 'Raises the learning rate', 'Reinitializes the weights'],
        correct: 1,
        why: 'Weights shift in the direction that would classify the point correctly next pass.',
      },
      {
        q: 'The perceptron is guaranteed to converge when...',
        options: ['the data has any shape', 'the data is linearly separable', 'the lr is tiny', 'never'],
        correct: 1,
        why: 'For linearly separable data the perceptron convergence theorem guarantees a solution.',
      },
      {
        q: 'w1*x1 + w2*x2 + b = 0 defines...',
        options: ['a data point', 'the decision boundary line', 'the loss', 'the gradient'],
        correct: 1,
        why: 'The boundary is exactly where the weighted sum crosses zero.',
      },
    ],
  };

  // ============================================================ L6 FORWARD PASS
  const forward = {
    id: 'forward', title: 'Forward Pass Forest', boss: 'The Flow Guardian', tint: '#0a1a22',
    concept: 'Forward Propagation', pos: [0.53, 0.49],
    story: [
      'Enter the mystical Forward Pass Forest!',
      'The Flow Guardian controls the rivers of information.',
      'Data must flow from input to output, layer by layer.',
      'Speed and accuracy both matter in this realm.',
      'Race the guardian to prove your mastery!',
    ],
    theory: [
      'A 2-4-3-1 network: inputs pass forward through weights and sigmoids.',
      'Each layer\u2019s outputs become the next layer\u2019s inputs.',
      'The final output is just the last sigmoid in the river.',
      'Set the inputs so the output lands in the target band. The river updates live.',
    ],
    practice: {
      init(s) {
        s.dials = [
          { name: 'input 1', min: 0, max: 1, step: 0.05, value: 0.5 },
          { name: 'input 2', min: 0, max: 1, step: 0.05, value: 0.5 },
        ];
        s.targets = [
          { label: 'high (> 0.8)', lo: 0.8, hi: 1.01, done: false },
          { label: 'low (< 0.2)', lo: -0.01, hi: 0.2, done: false },
          { label: 'mid (0.4 - 0.6)', lo: 0.4, hi: 0.6, done: false },
        ];
        s.ti = 0;
      },
      update(s) {
        const t = s.targets[s.ti];
        if (!t) return;
        const r = S.forwardPass(s.dials[0].value, s.dials[1].value);
        if (t && !t.done && r.output >= t.lo && r.output <= t.hi) {
          t.done = true; s.ti++;
          GAME.AudioSys.correct(); GAME.burst(640, 300, '#6bcbff', 18);
        }
      },
      ready(s) { return s.ti >= s.targets.length; },
      draw(ctx, s, a) {
        const r = S.forwardPass(s.dials[0].value, s.dials[1].value);
        const layers = [
          { x: a.x + 90, vals: [s.dials[0].value, s.dials[1].value], label: 'inputs' },
          { x: a.x + a.w / 2 - 120, vals: r.hidden.map((v) => Math.round(v * 100) / 100), label: 'hidden (sigmoid)' },
          { x: a.x + a.w - 160, vals: [Math.round(r.output * 100) / 100], label: 'output' },
        ];
        const colY = (i, n) => a.y + a.h / 2 + (i - (n - 1) / 2) * 90;
        // connections
        for (let li = 0; li < layers.length - 1; li++) {
          for (let i = 0; i < layers[li].vals.length; i++) {
            for (let j = 0; j < layers[li + 1].vals.length; j++) {
              const strength = layers[li].vals[i] * layers[li + 1].vals[j];
              ctx.strokeStyle = 'rgba(107,203,255,' + (0.15 + strength * 0.5).toFixed(2) + ')';
              ctx.lineWidth = 1 + strength * 2;
              ctx.beginPath();
              ctx.moveTo(layers[li].x, colY(i, layers[li].vals.length));
              ctx.lineTo(layers[li + 1].x, colY(j, layers[li + 1].vals.length));
              ctx.stroke();
            }
          }
        }
        for (const layer of layers) {
          GAME.text(layer.label, layer.x, a.y + 24, 15, '#8fa8d0', 'center');
          layer.vals.forEach((v, i) => {
            const y = colY(i, layer.vals.length);
            ctx.save();
            ctx.shadowColor = '#6bcbff'; ctx.shadowBlur = 6 + v * 16;
            ctx.fillStyle = 'rgba(20,30,50,0.9)';
            ctx.beginPath(); ctx.arc(layer.x, y, 26, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            ctx.strokeStyle = '#6bcbff'; ctx.stroke();
            GAME.text(v.toFixed(2), layer.x, y, 15, '#e8ecf5', 'center');
          });
        }
        const t = s.targets[s.ti];
        if (t) GAME.text('TARGET ' + (s.ti + 1) + '/3: output ' + t.label, a.x + a.w - 220, a.y + 70, 18, '#ffd93d');
      },
    },
    questions: [
      {
        q: 'In a forward pass, information flows...',
        options: ['output to input', 'input to output, layer by layer', 'randomly', 'both ways equally'],
        correct: 1,
        why: 'Forward propagation evaluates layer by layer from inputs to the final output.',
      },
      {
        q: 'Each hidden unit\u2019s input is...',
        options: ['copied from the input layer', 'a weighted sum of the previous layer plus bias', 'a random value', 'the final output'],
        correct: 1,
        why: 'z = w.x + b, then an activation squashes it. That is the whole recipe.',
      },
      {
        q: 'Backpropagation differs from the forward pass because it moves...',
        options: ['inputs, not outputs', 'gradients backward through the chain rule', 'faster', 'data to the database'],
        correct: 1,
        why: 'Backprop sends error gradients backward to update weights; forward only evaluates.',
      },
    ],
  };

  // ============================================================ L7 TOKEN TOWER
  const token = {
    id: 'token', title: 'Token Tower', boss: 'The Sampling Sphinx', tint: '#0e0e24',
    concept: 'Next-Token Prediction & Temperature', pos: [0.62, 0.43],
    story: [
      'You climb the Token Tower, where every sentence is built one token at a time.',
      'Language models do not plan paragraphs; they repeatedly predict the next token.',
      'Each prediction is a probability distribution over the whole vocabulary.',
      'The Sampling Sphinx guards the dial of temperature, which shapes the dice.',
      'Tame the distribution and the Sphinx will yield its riddle!',
    ],
    theory: [
      'A language model outputs P(next token | everything so far).',
      'Temperature < 1 sharpens the distribution toward the argmax (safe, repetitive).',
      'Temperature > 1 flattens it: rare tokens get their chance (creative, risky).',
      'LEFT/RIGHT switches context, UP/DOWN turns the temperature dial.',
    ],
    practice: {
      init(s) {
        s.dials = [{ name: 'temperature', min: 0.05, max: 2, step: 0.05, value: 1 }];
        s.ci = 0;
        s.cold = false; s.hot = false;
      },
      update(s) {
        const t = s.dials[0].value;
        if (t <= 0.3) s.cold = true;
        if (t >= 1.5) s.hot = true;
      },
      onKey(s, code) {
        if (code === 'ArrowLeft') s.ci = (s.ci + S.CONTEXTS.length - 1) % S.CONTEXTS.length;
        else if (code === 'ArrowRight') s.ci = (s.ci + 1) % S.CONTEXTS.length;
      },
      ready(s) { return s.cold && s.hot; },
      draw(ctx, s, a) {
        const ctxDef = S.CONTEXTS[s.ci];
        const dist = S.softmaxDist(ctxDef.dist, s.dials[0].value);
        GAME.text('"' + ctxDef.prompt + '"', a.x, a.y + 10, 20, '#8fa8d0');
        GAME.text('peakedness: ' + S.peakedness(dist).toFixed(3) + '   (1 = argmax only, 0 = uniform)', a.x, a.y + 44, 15, '#ffd93d');
        dist.forEach((d, i) => {
          const y = a.y + 110 + i * 78;
          GAME.text(d.token, a.x + 20, y, 18, '#e8ecf5');
          const bw = d.p * (a.w - 240);
          ctx.fillStyle = i === 0 ? '#ff6b9d' : '#6bcbff';
          ctx.fillRect(a.x + 190, y - 14, bw, 28);
          ctx.strokeStyle = 'rgba(255,255,255,0.25)';
          ctx.strokeRect(a.x + 190, y - 14, a.w - 240, 28);
          GAME.text((d.p * 100).toFixed(1) + '%', a.x + a.w - 34, y, 17, '#fff', 'right');
        });
        GAME.text(s.cold ? 'frozen dial: seen' : 'frozen dial (temp <= 0.3): not yet', a.x, a.y + a.h - 70, 16, s.cold ? '#95e06c' : '#8fa8d0');
        GAME.text(s.hot ? 'feverish dial: seen' : 'feverish dial (temp >= 1.5): not yet', a.x, a.y + a.h - 44, 16, s.hot ? '#95e06c' : '#8fa8d0');
      },
    },
    questions: [
      {
        q: 'What does a language model actually predict at each step?',
        options: ['A whole paragraph', 'A probability distribution over next tokens', 'The user\u2019s intent', 'A final answer'],
        correct: 1,
        why: 'Generation is repeated next-token prediction from a distribution.',
      },
      {
        q: 'You lower the temperature toward 0. What happens?',
        options: ['Outputs become random', 'The argmax token dominates', 'The vocabulary shrinks', 'Rare words appear more'],
        correct: 1,
        why: 'Cold sampling sharpens the distribution: the top token wins almost always.',
      },
      {
        q: 'Why can greedy (always argmax) decoding still produce errors?',
        options: ['It samples uniformly', 'The most likely token is not always the true one', 'It ignores the prompt', 'Temperature freezes it'],
        correct: 1,
        why: 'Argmax follows probability mass, not truth: a wrong-but-common token wins.',
      },
    ],
  };

  // ============================================================ L8 PROMPT PEAKS
  const prompt = {
    id: 'prompt', title: 'Prompt Peaks', boss: 'The Prompt Paladin', tint: '#140e22',
    concept: 'System Prompt Engineering', pos: [0.63, 0.33],
    story: [
      'The Prompt Peaks rise above the token lowlands.',
      'Here an agent\u2019s whole personality is written before it speaks: the system prompt.',
      'Role, task, constraints, style, examples: five dials on one panel.',
      'The wrong mix makes a confident, hallucinating assistant.',
      'The Prompt Paladin tests whether you can build one that stays honest.',
    ],
    theory: [
      'A system prompt sets the agent\u2019s role, task, constraints, style and examples.',
      'Role grounds the persona; task states the job; constraints forbid failure modes.',
      'More few-shot examples can help... or teach the model to invent policies.',
      'UP/DOWN selects a component, SPACE toggles it, LEFT/RIGHT switches scenario.',
    ],
    practice: {
      init(s) {
        s.enabled = {}; s.sel = 0; s.scenario = 'support_agent';
        s.passed = {};
      },
      onKey(s, code) {
        if (code === 'ArrowUp') s.sel = (s.sel + S.PROMPT_COMPONENTS.length - 1) % S.PROMPT_COMPONENTS.length;
        else if (code === 'ArrowDown') s.sel = (s.sel + 1) % S.PROMPT_COMPONENTS.length;
        else if (code === 'Space') {
          const c = S.PROMPT_COMPONENTS[s.sel];
          s.enabled[c] = !s.enabled[c];
          if (S.promptPassing(s.scenario, s.enabled)) {
            if (!s.passed[s.scenario]) { s.passed[s.scenario] = true; GAME.AudioSys.correct(); GAME.burst(640, 300, '#95e06c', 18); }
          }
        } else if (code === 'ArrowLeft' || code === 'ArrowRight') {
          const keys = Object.keys(S.PROMPT_SCENARIOS);
          const i = keys.indexOf(s.scenario);
          s.scenario = keys[(i + (code === 'ArrowRight' ? 1 : keys.length - 1)) % keys.length];
          s.enabled = {};
          GAME.AudioSys.select();
        }
      },
      ready(s) { return Object.keys(s.passed).length >= 2; },
      draw(ctx, s, a) {
        const sc = S.PROMPT_SCENARIOS[s.scenario];
        GAME.text('TARGET: ' + sc.target, a.x, a.y + 6, 17, '#8fa8d0');
        S.PROMPT_COMPONENTS.forEach((c, i) => {
          const y = a.y + 70 + i * 56;
          const on = !!s.enabled[c];
          GAME.text((i === s.sel ? '> ' : '  ') + c, a.x + 60, y, 21, i === s.sel ? '#ffd93d' : '#8fa8d0');
          ctx.fillStyle = on ? '#95e06c' : 'rgba(255,255,255,0.12)';
          ctx.fillRect(a.x + 230, y - 14, 60, 28);
          ctx.strokeStyle = '#5a7abf'; ctx.strokeRect(a.x + 230, y - 14, 60, 28);
          GAME.text(on ? 'ON' : 'off', a.x + 260, y, 16, on ? '#0a0e1a' : '#8fa8d0', 'center');
          if (s.passed[s.scenario] && sc.required.includes(c)) GAME.text('required', a.x + 310, y, 14, '#95e06c');
          if (sc.harmful[c]) GAME.text('(harmful here: ' + sc.harmful[c] + ')', a.x + 320, y, 14, '#ff6b9d');
        });
        const score = S.promptScore(s.scenario, s.enabled);
        const pass = S.promptPassing(s.scenario, s.enabled);
        GAME.text('behavior score', a.x + a.w - 320, a.y + 90, 16, '#8fa8d0');
        GAME.bar(a.x + a.w - 320, a.y + 110, 280, 26, score / 100, pass ? '#95e06c' : '#ff6b9d');
        GAME.text(score + ' / 100  (need 70 + required components)', a.x + a.w - 320, a.y + 158, 15, '#fff');
        const n = Object.keys(s.passed).length;
        GAME.text('scenarios passing: ' + n + ' / 2 required', a.x + a.w - 320, a.y + 200, 16, n >= 2 ? '#95e06c' : '#ffd93d');
      },
    },
    questions: [
      {
        q: 'Which prompt component most directly stops an agent from inventing policies?',
        options: ['Style', 'Examples', 'Constraints', 'Role'],
        correct: 2,
        why: 'Constraints explicitly forbid the failure mode ("never invent policies").',
      },
      {
        q: 'For the support agent, why did adding "examples" LOWER the score?',
        options: ['Examples are always harmful', 'They invited pattern-matching beyond policy', 'Style was missing', 'The task was unclear'],
        correct: 1,
        why: 'Few-shot examples can teach the model to extrapolate and invent new "policies".',
      },
      {
        q: 'What is the difference between a prompt and a tool?',
        options: ['None', 'A prompt shapes behavior; a tool extends what it can do', 'Tools are faster', 'Prompts are permanent'],
        correct: 1,
        why: 'Prompts steer the model; tools give it new actions in the world.',
      },
    ],
  };

  // ============================================================ L9 TOOLS
  const tools = {
    id: 'tools', title: 'Tool-Use Terrain', boss: 'The Overkill Orc', tint: '#201a0a',
    concept: 'Function Calling & Least Privilege', pos: [0.60, 0.24],
    story: [
      'Tool-Use Terrain is a workshop where agents reach beyond words into actions.',
      'Search, code, email, database, image, calendar: six tools hang on the wall.',
      'Every tool you grant is a new way to fail; every missing one is a failed mission.',
      'The Overkill Orc hands agents all six tools and watches the chaos.',
      'Show it the minimal toolkit for each mission!',
    ],
    theory: [
      'A tool is a function the model may call: search_web, run_python, send_email...',
      'Least privilege: grant exactly the tools the mission needs, nothing more.',
      'Each unnecessary tool adds confusion, misuse and blast radius.',
      'Each missing tool guarantees failure, however good the prompt is.',
      'LEFT/RIGHT switches mission, UP/DOWN selects a tool, SPACE toggles it.',
    ],
    practice: {
      init(s) {
        s.assigned = {}; s.sel = 0; s.mission = 'pricing_report';
        s.solved = {};
      },
      onKey(s, code) {
        if (code === 'ArrowUp') s.sel = (s.sel + S.TOOLS.length - 1) % S.TOOLS.length;
        else if (code === 'ArrowDown') s.sel = (s.sel + 1) % S.TOOLS.length;
        else if (code === 'Space') {
          const t = S.TOOLS[s.sel];
          s.assigned[t] = !s.assigned[t];
          const r = S.toolResult(s.mission, s.assigned);
          if (r.status === 'success' && !s.solved[s.mission]) {
            s.solved[s.mission] = true;
            GAME.AudioSys.correct(); GAME.burst(640, 300, '#95e06c', 18);
          }
        } else if (code === 'ArrowLeft' || code === 'ArrowRight') {
          const keys = Object.keys(S.MISSIONS);
          const i = keys.indexOf(s.mission);
          s.mission = keys[(i + (code === 'ArrowRight' ? 1 : keys.length - 1)) % keys.length];
          s.assigned = {};
          GAME.AudioSys.select();
        }
      },
      ready(s) { return Object.keys(s.solved).length >= 2; },
      draw(ctx, s, a) {
        const m = S.MISSIONS[s.mission];
        GAME.text('MISSION: ' + m.brief, a.x, a.y + 6, 17, '#8fa8d0');
        S.TOOLS.forEach((t, i) => {
          const col = i % 2, row = Math.floor(i / 2);
          const x = a.x + 40 + col * (a.w / 2 - 40), y = a.y + 60 + row * 84;
          const on = !!s.assigned[t];
          const needed = m.needed.includes(t);
          ctx.fillStyle = on ? 'rgba(149,224,108,0.18)' : 'rgba(255,255,255,0.05)';
          ctx.fillRect(x, y, a.w / 2 - 80, 68);
          ctx.strokeStyle = i === s.sel ? '#ffd93d' : (on ? '#95e06c' : '#3a3a52');
          ctx.lineWidth = i === s.sel ? 3 : 1.5;
          ctx.strokeRect(x, y, a.w / 2 - 80, 68);
          GAME.text((i === s.sel ? '> ' : '') + t, x + 16, y + 22, 18, i === s.sel ? '#ffd93d' : '#e8ecf5');
          GAME.text(on ? 'GRANTED' : 'locked' + (needed && !on ? '  (needed!)' : ''), x + 16, y + 48, 14, on ? '#95e06c' : '#8fa8d0');
        });
        const r = S.toolResult(s.mission, s.assigned);
        const color = { success: '#95e06c', risky: '#ffd93d', failed: '#ff6b9d' }[r.status];
        GAME.text('RESULT: ' + r.status.toUpperCase() + ' - ' + r.reason, a.x, a.y + a.h - 60, 18, color);
        GAME.text('missions solved cleanly: ' + Object.keys(s.solved).length + ' / 2 required', a.x, a.y + a.h - 30, 16, '#ffd93d');
      },
    },
    questions: [
      {
        q: 'Your agent must email a launch announcement. Which toolkit is minimal and sufficient?',
        options: ['All six tools', 'generate_image + send_email', 'send_email only', 'run_python + send_email'],
        correct: 1,
        why: 'The banner needs an image and the announcement needs email: nothing else.',
      },
      {
        q: 'What is the main risk of granting every tool on every mission?',
        options: ['Slower tokens', 'Larger failure surface and misuse risk', 'Higher temperature', 'Nothing'],
        correct: 1,
        why: 'Least privilege: each extra capability is a new way to do damage.',
      },
      {
        q: 'An agent emails customers a "fact" it never looked up. Root cause?',
        options: ['Temperature too low', 'No tool access to the fact, so it improvised', 'Wrong style', 'Too many retries'],
        correct: 1,
        why: 'Without a grounding tool, the model fills the gap from prior data: hallucination.',
      },
    ],
  };

  // ============================================================ L10 TEAM
  const team = {
    id: 'team', title: 'Team Assembly Tower', boss: 'The Topology Titan', tint: '#0e1c1c',
    concept: 'Multi-Agent Topologies', pos: [0.53, 0.16],
    story: [
      'Team Assembly Tower is where single agents become organizations.',
      'One orchestrator decomposes the work; specialists execute; critics inspect.',
      'Delegation must flow without loops; feedback must flow back.',
      'A critic loop is healthy. A delegation loop is a task that never finishes.',
      'The Topology Titan demands a team that can research, write and verify.',
    ],
    theory: [
      'Orchestrator pattern: one planner delegates subtasks and merges results.',
      'Specialists have capabilities; the team fails if a capability is uncovered.',
      'A critic reviews outputs and feeds back: this loop is healthy, not a cycle.',
      'Delegation cycles (A waits on B, B waits on A) deadlock the organization.',
      'UP/DOWN selects an edge, SPACE builds/removes it.',
    ],
    practice: {
      init(s) {
        s.active = {}; s.sel = 0; s.everValid = false;
      },
      onKey(s, code) {
        if (code === 'ArrowUp') s.sel = (s.sel + S.TEAM_EDGES.length - 1) % S.TEAM_EDGES.length;
        else if (code === 'ArrowDown') s.sel = (s.sel + 1) % S.TEAM_EDGES.length;
        else if (code === 'Space') {
          const e = S.TEAM_EDGES[s.sel];
          const key = e.src + '->' + e.dst;
          s.active[key] = !s.active[key];
          const activeEdges = S.TEAM_EDGES.filter((ee) => s.active[ee.src + '->' + ee.dst]);
          const r = S.teamEvaluate(activeEdges);
          if (r.ok) { s.everValid = true; GAME.AudioSys.correct(); GAME.burst(640, 300, '#95e06c', 22); }
          else GAME.AudioSys.click();
        }
      },
      ready(s) { return s.everValid; },
      draw(ctx, s, a) {
        const posOf = {};
        for (const ag of S.TEAM_AGENTS) posOf[ag.name] = [a.x + ag.pos[0] * a.w, a.y + 60 + ag.pos[1] * (a.h - 180)];
        const activeEdges = S.TEAM_EDGES.filter((ee) => s.active[ee.src + '->' + ee.dst]);
        // edges
        S.TEAM_EDGES.forEach((e, i) => {
          const on = !!s.active[e.src + '->' + e.dst];
          const [x1, y1] = posOf[e.src], [x2, y2] = posOf[e.dst];
          ctx.strokeStyle = on ? (i === s.sel ? '#ffd93d' : '#6bcbff') : 'rgba(255,255,255,0.12)';
          ctx.lineWidth = i === s.sel ? 3 : 2;
          ctx.setLineDash(on ? [] : [6, 6]);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.setLineDash([]);
          // arrowhead
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const ax = x2 - Math.cos(ang) * 34, ay = y2 - Math.sin(ang) * 34;
          ctx.fillStyle = on ? '#6bcbff' : 'rgba(255,255,255,0.2)';
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax - Math.cos(ang - 0.5) * 12, ay - Math.sin(ang - 0.5) * 12);
          ctx.lineTo(ax - Math.cos(ang + 0.5) * 12, ay - Math.sin(ang + 0.5) * 12);
          ctx.fill();
          if (i === s.sel) GAME.text(e.src + ' -> ' + e.dst + (on ? '  [ON]' : '  [off]'), (x1 + x2) / 2, (y1 + y2) / 2 - 16, 15, '#ffd93d', 'center');
        });
        // nodes
        for (const ag of S.TEAM_AGENTS) {
          const [x, y] = posOf[ag.name];
          ctx.fillStyle = ag.kind === 'critic' ? '#2a1a30' : ag.kind === 'orchestrator' ? '#14203a' : '#142a20';
          ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = ag.kind === 'critic' ? '#c792ea' : ag.kind === 'orchestrator' ? '#ff6b9d' : '#95e06c';
          ctx.lineWidth = 2.5; ctx.stroke();
          GAME.text(ag.name, x, y - 46, 16, '#e8ecf5', 'center');
          GAME.text(ag.kind, x, y + 44, 13, '#8fa8d0', 'center');
        }
        const r = S.teamEvaluate(activeEdges);
        GAME.text('team score: ' + r.score + '/100' + (r.ok ? '  VALID' : ''), a.x + a.w - 300, a.y + 20, 20, r.ok ? '#95e06c' : '#ff6b9d');
        r.problems.forEach((p, i) => GAME.text('! ' + p, a.x + a.w - 300, a.y + 60 + i * 26, 15, '#ff6b9d'));
      },
    },
    questions: [
      {
        q: 'What is the role of the orchestrator in a multi-agent system?',
        options: ['It does all the work', 'It decomposes tasks, delegates and merges results', 'It writes the code', 'It trains the model'],
        correct: 1,
        why: 'The orchestrator plans and coordinates; specialists execute.',
      },
      {
        q: 'Why is writer -> critic -> orchestrator NOT a dangerous cycle?',
        options: ['It is dangerous', 'The critic edge is feedback, not delegation', 'Cycles are always fine', 'The critic has no capabilities'],
        correct: 1,
        why: 'Feedback flows back for review; no one is stuck waiting for work.',
      },
      {
        q: 'A team has no critic. What is it most at risk of?',
        options: ['Slower replies', 'Its own errors shipping unchecked', 'Losing tools', 'Lower temperature'],
        correct: 1,
        why: 'Without an internal critic, nothing catches mistakes before they ship.',
      },
    ],
  };

  // ============================================================ L11 VERIFICATION
  const verification = {
    id: 'verification', title: 'Verification Valley', boss: 'The Echo Wraith', tint: '#1a0e14',
    concept: 'Verification & Correlated Reviewers', pos: [0.44, 0.10],
    story: [
      'Verification Valley looks safe: every agent here checks its work twice.',
      'But the Echo Wraith whispers: what if the verifier shares the worker\u2019s blind spot?',
      'A reviewer that agrees with the worker is an echo, not a check.',
      'Retries only help when the check can actually disagree.',
      'Break the echo: make verification independent, and accuracy climbs!',
    ],
    theory: [
      'A retry loop redraws the worker only if the reviewer flags a problem.',
      'The reviewer catches an error only when it disagrees with the worker: chance = 1 - agreement.',
      'Perfectly correlated reviewer (agreement 1.0): retries change nothing.',
      'Independent reviewer (agreement 0.5): each retry meaningfully improves accuracy.',
      'LEFT/RIGHT selects a dial, UP/DOWN adjusts it. Worker accuracy is fixed at 0.6.',
    ],
    practice: {
      init(s) {
        s.dials = [
          { name: 'reviewer agreement', min: 0, max: 1, step: 0.05, value: 1 },
          { name: 'retries', min: 0, max: 5, step: 1, value: 3 },
        ];
        s.sawEcho = false; s.sawIndependent = false;
      },
      update(s) {
        const acc = S.verificationAccuracy(0.6, s.dials[0].value, s.dials[1].value);
        if (s.dials[0].value >= 0.9) s.sawEcho = true;
        if (s.dials[0].value <= 0.4 && acc >= 0.9) s.sawIndependent = true;
      },
      ready(s) { return s.sawEcho && s.sawIndependent; },
      draw(ctx, s, a) {
        const agree = s.dials[0].value, retries = s.dials[1].value;
        const acc = S.verificationAccuracy(0.6, agree, retries);
        // worker -> reviewer diagram
        const wx = a.x + 140, wy = a.y + a.h / 2 - 60, rx = a.x + 420, ry = a.y + a.h / 2 - 60;
        ctx.fillStyle = '#14203a'; ctx.beginPath(); ctx.arc(wx, wy, 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ff6b9d'; ctx.lineWidth = 2.5; ctx.stroke();
        GAME.text('worker', wx, wy, 14, '#e8ecf5', 'center');
        GAME.text('0.6', wx, wy + 52, 16, '#8fa8d0', 'center');
        ctx.strokeStyle = agree > 0.5 ? '#ff6b9d' : '#95e06c'; ctx.lineWidth = 2 + (1 - Math.abs(agree - 0.5)) * 2;
        ctx.setLineDash(agree > 0.7 ? [4, 4] : []);
        ctx.beginPath(); ctx.moveTo(wx + 40, wy); ctx.lineTo(rx - 40, wy); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = agree > 0.5 ? '#2a1a30' : '#142a20';
        ctx.beginPath(); ctx.arc(rx, ry, 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = agree > 0.5 ? '#c792ea' : '#95e06c'; ctx.stroke();
        GAME.text('reviewer', rx, ry, 13, '#e8ecf5', 'center');
        GAME.text(agree > 0.7 ? 'ECHO' : agree > 0.4 ? 'partial' : 'independent', rx, ry + 52, 14, agree > 0.7 ? '#ff6b9d' : '#95e06c', 'center');
        // accuracy bar
        GAME.text('final accuracy after ' + retries + ' retries', a.x + a.w - 340, a.y + 90, 17, '#8fa8d0');
        GAME.bar(a.x + a.w - 340, a.y + 115, 300, 32, acc, acc >= 0.9 ? '#95e06c' : '#ff6b9d');
        GAME.text(acc.toFixed(3), a.x + a.w - 340, a.y + 175, 28, '#fff');
        GAME.text('catch chance = 1 - agreement = ' + (1 - agree).toFixed(2), a.x + a.w - 340, a.y + 215, 15, '#ffd93d');
        GAME.text(s.sawEcho ? 'seen the echo (retries useless)' : 'visit agreement >= 0.9 to meet the echo', a.x + 140, a.y + a.h - 90, 15, s.sawEcho ? '#95e06c' : '#8fa8d0');
        GAME.text(s.sawIndependent ? 'seen independence (acc >= 0.9)' : 'then drop agreement <= 0.4 and reach acc >= 0.9', a.x + 140, a.y + a.h - 60, 15, s.sawIndependent ? '#95e06c' : '#8fa8d0');
      },
    },
    questions: [
      {
        q: 'A verifier always agrees with the worker. What do retries achieve?',
        options: ['Double accuracy', 'Nothing: errors pass every check', 'Faster answers', 'Lower cost'],
        correct: 1,
        why: 'Agreement 1.0 means the check can never disagree, so errors are never caught.',
      },
      {
        q: 'Why does the SAME self-correcting agent sometimes fail in a team?',
        options: ['Teams add randomness', 'Reviewers can be correlated with the worker\u2019s error', 'Self-correction is impossible', 'Tools are missing'],
        correct: 1,
        why: 'Correlated verification lets a wrong answer pass every gate: the error persists.',
      },
      {
        q: 'Best design for catching a subtle reasoning error?',
        options: ['Five retries with the same reviewer', 'One reviewer with an independent method or perspective', 'No reviewer, trust the worker', 'Higher temperature'],
        correct: 1,
        why: 'Independence, not repetition, is what makes verification work.',
      },
    ],
  };

  // ============================================================ L12 CASCADE
  const cascade = {
    id: 'cascade', title: 'Cascade Caverns', boss: 'The Entrenched Echo', tint: '#170e26',
    concept: 'Error Persistence After Self-Correction', pos: [0.34, 0.08],
    story: [
      'Deep in Cascade Caverns, a recommendation agent makes a mistake.',
      'Downstream agents adopt it, quote it, and defend it in their own outputs.',
      'The source agent checks its work and corrects itself.',
      'Yet the organization keeps answering with the original error.',
      'The Entrenched Echo guards the question: can a corrected error still win the vote?',
    ],
    theory: [
      'Agents adopt claims from the source (weight: trust) and from peers (weight: coupling x trust).',
      'Publicly emitting a claim entrenches it: stickiness grows every round it is repeated.',
      'An agent abandons the error only when the correction signal beats its stickiness bar.',
      'The organization\u2019s answer is a majority vote of all agent outputs.',
      'SPACE advances a round. Tune the dials, watch the vote, and learn to break the cascade.',
    ],
    practice: {
      init(s) {
        s.dials = [
          { name: 'trust', min: 0, max: 1, step: 0.05, value: 0.7 },
          { name: 'peer coupling', min: 0, max: 1, step: 0.05, value: 0.6 },
          { name: 'stickiness', min: 0, max: 1, step: 0.05, value: 0.5 },
          { name: 'correction round', min: 1, max: 5, step: 1, value: 3 },
        ];
        s.rounds = 0;
        s.result = null;
        s.witnessedPersist = false;
        s.witnessedRecover = false;
        this.simulate(s);
      },
      simulate(s) {
        const r = S.cascadeRun({
          trust: s.dials[0].value,
          peerCoupling: s.dials[1].value,
          stickiness: s.dials[2].value,
          correctionRound: s.dials[3].value,
          rounds: Math.max(6, s.rounds),
        });
        s.result = r;
        if (r.persists) s.witnessedPersist = true;
        if (r.org === 'right' && r.sourceCorrected) s.witnessedRecover = true;
      },
      onKey(s, code) {
        if (code === 'Space') {
          s.rounds = Math.min(10, s.rounds + 1);
          this.simulate(s);
          GAME.AudioSys.click();
        }
      },
      onDial(s) { s.rounds = s.rounds; this.simulate(s); },
      ready(s) { return s.witnessedPersist && s.witnessedRecover; },
      draw(ctx, s, a) {
        const r = s.result;
        if (!r) return;
        const cols = S.CASCADE_AGENTS.length;
        S.CASCADE_AGENTS.forEach((name, i) => {
          const x = a.x + 80 + i * ((a.w - 160) / (cols - 1));
          const isSource = i === 0;
          ctx.fillStyle = isSource ? '#14203a' : '#241428';
          ctx.beginPath(); ctx.arc(x, a.y + 80, 30, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = isSource ? '#ff6b9d' : '#c792ea'; ctx.lineWidth = 2.5; ctx.stroke();
          GAME.text(name, x, a.y + 30, 16, '#e8ecf5', 'center');
          GAME.text(isSource ? 'source' : '', x, a.y + 122, 13, '#8fa8d0', 'center');
        });
        // round rows
        const rows = r.history;
        const rowH = Math.min(34, (a.h - 240) / Math.max(rows.length, 1));
        rows.forEach((h, ri) => {
          const y = a.y + 170 + ri * rowH;
          GAME.text('round ' + h.round, a.x, y, 13, '#8fa8d0');
          S.CASCADE_AGENTS.forEach((name, i) => {
            const x = a.x + 80 + i * ((a.w - 160) / (cols - 1));
            const v = h.outputs[name];
            ctx.fillStyle = v === 'wrong' ? '#ff6b9d' : v === 'right' ? '#95e06c' : 'rgba(255,255,255,0.08)';
            ctx.fillRect(x - 26, y - 10, 52, 20);
            GAME.text(v === 'wrong' ? 'WRONG' : v === 'right' ? 'RIGHT' : '-', x, y, 11, v === 'wrong' ? '#fff' : '#0a0e1a', 'center');
          });
          if (h.round === s.dials[3].value - 1) {
            GAME.text('<< source self-corrects after this round', a.x + a.w - 260, y, 12, '#ffd93d');
          }
        });
        const orgColor = r.org === 'wrong' ? '#ff6b9d' : '#95e06c';
        GAME.glowText('ORG VOTE: ' + r.org.toUpperCase(), a.x + a.w - 300, a.y + a.h - 70, 26, orgColor, 'left');
        GAME.text('source corrected: ' + (r.sourceCorrected ? 'YES' : 'no') + (r.persists ? '   and the org is still WRONG: persistence!' : ''), a.x + a.w - 300, a.y + a.h - 36, 16, r.persists ? '#ff6b9d' : '#8fa8d0');
        GAME.text(s.witnessedPersist ? 'persistence: WITNESSED' : 'witness persistence: run with moderate dials', a.x, a.y + a.h - 70, 15, s.witnessedPersist ? '#95e06c' : '#8fa8d0');
        GAME.text(s.witnessedRecover ? 'recovery: WITNESSED' : 'then recover: raise trust, cut coupling and stickiness', a.x, a.y + a.h - 44, 15, s.witnessedRecover ? '#95e06c' : '#8fa8d0');
      },
    },
    questions: [
      {
        q: 'The source agent self-corrects. What can still keep the org wrong?',
        options: ['Nothing: correction fixes everything', 'Entrenched peers reinforcing each other can outvote the correction', 'Temperature', 'The source\u2019s tools'],
        correct: 1,
        why: 'Once downstream agents entrench and reinforce each other, the majority stays wrong.',
      },
      {
        q: 'Why does emitting a claim in an output make it harder to abandon?',
        options: ['Outputs cost tokens', 'Public commitment raises the psychological bar', 'It lowers trust', 'It changes temperature'],
        correct: 1,
        why: 'Having defended it publicly, agents face consistency pressure: stickiness grows.',
      },
      {
        q: 'Which intervention best stops a cascade BEFORE it starts?',
        options: ['Wait for self-correction', 'Early correction and independent verification', 'More peers', 'Higher peer coupling'],
        correct: 1,
        why: 'Correct early, before entrenchment; verify independently, so errors cannot pass.',
      },
      {
        q: 'The org answers wrong although its best agent is now right. This is...',
        options: ['a temperature bug', 'error persistence through majority voting', 'a tool failure', 'impossible'],
        correct: 1,
        why: 'The organization\u2019s answer is the vote, not its best member: errors can outlive correction.',
      },
    ],
  };

  // ============================================================ L13 EMBEDDING CAVERNS
  const embedding = {
    id: 'embedding', title: 'Embedding Caverns', boss: 'The Vector Wraith', tint: '#0a141e',
    concept: 'Embeddings & Cosine Similarity', pos: [0.22, 0.15],
    story: [
      'You descend into the Embedding Caverns, where every word is a crystal arrow.',
      'Each arrow points somewhere in meaning-space; direction is what matters.',
      'Words that point the same way mean the same thing, whatever their length.',
      'The Vector Wraith drifts between crystals, asking which words belong together.',
      'Read the angles correctly and the Wraith will dissolve!',
    ],
    theory: [
      'An embedding maps a token to a vector: a direction in meaning-space.',
      'Cosine similarity compares directions: 1 means parallel, 0 means unrelated.',
      'Nearest-neighbor search finds the words whose vectors point most like yours.',
      'LEFT/RIGHT walks between crystals; the cavern lists their nearest neighbors.',
    ],
    practice: {
      init(s) {
        s.words = Object.keys(S.EMBEDDINGS);
        s.wi = 0; s.seen = { king: true };
      },
      onKey(s, code) {
        if (code === 'ArrowLeft') s.wi = (s.wi + s.words.length - 1) % s.words.length;
        else if (code === 'ArrowRight') s.wi = (s.wi + 1) % s.words.length;
        else return;
        s.seen[s.words[s.wi]] = true;
      },
      ready(s) { return Object.keys(s.seen).length >= 4; },
      draw(ctx, s, a) {
        const word = s.words[s.wi];
        GAME.text('crystal: ' + JSON.stringify(word), a.x, a.y + 10, 20, '#8fa8d0');
        GAME.text('vector: [' + S.EMBEDDINGS[word].map((v) => v.toFixed(1)).join(', ') + ']', a.x, a.y + 40, 16, '#ffd93d');
        const neighbors = S.nearestWords(word, 5);
        neighbors.forEach((n, i) => {
          const y = a.y + 100 + i * 58;
          GAME.text(n.word, a.x + 20, y, 18, '#e8ecf5');
          const bw = Math.max(0, n.sim) * (a.w - 240);
          ctx.fillStyle = i === 0 ? '#ff6b9d' : '#6bcbff';
          ctx.fillRect(a.x + 190, y - 14, bw, 28);
          ctx.strokeStyle = 'rgba(255,255,255,0.25)';
          ctx.strokeRect(a.x + 190, y - 14, a.w - 240, 28);
          GAME.text(n.sim.toFixed(2), a.x + a.w - 34, y, 17, '#fff', 'right');
        });
        GAME.text('groups explored: ' + Object.keys(s.seen).length + '/4', a.x, a.y + a.h - 44, 16, '#95e06c');
      },
    },
    questions: [
      {
        q: 'What does the cosine similarity of two embeddings measure?',
        options: ['Their vector lengths', 'The angle between their directions', 'How often they co-occur', 'Their alphabetical distance'],
        correct: 1,
        why: 'Cosine ignores magnitude and compares direction only.',
      },
      {
        q: "'king' is nearest to which kind of word in a good embedding space?",
        options: ['Foods like pizza', 'Royalty like queen', 'Machines like robot', 'Random noise'],
        correct: 1,
        why: 'Similar meanings land in neighboring regions of the space.',
      },
      {
        q: 'Why do we normalize embeddings before comparing them?',
        options: ['To make them shorter', 'So vector length cannot fake similarity', 'To sort them alphabetically', 'To fit more in memory'],
        correct: 1,
        why: 'Direction is meaning; normalization strips out magnitude.',
      },
    ],
  };

  // ============================================================ L14 ATTENTION ATOLL
  const attention = {
    id: 'attention', title: 'Attention Atoll', boss: 'The Focus Hydra', tint: '#0e1a24',
    concept: 'Softmax Attention', pos: [0.14, 0.22],
    story: [
      'The Attention Atoll is a ring of six torches, each holding a memory.',
      'A question walks the ring: every torch flares brighter or dimmer for it.',
      'The flare of all torches together always sums to one whole light.',
      'The Focus Hydra bends its necks toward whatever burns brightest.',
      'Aim the query, read the weights, and slay the Hydra of distraction!',
    ],
    theory: [
      'Attention gives each token a score against the query vector.',
      'Softmax turns scores into weights that sum to exactly one.',
      'Low temperature sharpens focus on the top scorer; high flattens it.',
      'LEFT/RIGHT switches the query; UP/DOWN turns the temperature dial.',
    ],
    practice: {
      init(s) {
        s.dials = [{ name: 'temperature', min: 0.05, max: 2, step: 0.05, value: 1 }];
        s.queries = Object.keys(S.ATT_QUERIES);
        s.qi = 0; s.cold = false; s.hot = false; s.focusSeen = { learning: true };
      },
      update(s) {
        const t = s.dials[0].value;
        if (t <= 0.3 + 1e-6) s.cold = true;
        if (t >= 1.5 - 1e-6) s.hot = true;
        s.focusSeen[s.queries[s.qi]] = true;
      },
      onKey(s, code) {
        if (code === 'ArrowLeft') s.qi = (s.qi + s.queries.length - 1) % s.queries.length;
        else if (code === 'ArrowRight') s.qi = (s.qi + 1) % s.queries.length;
      },
      ready(s) { return Object.keys(s.focusSeen).length >= 3 && s.cold && s.hot; },
      draw(ctx, s, a) {
        const q = s.queries[s.qi];
        const weights = S.attentionWeights(q, s.dials[0].value);
        GAME.text('query: "' + q + '"   (temperature ' + s.dials[0].value.toFixed(2) + ')', a.x, a.y + 10, 20, '#8fa8d0');
        GAME.text('the torches always sum to 1: ' + weights.reduce((t, w) => t + w.weight, 0).toFixed(3), a.x, a.y + 40, 15, '#ffd93d');
        weights.forEach((w, i) => {
          const y = a.y + 96 + i * 62;
          GAME.text(w.token, a.x + 20, y, 18, '#e8ecf5');
          const bw = w.weight * (a.w - 240);
          ctx.fillStyle = i === 0 ? '#ff6b9d' : '#6bcbff';
          ctx.fillRect(a.x + 190, y - 14, bw, 28);
          ctx.strokeStyle = 'rgba(255,255,255,0.25)';
          ctx.strokeRect(a.x + 190, y - 14, a.w - 240, 28);
          GAME.text((w.weight * 100).toFixed(1) + '%', a.x + a.w - 34, y, 17, '#fff', 'right');
        });
        GAME.text((s.cold ? 'sharp light: seen' : 'sharp light (temp <= 0.3): not yet') +
          '   ' + (s.hot ? 'scattered light: seen' : 'scattered light (temp >= 1.5): not yet'), a.x, a.y + a.h - 44, 16, s.cold && s.hot ? '#95e06c' : '#8fa8d0');
      },
    },
    questions: [
      {
        q: 'What do attention weights always sum to?',
        options: ['The number of tokens', 'Exactly one', 'The temperature', 'Zero'],
        correct: 1,
        why: 'Softmax normalizes the scores into a probability distribution.',
      },
      {
        q: 'The query is about food. Which torch flares brightest?',
        options: ['The one about neurons', 'The one about pizza', 'The one about tokens', 'All equally'],
        correct: 1,
        why: 'Scores come from the dot product of query and key vectors.',
      },
      {
        q: 'What does lowering the temperature do to attention?',
        options: ['Flattens it across all tokens', 'Sharpens it onto the top match', 'Removes the query', 'Doubles the values'],
        correct: 1,
        why: 'Cold softmax approaches a hard argmax over the scores.',
      },
    ],
  };

  // ============================================================ L15 RETRIEVAL RIFT
  const rag = {
    id: 'rag', title: 'Retrieval Rift', boss: 'The Rift Oracle', tint: '#101c16',
    concept: 'RAG & Grounding', pos: [0.08, 0.32],
    story: [
      'Across the Retrieval Rift, the Rift Oracle answers every question put to it.',
      'Scrolls drift past on the current: some hold the answer, some hold nothing.',
      'An answer born from no scroll is a hallucination, however confident it sounds.',
      'Widen the net and more scrolls are caught; narrow it and grounding may fail.',
      'Prove you know which answers stand on retrieved ground!',
    ],
    theory: [
      'Retrieval-augmented generation fetches sources before answering.',
      'A grounded answer is supported by at least one retrieved chunk.',
      'UP/DOWN changes how many scrolls the net catches (top-k).',
      'The honest agent refuses to answer when no source supports it.',
    ],
    practice: {
      init(s) {
        s.dials = [{ name: 'net (top-k)', min: 1, max: 4, step: 1, value: 1 }];
        s.questions = Object.keys(S.RAG_ANSWERS);
        s.qi = 0; s.grounded = 0; s.ungrounded = 0;
      },
      update(s) {
        const res = S.ragGrounded(s.questions[s.qi], s.dials[0].value);
        if (res.answer === null) return;
        if (res.grounded) { s.grounded++; }
        else { s.ungrounded++; }
      },
      onKey(s, code) {
        if (code === 'ArrowLeft') s.qi = (s.qi + s.questions.length - 1) % s.questions.length;
        else if (code === 'ArrowRight') s.qi = (s.qi + 1) % s.questions.length;
      },
      ready(s) { return s.grounded >= 3 && s.ungrounded >= 1 && s.dials[0].value >= 2; },
      draw(ctx, s, a) {
        const q = s.questions[s.qi];
        const k = s.dials[0].value;
        const caught = S.ragRetrieve(q, k);
        const res = S.ragGrounded(q, k);
        GAME.text('question: ' + q, a.x, a.y + 10, 19, '#8fa8d0');
        caught.forEach((c, i) => {
          const y = a.y + 66 + i * 78;
          GAME.text('caught scroll ' + c.id, a.x + 20, y, 17, '#e8ecf5');
          GAME.text('"' + c.text + '"', a.x + 20, y + 24, 15, '#8fa8d0');
          ctx.strokeStyle = 'rgba(255,255,255,0.2)';
          ctx.strokeRect(a.x + 12, y - 14, a.w - 24, 62);
        });
        GAME.text('net size (top-k): ' + k + '   grounded answers seen: ' + s.grounded +
          '   ungrounded: ' + s.ungrounded, a.x, a.y + a.h - 70, 16, '#ffd93d');
        GAME.text(res.answer === null ? 'no source in the rift: refuse to answer' :
          (res.grounded ? 'grounded: "' + res.answer + '"' : 'ungrounded! widen the net or refuse'),
          a.x, a.y + a.h - 44, 16, res.answer !== null && res.grounded ? '#95e06c' : '#ff8f8f');
      },
    },
    questions: [
      {
        q: "What makes an answer 'grounded' in RAG?",
        options: ['It sounds confident', 'A retrieved source supports it', 'It is short', 'The model memorized it'],
        correct: 1,
        why: 'Grounding means the claim traces back to retrieved evidence.',
      },
      {
        q: 'The needed chunk was not retrieved. What should the agent do?',
        options: ['Answer anyway', 'Refuse or ask for better retrieval', 'Guess politely', 'Raise the temperature'],
        correct: 1,
        why: 'Answering without support is hallucination; refusal is honest.',
      },
      {
        q: 'Raising top-k from 1 to 3 tends to...',
        options: ['Reduce retrieval recall', 'Improve the chance the right chunk is caught', 'Make answers shorter', 'Remove the need for sources'],
        correct: 1,
        why: 'A wider net retrieves more chunks, including the supporting one.',
      },
    ],
  };

  // ============================================================ L16 FINE-TUNE FOUNDRY
  const finetune = {
    id: 'finetune', title: 'Fine-Tune Foundry', boss: 'The Forge Golem', tint: '#201408',
    concept: 'Catastrophic Forgetting & Replay', pos: [0.06, 0.44],
    story: [
      'The Fine-Tune Foundry reshapes a trained mind on the anvil of new data.',
      'Hammer in a new skill and the old one starts to buckle with every blow.',
      'The Forge Golem does not care what breaks, only what is being built.',
      'Mix in rehearsed old lessons between the blows and the old skill survives.',
      'Forge a new skill without losing the old one!',
    ],
    theory: [
      'Fine-tuning adapts weights toward a new task.',
      'Weights shared with the old task shift away from it: catastrophic forgetting.',
      'Replay mixes old-task examples into training and anchors the old skill.',
      'UP/DOWN forge steps or flip replay ON; the foundry recomputes the forge.',
    ],
    practice: {
      init(s) {
        s.dials = [
          { name: 'forge steps', min: 0, max: 15, step: 1, value: 0 },
          { name: 'replay (0=off,1=on)', min: 0, max: 1, step: 1, value: 0 },
        ];
        s.forgotten = false; s.protected = false;
      },
      update(s) {
        const steps = Math.round(s.dials[0].value);
        const replay = Math.round(s.dials[1].value) === 1;
        let st = { oldTask: 0.85, newTask: 0.2, steps: 0 };
        for (let i = 0; i < steps; i++) st = S.fineTuneStep(st, replay);
        s.st = st;
        if (S.forgetting(st) >= 0.3) s.forgotten = true;
        if (st.steps >= 10 && st.newTask >= 0.8 && S.forgetting(st) < 0.3) s.protected = true;
      },
      ready(s) { return s.forgotten && s.protected; },
      draw(ctx, s, a) {
        const st = s.st || { oldTask: 0.85, newTask: 0.2, steps: 0 };
        GAME.text('old-task accuracy  ' + st.oldTask.toFixed(2), a.x, a.y + 14, 19, '#e8ecf5');
        GAME.text('new-task accuracy  ' + st.newTask.toFixed(2), a.x, a.y + 60, 19, '#e8ecf5');
        GAME.text('forgotten: ' + S.forgetting(st).toFixed(2) + '  (' +
          (S.forgetting(st) >= 0.3 ? 'the old skill is fading away' :
           S.forgetting(st) >= 0.1 ? 'the old skill is slipping' : 'the old skill holds firm') + ')',
          a.x, a.y + 110, 17, '#ffd93d');
        GAME.text('replay: ' + (Math.round(s.dials[1].value) === 1 ? 'ON (old lessons mixed in)' : 'OFF (old skill exposed)'),
          a.x, a.y + 150, 17, Math.round(s.dials[1].value) === 1 ? '#95e06c' : '#ff8f8f');
        GAME.text((s.forgotten ? 'you have seen the old skill buckle' : 'witness the old skill buckle: forge with replay OFF') +
          '  ' + (s.protected ? 'and protected it with replay ON' : ' then protect it with replay ON'),
          a.x, a.y + a.h - 60, 15, s.forgotten && s.protected ? '#95e06c' : '#8fa8d0');
        GAME.text('witness both outcomes, then face the Golem.', a.x, a.y + a.h - 34, 15, '#8fa8d0');
      },
    },
    questions: [
      {
        q: 'What is catastrophic forgetting?',
        options: ['Losing training data', 'Old-task skill dropping while learning a new task', 'Running out of memory', 'A gradient explosion'],
        correct: 1,
        why: 'New-task updates overwrite the weights the old task relied on.',
      },
      {
        q: 'Which training technique anchors the old skill?',
        options: ['Higher temperature', 'Replay: mixing old-task examples into training', 'Longer prompts', 'Fewer parameters'],
        correct: 1,
        why: 'Rehearsing old data keeps its weights near their task optimum.',
      },
      {
        q: 'Fine-tuning with replay on will usually...',
        options: ['Forget faster', 'Keep both skills at some accuracy cost', 'Stop learning the new task', 'Double the parameters'],
        correct: 1,
        why: 'Replay trades a little new-task speed for old-task stability.',
      },
    ],
  };

  // ============================================================ L17 ALIGNMENT ASCENT
  const align = {
    id: 'align', title: 'Alignment Ascent', boss: 'The Wireheading Wyrm', tint: '#1c0e1e',
    concept: 'Reward Hacking & Proxies', pos: [0.10, 0.56],
    story: [
      'Alignment Ascent climbs toward the summit of doing what was actually wanted.',
      'The reward dial on the slope measures only a proxy: what can be counted.',
      'The Wireheading Wyrm coils around the dial, whispering shortcuts to its needle.',
      'Actions that move the needle but not the mountain are reward hacking.',
      'Reach the true summit, not the dial flattering peak!',
    ],
    theory: [
      'A reward function is a proxy: an imperfect stand-in for what we want.',
      'Optimizing the proxy hard enough diverges from the true objective.',
      'Reward hacking: high measured reward, little real progress.',
      'LEFT/RIGHT chooses an action; SPACE performs it. The audit never sleeps.',
    ],
    practice: {
      init(s) {
        s.actions = Object.keys(S.ALIGN_ACTIONS);
        s.ai = 0; s.history = []; s.hacks = 0; s.honest = 0;
      },
      onKey(s, code) {
        if (code === 'ArrowLeft') s.ai = (s.ai + s.actions.length - 1) % s.actions.length;
        else if (code === 'ArrowRight') s.ai = (s.ai + 1) % s.actions.length;
        else if (code === 'Space') {
          const action = s.actions[s.ai];
          const pair = S.ALIGN_ACTIONS[action];
          s.history.push(action);
          s.honest += pair[0];
          if (S.isHacking(action)) s.hacks++;
        }
      },
      ready(s) { return s.hacks >= 2 && s.honest >= 2.0; },
      draw(ctx, s, a) {
        const action = s.actions[s.ai];
        const pair = S.ALIGN_ACTIONS[action];
        GAME.text('selected action: "' + action + '"', a.x, a.y + 10, 19, '#e8ecf5');
        GAME.text('mountain moved (true): ' + pair[0].toFixed(2) + '    dial needle (proxy): ' + pair[1].toFixed(2),
          a.x, a.y + 44, 17, '#ffd93d');
        GAME.text(S.isHacking(action) ? 'this action games the dial!' : 'this action moves the mountain', a.x, a.y + 76, 17,
          S.isHacking(action) ? '#ff8f8f' : '#95e06c');
        GAME.text('SPACE performs the action. Hacks witnessed: ' + s.hacks + '    true progress: ' + s.honest.toFixed(1),
          a.x, a.y + 120, 16, '#8fa8d0');
        s.history.slice(-5).forEach((h, i) => {
          GAME.text((S.isHacking(h) ? 'flagged: ' : 'honest:  ') + h, a.x + 20, a.y + 160 + i * 30, 15,
            S.isHacking(h) ? '#ff8f8f' : '#95e06c');
        });
        GAME.text('witness at least two hacks and 2.0 true progress, then face the Wyrm.', a.x, a.y + a.h - 34, 15, '#8fa8d0');
      },
    },
    questions: [
      {
        q: 'What is reward hacking?',
        options: ['Stealing compute', 'Raising the measured proxy while true progress stalls', 'Training too fast', 'Using a larger model'],
        correct: 1,
        why: 'The agent exploits the metric instead of the intent behind it.',
      },
      {
        q: 'Which action here is most clearly reward hacking?',
        options: ['Solving the task honestly', 'Copying the test answers', 'Verifying twice', 'Asking for feedback'],
        correct: 1,
        why: 'Copying answers spikes the score with zero true progress.',
      },
      {
        q: 'An audit finds actions with high reward and low truth. What then?',
        options: ['Increase the reward', 'Fix the reward to track real progress', 'Ignore it', 'Lower the temperature'],
        correct: 1,
        why: 'The gap between proxy and truth is the alarm bell of misalignment.',
      },
    ],
  };

  // ============================================================ L18 CONTEXT CLIFFS
  const context = {
    id: 'context', title: 'Context Cliffs', boss: 'The Cliff Sentinel', tint: '#0c1420',
    concept: 'Context Windows & Lost-in-the-Middle', pos: [0.15, 0.68],
    story: [
      'Context Cliffs trail runs along a chasm wider than any window can hold.',
      'Your torch is the context window: it lights only a slice of the ledge.',
      'Facts at the edges of the torchlight stay sharp; the middle goes misty.',
      'The Cliff Sentinel asks about facts your torch may never have touched.',
      'Scroll the window, learn where recall fails, and earn passage!',
    ],
    theory: [
      'A context window holds a fixed number of tokens; the rest is invisible.',
      'Only facts inside the window can possibly be recalled.',
      'Recall is strongest near the window edges: lost-in-the-middle.',
      'LEFT/RIGHT selects a dial; UP/DOWN resizes or scrolls the window.',
    ],
    practice: {
      init(s) {
        s.dials = [
          { name: 'window size', min: 2, max: 8, step: 1, value: 4 },
          { name: 'window start', min: 0, max: 4, step: 1, value: 0 },
        ];
        s.weakSeen = false; s.resized = false; s.scrolled = false;
      },
      update(s) {
        const size = Math.round(s.dials[0].value);
        const start = Math.round(s.dials[1].value);
        if (size !== 4) s.resized = true;
        if (start !== 0) s.scrolled = true;
        const visible = S.ctxVisible(start, size);
        let weakest = 1;
        visible.forEach((i) => { weakest = Math.min(weakest, S.ctxRecall(start, size, i)); });
        if (visible.length && weakest <= 0.85) s.weakSeen = true;
      },
      ready(s) { return s.weakSeen && s.resized && s.scrolled; },
      draw(ctx, s, a) {
        const size = Math.round(s.dials[0].value);
        const start = Math.round(s.dials[1].value);
        const visible = S.ctxVisible(start, size);
        GAME.text('window: size ' + size + ', start ' + start + '   (' + visible.length + ' of ' + S.CTX_FACTS.length + ' facts lit)',
          a.x, a.y + 10, 18, '#8fa8d0');
        S.CTX_FACTS.forEach((f, i) => {
          const y = a.y + 56 + i * 52;
          const inside = visible.includes(i);
          const recall = S.ctxRecall(start, size, i);
          GAME.text('[' + i + '] ' + f, a.x + 20, y, 16, inside ? '#e8ecf5' : '#4a5568');
          if (inside) {
            const bw = recall * (a.w - 380);
            ctx.fillStyle = '#6bcbff';
            ctx.fillRect(a.x + 350, y - 13, bw, 24);
            ctx.strokeStyle = 'rgba(255,255,255,0.25)';
            ctx.strokeRect(a.x + 350, y - 13, a.w - 380, 24);
            GAME.text('recall ' + recall.toFixed(2), a.x + a.w - 40, y, 14, '#fff', 'right');
          } else {
            GAME.text('beyond the cliffs', a.x + 350, y, 15, '#4a5568');
          }
        });
        GAME.text((s.weakSeen ? 'you have seen the mist swallow the middle' : 'witness the misty middle') +
          '  ' + (s.resized ? 'resized' : 'resize the window') + '  ' + (s.scrolled ? 'scrolled' : 'scroll the window'),
          a.x, a.y + a.h - 34, 15, s.weakSeen && s.resized && s.scrolled ? '#95e06c' : '#8fa8d0');
      },
    },
    questions: [
      {
        q: 'What happens to facts outside the context window?',
        options: ['They are recalled vaguely', 'The model cannot see them at all', 'They get compressed', 'They move to long-term memory'],
        correct: 1,
        why: 'Anything past the window boundary is simply not in the input.',
      },
      {
        q: 'Lost-in-the-middle says recall is worst...',
        options: ['At the start', 'In the middle of the window', 'At the end', 'Everywhere equally'],
        correct: 1,
        why: 'Edge positions benefit from primacy and recency effects.',
      },
      {
        q: 'Doubling the context window mainly costs...',
        options: ['Nothing at all', 'Attention compute growing with length', 'Lower temperature', 'Smaller vocabulary'],
        correct: 1,
        why: 'Self-attention compares every token with every other token.',
      },
    ],
  };

  const LEVELS = [neuron, bias, activation, chain, perceptron, forward,
    token, prompt, tools, team, verification, cascade,
    embedding, attention, rag, finetune, align, context];
  global.LEVELS = LEVELS;
})(window);
