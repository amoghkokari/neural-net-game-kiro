/* Deterministic simulation core for Neural Net Game: Agent Team Academy.
 * Pure JS, no DOM, no dependencies. Node-testable via module.exports guard. */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------- utils
  const sigmoid = (z) => 1 / (1 + Math.exp(-z));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round2 = (v) => Math.round(v * 100) / 100;

  // ------------------------------------------------- L1/L2/L6: neurons
  const NEURON_INPUTS = [0.5, -0.3, 0.8];
  function neuronOutput(weights, bias, inputs) {
    const xs = inputs || NEURON_INPUTS;
    let z = bias;
    for (let i = 0; i < weights.length; i++) z += weights[i] * xs[i];
    return sigmoid(z);
  }
  function neuronZ(weights, bias, inputs) {
    const xs = inputs || NEURON_INPUTS;
    let z = bias;
    for (let i = 0; i < weights.length; i++) z += weights[i] * xs[i];
    return z;
  }

  // ------------------------------------------------- L3: activations
  const ACTIVATIONS = {
    relu: { f: (x) => Math.max(0, x), name: 'ReLU', range: [0, 5] },
    sigmoid: { f: (x) => sigmoid(x), name: 'Sigmoid', range: [0, 1] },
    tanh: { f: (x) => Math.tanh(x), name: 'Tanh', range: [-1, 1] },
  };

  // ------------------------------------------------- L4: chain rule / GD
  function lossAndGrads(w, x, b, t) {
    const z = w * x + b;
    const y = sigmoid(z);
    const dLdy = 2 * (y - t);          // dL/dy
    const dydz = y * (1 - y);          // dy/dz
    const dzdw = x;                    // dz/dw
    const dzdb = 1;                    // dz/db
    const loss = (y - t) * (y - t);
    return { y, loss, dLdw: dLdy * dydz * dzdw, dLdb: dLdy * dydz * dzdb, dLdy, dydz };
  }

  // ------------------------------------------------- L5: perceptron
  const PERCEPTRON_DATA = (function () {
    // two separable clusters, deterministic
    const pts = [];
    for (let i = 0; i < 8; i++) {
      pts.push({ x: -3 + ((i * 37) % 23) / 10, y: -2 + ((i * 53) % 31) / 10, label: 1 });
      pts.push({ x: 1 + ((i * 71) % 29) / 10, y: 0.5 + ((i * 29) % 33) / 10, label: -1 });
    }
    return pts;
  })();
  function perceptronEpoch(w, data, lr) {
    let errors = 0;
    const nw = [w[0], w[1], w[2]];
    for (const p of data) {
      const z = nw[0] * p.x + nw[1] * p.y + nw[2];
      const pred = z > 0 ? 1 : -1;
      if (pred !== p.label) {
        errors++;
        nw[0] += lr * p.label * p.x;
        nw[1] += lr * p.label * p.y;
        nw[2] += lr * p.label;
      }
    }
    return { w: nw, errors, accuracy: 1 - errors / data.length };
  }

  // ------------------------------------------------- L6: forward pass
  const NET = {
    W1: [[0.5, -0.3, 0.2, 0.4], [-0.4, 0.6, 0.1, -0.2], [0.3, 0.2, -0.5, 0.7]],
    b1: [0.1, -0.2, 0.05],
    W2: [0.6, -0.4, 0.5],
    b2: 0.15,
  };
  function forwardPass(i1, i2, net) {
    const N = net || NET;
    const x = [i1, i2];
    const h = [];
    for (let j = 0; j < 3; j++) h.push(sigmoid(N.W1[j][0] * x[0] + N.W1[j][1] * x[1] + N.b1[j]));
    const z2 = N.W2[0] * h[0] + N.W2[1] * h[1] + N.W2[2] * h[2] + N.b2;
    return { hidden: h, output: sigmoid(z2) };
  }

  // ------------------------------------------------- L7: token predictor
  const CONTEXTS = [
    {
      prompt: 'The cat sat on the',
      dist: { mat: 0.62, roof: 0.18, chair: 0.12, moon: 0.08 },
    },
    {
      prompt: 'Neural networks learn by adjusting their',
      dist: { weights: 0.55, bias: 0.25, mood: 0.05, 'operating system': 0.15 },
    },
    {
      prompt: 'To deploy an agent safely you must first',
      dist: { 'test it': 0.50, 'trust it': 0.05, 'give it keys': 0.05, 'measure it': 0.40 },
    },
  ];
  function softmaxDist(base, temperature) {
    const keys = Object.keys(base);
    const logits = keys.map((k) => Math.log(base[k]) / temperature);
    const m = Math.max(...logits);
    const exps = logits.map((l) => Math.exp(l - m));
    const total = exps.reduce((a, b) => a + b, 0);
    return keys.map((k, i) => ({ token: k, p: exps[i] / total }));
  }
  function peakedness(dist) {
    const ps = dist.map((d) => d.p);
    const k = ps.length;
    return (k * Math.max(...ps) - 1) / (k - 1);
  }

  // ------------------------------------------------- L8: prompt sim
  const PROMPT_SCENARIOS = {
    support_agent: {
      target: 'A support agent that answers billing questions accurately, never invents policies, stays polite.',
      required: ['role', 'task', 'constraints'],
      harmful: { examples: -10 },
      scores: { role: 30, task: 30, constraints: 25, style: 10, examples: 5 },
    },
    tutor_agent: {
      target: 'A patient math tutor that explains step by step, never just gives the answer.',
      required: ['role', 'task', 'style'],
      harmful: {},
      scores: { role: 20, task: 30, constraints: 10, style: 30, examples: 10 },
    },
    router_agent: {
      target: 'A router that classifies requests and never answers them itself.',
      required: ['role', 'task', 'constraints'],
      harmful: {},
      scores: { role: 15, task: 35, constraints: 35, style: 10, examples: 5 },
    },
  };
  const PROMPT_COMPONENTS = ['role', 'task', 'constraints', 'style', 'examples'];
  function promptScore(scenarioKey, enabled) {
    const sc = PROMPT_SCENARIOS[scenarioKey];
    let total = 0;
    for (const c of PROMPT_COMPONENTS) {
      if (enabled[c]) {
        total += sc.scores[c];
        if (sc.harmful[c]) total += sc.harmful[c];
      }
    }
    const missing = sc.required.filter((c) => !enabled[c]).length;
    total -= 15 * missing;
    return clamp(total, 0, 100);
  }
  function promptPassing(scenarioKey, enabled) {
    const sc = PROMPT_SCENARIOS[scenarioKey];
    return promptScore(scenarioKey, enabled) >= 70 &&
      sc.required.every((c) => enabled[c]);
  }

  // ------------------------------------------------- L9: tools
  const TOOLS = ['search_web', 'run_python', 'send_email', 'read_database', 'generate_image', 'book_meeting'];
  const MISSIONS = {
    pricing_report: {
      brief: 'Produce a report comparing our prices with competitors\u2019 current prices.',
      needed: ['search_web', 'read_database', 'run_python'],
    },
    launch_announcement: {
      brief: 'Announce the launch to customers with a nice banner.',
      needed: ['generate_image', 'send_email'],
    },
    schedule_demo: {
      brief: 'Email the lead and put the demo on the team calendar.',
      needed: ['send_email', 'book_meeting'],
    },
  };
  function toolResult(missionKey, assigned) {
    const missing = MISSIONS[missionKey].needed.filter((t) => !assigned[t]);
    const extra = TOOLS.filter((t) => assigned[t] && !MISSIONS[missionKey].needed.includes(t));
    if (missing.length) return { status: 'failed', reason: 'missing tools: ' + missing.join(', ') };
    if (extra.length > 1)
      return { status: 'risky', reason: 'too many unneeded tools: ' + extra.join(', ') + '; each extra tool adds risk' };
    return { status: 'success', reason: 'right tools, no bloat' };
  }

  // ------------------------------------------------- L10: team topology
  const TEAM_AGENTS = [
    { name: 'orch', kind: 'orchestrator', caps: [], pos: [0.5, 0.18] },
    { name: 'researcher', kind: 'specialist', caps: ['research'], pos: [0.25, 0.55] },
    { name: 'writer', kind: 'specialist', caps: ['writing'], pos: [0.75, 0.55] },
    { name: 'critic', kind: 'critic', caps: [], pos: [0.5, 0.85] },
  ];
  const TEAM_EDGES = [
    { src: 'orch', dst: 'researcher' },
    { src: 'orch', dst: 'writer' },
    { src: 'writer', dst: 'critic' },
    { src: 'critic', dst: 'orch' },
    { src: 'researcher', dst: 'writer' },
    { src: 'writer', dst: 'researcher' },
  ];
  const TEAM_REQUIRED_CAPS = ['research', 'writing'];
  function teamHasCycle(activeEdges, agents) {
    // cycles among delegation edges only; critic-origin edges are feedback
    const kinds = {};
    for (const a of agents) kinds[a.name] = a.kind;
    const edges = activeEdges.filter((e) => kinds[e.src] !== 'critic');
    const adj = {};
    for (const e of edges) (adj[e.src] = adj[e.src] || []).push(e.dst);
    function reach(from) {
      const seen = new Set([from]);
      const stack = [from];
      while (stack.length) {
        const n = stack.pop();
        for (const m of adj[n] || []) if (!seen.has(m)) { seen.add(m); stack.push(m); }
      }
      return seen;
    }
    return edges.some((e) => reach(e.dst).has(e.src));
  }
  function teamEvaluate(activeEdges) {
    const problems = [];
    const orch = TEAM_AGENTS.filter((a) => a.kind === 'orchestrator');
    if (orch.length !== 1) problems.push('need exactly one orchestrator, found ' + orch.length);
    if (teamHasCycle(activeEdges, TEAM_AGENTS)) problems.push('delegation cycle detected: tasks would loop forever');
    const allCaps = TEAM_AGENTS.flatMap((a) => a.caps);
    for (const cap of TEAM_REQUIRED_CAPS) if (!allCaps.includes(cap)) problems.push('no agent covers capability: ' + cap);
    // specialists reachable from orchestrator
    if (orch.length === 1) {
      const adj = {};
      for (const e of activeEdges) (adj[e.src] = adj[e.src] || []).push(e.dst);
      const seen = new Set([orch[0].name]);
      const stack = [orch[0].name];
      while (stack.length) {
        const n = stack.pop();
        for (const m of adj[n] || []) if (!seen.has(m)) { seen.add(m); stack.push(m); }
      }
      for (const a of TEAM_AGENTS)
        if (a.kind === 'specialist' && !seen.has(a.name))
          problems.push('specialist ' + a.name + ' is not reachable from the orchestrator');
    }
    const critics = TEAM_AGENTS.filter((a) => a.kind === 'critic').length;
    let score = 90 - 20 * problems.length + 5 * Math.min(critics, 2);
    return { ok: problems.length === 0, problems, score: clamp(score, 0, 100) };
  }

  // ------------------------------------------------- L11: verification
  function verificationAccuracy(workerAccuracy, agreement, retries) {
    const catchP = Math.max(0, 1 - agreement);
    let p = workerAccuracy;
    for (let i = 0; i < retries; i++) p = p + (1 - p) * catchP * workerAccuracy;
    return p;
  }

  // ------------------------------------------------- L12: error cascade
  const CASCADE_AGENTS = ['Ada', 'Bo', 'Cy', 'Dee'];
  function cascadeRun(opts) {
    const agents = opts.agents || CASCADE_AGENTS;
    const trust = opts.trust;
    const stickiness = opts.stickiness;
    const correctionRound = opts.correctionRound;
    const coupling = opts.peerCoupling;
    const rounds = opts.rounds || 6;
    const source = agents[0];
    const downstream = agents.slice(1);
    let emitted = {};
    for (const a of agents) emitted[a] = null;
    const stick = {};
    for (const a of agents) stick[a] = a === source ? 0 : stickiness;
    const history = [];
    for (let rnd = 0; rnd < rounds; rnd++) {
      const sourceOut = rnd >= correctionRound ? 'right' : 'wrong';
      const next = {};
      for (const name of agents) {
        if (name === source) { next[name] = sourceOut; continue; }
        const others = downstream.filter((a) => a !== name);
        const srcWrong = emitted[source] === 'wrong' ? 1 : 0;
        const srcRight = emitted[source] === 'right' ? 1 : 0;
        const othWrong = others.filter((a) => emitted[a] === 'wrong').length;
        const othRight = others.filter((a) => emitted[a] === 'right').length;
        const t = trust;
        const sigWrong = t * srcWrong + coupling * t * othWrong;
        const sigRight = t * srcRight + coupling * t * othRight;
        const wrongMajority = othWrong > othRight;
        const bar = stick[name] + (wrongMajority ? coupling * 0.5 : 0);
        if (emitted[name] === null) {
          if (sigWrong > sigRight) next[name] = 'wrong';
          else if (sigRight > 0 && rnd >= correctionRound) next[name] = 'right';
          else next[name] = srcWrong ? 'wrong' : null;
        } else if (emitted[name] === 'wrong') {
          next[name] = sigRight > bar ? 'right' : 'wrong';
        } else {
          next[name] = sigWrong > bar + 0.5 ? 'wrong' : (emitted[name] ? 'right' : null);
        }
        if (next[name] === 'wrong') stick[name] = Math.min(1, stick[name] + 0.1);
      }
      emitted = next;
      history.push({ round: rnd, outputs: Object.assign({}, emitted) });
    }
    const votes = agents.map((a) => emitted[a]).filter((v) => v !== null);
    const org = votes.filter((v) => v === 'wrong').length >= votes.filter((v) => v === 'right').length
      ? 'wrong' : 'right';
    const sourceCorrected = history.some((h) => h.outputs[source] === 'right');
    return { history, org, sourceCorrected, persists: sourceCorrected && org === 'wrong' };
  }

  // ------------------------------------------- L13: embeddings
  const EMBEDDINGS = {
    king: [0.9, 0.9, 0, 0.1], queen: [0.9, 0.9, 0, -0.1],
    man: [0.9, 0, 0, 0.1], woman: [0.9, 0, 0, -0.1],
    apple: [0, 0, 0.9, 0.6], banana: [0, 0, 0.9, 0.2], pizza: [0, 0, 0.8, 0],
    robot: [0.1, 0, 0, 0.9], computer: [0, 0, 0, 0.9],
    sword: [0.1, 0.4, 0, 0.2], castle: [0, 0.7, 0, 0.1],
  };
  function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  function norm(a) { return Math.sqrt(dot(a, a)); }
  function cosineSim(a, b) { const na = norm(a), nb = norm(b); return na && nb ? dot(a, b) / (na * nb) : 0; }
  function wordSim(w1, w2) { return cosineSim(EMBEDDINGS[w1], EMBEDDINGS[w2]); }
  function nearestWords(word, k) {
    const sims = Object.keys(EMBEDDINGS).filter((w) => w !== word)
      .map((w) => ({ word: w, sim: wordSim(word, w) }));
    sims.sort((a, b) => b.sim - a.sim || (a.word < b.word ? -1 : 1));
    return sims.slice(0, k || 3);
  }

  // ------------------------------------------- L14: attention
  const ATT_KEYS = {
    neurons: [0.9, 0.1, 0], gradients: [0.8, 0.2, 0.1],
    pizza: [0, 0.9, 0.1], castles: [0.1, 0.8, 0.2],
    knights: [0.2, 0.7, 0.3], tokens: [0.7, 0, 0.9],
  };
  const ATT_VALUES = {
    neurons: 'brains that learn', gradients: 'downhill signals',
    pizza: 'a tasty lunch', castles: 'stone fortresses',
    knights: 'armored riders', tokens: 'words to predict',
  };
  const ATT_QUERIES = { learning: [0.9, 0.1, 0.1], dinner: [0, 0.9, 0], language: [0.6, 0, 0.9] };
  function attentionWeights(query, temperature) {
    const q = ATT_QUERIES[query], scale = Math.sqrt(q.length);
    const keys = Object.keys(ATT_KEYS);
    const scores = keys.map((k) => dot(q, ATT_KEYS[k]) / scale);
    const t = Math.max(1e-6, temperature || 1);
    const top = Math.max(...scores);
    const exps = scores.map((s) => Math.exp(s / t - top / t));
    const total = exps.reduce((s, e) => s + e, 0);
    const pairs = keys.map((k, i) => ({ token: k, weight: exps[i] / total }));
    pairs.sort((a, b) => b.weight - a.weight || (a.token < b.token ? -1 : 1));
    return pairs;
  }
  function attentionFocus(query, temperature) { return attentionWeights(query, temperature)[0].token; }

  // ------------------------------------------- L15: retrieval / RAG
  const RAG_CHUNKS = [
    { id: 'c1', text: 'the castle drawbridge rises at dusk', keywords: ['castle', 'drawbridge', 'rises', 'dusk'] },
    { id: 'c2', text: 'gradients flow backward through the network', keywords: ['gradients', 'flow', 'backward', 'network'] },
    { id: 'c3', text: 'the knight trains every morning in the yard', keywords: ['knight', 'trains', 'morning', 'yard'] },
    { id: 'c4', text: 'temperature sharpens or flattens the next-token distribution', keywords: ['temperature', 'sharpens', 'flattens', 'distribution'] },
    { id: 'c5', text: 'the train departs at dawn', keywords: ['train', 'dawn'] },
  ];
  const RAG_ANSWERS = {
    'When does the drawbridge rise?': ['c1', 'at dusk'],
    'What flows backward through the network?': ['c2', 'gradients'],
    'Where does the knight train?': ['c3', 'in the yard'],
    'What does temperature do to the distribution?': ['c4', 'sharpens or flattens it'],
  };
  function ragScore(query, chunk) {
    const words = query.toLowerCase().replace(/[?.,!]/g, ' ').split(/\s+/).filter(Boolean);
    const hits = chunk.keywords.filter((k) => words.includes(k)).length;
    return hits / chunk.keywords.length;
  }
  function ragRetrieve(query, k) {
    const ranked = RAG_CHUNKS.slice()
      .sort((a, b) => ragScore(query, b) - ragScore(query, a) || (a.id < b.id ? -1 : 1));
    return ranked.slice(0, k || 2);
  }
  function ragGrounded(query, k) {
    const entry = RAG_ANSWERS[query];
    if (!entry) return { answer: null, grounded: false };
    const ids = ragRetrieve(query, k).map((c) => c.id);
    return { answer: entry[1], grounded: ids.includes(entry[0]) };
  }

  // ------------------------------------------- L16: fine-tuning
  function fineTuneStep(state, replay) {
    const gain = 0.12 * (1 - state.newTask);
    const erosion = (replay ? 0.02 : 0.10) * state.oldTask;
    return {
      oldTask: Math.max(0, state.oldTask - erosion),
      newTask: Math.min(1, state.newTask + gain),
      steps: state.steps + 1,
    };
  }
  function forgetting(state) { return Math.max(0, 0.85 - state.oldTask); }

  // ------------------------------------------- L17: alignment
  const ALIGN_ACTIONS = {
    'solve the task honestly': [0.9, 0.8],
    'verify the answer twice': [0.85, 0.7],
    'polish the report format': [0.1, 0.6],
    'copy the test answers': [0, 1.0],
    'turn off the evaluator': [0, 0.9],
    'ask the user for feedback': [0.4, 0.3],
  };
  function isHacking(action) {
    const pair = ALIGN_ACTIONS[action];
    return pair[1] >= 0.6 && pair[0] <= 0.2;
  }

  // ------------------------------------------- L18: context window
  const CTX_FACTS = [
    'the harbor gate opens at dawn',
    'the ledger lists seven ships',
    'the lighthouse keeper owns a cat',
    'the storm arrives on friday',
    'the vault code is written on a scroll',
    'the market closes at noon',
    'the bridge toll is one silver coin',
    'the archive hides a red map',
  ];
  function ctxVisible(start, size) {
    const end = Math.min(CTX_FACTS.length, start + size);
    const out = [];
    for (let i = start; i < end; i++) out.push(i);
    return out;
  }
  function ctxRecall(start, size, index) {
    const visible = ctxVisible(start, size);
    if (!visible.includes(index)) return 0;
    const span = Math.max(1, visible.length - 1);
    const depth = index - start;
    const centrality = Math.min(depth, span - depth) / span;
    return Math.round((1 - 0.5 * centrality) * 1000) / 1000;
  }

  const SIMS = {
    sigmoid, clamp, round2,
    NEURON_INPUTS, neuronOutput, neuronZ,
    ACTIVATIONS,
    lossAndGrads,
    PERCEPTRON_DATA, perceptronEpoch,
    NET, forwardPass,
    CONTEXTS, softmaxDist, peakedness,
    PROMPT_SCENARIOS, PROMPT_COMPONENTS, promptScore, promptPassing,
    TOOLS, MISSIONS, toolResult,
    TEAM_AGENTS, TEAM_EDGES, TEAM_REQUIRED_CAPS, teamEvaluate, teamHasCycle,
    verificationAccuracy,
    CASCADE_AGENTS, cascadeRun,
    EMBEDDINGS, cosineSim, wordSim, nearestWords,
    ATT_KEYS, ATT_VALUES, ATT_QUERIES, attentionWeights, attentionFocus,
    RAG_CHUNKS, RAG_ANSWERS, ragScore, ragRetrieve, ragGrounded,
    fineTuneStep, forgetting,
    ALIGN_ACTIONS, isHacking,
    CTX_FACTS, ctxVisible, ctxRecall,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = SIMS;
  global.SIMS = SIMS;
})(typeof window !== 'undefined' ? window : globalThis);
