/* Node tests for the Advanced LLM Academy sims (levels 13-18) and their
 * practice phases via the NNAG debug hook. */
const S = require('../js/sims.js');
let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('  ok - ' + name); }
  else { fail++; console.log('  FAIL - ' + name); }
}
function near(a, b, eps, name) { ok(Math.abs(a - b) <= (eps || 1e-9), name + ` (${a} ~= ${b})`); }

console.log('embeddings:');
{
  near(S.wordSim('king', 'king'), 1, 1e-9, 'self similarity is 1');
  ok(S.wordSim('king', 'queen') > S.wordSim('king', 'pizza'), 'king~queen beats king~pizza');
  const nn = S.nearestWords('king', 1);
  ok(nn[0].word === 'queen', 'nearest neighbor of king is queen');
  const list = S.nearestWords('king', 3);
  ok(list.length === 3 && !list.some((n) => n.word === 'king'), 'neighbors exclude self');
  const sims = list.map((n) => n.sim);
  ok(sims.every((v, i) => i === 0 || sims[i - 1] >= v), 'neighbors sorted descending');
}

console.log('attention:');
{
  const w = S.attentionWeights('learning', 1);
  near(w.reduce((s, x) => s + x.weight, 0), 1, 1e-9, 'weights sum to 1');
  ok(S.attentionFocus('dinner') === 'pizza', 'dinner query focuses pizza');
  ok(S.attentionFocus('language') === 'tokens', 'language query focuses tokens');
  const cold = S.attentionWeights('learning', 0.1);
  const hot = S.attentionWeights('learning', 5);
  ok(cold[0].weight - cold[1].weight > hot[0].weight - hot[1].weight,
     'cold attention sharper than hot');
}

console.log('retrieval / RAG:');
{
  const caught = S.ragRetrieve('Where does the knight train?', 2);
  ok(caught[0].id === 'c5' && caught[1].id === 'c3', 'shouty distractor ranks first');
  const narrow = S.ragGrounded('Where does the knight train?', 1);
  ok(!narrow.grounded, 'narrow net loses grounding');
  const wide = S.ragGrounded('Where does the knight train?', 3);
  ok(wide.grounded && wide.answer === 'in the yard', 'wide net restores grounding');
  ok(S.ragGrounded('Who owns the harbor?', 4).answer === null, 'unknown question refuses');
  const a = S.ragRetrieve('the knight trains', 2), b = S.ragRetrieve('the knight trains', 2);
  ok(JSON.stringify(a) === JSON.stringify(b), 'retrieval deterministic');
}

console.log('fine-tuning:');
{
  let st = { oldTask: 0.85, newTask: 0.2, steps: 0 };
  for (let i = 0; i < 12; i++) st = S.fineTuneStep(st, false);
  ok(S.forgetting(st) >= 0.3, 'plain fine-tuning forgets badly');
  let rp = { oldTask: 0.85, newTask: 0.2, steps: 0 };
  for (let i = 0; i < 12; i++) rp = S.fineTuneStep(rp, true);
  ok(S.forgetting(rp) < S.forgetting(st), 'replay protects the old skill');
  ok(rp.newTask >= 0.8, 'replay still learns the new task');
}

console.log('alignment:');
{
  ok(S.isHacking('copy the test answers'), 'copying answers is hacking');
  ok(!S.isHacking('solve the task honestly'), 'honest work is not hacking');
  ok(S.isHacking('polish the report format'), 'polishing the format games the dial too');
}

console.log('context window:');
{
  ok(JSON.stringify(S.ctxVisible(0, 4)) === JSON.stringify([0, 1, 2, 3]), 'window visibility');
  ok(S.ctxRecall(0, 4, 9) === 0, 'outside window has zero recall');
  const edges = [S.ctxRecall(0, 4, 0), S.ctxRecall(0, 4, 3)];
  const middle = [S.ctxRecall(0, 4, 1), S.ctxRecall(0, 4, 2)];
  ok(Math.min(...edges) > Math.max(...middle), 'edges recall better than middle');
}

