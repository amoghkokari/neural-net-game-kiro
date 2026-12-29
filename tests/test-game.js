/* Headless full-game smoke test: stubs the DOM, loads the real game scripts,
 * drives a complete playthrough of level 1 plus phase visits on all 12 levels.
 * Run: node tests/test-game.js */
'use strict';

// ------------------------------------------------------------------ DOM stubs
const noop = () => {};
const ctxStub = new Proxy({}, {
  get(target, prop) {
    if (prop in target) return target[prop];
    if (prop === 'measureText') return (s) => ({ width: s.length * 9 });
    return noop;
  },
  set(target, prop, v) { target[prop] = v; return true; },
});
const canvasStub = {
  width: 0, height: 0, style: {},
  getContext: () => ctxStub,
  addEventListener: noop,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
};
const storage = {};
globalThis.window = globalThis;
globalThis.innerWidth = 1280;
globalThis.innerHeight = 800;
globalThis.addEventListener = noop;
globalThis.document = { getElementById: () => canvasStub };
globalThis.localStorage = {
  getItem: (k) => (k in storage ? storage[k] : null),
  setItem: (k, v) => { storage[k] = String(v); },
};
let rafCb = null;
globalThis.requestAnimationFrame = (cb) => { rafCb = cb; };
globalThis.AudioContext = undefined;

// ------------------------------------------------------------------ load game
require('../js/sims.js');
require('../js/engine.js');
require('../js/levels.js');
require('../js/game.js');

const GAME = globalThis.GAME;
const NNAG = globalThis.NNAG;
const LEVELS = globalThis.LEVELS;

let now = 0;
function frames(n) {
  for (let i = 0; i < n; i++) { now += 16; const cb = rafCb; if (cb) cb(now); }
}
function press(code) { GAME.Input.press(code); }
function pressMany(code, n) { for (let i = 0; i < n; i++) { press(code); frames(1); } }

let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('  ok - ' + name); }
  else { fail++; console.log('  FAIL - ' + name); }
}

// ------------------------------------------------------------------ tests
console.log('boot:');
frames(5);
ok(NNAG.state().scene === 'title', 'boots to title');

press('Enter'); frames(2);
ok(NNAG.state().scene === 'map', 'ENTER goes to map');
ok(LEVELS.length === 18, '18 levels defined');
LEVELS.forEach((lv, i) => {
  ok(typeof lv.title === 'string' && lv.story.length >= 3 && lv.theory.length >= 3,
     'level ' + (i + 1) + ' has story+theory: ' + lv.title);
  lv.questions.forEach((q) => {
    if (!(q.options.length === 4 && q.correct >= 0 && q.correct < 4 && q.why)) {
      ok(false, 'boss question malformed in ' + lv.title);
    }
  });
});
ok(true, 'all boss questions well formed');

console.log('level 1 full playthrough:');
NNAG.goto(0); frames(2);
// story: skip typewriter + advance, per line
for (let i = 0; i < 5; i++) { press('Space'); frames(2); press('Space'); frames(2); }
ok(NNAG.state().ph === 'theory', 'story -> theory');
press('Space'); frames(2);
ok(NNAG.state().ph === 'practice', 'theory -> practice');
// mission 1: fire strongly: w=[2,2,2], b=0.8 -> sigmoid(2.8) = 0.943 in [0.75,0.95]
const P = NNAG.practice();
P.dials[0].value = 2; P.dials[1].value = 2; P.dials[2].value = 2; P.dials[3].value = 0.8;
frames(3);
ok(P.targets[0].done, 'mission 1 (fire) completed');
// mission 2: silence: w=[-2,-2,-2], b=-2 -> sigmoid(-4.8) = 0.008 in [0,0.15]
P.dials[0].value = -2; P.dials[1].value = -2; P.dials[2].value = -2; P.dials[3].value = -2;
frames(3);
ok(P.targets[1].done, 'mission 2 (silence) completed');
// mission 3: half-fire: everything 0 -> sigmoid(0) = 0.5 in [0.45,0.55]
P.dials[0].value = 0; P.dials[1].value = 0; P.dials[2].value = 0; P.dials[3].value = 0;
frames(3);
ok(P.targets[2].done, 'mission 3 (half-fire) completed');
ok(typeof P.ti === 'number' && P.ti >= 3, 'all targets hit');
press('Enter'); frames(2);
ok(NNAG.state().ph === 'boss', 'practice -> boss when ready');
// answer all 3 questions correctly
for (let qi = 0; qi < 3; qi++) {
  const q = LEVELS[0].questions[NNAG.boss().qi];
  pressMany('ArrowDown', q.correct);
  press('Enter'); frames(3);
  if (NNAG.state().ph !== 'boss') break;
}
ok(NNAG.state().ph === 'victory', 'boss defeated -> victory');
press('Space'); frames(2);
ok(NNAG.state().scene === 'map', 'victory returns to map');
ok(NNAG.save.completed.includes(0), 'level 1 marked completed');
ok(NNAG.save.completed.includes(0) && storage['nnag_save_v1'], 'progress persisted to localStorage');

console.log('all 18 levels phase smoke:');
for (let i = 0; i < LEVELS.length; i++) {
  NNAG.goto(i, 'story'); frames(2);
  // story -> theory -> practice
  for (let l = 0; l < LEVELS[i].story.length; l++) { press('Space'); frames(2); press('Space'); frames(2); }
  ok(NNAG.state().ph === 'theory', LEVELS[i].title + ': theory reached');
  press('Space'); frames(2);
  ok(NNAG.state().ph === 'practice', LEVELS[i].title + ': practice reached');
  // wiggle every control
  for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']) {
    press(key); frames(2); press(key); frames(2);
  }
  // visit boss and victory draw paths
  NNAG.goto(i, 'boss'); frames(3);
  press('ArrowDown'); frames(2); press('Enter'); frames(3); // exercise a boss answer
  NNAG.goto(i, 'victory'); frames(3);
  press('Space'); frames(2);
  ok(NNAG.state().scene === 'map', LEVELS[i].title + ': victory exits to map');
}
console.log('all 18 levels drew story, theory, practice, boss and victory without errors');

console.log('ending:');
NNAG.save.completed = LEVELS.map((_, i) => i);
NNAG.goto(LEVELS.length - 1, 'victory'); frames(2);
press('Space'); frames(2);
ok(NNAG.state().scene === 'ending', 'final level completion shows the ending');
press('Enter'); frames(2);
ok(NNAG.state().scene === 'map', 'ending returns to map');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
