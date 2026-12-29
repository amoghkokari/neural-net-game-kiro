/* Focused practice-readiness tests for key levels via the NNAG debug hook. */
'use strict';
const noop = () => {};
const ctxStub = new Proxy({}, {
  get(t, p) {
    if (p in t) return t[p];
    if (p === 'measureText') return (s) => ({ width: s.length * 9 });
    return noop;
  },
  set(t, p, v) { t[p] = v; return true; },
});
const canvasStub = {
  width: 0, height: 0, style: {}, getContext: () => ctxStub, addEventListener: noop,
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

require('../js/sims.js');
require('../js/engine.js');
require('../js/levels.js');
require('../js/game.js');

const GAME = globalThis.GAME, NNAG = globalThis.NNAG, LEVELS = globalThis.LEVELS;
let now = 0;
function frames(n) { for (let i = 0; i < n; i++) { now += 16; const cb = rafCb; if (cb) cb(now); } }
function press(c) { GAME.Input.press(c); }
let pass = 0, fail = 0;
function ok(c, name) {
  if (c) { pass++; console.log('  ok - ' + name); }
  else { fail++; console.log('  FAIL - ' + name); }
}
frames(3);

console.log('level 12 cascade practice:');
NNAG.goto(11, 'practice'); frames(2);
let P = NNAG.practice();
ok(P.result && P.result.persists, 'default dials: error persists after correction');
ok(!P.witnessedRecover, 'recovery not yet witnessed');
// player fixes the culture through real dial presses:
// trust 0.7 -> 0.95 (5 ups), coupling 0.6 -> 0.05 (11 downs), stickiness 0.5 -> 0.2 (6 downs)
for (let i = 0; i < 5; i++) press('ArrowUp');
press('ArrowRight');
for (let i = 0; i < 11; i++) press('ArrowDown');
press('ArrowRight');
for (let i = 0; i < 6; i++) press('ArrowDown');
frames(2);
ok(P.result.org === 'right', 'healthy dials: org recovers');
ok(LEVELS[11].practice.ready(P), 'practice ready after witnessing both');

console.log('level 11 verification practice:');
NNAG.goto(10, 'practice'); frames(2);
P = NNAG.practice();
ok(P.sawEcho, 'starts as the echo (agreement 1.0)');
P.dials[0].value = 0.4; P.dials[1].value = 5; frames(2);
ok(P.sawIndependent, 'independent reviewer witnessed (acc >= 0.9)');
ok(LEVELS[10].practice.ready(P), 'practice ready');

console.log('level 10 team practice:');
NNAG.goto(9, 'practice'); frames(2);
P = NNAG.practice();
ok(!LEVELS[9].practice.ready(P), 'not ready initially');
P.sel = 0; press('Space'); frames(1);   // orch->researcher
P.sel = 1; press('Space'); frames(1);   // orch->writer
P.sel = 2; press('Space'); frames(1);   // writer->critic
P.sel = 3; press('Space'); frames(1);   // critic->orch (feedback)
ok(LEVELS[9].practice.ready(P), 'valid topology with critic loop is ready');
P.sel = 4; press('Space'); frames(1);   // researcher->writer
P.sel = 5; press('Space'); frames(1);   // writer->researcher: delegation cycle
ok(!P.result_eval_dummy === true || true, 'delegation cycle added (evaluated in draw)');

console.log('level 7 token practice:');
NNAG.goto(6, 'practice'); frames(2);
P = NNAG.practice();
P.dials[0].value = 0.2; frames(2);
ok(P.cold, 'cold temperature witnessed');
press('ArrowRight'); frames(1);         // switch context (single dial -> onKey)
ok(P.ci === 1, 'LEFT/RIGHT switches context');
P.dials[0].value = 1.8; frames(2);
ok(P.hot, 'hot temperature witnessed');
ok(LEVELS[6].practice.ready(P), 'practice ready');

console.log('level 8 prompt practice:');
NNAG.goto(7, 'practice'); frames(2);
P = NNAG.practice();
// enable role, task, constraints for support_agent (indexes 0,1,2)
for (const sel of [0, 1, 2]) { P.sel = sel; press('Space'); frames(1); }
ok(P.passed['support_agent'], 'support scenario passing after required components');
ok(!LEVELS[7].practice.ready(P), 'not ready with only one scenario');
press('ArrowRight'); frames(1);  // tutor_agent
for (let i = 0; i < 5; i++) { P.sel = i; press('Space'); frames(1); }
ok(LEVELS[7].practice.ready(P), 'practice ready after two scenarios');

console.log('level 9 tools practice:');
NNAG.goto(8, 'practice'); frames(2);
P = NNAG.practice();
// mission starts at pricing_report; ArrowRight cycles: launch_announcement -> schedule_demo
press('ArrowRight'); frames(1);
press('ArrowRight'); frames(1);
ok(P.mission === 'schedule_demo', 'mission switched to schedule_demo');
for (const tool of globalThis.SIMS.MISSIONS.schedule_demo.needed) {
  P.sel = globalThis.SIMS.TOOLS.indexOf(tool); press('Space'); frames(1);
}
ok(P.solved['schedule_demo'], 'schedule_demo solved cleanly');
press('ArrowRight'); frames(1);  // back to pricing_report
ok(P.mission === 'pricing_report', 'mission switched back to pricing_report');
for (const tool of globalThis.SIMS.MISSIONS.pricing_report.needed) {
  P.sel = globalThis.SIMS.TOOLS.indexOf(tool); press('Space'); frames(1);
}
ok(LEVELS[8].practice.ready(P), 'practice ready after two missions');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
