"""Agent Team Academy: pure-stdlib simulation core for the multi-agent LLM levels.

This module contains no pygame and no third-party imports so the level logic can
be unit-tested headless. The pygame-facing challenge classes in challenges.py
drive these simulations. The models are deterministic teaching toys: they make
concepts playable, they do not claim to model any specific real LLM.

Levels (7-12), continuing the curriculum after Forward Pass Forest:
  7. Token Tower          - LLM fundamentals: next-token prediction, temperature
  8. Prompt Peaks         - system prompts, roles, constraints
  9. Tool-Use Terrain     - function calling: choosing the right tools
  10. Team Assembly Tower - orchestrator + specialist agent teams
  11. Verification Valley - reviewer agents, retry loops, correlated failure
  12. Cascade Caverns      - error propagation and persistence in agent teams
"""
import random

# ---------------------------------------------------------------------------
# Level 7: Token Tower
# ---------------------------------------------------------------------------

class TokenPredictor:
    """Next-token prediction toy. Given a context, produce a fixed candidate
    distribution; temperature interpolates between argmax and uniform."""

    CONTEXTS = {
        "The cat sat on the": {
            "mat": 0.62, "roof": 0.18, "chair": 0.12, "moon": 0.08,
        },
        "Neural networks learn by adjusting their": {
            "weights": 0.55, "bias": 0.25, "mood": 0.05, "operating system": 0.15,
        },
        "To deploy an agent safely you must first": {
            "test it": 0.50, "trust it": 0.05, "give it keys": 0.05, "measure it": 0.40,
        },
    }

    def __init__(self, context_key):
        if context_key not in self.CONTEXTS:
            raise ValueError(f"unknown context: {context_key}")
        self.context_key = context_key
        self.temperature = 1.0

    def distribution(self, temperature=None):
        temp = self.temperature if temperature is None else temperature
        if temp <= 0:
            raise ValueError("temperature must be positive")
        base = self.CONTEXTS[self.context_key]
        items = sorted(base.items(), key=lambda kv: (-kv[1], kv[0]))
        import math
        logits = [math.log(p) for _, p in items]
        scaled = [l / temp for l in logits]
        m = max(scaled)
        exps = [math.exp(s - m) for s in scaled]
        total = sum(exps)
        return [(tok, e / total) for (tok, _), e in zip(items, exps)]

    def argmax_token(self, temperature=None):
        dist = self.distribution(temperature)
        return max(dist, key=lambda kv: (kv[1], kv[0]))[0]

    def sample(self, seed, temperature=None):
        """Deterministic sample for a given seed (for reproducible demos)."""
        dist = self.distribution(temperature)
        rng = random.Random(seed)
        pick = rng.random()
        acc = 0.0
        for tok, p in dist:
            acc += p
            if pick <= acc:
                return tok
        return dist[-1][0]

    @staticmethod
    def peakedness(dist):
        """0 = perfectly flat (uniform), 1 = argmax-only. Rises as temperature falls."""
        ps = [p for _, p in dist]
        k = len(ps)
        if k <= 1:
            return 1.0
        return (k * max(ps) - 1) / (k - 1)


# ---------------------------------------------------------------------------
# Level 8: Prompt Peaks
# ---------------------------------------------------------------------------

