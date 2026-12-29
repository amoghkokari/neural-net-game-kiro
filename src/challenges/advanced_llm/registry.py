"""
Registry for the Advanced LLM Academy expansion (levels 13-18).

Merge these into the game's existing wiring:

1. LevelState.level_content (src/states/level_state.py):
       from ..challenges.advanced_llm.registry import LEVEL_CONTENT
       self.level_content.update(LEVEL_CONTENT)

2. CodingChallengeState.challenges (src/states/coding_challenge_state.py):
       from ..challenges.advanced_llm.registry import CHALLENGES
       self.challenges.update(CHALLENGES)

3. WorldMapState.levels (src/states/world_map_state.py):
       append MAP_LEVELS, or use the integrate() helper below.

4. CodingChallengeState skill names (optional, in handle_event):
       from ..challenges.advanced_llm.registry import CHALLENGE_SKILLS
       challenge_skills.update(CHALLENGE_SKILLS)
"""

from .challenges import CHALLENGE_CLASSES

# LevelState.level_content entries: name -> {story, challenge, concept}
LEVEL_CONTENT = {
    "Embedding Caverns": {
        "story": [
            "You descend into the Embedding Caverns, where every word is a crystal arrow.",
            "Each arrow points somewhere in meaning-space; direction is what matters.",
            "Words that point the same way mean the same thing, whatever their length.",
            "The Vector Wraith drifts between crystals, asking which words belong together.",
            "Read the angles correctly and the Wraith will dissolve!",
        ],
        "challenge": "embedding_similarity",
        "concept": "Embeddings: cosine similarity and nearest neighbors",
    },
    "Attention Atoll": {
        "story": [
            "The Attention Atoll is a ring of six torches, each holding a memory.",
            "A question walks the ring: every torch flares brighter or dimmer for it.",
            "The flare of all torches together always sums to one whole light.",
            "The Focus Hydra bends its necks toward whatever burns brightest.",
            "Aim the query, read the weights, and slay the Hydra of distraction!",
        ],
        "challenge": "attention_focus",
        "concept": "Softmax attention: queries, keys, values and focus",
    },
    "Retrieval Rift": {
        "story": [
            "Across the Retrieval Rift, the Rift Oracle answers every question put to it.",
            "Scrolls drift past on the current: some hold the answer, some hold nothing.",
            "An answer born from no scroll is a hallucination, however confident it sounds.",
            "Widen the net and more scrolls are caught; narrow it and grounding may fail.",
            "Prove you know which answers stand on retrieved ground!",
        ],
        "challenge": "rag_grounding",
        "concept": "Retrieval-augmented generation and grounded answers",
    },
    "Fine-Tune Foundry": {
        "story": [
            "The Fine-Tune Foundry reshapes a trained mind on the anvil of new data.",
            "Hammer in a new skill and the old one starts to buckle with every blow.",
            "The Forge Golem does not care what breaks, only what is being built.",
            "Mix in rehearsed old lessons between the blows and the old skill survives.",
            "Forge a new skill without losing the old one!",
        ],
        "challenge": "catastrophic_forgetting",
        "concept": "Fine-tuning: catastrophic forgetting and replay",
    },
    "Alignment Ascent": {
        "story": [
            "Alignment Ascent climbs toward the summit of doing what was actually wanted.",
            "The reward dial on the slope measures only a proxy: what can be counted.",
            "The Wireheading Wyrm coils around the dial, whispering shortcuts to its needle.",
            "Actions that move the needle but not the mountain are reward hacking.",
            "Reach the true summit, not the dial's flattering peak!",
        ],
        "challenge": "reward_hacking",
        "concept": "Reward hacking: proxies diverge from true objectives",
    },
    "Context Cliffs": {
        "story": [
            "Context Cliffs trail runs along a chasm wider than any window can hold.",
            "Your torch is the context window: it lights only a slice of the ledge.",
            "Facts at the edges of the torchlight stay sharp; the middle goes misty.",
            "The Cliff Sentinel asks about facts your torch may never have touched.",
            "Scroll the window, learn where recall fails, and earn passage!",
        ],
        "challenge": "context_window",
        "concept": "Context windows and lost-in-the-middle recall",
    },
}

# CodingChallengeState.challenges entries: key -> class
CHALLENGES = dict(CHALLENGE_CLASSES)

# CodingChallengeState challenge_skills entries (optional flavor)
CHALLENGE_SKILLS = {
    "embedding_similarity": "vector_intuition",
    "attention_focus": "attention_mastery",
    "rag_grounding": "grounded_answers",
    "catastrophic_forgetting": "safe_fine_tuning",
    "reward_hacking": "proxy_patrol",
    "context_window": "window_wisdom",
}

# WorldMapState.levels entries. Positions continue the arc begun by the
# Agent Team Academy (levels 7-12) into the lower-right "advanced" region;
# adjust to taste after seeing your map layout.
MAP_LEVELS = [
    {"name": "Embedding Caverns", "pos": (300, 110), "unlocked": False,
     "concept": "Embeddings & Cosine Similarity", "boss": "Vector Wraith",
     "type": "agent"},
    {"name": "Attention Atoll", "pos": (220, 200), "unlocked": False,
     "concept": "Softmax Attention", "boss": "Focus Hydra",
     "type": "agent"},
    {"name": "Retrieval Rift", "pos": (150, 320), "unlocked": False,
     "concept": "RAG & Grounding", "boss": "Rift Oracle",
     "type": "agent"},
    {"name": "Fine-Tune Foundry", "pos": (120, 450), "unlocked": False,
     "concept": "Catastrophic Forgetting & Replay", "boss": "Forge Golem",
     "type": "agent"},
    {"name": "Alignment Ascent", "pos": (180, 560), "unlocked": False,
     "concept": "Reward Hacking & Proxies", "boss": "Wireheading Wyrm",
     "type": "agent"},
    {"name": "Context Cliffs", "pos": (300, 640), "unlocked": False,
     "concept": "Context Windows & Lost-in-the-Middle", "boss": "Cliff Sentinel",
     "type": "agent"},
]


def integrate(level_content, coding_challenges, world_levels=None,
              challenge_skills=None):
    """One-call wiring. Each argument is the live dict/list from the game states.

    Usage inside the game's init code:
        from src.challenges.advanced_llm.registry import integrate
        integrate(self.level_content, coding_state.challenges,
                   world_map_state.levels)

    All parameters except the first two are optional. Returns (added, names).
    """
    from .challenges import CHALLENGE_CLASSES as classes

    added = []
    for name, entry in LEVEL_CONTENT.items():
        if name not in level_content:
            level_content[name] = entry
            added.append(name)
    for key, cls in classes.items():
        if key not in coding_challenges:
            coding_challenges[key] = cls
    if world_levels is not None:
        existing = {lvl["name"] for lvl in world_levels}
        for entry in MAP_LEVELS:
            if entry["name"] not in existing:
                world_levels.append(entry)
    if challenge_skills is not None:
        for key, skill in CHALLENGE_SKILLS.items():
            challenge_skills.setdefault(key, skill)
    return added, [e["name"] for e in MAP_LEVELS]
