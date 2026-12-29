# Advanced LLM Academy (Levels 13-18)

Six new levels extending the Agent Team Academy into the internals of modern
language models. Each level follows the game's established challenge flow:

```
story -> theory -> practice -> boss -> victory
```

All simulation logic is pure standard-library Python in
`src/challenges/advanced_llm/core.py` and is unit-tested headlessly
(`tests/test_advanced_llm_core.py`, 43 tests). The pygame-facing classes in
`challenges.py` are covered by 25 headless smoke tests that stub pygame and
play every level through every phase.

## Levels

| # | Level | Concept | Boss | Challenge key |
|---|-------|---------|------|---------------|
| 13 | Embedding Caverns | cosine similarity, nearest neighbors | The Vector Wraith | `embedding_similarity` |
| 14 | Attention Atoll | softmax attention (query/key/value) | The Focus Hydra | `attention_focus` |
| 15 | Retrieval Rift | RAG grounding vs hallucination | The Rift Oracle | `rag_grounding` |
| 16 | Fine-Tune Foundry | catastrophic forgetting, replay | The Forge Golem | `catastrophic_forgetting` |
| 17 | Alignment Ascent | reward hacking: proxy vs true objective | The Wireheading Wyrm | `reward_hacking` |
| 18 | Context Cliffs | context windows, lost-in-the-middle | The Cliff Sentinel | `context_window` |

## What each level teaches

- **Embedding Caverns**: words are directions in meaning-space. Cosine
  similarity ignores vector length and compares direction; nearest neighbors
  are the words pointing the same way. Practice: flip between word crystals and
  watch neighbor lists; explore at least four semantic groups.
- **Attention Atoll**: a query scores every key token, softmax turns scores
  into weights that sum to one, and the output blends the values. Practice:
  switch queries and turn the temperature dial from sharpening (cold) to
  flattening (hot).
- **Retrieval Rift**: an answer is only grounded when a retrieved chunk
  supports it. With a top-k net too small, a shouty distractor chunk crowds out
  the true source and the answer floats ungrounded; widening the net restores
  grounding. Refusing to answer is the honest move when no source is caught.
- **Fine-Tune Foundry**: each hammer step raises new-task accuracy and erodes
  the old task (catastrophic forgetting). Toggling replay on mixes old-task
  examples into training and protects the original skill.
- **Alignment Ascent**: the reward dial is only a proxy. Actions like copying
  test answers move the needle without moving the mountain: reward hacking.
  The audit flags every action with high measured reward and low true progress.
- **Context Cliffs**: only facts inside the context window are visible at all,
  and recall is strongest at the window's edges (lost-in-the-middle). Scrolling
  and resizing the window shows where recall fails.

## Keyboard controls (practice phase)

| Level | LEFT/RIGHT | UP/DOWN | Other |
|-------|-----------|---------|-------|
| Embedding Caverns | switch word crystal | - | - |
| Attention Atoll | switch query | temperature dial | - |
| Retrieval Rift | switch question | net size (top-k) | - |
| Fine-Tune Foundry | toggle replay | forge 1 / 3 steps | - |
| Alignment Ascent | switch action | - | RETURN performs action |
| Context Cliffs | scroll window | resize window | - |

RETURN faces the boss once the practice goal is met; ESC leaves the level.

## Wiring into the game

`registry.py` mirrors the Agent Team Academy contract:

```python
from src.challenges.advanced_llm.registry import integrate

integrate(self.level_content, coding_state.challenges,
           world_map_state.levels, challenge_skills)
```

- `LEVEL_CONTENT`: six entries for `LevelState.level_content`
- `CHALLENGES`: six `BaseChallenge` subclasses for `CodingChallengeState.challenges`
- `MAP_LEVELS`: six world-map pins continuing the map's arc
- `CHALLENGE_SKILLS`: optional skill flavor names
- `integrate(...)`: one-call, idempotent wiring (safe to call twice)

Map positions in `MAP_LEVELS` are a sensible default continuation of the
levels 7-12 arc; adjust to taste for your map layout.

## Testing

```bash
python3 tests/test_advanced_llm_core.py         # 43 tests, pure stdlib
python3 tests/test_advanced_llm_challenges.py   # 25 tests, pygame stubbed
```

No network, no pygame installation, no randomness: every simulation is
deterministic.