class PromptSimulator:
    """System-prompt engineering toy. The student toggles prompt components and
    sees how the simulated agent's behavior scores against a target."""

    COMPONENTS = ("role", "task", "constraints", "style", "examples")

    def __init__(self, scenario_key):
        scenarios = {
            "support_agent": {
                "target": "A customer support agent that answers billing questions "
                          "accurately, refuses to make up policies, and stays polite.",
                "required": ("role", "task", "constraints"),
                "harmful": {"examples": -10},
                "behavior_scores": {
                    "role": 30, "task": 30, "constraints": 25, "style": 10, "examples": 5,
                },
            },
            "tutor_agent": {
                "target": "A patient math tutor that explains step by step and never "
                          "just gives the final answer.",
                "required": ("role", "task", "style"),
                "harmful": {},
                "behavior_scores": {
                    "role": 20, "task": 30, "constraints": 10, "style": 30, "examples": 10,
                },
            },
            "router_agent": {
                "target": "A router that classifies incoming requests and never answers "
                          "them itself.",
                "required": ("role", "task", "constraints"),
                "harmful": {},
                "behavior_scores": {
                    "role": 15, "task": 35, "constraints": 35, "style": 10, "examples": 5,
                },
            },
        }
        if scenario_key not in scenarios:
            raise ValueError(f"unknown scenario: {scenario_key}")
        self.scenario = scenarios[scenario_key]
        self.enabled = set()

    def toggle(self, component):
        if component not in self.COMPONENTS:
            raise ValueError(f"unknown component: {component}")
        if component in self.enabled:
            self.enabled.remove(component)
        else:
            self.enabled.add(component)
        return component in self.enabled

    def score(self):
        """Behavior match score 0-100. Missing required components cost heavily;
        harmful components subtract."""
        total = 0
        for comp in self.COMPONENTS:
            if comp in self.enabled:
                total += self.scenario["behavior_scores"][comp]
                if comp in self.scenario["harmful"]:
                    total += self.scenario["harmful"][comp]
        missing_required = [c for c in self.scenario["required"] if c not in self.enabled]
        total -= 15 * len(missing_required)
        return max(0, min(100, total))

    def is_passing(self):
        return self.score() >= 70 and all(
            c in self.enabled for c in self.scenario["required"]
        )


# ---------------------------------------------------------------------------
# Level 9: Tool-Use Terrain
# ---------------------------------------------------------------------------

class ToolSimulator:
    """Function-calling toy. Assign tools to an agent for a mission; the mission
    succeeds only with the right minimal toolkit."""

    TOOLS = {
        "search_web": "Look up current public information on the web.",
        "run_python": "Execute Python code in a sandbox.",
        "send_email": "Send an email to a person.",
        "read_database": "Query the internal product database.",
        "generate_image": "Create a picture from a text description.",
        "book_meeting": "Reserve a slot on a team calendar.",
    }

    MISSIONS = {
        "pricing_report": {
            "brief": "Produce a report comparing our prices with competitors' current prices.",
            "needed": ("search_web", "read_database", "run_python"),
        },
        "launch_announcement": {
            "brief": "Announce the launch to customers with a nice banner.",
            "needed": ("generate_image", "send_email"),
        },
        "schedule_demo": {
            "brief": "Email the lead and put the demo on the team calendar.",
            "needed": ("send_email", "book_meeting"),
        },
    }

    def __init__(self, mission_key):
        if mission_key not in self.MISSIONS:
            raise ValueError(f"unknown mission: {mission_key}")
        self.mission = self.MISSIONS[mission_key]
        self.assigned = set()

    def toggle(self, tool):
        if tool not in self.TOOLS:
            raise ValueError(f"unknown tool: {tool}")
        if tool in self.assigned:
            self.assigned.remove(tool)
        else:
            self.assigned.add(tool)
        return tool in self.assigned

    def result(self):
        missing = [t for t in self.mission["needed"] if t not in self.assigned]
        extra = [t for t in self.assigned if t not in self.mission["needed"]]
        if missing:
            return {"status": "failed", "reason": f"missing tools: {missing}"}
        if len(extra) > 1:
            return {"status": "risky",
                    "reason": f"too many unneeded tools: {extra}; each extra tool adds failure and confusion risk"}
        return {"status": "success", "reason": "right tools, no bloat"}


# ---------------------------------------------------------------------------
# Level 10: Team Assembly Tower
# ---------------------------------------------------------------------------

