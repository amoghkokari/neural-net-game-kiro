# Agent Team Academy: Levels 7-12 (Multi-Agent LLM Curriculum)

This expansion extends **neural-net-game-kiro** from single-network fundamentals
into how modern LLM agents actually work in production: sampling, prompting,
tool use, multi-agent topologies, verification, and error cascades.

## What's in the box

```
src/challenges/agent_team/
    __init__.py       package exports (the six core simulators)
    core.py           pure-stdlib simulation core, zero pygame dependency
    challenges.py     six pygame challenge classes + shared config-driven base
    registry.py       LEVEL_CONTENT / CHALLENGES / MAP_LEVELS / integrate()
tests/
    test_agent_team_core.py         36 headless unit tests for core.py
    test_agent_team_challenges.py   16 smoke tests (pygame stubbed) for
                                     challenges.py + registry.py
docs/
    AGENT_TEAM_ACADEMY.md           this file
```

Everything in `core.py` is importable and testable without pygame, numpy or
network access. Run the suites with:

```
python3 tests/test_agent_team_core.py
python3 tests/test_agent_team_challenges.py
```

Both pass green: **52 tests total**.

## Curriculum

| # | Level | Concept | Interactive sim | Boss |
|---|-------|---------|-----------------|------|
| 7 | Token Tower | Next-token prediction, temperature, greedy vs sampled decoding | Live distribution over 4 candidate tokens; LEFT/RIGHT switches context, UP/DOWN turns the temperature dial | Sampling Sphinx |
| 8 | Prompt Peaks | System prompt engineering: role, task, constraints, style, examples | Toggle components, watch a behavior score against the scenario target; "examples" is deliberately harmful for the support scenario | Prompt Paladin |
| 9 | Tool-Use Terrain | Function calling, least privilege, hallucination from missing grounding tools | Assign tools to missions; result is success / risky (bloat) / failed (missing) | Overkill Orc |
| 10 | Team Assembly Tower | Orchestrator / specialist / critic topologies, delegation vs feedback edges | Toggle candidate edges; validator requires one orchestrator, covered capabilities, reachable specialists, no delegation cycles; critic feedback loops are healthy and score bonus | Topology Titan |
| 11 | Verification Valley | Retry loops, correlated vs independent reviewers | Dial reviewer agreement and retries; final accuracy shows that retries do nothing when agreement = 1.0 | Echo Wraith |
| 12 | Cascade Caverns | **Error persistence after self-correction** | Four dials (trust, peer coupling, stickiness, correction round); watch a corrected source lose the majority vote, then fix the culture to recover | Entrenched Echo |

### The headline simulation (Level 12)

`ErrorCascadeSimulator` models exactly this question: *when an AI agent adopts
an incorrect recommendation, can that error keep propagating after the original
agent corrects itself and the organization produces the correct answer?*

Mechanics:
- A source agent emits a wrong recommendation at round 0 and self-corrects at
  `correction_round`.
- Downstream agents adopt claims from the source (weight `trust`) and from
  each other (weight `peer_coupling * trust`).
- Every round an agent publicly emits the wrong claim, its **stickiness bar
  grows** (commitment / entrenchment).
- An agent abandons the error only when the correction signal beats its bar;
  the bar rises further when wrong peers are in the majority (reinforcement).
- The **organization's answer is a majority vote** of all agent outputs.

`error_persists()` is True when the source corrected itself AND the
organization still votes wrong: the phenomenon under study, reproducible at
the default parameters used in the level.

A parameter sweep (trust x coupling x stickiness, correction rounds 2/3/5,
8 rounds, source excluded from stickiness):

- Persistence occurs in **30 of 36** parameter combinations.
- Recovery happens only in the high-trust, low-coupling, low-stickiness corner
  (e.g. trust 0.9, coupling 0.3, stickiness 0.2: 0/3 persistent), or with very
  early correction.
- Stickiness dominates: at stickiness 0.8, persistence is 3/3 everywhere.

This toy is a teaching prelude to a real research program; see the companion
novelty-test document for hypotheses H1-H4 and an experimental design with
live LLM agents.

## Boss battles

Each level ends with a boss whose HP drops 35 per correct answer, matching the
existing `NeuronChallenge` rules. Cascade Caverns has 4 questions (the boss
survives one miss); other levels have 3.

## Integration into the game

The expansion is additive; no existing files need modification beyond four
one-line merges.

**1. Level stories** in `src/states/level_state.py`, end of `__init__`:

```python
from ..challenges.agent_team.registry import LEVEL_CONTENT
self.level_content.update(LEVEL_CONTENT)
```

**2. Challenge classes** in `src/states/coding_challenge_state.py`, after the
existing `self.challenges = {...}` dict:

```python
from ..challenges.agent_team.registry import CHALLENGES
self.challenges.update(CHALLENGES)
```

**3. World map nodes** in `src/states/world_map_state.py`, after
`self.levels = [...]`:

```python
from ..challenges.agent_team.registry import MAP_LEVELS
self.levels.extend(MAP_LEVELS)
```

**4. (Optional) skill names** in `coding_challenge_state.handle_event`, after
the existing `challenge_skills` dict:

```python
from ..challenges.agent_team.registry import CHALLENGE_SKILLS
challenge_skills.update(CHALLENGE_SKILLS)
```

Or do all four at once with the helper:

```python
from challenges.agent_team.registry import integrate
integrate(level_state.level_content, coding_state.challenges,
          world_map_state.levels, challenge_skills)
```

`integrate()` is idempotent (verified by test), so re-running it adds nothing.

### Copy steps

1. Copy `src/challenges/agent_team/` into the repo's `src/challenges/`.
2. Copy `tests/test_agent_team_*.py` into the repo's `tests/`.
3. Apply the four merges above.
4. Run the two test files (no pygame needed) and then the game as usual.

### Controls (identical to existing levels)

- SPACE: advance story/theory, toggle in practice, finish victory
- LEFT/RIGHT: select dial, or switch context/scenario/mission
- UP/DOWN: adjust dial / move selection
- RETURN: answer boss questions; in practice, face the boss when ready
- ESC: leave to world map

## Design notes

- **No new dependencies.** `core.py` is pure stdlib (math, random for the
  seeded sampler only). `challenges.py` imports pygame exactly like the
  existing challenge modules; nothing else.
- **Rendering is intentionally plain** (monospace text panels) so the levels
  are easy to restyle later with `ResponsiveLayout` / visualizers without
  touching the logic.
- **The practice -> boss gate is experiential, not just a score.** Each level
  requires the player to have *seen* the key phenomenon: both cold and hot
  temperature, the echo and the independent reviewer, persistence *and*
  recovery in the cascade. You cannot brute-force past the gate.
- **Verified behaviors** (all asserted in tests): temperature monotonicity of
  peakedness; critic feedback loops are not cycles while delegation loops are;
  correlated reviewers make retries useless; the cascade persists by default
  and recovers under high trust + low coupling + low stickiness; early
  correction beats late correction.
