/* Regression: the world-map progress counter must follow LEVELS.length, not
 * a stale hardcoded 12 (found when the build grew to 18 levels), and the
 * title screen shows a controls line. Run: node tests/test-mapcount.js */
'use strict';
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
  width: 0, height: 0, style: { setProperty: noop },
  getContext: () => ctxStub, addEventListener: noop,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
};
const storage = {};
globalThis.window = globalThis;
globalThis.innerWidth = 1280; globalThis.innerHeight = 800;
globalThis.addEventListener = noop;
globalThis.document = { getElementById: () => canvasStub };
globalThis.localStorage = {
  getItem: (k) => (k in storage ? storage[k] : null),
  setItem: (k, v) => { storage[k] = String(v); },
};
let rafCb = null;
globalThis.requestAnimationFrame = (cb) => { rafCb = cb; };
globalThis.matchMedia = () => ({ matches: false, media: '', addEventListener: noop });
globalThis.AudioContext = undefined;

require('../js/sims.js');
require('../js/engine.js');
require('../js/levels.js');
require('../js/game.js');

const GAME = globalThis.GAME;
const LEVELS = globalThis.LEVELS;
const NNAG = globalThis.NNAG;
let now = 0;
function frames(n) {
  for (let i = 0; i < n; i++) { now += 16; const cb = rafCb; if (cb) cb(now); }
}
let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('  ok - ' + name); }
  else { fail++; console.log('  FAIL - ' + name); }
}

// capture every string drawn via GAME.text
const drawn = [];
const origText = GAME.text;
GAME.text = function (s) { drawn.push(String(s)); return origText.apply(null, arguments); };

ok(LEVELS.length === 18, 'the build ships 18 levels');

// complete everything, then land on the map so the counter draws
NNAG.save.completed = LEVELS.map((_, i) => i);
NNAG.goto(0, 'practice');
GAME.Input.press('Escape');   // level -> map
frames(2);
const counter = drawn.filter((s) => s.includes('levels completed') && s.includes('/'));
ok(counter.includes('18 / 18 levels completed'),
  'map counter reads 18 / 18, not a stale hardcoded 12 (got: ' + (counter[0] || 'none') + ')');
ok(!counter.some((s) => s.startsWith('0 / 12') || s.includes('/ 12 ')),
  'no stale "/ 12" counter text anywhere');

// title screen: controls line present
drawn.length = 0;
GAME.Input.press('Escape');   // map -> title
frames(2);
const titleLines = drawn.join(' | ');
ok(titleLines.includes('ARROWS') && titleLines.includes('ENTER') && titleLines.includes('touch'),
  'title screen explains controls (arrows, enter, touch keypad)');
ok(titleLines.includes('PRESS ENTER'), 'title screen still invites ENTER to start');

console.log('map counter: ' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
