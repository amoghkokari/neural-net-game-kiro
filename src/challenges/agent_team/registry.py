"""
Registry for the Agent Team Academy expansion (levels 7-12).

Merge these into the game's existing wiring:

1. LevelState.level_content (src/states/level_state.py):
       from ..challenges.agent_team.registry import LEVEL_CONTENT
       self.level_content.update(LEVEL_CONTENT)

2. CodingChallengeState.challenges (src/states/coding_challenge_state.py):
       from ..challenges.agent_team.registry import CHALLENGES
       self.challenges.update(CHALLENGES)

3. WorldMapState.levels (src/states/world_map_state.py):
       append MAP_LEVELS, or use the integrate() helper below.

4. CodingChallengeState skill names (optional, in handle_event):
       from ..challenges.agent_team.registry import CHALLENGE_SKILLS
       challenge_skills.update(CHALLENGE_SKILLS)
"""

from .challenges import CHALLENGE_CLASSES

# LevelState.level_content entries: name -> {story, challenge, concept}
LEVEL_CONTENT = {
    "Token Tower": {
        "story": [
            "You climb the Token Tower, where every sentence is built one token at a time.",
            "Language models do not plan paragraphs; they repeatedly predict the next token.",
            "Each prediction is a probability distribution over the whole vocabulary.",
            "The Sampling Sphinx guards the dial of temperature, which shapes the dice.",
            "Tame the distribution and the Sphinx will yield its riddle!",
        ],
        "challenge": "token_temperature",
        "concept": "Understand next-token prediction and temperature",
    },
    "Prompt Peaks": {
        "story": [
            "The Prompt Peaks rise above the token lowlands.",
            "Here an agent's whole personality is written before it speaks: the system prompt.",
            "Role, task, constraints, style, examples: five dials on one panel.",
            "The wrong mix makes a confident, hallucinating assistant.",
            "The Prompt Paladin tests whether you can build one that stays honest!",
        ],
        "challenge": "prompt_engineering",
        "concept": "Engineer system prompts: role, task, constraints, style, examples",
    },
    "Tool-Use Terrain": {
        "story": [
            "Tool-Use Terrain is a workshop where agents reach beyond words into actions.",
            "Search, code, email, database, image, calendar: six tools hang on the wall.",
            "Every tool you grant is a new way to fail; every missing one is a failed mission.",
            "The Overkill Orc hands agents all six tools and watches the chaos.",
            "Show it the minimal toolkit for each mission!",
        ],
        "challenge": "tool_use_safety",
        "concept": "Function calling with least-privilege toolkits",
    },
    "Team Assembly Tower": {
        "story": [
            "Team Assembly Tower is where single agents become organizations.",
            "One orchestrator decomposes the work; specialists execute; critics inspect.",
            "Delegation must flow without loops; feedback must flow back.",
            "A critic loop is healthy. A delegation loop is a task that never finishes.",
            "The Topology Titan demands a team that can research, write and verify!",
        ],
        "challenge": "team_assembly",
        "concept": "Design orchestrator/specialist/critic agent topologies",
    },
    "Verification Valley": {
        "story": [
            "Verification Valley looks safe: every agent here checks its work twice.",
            "But the Echo Wraith whispers: what if the verifier shares the worker's blind spot?",
            "A reviewer that agrees with the worker is an echo, not a check.",
            "Retries only help when the check can actually disagree.",
            "Break the echo: make verification independent, and accuracy climbs!",
        ],
        "challenge": "verification_loops",
        "concept": "Verification loops: independence beats repetition",
    },
    "Cascade Caverns": {
        "story": [
            "Deep in Cascade Caverns, a recommendation agent makes a mistake.",
            "Downstream agents adopt it, quote it, and defend it in their own outputs.",
            "The source agent checks its work and corrects itself.",
            "Yet the organization keeps answering with the original error.",
            "The Entrenched Echo guards the question: can a corrected error still win the vote?",
        ],
        "challenge": "error_cascade",
        "concept": "Error persistence: corrected errors can still win the majority vote",
    },
}

# CodingChallengeState.challenges entries: key -> class
CHALLENGES = dict(CHALLENGE_CLASSES)

# CodingChallengeState challenge_skills entries (optional flavor)
CHALLENGE_SKILLS = {
    "token_temperature": "sampling_mastery",
    "prompt_engineering": "prompt_craft",
    "tool_use_safety": "least_privilege",
    "team_assembly": "topology_design",
    "verification_loops": "independent_verification",
    "error_cascade": "cascade_defense",
}

# WorldMapState.levels entries. Positions continue the map's arc into the
# upper-right "agent" region; adjust to taste after seeing your map layout.
MAP_LEVELS = [
    {"name": "Token Tower", "pos": (950, 280), "unlocked": False,
     "concept": "Next-Token Prediction & Temperature", "boss": "Sampling Sphinx",
     "type": "agent"},
    {"name": "Prompt Peaks", "pos": (900, 180), "unlocked": False,
     "concept": "System Prompt Engineering", "boss": "Prompt Paladin",
     "type": "agent"},
    {"name": "Tool-Use Terrain", "pos": (800, 100), "unlocked": False,
     "concept": "Function Calling & Least Privilege", "boss": "Overkill Orc",
     "type": "agent"},
    {"name": "Team Assembly Tower", "pos": (680, 60), "unlocked": False,
     "concept": "Multi-Agent Topologies", "boss": "Topology Titan",
     "type": "agent"},
    {"name": "Verification Valley", "pos": (550, 90), "unlocked": False,
     "concept": "Verification & Correlated Reviewers", "boss": "Echo Wraith",
     "type": "agent"},
    {"name": "Cascade Caverns", "pos": (420, 160), "unlocked": False,
     "concept": "Error Persistence After Self-Correction", "boss": "Entrenched Echo",
     "type": "agent"},
]


def integrate(level_content, coding_challenges, world_levels=None,
              challenge_skills=None):
    """One-call wiring. Each argument is the live dict/list from the game states.

    Usage inside the game's init code:
        from src.challenges.agent_team.registry import integrate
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
