/* Node tests for the web game's simulation core (js/sims.js). */
const S = require('../js/sims.js');
let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('  ok - ' + name); }
  else { fail++; console.log('  FAIL - ' + name); }
}
function near(a, b, eps, name) { ok(Math.abs(a - b) <= (eps || 1e-9), name + ` (${a} ~= ${b})`); }

console.log('softmax / token:');
{
  const d = S.softmaxDist(S.CONTEXTS[0].dist, 1);
  near(d.reduce((s, x) => s + x.p, 0), 1, 1e-9, 'dist sums to 1');
  ok(d[0].token === 'mat', 'argmax preserved at temp 1');
  const cold = S.softmaxDist(S.CONTEXTS[0].dist, 0.05);
  const hot = S.softmaxDist(S.CONTEXTS[0].dist, 2);
  ok(cold[0].p > 0.999, 'cold temp is argmax-dominated');
  ok(S.peakedness(cold) > S.peakedness(S.softmaxDist(S.CONTEXTS[0].dist, 0.5)) &&
     S.peakedness(S.softmaxDist(S.CONTEXTS[0].dist, 0.5)) > S.peakedness(hot),
     'peakedness monotonic in temperature');
}

console.log('neuron:');
{
  ok(S.neuronOutput([0, 0, 0], 5) > 0.99, 'bias alone can fire neuron');
  near(S.neuronOutput([0, 0, 0], 0), 0.5, 1e-9, 'zero everything = 0.5');
}

console.log('activation:');
{
  ok(S.ACTIVATIONS.relu.f(-3) === 0 && S.ACTIVATIONS.relu.f(3) === 3, 'relu');
  near(S.ACTIVATIONS.tanh.f(0), 0, 1e-9, 'tanh(0)=0');
}

console.log('chain rule / gradient step:');
{
  const g = S.lossAndGrads(1, 1, 0, 1);
  ok(g.loss > 0, 'loss positive when off target');
  // manual gradient step reduces loss for small lr
  const w = 1, b = 0, lr = 0.1;
  const g0 = S.lossAndGrads(w, 1, b, 1);
  const w1 = w - lr * g0.dLdw, b1 = b - lr * g0.dLdb;
  ok(S.lossAndGrads(w1, 1, b1, 1).loss < g0.loss, 'one GD step reduces loss');
}

console.log('perceptron:');
{
  let w = [0.1, 0.1, 0];
  for (let i = 0; i < 30; i++) {
    const r = S.perceptronEpoch(w, S.PERCEPTRON_DATA, 0.5);
    w = r.w;
    if (r.accuracy === 1) break;
  }
  const final = S.perceptronEpoch(w, S.PERCEPTRON_DATA, 0.5);
  ok(final.accuracy === 1, 'perceptron converges on separable data (' + (final.accuracy * 100) + '%)');
}

console.log('forward pass:');
{
  const r = S.forwardPass(1, 1);
  ok(r.output > 0 && r.output < 1, 'output in (0,1)');
  ok(r.hidden.length === 3, '3 hidden units');
}

console.log('prompt sim:');
{
  const all = {};
  S.PROMPT_COMPONENTS.forEach((c) => { all[c] = true; });
  ok(S.promptPassing('tutor_agent', all), 'full prompt passes tutor');
  const empty = {};
  ok(S.promptScore('support_agent', empty) === 0, 'empty prompt scores 0');
  const sup = { role: true, task: true, constraints: true };
  const withExamples = Object.assign({}, sup, { examples: true });
  ok(S.promptScore('support_agent', withExamples) < S.promptScore('support_agent', sup),
     'examples harmful for support_agent');
  ok(!S.promptPassing('router_agent', Object.assign({}, all, { constraints: false })),
     'missing required blocks');
}

console.log('tools:');
{
  const ok1 = {};
  S.MISSIONS.pricing_report.needed.forEach((t) => { ok1[t] = true; });
  ok(S.toolResult('pricing_report', ok1).status === 'success', 'right tools succeed');
  ok(S.toolResult('schedule_demo', { send_email: true }).status === 'failed', 'missing tool fails');
  const bloated = {};
  S.TOOLS.forEach((t) => { bloated[t] = true; });
  ok(S.toolResult('launch_announcement', bloated).status === 'risky', 'bloat is risky');
}

console.log('team:');
{
  const good = { 'orch->researcher': 1, 'orch->writer': 1, 'writer->critic': 1, 'critic->orch': 1 };
  const r1 = S.teamEvaluate(Object.keys(good).map((k) => {
    const [s, d] = k.split('->'); return { src: s, dst: d };
  }));
  ok(r1.ok, 'valid team with critic loop passes');
  const cyc = Object.assign({}, good, { 'researcher->writer': 1, 'writer->researcher': 1 });
  const r2 = S.teamEvaluate(Object.keys(cyc).map((k) => {
    const [s, d] = k.split('->'); return { src: s, dst: d };
  }));
  ok(!r2.ok, 'delegation cycle rejected');
  ok(r2.problems.some((p) => p.includes('cycle')), 'cycle problem reported');
}

console.log('verification:');
{
  near(S.verificationAccuracy(0.6, 1, 3), 0.6, 1e-9, 'echo reviewer: retries useless');
  ok(S.verificationAccuracy(0.6, 0.5, 3) > 0.86 && S.verificationAccuracy(0.6, 0.5, 3) < 0.865,
     'independent reviewer lifts accuracy (~0.863)');
  ok(S.verificationAccuracy(0.6, 0.4, 5) > S.verificationAccuracy(0.6, 0.4, 1),
     'more retries help when independent');
}

console.log('cascade (the flagship):');
{
  const moderate = S.cascadeRun({ trust: 0.7, peerCoupling: 0.6, stickiness: 0.5, correctionRound: 3, rounds: 6 });
  ok(moderate.sourceCorrected, 'source self-corrects (default moderate params)');
  ok(moderate.org === 'wrong', 'org stays wrong: persistence');
  ok(moderate.persists, 'error_persists flag true');
  const healthy = S.cascadeRun({ trust: 0.95, peerCoupling: 0.05, stickiness: 0.2, correctionRound: 2, rounds: 6 });
  ok(healthy.org === 'right', 'healthy culture recovers');
  ok(!healthy.persists, 'no persistence when trust high, coupling low');
  // sweep: persistence in most of the parameter space
  let persistent = 0, total = 0;
  for (const trust of [0.5, 0.7, 0.9])
    for (const coupling of [0, 0.3, 0.6, 1])
      for (const stick of [0.2, 0.5, 0.8]) {
        const r = S.cascadeRun({ trust, peerCoupling: coupling, stickiness: stick, correctionRound: 3, rounds: 8 });
        total++;
        if (r.persists) persistent++;
      }
  console.log(`  sweep: persistence in ${persistent}/${total} combos`);
  ok(persistent >= total * 0.6, 'persistence dominates the parameter space');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