class TeamSimulator:
    """Multi-agent topology toy. Wire an orchestrator, specialists and a shared
    memory; validate the graph and score the design."""

    def __init__(self):
        self.agents = {}
        self.edges = []  # (from, to) meaning 'from' delegates or reports to 'to'

    def add_agent(self, name, kind, capabilities):
        if name in self.agents:
            raise ValueError(f"duplicate agent: {name}")
        if kind not in ("orchestrator", "specialist", "critic"):
            raise ValueError(f"unknown kind: {kind}")
        if not name.strip():
            raise ValueError("agent name required")
        self.agents[name] = {"kind": kind, "capabilities": set(capabilities)}
        return name

    def connect(self, src, dst):
        if src not in self.agents or dst not in self.agents:
            raise ValueError("both agents must exist")
        edge = (src, dst)
        if edge in self.edges:
            return False
        self.edges.append(edge)
        return True

    def _reachable(self, start):
        seen = {start}
        frontier = [start]
        while frontier:
            node = frontier.pop()
            for s, d in self.edges:
                if s == node and d not in seen:
                    seen.add(d)
                    frontier.append(d)
        return seen

    def has_cycle(self, allow_critic_edges=True):
        """Cycle detection via reachability: an edge is a back edge if its
        destination can already reach its source. Edges that originate from a
        critic are feedback edges (critics report back), not delegation, so
        they are excluded: any cycle through a critic must leave the critic
        via such an edge, and healthy critique loops are not deadlock."""
        edges = [
            (s, d) for s, d in self.edges
            if not (allow_critic_edges and self.agents[s]["kind"] == "critic")
        ]

        def reachable(start):
            seen = {start}
            frontier = [start]
            while frontier:
                node = frontier.pop()
                for s2, d2 in edges:
                    if s2 == node and d2 not in seen:
                        seen.add(d2)
                        frontier.append(d2)
            return seen

        for s, d in edges:
            if s in reachable(d):  # back edge: d already reaches s
                return True
        return False

    def evaluate(self, required_capabilities):
        problems = []
        orchestrators = [n for n, a in self.agents.items() if a["kind"] == "orchestrator"]
        if len(orchestrators) != 1:
            problems.append(f"need exactly one orchestrator, found {len(orchestrators)}")
        if self.has_cycle():
            problems.append("delegation cycle detected: tasks would loop forever")
        all_caps = set()
        for a in self.agents.values():
            all_caps |= a["capabilities"]
        for cap in required_capabilities:
            if cap not in all_caps:
                problems.append(f"no agent covers capability: {cap}")
        # every specialist must be reachable from the orchestrator
        if orchestrators:
            reach = self._reachable(orchestrators[0])
            for name, a in self.agents.items():
                if a["kind"] == "specialist" and name not in reach:
                    problems.append(f"specialist '{name}' is not reachable from the orchestrator")
        return {"ok": not problems, "problems": problems}

    def score(self, required_capabilities):
        result = self.evaluate(required_capabilities)
        critics = sum(1 for a in self.agents.values() if a["kind"] == "critic")
        # a clean team starts at 90; healthy critics earn up to +10
        base = 90 - 20 * len(result["problems"]) + 5 * min(critics, 2)
        return max(0, min(100, base))


# ---------------------------------------------------------------------------
# Level 11: Verification Valley
# ---------------------------------------------------------------------------

class VerificationSimulator:
    """Retry-loop toy with correlated reviewers. Teaches: verification helps when
    the reviewer is independent; a correlated reviewer amplifies errors."""

    def __init__(self, worker_accuracy, reviewer_agreement, retries):
        if not 0.0 <= worker_accuracy <= 1.0:
            raise ValueError("worker_accuracy must be in [0,1]")
        if not 0.0 <= reviewer_agreement <= 1.0:
            raise ValueError("reviewer_agreement must be in [0,1]")
        if retries < 0 or retries > 5:
            raise ValueError("retries must be 0-5")
        self.w = worker_accuracy
        self.r = reviewer_agreement   # probability reviewer judgement matches truth
        self.retries = retries

    def final_accuracy(self):
        """Expected probability the loop outputs a correct answer.

        Independent reviewer (r=0.5): chance of catching an error is 0.5 each
        retry, and a retry redraws the worker. Correlated reviewer (r -> 1.0):
        the reviewer almost always agrees with the worker, errors pass through.
        """
        p_correct = self.w
        # probability an error survives review and a retry does not occur
        catch = max(0.0, 1.0 - self.r)  # reviewer catches an error only if it disagrees with it
        # error is caught with prob catch; if caught, worker retries (draw again)
        p = p_correct
        for _ in range(self.retries):
            p = p + (1.0 - p) * catch * p_correct
        return p


# ---------------------------------------------------------------------------
# Level 12: Cascade Caverns
# ---------------------------------------------------------------------------