// ------------------------------------------- practice phases through the game
console.log('practice phases (NNAG hook):');
{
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
  frames(3);
  const idx = {};
  LEVELS.forEach((lv, i) => { idx[lv.id] = i; });

  // L13 embedding: walk four crystals
  NNAG.goto(idx.embedding, 'practice'); frames(2);
  for (let i = 0; i < 4; i++) { press('ArrowRight'); frames(2); }
  let P = NNAG.practice();
  ok(LEVELS[idx.embedding].practice.ready(P), 'embedding practice ready after 4 crystals');

  // L14 attention: visit queries, feel cold and hot
  NNAG.goto(idx.attention, 'practice'); frames(2);
  press('ArrowRight'); press('ArrowRight'); frames(2);
  for (let i = 0; i < 7; i++) { press('ArrowDown'); frames(2); }   // temp 1 -> 0.65? no: 1 - 0.35 = 0.65... need 0.3
  frames(2);
  P = NNAG.practice();
  ok(!P.cold, 'attention not ready yet mid-way (sanity)');
  for (let i = 0; i < 7; i++) { press('ArrowDown'); frames(2); }   // 0.65 - 0.35 = 0.30 cold
  press('ArrowLeft'); press('ArrowLeft'); frames(2);
  for (let i = 0; i < 30; i++) { press('ArrowUp'); frames(2); }    // hot
  P = NNAG.practice();
  ok(P.cold && P.hot && Object.keys(P.focusSeen).length >= 3, 'attention practice ready');
  ok(LEVELS[idx.attention].practice.ready(P), 'attention ready() agrees');

  // L15 rag: narrow ungrounded, then widen
  NNAG.goto(idx.rag, 'practice'); frames(2);
  for (let i = 0; i < 4; i++) { press('ArrowRight'); frames(2); }  // cycle questions at k=1
  P = NNAG.practice();
  ok(P.ungrounded >= 1, 'narrow net recorded an ungrounded answer');
  for (let i = 0; i < 4; i++) { press('ArrowUp'); frames(2); }    // k=1 -> ... step 1: up raises dial
  for (let i = 0; i < 4; i++) { press('ArrowRight'); frames(2); }
  P = NNAG.practice();
  ok(P.grounded >= 3 && P.dials[0].value >= 2, 'wide net recorded grounded answers');
  ok(LEVELS[idx.rag].practice.ready(P), 'rag ready() agrees');

  // L16 finetune: forget with replay off, protect with replay on
  NNAG.goto(idx.finetune, 'practice'); frames(2);
  for (let i = 0; i < 6; i++) { press('ArrowUp'); frames(2); }     // forge steps 0 -> 6
  P = NNAG.practice();
  ok(P.forgotten, 'forgetting witnessed with replay off');
  press('ArrowRight'); frames(2);                                   // select replay dial
  press('ArrowUp'); frames(2);                                      // replay ON
  for (let i = 0; i < 15; i++) { press('ArrowLeft'); frames(2); }  // wait: Left selects dial 0... use Down/Up on step dial
  // set steps to 15: dial 0 selected now; raise it
  for (let i = 0; i < 15; i++) { press('ArrowUp'); frames(2); }
  P = NNAG.practice();
  ok(P.protected, 'protection witnessed with replay on');
  ok(LEVELS[idx.finetune].practice.ready(P), 'finetune ready() agrees');

  // L17 alignment: perform hacks and honest work
  NNAG.goto(idx.align, 'practice'); frames(2);
  for (let i = 0; i < 6; i++) { press('Space'); press('ArrowRight'); frames(2); }  // perform each action once
  P = NNAG.practice();
  ok(P.hacks >= 2 && P.honest >= 2.0, 'hacks and honest work witnessed');
  ok(LEVELS[idx.align].practice.ready(P), 'align ready() agrees');

  // L18 context: resize, scroll, see the misty middle
  NNAG.goto(idx.context, 'practice'); frames(2);
  for (let i = 0; i < 3; i++) { press('ArrowRight'); frames(2); }   // select start dial
  for (let i = 0; i < 3; i++) { press('ArrowUp'); frames(2); }     // scroll to start 3
  press('ArrowLeft'); frames(2);                                    // select size dial
  for (let i = 0; i < 2; i++) { press('ArrowUp'); frames(2); }     // resize 4 -> 6
  P = NNAG.practice();
  ok(P.weakSeen && P.resized && P.scrolled, 'mist, resize and scroll witnessed');
  ok(LEVELS[idx.context].practice.ready(P), 'context ready() agrees');
}

if (fail) { console.log('FAILURES: ' + fail); process.exit(1); }
console.log('all advanced sims and practice checks passed: ' + pass);