class ErrorCascadeSimulator:
    """The flagship toy: can an error outlive its own correction?

    Organization model:
      - a source agent makes a wrong recommendation at round 0
      - downstream agents adopt claims from neighbors based on trust
      - each agent has stickiness: how hard it is to flip an adopted belief
      - emitting an output consistent with a belief entrenches it (stickiness grows)
      - the source self-corrects at round `correction_round`
      - the organization's answer is a majority vote of all agent outputs

    With moderate stickiness and peer reinforcement, the organization keeps
    producing the wrong answer even after the source produces the correct one:
    the exact phenomenon the research question asks about.
    """

    WRONG = "wrong"
    RIGHT = "right"

    def __init__(self, agents, trust, stickiness, correction_round=2, peer_coupling=1.0):
        """agents: list of names; the first is the source.
        trust: dict agent -> trust in evidence (0-1)
        stickiness: dict agent -> base stickiness (0-1)
        peer_coupling: how strongly wrong peers reinforce the error (0-1)

        Each downstream agent observes the source directly (weight: trust) and
        every other downstream agent (weight: peer_coupling * trust). Updates are
        synchronous: everyone reads the previous round's outputs.
        """
        if not agents or len(agents) < 2:
            raise ValueError("at least a source and one downstream agent required")
        if correction_round < 1:
            raise ValueError("correction_round must be >= 1")
        for name in agents:
            if name not in trust or name not in stickiness:
                raise ValueError(f"trust and stickiness required for {name}")
        self.agents = list(agents)
        self.source = self.agents[0]
        self.downstream = self.agents[1:]
        self.trust = dict(trust)
        self.stickiness = dict(stickiness)
        self.correction_round = correction_round
        self.peer_coupling = peer_coupling

    def run(self, rounds=6):
        """Returns (history, final_org_answer). history: list of per-round dicts."""
        emitted = {a: None for a in self.agents}
        stick = {a: float(self.stickiness.get(a, 0.5)) for a in self.agents}
        history = []

        for rnd in range(rounds):
            # the source corrects itself at the correction round, never silently before
            source_output = self.RIGHT if rnd >= self.correction_round else self.WRONG

            new_emitted = {}
            for name in self.agents:
                if name == self.source:
                    new_emitted[name] = source_output
                    continue
                others = [a for a in self.downstream if a != name]
                source_wrong = 1 if emitted[self.source] == self.WRONG else 0
                source_right = 1 if emitted[self.source] == self.RIGHT else 0
                others_wrong = sum(1 for a in others if emitted[a] == self.WRONG)
                others_right = sum(1 for a in others if emitted[a] == self.RIGHT)
                t = self.trust[name]
                signal_wrong = t * source_wrong + self.peer_coupling * t * others_wrong
                signal_right = t * source_right + self.peer_coupling * t * others_right
                wrong_majority = others_wrong > others_right
                bar = stick[name] + (self.peer_coupling * 0.5 if wrong_majority else 0.0)

                if emitted[name] is None:
                    # first contact: adopt whatever the evidence favors
                    if signal_wrong > signal_right:
                        new_emitted[name] = self.WRONG
                    elif signal_right > 0 and rnd >= self.correction_round:
                        new_emitted[name] = self.RIGHT
                    else:
                        new_emitted[name] = self.WRONG if source_wrong else None
                elif emitted[name] == self.WRONG:
                    # only abandon the error if the correction signal beats the bar
                    if signal_right > bar:
                        new_emitted[name] = self.RIGHT
                    else:
                        new_emitted[name] = self.WRONG
                else:
                    # currently right: flip back only under overwhelming wrong signal
                    if signal_wrong > bar + 0.5:
                        new_emitted[name] = self.WRONG
                    else:
                        new_emitted[name] = self.RIGHT
                if new_emitted[name] == self.WRONG:
                    # entrenchment: publicly defending the claim raises stickiness
                    stick[name] = min(1.0, stick[name] + 0.1)

            emitted = new_emitted
            history.append({"round": rnd, "outputs": dict(emitted)})

        votes = [emitted[a] for a in self.agents if emitted[a] is not None]
        org_answer = self.WRONG if votes.count(self.WRONG) >= votes.count(self.RIGHT) else self.RIGHT
        return history, org_answer

    def error_persists(self, rounds=6):
        """True when the organization still answers wrong after the source
        corrected itself: the exact phenomenon under study."""
        history, org_answer = self.run(rounds)
        corrected = any(h["outputs"][self.source] == self.RIGHT for h in history)
        return corrected and org_answer == self.WRONG
