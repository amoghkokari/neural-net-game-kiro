"""
Agent Team Academy: challenges 7-12, teaching modern multi-agent LLM concepts.

Each challenge follows the same phase flow as NeuronChallenge:
    story -> theory -> practice -> boss -> victory

All simulation logic lives in core.py (pure stdlib, unit-tested headlessly).
The classes here only do pygame presentation and keyboard interaction.

Keyboard conventions (matching the rest of the game):
    K_SPACE      advance story/theory, toggle in practice, finish victory
    K_LEFT/RIGHT select parameter (practice) or scenario/mission
    K_UP/DOWN    adjust parameter / move selection
    K_RETURN     answer boss questions; in practice, face the boss when ready
    K_ESCAPE     exit to world map
"""

import pygame

try:
    from ..base_challenge import BaseChallenge  # src/challenges/agent_team/
except ImportError:
    from .base_challenge import BaseChallenge   # flat layout fallback
from .core import (
    TokenPredictor,
    PromptSimulator,
    ToolSimulator,
    TeamSimulator,
    VerificationSimulator,
    ErrorCascadeSimulator,
)


class AgentTeamChallenge(BaseChallenge):
    """Config-driven base for the Agent Team Academy levels.

    Subclasses provide:
        LEVEL_KEY       challenge key used by CodingChallengeState
        TITLE           level name (matches LevelState.level_content key)
        BOSS_NAME       boss character
        STORY           list of story lines
        THEORY          list of theory lines shown in the theory phase
        BOSS_QUESTIONS  list of {question, options, correct, explanation}
        BOSS_DAMAGE     damage per correct answer (default 35)

    Practice behavior comes from hooks:
        _setup_practice()          build self.sim and interaction state
        _practice_keys(event)       react to practice-phase keys
        _practice_lines()           list of (text, color) status lines
        _practice_ready()           True when the player may face the boss
    """

    LEVEL_KEY = None
    TITLE = None
    BOSS_NAME = None
    STORY = []
    THEORY = []
    BOSS_QUESTIONS = []
    BOSS_DAMAGE = 35

    def __init__(self, game):
        super().__init__(game)
        self.phase = "story"       # story -> theory -> practice -> boss -> victory
        self.story_index = 0
        self.boss_hp = 100
        self.boss_max_hp = 100
        self.player_understanding = 0
        self.sim = None
        self.message = ""
        self.current_question = 0
        self.selected_answer = 0
        self._setup_practice()

    # ------------------------------------------------------------------
    # Required BaseChallenge interface
    # ------------------------------------------------------------------

    def initialize(self):
        self.phase = "story"
        self.story_index = 0
        self.boss_hp = self.boss_max_hp
        self.current_question = 0
        self.selected_answer = 0
        self.player_understanding = 0
        self._setup_practice()

    def handle_event(self, event):
        if event.type != pygame.KEYDOWN:
            return None

        if self.phase == "story":
            if event.key == pygame.K_SPACE:
                if self.story_index < len(self.STORY) - 1:
                    self.story_index += 1
                else:
                    self.phase = "theory"

        elif self.phase == "theory":
            if event.key == pygame.K_SPACE:
                self.phase = "practice"

        elif self.phase == "practice":
            self._practice_keys(event)
            if event.key == pygame.K_RETURN and self._practice_ready():
                self.phase = "boss"

        elif self.phase == "boss":
            if event.key == pygame.K_UP:
                self.selected_answer = (self.selected_answer - 1) % 4
            elif event.key == pygame.K_DOWN:
                self.selected_answer = (self.selected_answer + 1) % 4
            elif event.key == pygame.K_RETURN:
                self._answer_boss_question()

        elif self.phase == "victory":
            if event.key == pygame.K_SPACE:
                return "completed"

        if event.key == pygame.K_ESCAPE:
            return "exit"
        return None

    def update(self, dt):
        pass

    def render(self, screen):
        screen.fill((12, 16, 28))
        w, h = self.game.width, self.game.height
        if self.phase == "story":
            self._render_story(screen)
        elif self.phase == "theory":
            self._render_theory(screen)
        elif self.phase == "practice":
            self._render_practice(screen)
        elif self.phase in ("boss", "victory"):
            self._render_boss(screen)
        footer = self.font.render("SPACE: continue  ESC: leave", True, (120, 130, 150))
        screen.blit(footer, footer.get_rect(bottomleft=(20, h - 12)))

    # ------------------------------------------------------------------
    # Boss mechanics (same rules as NeuronChallenge)
    # ------------------------------------------------------------------

    def _answer_boss_question(self):
        question = self.BOSS_QUESTIONS[self.current_question]
        if self.selected_answer == question["correct"]:
            self.boss_hp -= self.BOSS_DAMAGE
            self.message = "Correct! " + question["explanation"]
            if self.boss_hp <= 0:
                self.phase = "victory"
        else:
            self.message = "Not quite. " + question["explanation"]

        self.current_question += 1
        if self.current_question >= len(self.BOSS_QUESTIONS) and self.boss_hp > 0:
            self.current_question = 0
        self.selected_answer = 0

    # ------------------------------------------------------------------
    # Rendering helpers
    # ------------------------------------------------------------------

    def _render_story(self, screen):
        y = self.game.height // 4
        title = self.font.render(f"{self.TITLE}", True, (240, 200, 90))
        screen.blit(title, (40, y - 60))
        for line in self.STORY[: self.story_index + 1]:
            text = self.font.render(line, True, (230, 230, 230))
            screen.blit(text, (40, y))
            y += 34

    def _render_theory(self, screen):
        y = self.game.height // 5
        for line in self.THEORY:
            text = self.font.render(line, True, (180, 220, 255))
            screen.blit(text, (40, y))
            y += 34

    def _render_practice(self, screen):
        y = 60
        head = self.font.render(f"PRACTICE: {self.TITLE}", True, (240, 200, 90))
        screen.blit(head, (40, 20))
        for text, color in self._practice_lines():
            line = self.font.render(text, True, color)
            screen.blit(line, (40, y))
            y += 30
        if self.message:
            msg = self.font.render(self.message, True, (255, 220, 120))
            screen.blit(msg, (40, y + 10))
        ready = self._practice_ready()
        hint = "RETURN: face the boss!" if ready else "Keep experimenting..."
        status = self.font.render(hint, True, (120, 255, 120) if ready else (150, 150, 150))
        screen.blit(status, (40, self.game.height - 60))

    def _render_boss(self, screen):
        w, h = self.game.width, self.game.height
        if self.phase == "victory":
            win = self.font.render(
                f"{self.BOSS_NAME} defeated! Your team mastery grows.", True, (120, 255, 120)
            )
            screen.blit(win, win.get_rect(center=(w // 2, h // 2)))
            return

        # boss HP bar
        bar_w = int(0.6 * w)
        pygame.draw.rect(screen, (60, 20, 20), (w // 5, 40, bar_w, 24))
        frac = max(0.0, self.boss_hp / self.boss_max_hp)
        pygame.draw.rect(screen, (220, 60, 60), (w // 5, 40, int(bar_w * frac), 24))
        name = self.font.render(f"{self.BOSS_NAME}  HP: {max(0, self.boss_hp)}", True, (255, 200, 200))
        screen.blit(name, (w // 5, 68))

        q = self.BOSS_QUESTIONS[self.current_question]
        y = h // 4
        qtext = self.font.render(q["question"], True, (240, 240, 240))
        screen.blit(qtext, (40, y))
        y += 40
        for i, opt in enumerate(q["options"]):
            color = (255, 230, 120) if i == self.selected_answer else (200, 200, 200)
            prefix = "> " if i == self.selected_answer else "  "
            line = self.font.render(f"{prefix}{opt}", True, color)
            screen.blit(line, (60, y))
            y += 30
        if self.message:
            msg = self.font.render(self.message, True, (160, 220, 160))
            screen.blit(msg, (40, y + 20))

    # ------------------------------------------------------------------
    # Hooks (subclasses override)
    # ------------------------------------------------------------------

    def _setup_practice(self):
        pass

    def _practice_keys(self, event):
        pass

    def _practice_lines(self):
        return [("Override _practice_lines", (255, 255, 255))]

    def _practice_ready(self):
        return self.player_understanding >= 80


# ---------------------------------------------------------------------------
# Level 7: Token Tower
# ---------------------------------------------------------------------------

class TokenTowerChallenge(AgentTeamChallenge):
    """Next-token prediction and temperature: where language models begin."""

    LEVEL_KEY = "token_temperature"
    TITLE = "Token Tower"
    BOSS_NAME = "The Sampling Sphinx"

    STORY = [
        "You climb the Token Tower, where every sentence is built one token at a time.",
        "Language models do not plan paragraphs; they repeatedly predict the next token.",
        "Each prediction is a probability distribution over the whole vocabulary.",
        "The Sampling Sphinx guards the dial of temperature, which shapes the dice.",
        "Tame the distribution and the Sphinx will yield its riddle.",
    ]

    THEORY = [
        "A language model outputs P(next token | everything so far).",
        "Temperature < 1 sharpens the distribution toward the argmax (safe, repetitive).",
        "Temperature > 1 flattens it: rare tokens get their chance (creative, risky).",
        "Greedy decoding always picks the top token and can sound confident yet wrong.",
        "LEFT/RIGHT switches context, UP/DOWN turns the temperature dial.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "What does a language model actually predict at each step?",
            "options": ["A whole paragraph", "A probability distribution over next tokens",
                        "The user's intent", "A final answer"],
            "correct": 1,
            "explanation": "Generation is repeated next-token prediction from a distribution.",
        },
        {
            "question": "You lower the temperature toward 0. What happens?",
            "options": ["Outputs become random", "The argmax token dominates",
                        "The vocabulary shrinks", "Rare words appear more"],
            "correct": 1,
            "explanation": "Cold sampling sharpens the distribution: the top token wins almost always.",
        },
        {
            "question": "Why can greedy (always argmax) decoding still produce errors?",
            "options": ["It samples uniformly", "The most likely token is not always the true one",
                        "It ignores the prompt", "Temperature freezes it"],
            "correct": 1,
            "explanation": "Argmax follows probability mass, not truth: a wrong-but-common token wins.",
        },
    ]

    def _setup_practice(self):
        self.context_keys = list(TokenPredictor.CONTEXTS.keys())
        self.context_index = 0
        self.temperature = 1.0
        self.sim = TokenPredictor(self.context_keys[self.context_index])
        self.cold_seen = False
        self.hot_seen = False

    def _practice_keys(self, event):
        if event.key == pygame.K_LEFT:
            self.context_index = (self.context_index - 1) % len(self.context_keys)
            self.sim = TokenPredictor(self.context_keys[self.context_index])
        elif event.key == pygame.K_RIGHT:
            self.context_index = (self.context_index + 1) % len(self.context_keys)
            self.sim = TokenPredictor(self.context_keys[self.context_index])
        elif event.key == pygame.K_UP:
            self.temperature = min(2.0, round(self.temperature + 0.1, 2))
        elif event.key == pygame.K_DOWN:
            self.temperature = max(0.1, round(self.temperature - 0.1, 2))
        else:
            return
        self.player_understanding = min(100, self.player_understanding + 2)
        if self.temperature <= 0.3:
            self.cold_seen = True
        if self.temperature >= 1.5:
            self.hot_seen = True

    def _practice_lines(self):
        dist = self.sim.distribution(self.temperature)
        lines = [("Context: " + self.context_keys[self.context_index], (200, 220, 255))]
        for tok, p in dist:
            bar = "#" * int(p * 30)
            lines.append((f"  {tok:<18} {p:5.2f} {bar}", (230, 230, 230)))
        lines.append((f"Temperature dial: {self.temperature:.1f}", (255, 220, 120)))
        if self.cold_seen and self.hot_seen:
            lines.append(("You have felt both the frozen and the feverish dial.", (120, 255, 120)))
        return lines

    def _practice_ready(self):
        return self.cold_seen and self.hot_seen and self.player_understanding >= 40


# ---------------------------------------------------------------------------
# Level 8: Prompt Peaks
# ---------------------------------------------------------------------------

class PromptPeaksChallenge(AgentTeamChallenge):
    """System prompt engineering: role, task, constraints, style, examples."""

    LEVEL_KEY = "prompt_engineering"
    TITLE = "Prompt Peaks"
    BOSS_NAME = "The Prompt Paladin"

    STORY = [
        "The Prompt Peaks rise above the token lowlands.",
        "Here an agent's whole personality is written before it speaks: the system prompt.",
        "Role, task, constraints, style, examples: five dials on one panel.",
        "The wrong mix makes a confident, hallucinating assistant.",
        "The Prompt Paladin tests whether you can build one that stays honest.",
    ]

    THEORY = [
        "A system prompt sets the agent's role, task, constraints, style and examples.",
        "Role grounds the persona; task states the job; constraints forbid failure modes.",
        "More few-shot examples can help... or teach the model to invent policies.",
        "Only measured behavior counts: the simulator scores how the agent acts.",
        "UP/DOWN selects a component, SPACE toggles it, LEFT/RIGHT switches scenario.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "Which prompt component most directly stops an agent from inventing policies?",
            "options": ["Style", "Examples", "Constraints", "Role"],
            "correct": 2,
            "explanation": "Constraints explicitly forbid the failure mode ('never invent policies').",
        },
        {
            "question": "For the support agent, why did adding 'examples' LOWER the score?",
            "options": ["Examples are always harmful", "They invited pattern-matching beyond policy",
                        "Style was missing", "The task was unclear"],
            "correct": 1,
            "explanation": "Few-shot examples can teach the model to extrapolate and invent new 'policies'.",
        },
        {
            "question": "What is the difference between a prompt and a tool?",
            "options": ["None", "A prompt shapes behavior; a tool extends what it can do",
                        "Tools are faster", "Prompts are permanent"],
            "correct": 1,
            "explanation": "Prompts steer the model; tools give it new actions in the world.",
        },
    ]

    SCENARIOS = ("support_agent", "tutor_agent", "router_agent")

    def _setup_practice(self):
        self.scenario_index = 0
        self.component_index = 0
        self.sim = PromptSimulator(self.SCENARIOS[self.scenario_index])
        self.passed = set()

    def _practice_keys(self, event):
        if event.key == pygame.K_UP:
            self.component_index = (self.component_index - 1) % len(PromptSimulator.COMPONENTS)
        elif event.key == pygame.K_DOWN:
            self.component_index = (self.component_index + 1) % len(PromptSimulator.COMPONENTS)
        elif event.key == pygame.K_SPACE:
            comp = PromptSimulator.COMPONENTS[self.component_index]
            self.sim.toggle(comp)
            if self.sim.is_passing():
                self.passed.add(self.SCENARIOS[self.scenario_index])
        elif event.key == pygame.K_LEFT:
            self.scenario_index = (self.scenario_index - 1) % len(self.SCENARIOS)
            self.sim = PromptSimulator(self.SCENARIOS[self.scenario_index])
        elif event.key == pygame.K_RIGHT:
            self.scenario_index = (self.scenario_index + 1) % len(self.SCENARIOS)
            self.sim = PromptSimulator(self.SCENARIOS[self.scenario_index])
        else:
            return
        self.player_understanding = min(100, self.player_understanding + 3)

    def _practice_lines(self):
        lines = [("Target: " + self.sim.scenario["target"], (200, 220, 255))]
        for i, comp in enumerate(PromptSimulator.COMPONENTS):
            on = comp in self.sim.enabled
            cursor = "> " if i == self.component_index else "  "
            state = "ON " if on else "off"
            color = (120, 255, 120) if on else (150, 150, 150)
            lines.append((f"{cursor}{comp:<14} [{state}]", color))
        score = self.sim.score()
        color = (120, 255, 120) if self.sim.is_passing() else (255, 180, 120)
        lines.append((f"Behavior score: {score}/100 (need 70 + required components)", color))
        lines.append((f"Scenarios solved: {len(self.passed)}/3", (255, 220, 120)))
        return lines

    def _practice_ready(self):
        return len(self.passed) >= 2


# ---------------------------------------------------------------------------
# Level 9: Tool-Use Terrain
# ---------------------------------------------------------------------------

class ToolTerrainChallenge(AgentTeamChallenge):
    """Function calling: give the agent the minimal sufficient toolkit."""

    LEVEL_KEY = "tool_use_safety"
    TITLE = "Tool-Use Terrain"
    BOSS_NAME = "The Overkill Orc"

    STORY = [
        "Tool-Use Terrain is a workshop where agents reach beyond words into actions.",
        "Search, code, email, database, image, calendar: six tools hang on the wall.",
        "Every tool you grant is a new way to fail; every missing one is a failed mission.",
        "The Overkill Orc hands agents all six tools and watches the chaos.",
        "Show it the minimal toolkit for each mission.",
    ]

    THEORY = [
        "A tool is a function the model may call: search_web, run_python, send_email...",
        "Least privilege: grant exactly the tools the mission needs, nothing more.",
        "Each unnecessary tool adds confusion, misuse and blast radius.",
        "Each missing tool guarantees failure, however good the prompt is.",
        "LEFT/RIGHT switches mission, UP/DOWN selects a tool, SPACE toggles it.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "Your agent must email a launch announcement. Which toolkit is minimal and sufficient?",
            "options": ["All six tools", "generate_image + send_email", "send_email only",
                        "run_python + send_email"],
            "correct": 1,
            "explanation": "The banner needs an image and the announcement needs email: nothing else.",
        },
        {
            "question": "What is the main risk of granting every tool on every mission?",
            "options": ["Slower tokens", "Larger failure surface and misuse risk",
                        "Higher temperature", "Nothing"],
            "correct": 1,
            "explanation": "Least privilege: each extra capability is a new way to do damage.",
        },
        {
            "question": "An agent emails customers a 'fact' it never looked up. Root cause?",
            "options": ["Temperature too low", "No tool access to the fact, so it improvised",
                        "Wrong style", "Too many retries"],
            "correct": 1,
            "explanation": "Without a grounding tool, the model fills the gap from prior data: hallucination.",
        },
    ]

    def _setup_practice(self):
        self.mission_index = 0
        self.tool_index = 0
        self.mission_keys = list(ToolSimulator.MISSIONS.keys())
        self.sim = ToolSimulator(self.mission_keys[self.mission_index])
        self.solved = set()

    def _practice_keys(self, event):
        if event.key == pygame.K_LEFT:
            self.mission_index = (self.mission_index - 1) % len(self.mission_keys)
            self.sim = ToolSimulator(self.mission_keys[self.mission_index])
        elif event.key == pygame.K_RIGHT:
            self.mission_index = (self.mission_index + 1) % len(self.mission_keys)
            self.sim = ToolSimulator(self.mission_keys[self.mission_index])
        elif event.key == pygame.K_UP:
            self.tool_index = (self.tool_index - 1) % len(ToolSimulator.TOOLS)
        elif event.key == pygame.K_DOWN:
            self.tool_index = (self.tool_index + 1) % len(ToolSimulator.TOOLS)
        elif event.key == pygame.K_SPACE:
            tool = list(ToolSimulator.TOOLS)[self.tool_index]
            self.sim.toggle(tool)
            if self.sim.result()["status"] == "success":
                self.solved.add(self.mission_keys[self.mission_index])
        else:
            return
        self.player_understanding = min(100, self.player_understanding + 3)

    def _practice_lines(self):
        lines = [("Mission: " + self.sim.mission["brief"], (200, 220, 255))]
        for i, (tool, desc) in enumerate(ToolSimulator.TOOLS.items()):
            on = tool in self.sim.assigned
            cursor = "> " if i == self.tool_index else "  "
            state = "ON " if on else "off"
            color = (120, 255, 120) if on else (150, 150, 150)
            lines.append((f"{cursor}{tool:<16} [{state}] {desc}", color))
        result = self.sim.result()
        color = {"success": (120, 255, 120), "risky": (255, 220, 120),
                 "failed": (255, 150, 120)}[result["status"]]
        lines.append((f"Result: {result['status'].upper()} - {result['reason']}", color))
        lines.append((f"Missions solved cleanly: {len(self.solved)}/3", (255, 220, 120)))
        return lines

    def _practice_ready(self):
        return len(self.solved) >= 2


# ---------------------------------------------------------------------------
# Level 10: Team Assembly Tower
# ---------------------------------------------------------------------------

class TeamAssemblyChallenge(AgentTeamChallenge):
    """Multi-agent topology: orchestrator, specialists, critics, shared memory."""

    LEVEL_KEY = "team_assembly"
    TITLE = "Team Assembly Tower"
    BOSS_NAME = "The Topology Titan"

    STORY = [
        "Team Assembly Tower is where single agents become organizations.",
        "One orchestrator decomposes the work; specialists execute; critics inspect.",
        "Delegation must flow without loops; feedback must flow back.",
        "A critic loop is healthy. A delegation loop is a task that never finishes.",
        "The Topology Titan demands a team that can research, write and verify.",
    ]

    THEORY = [
        "Orchestrator pattern: one planner delegates subtasks and merges results.",
        "Specialists have capabilities; the team fails if a capability is uncovered.",
        "A critic reviews outputs and feeds back: this loop is healthy, not a cycle.",
        "Delegation cycles (A waits on B, B waits on A) deadlock the organization.",
        "UP/DOWN selects an edge, SPACE builds/removes it.",
    ]

    # Candidate edges the player can toggle. Agents are pre-placed.
    AGENTS = [
        ("orch", "orchestrator", []),
        ("researcher", "specialist", ["research"]),
        ("writer", "specialist", ["writing"]),
        ("critic", "critic", []),
    ]
    CANDIDATE_EDGES = [
        ("orch", "researcher"),
        ("orch", "writer"),
        ("writer", "critic"),
        ("critic", "orch"),
        ("researcher", "writer"),   # delegation: researcher reports to writer
        ("writer", "researcher"),   # ...and back: forms a delegation cycle
    ]
    REQUIRED_CAPS = ["research", "writing"]

    BOSS_QUESTIONS = [
        {
            "question": "What is the role of the orchestrator in a multi-agent system?",
            "options": ["It does all the work", "It decomposes tasks, delegates and merges results",
                        "It writes the code", "It trains the model"],
            "correct": 1,
            "explanation": "The orchestrator plans and coordinates; specialists execute.",
        },
        {
            "question": "Why is writer -> critic -> orchestrator NOT a dangerous cycle?",
            "options": ["It is dangerous", "The critic edge is feedback, not delegation",
                        "Cycles are always fine", "The critic has no capabilities"],
            "correct": 1,
            "explanation": "Feedback flows back for review; no one is stuck waiting for work.",
        },
        {
            "question": "A team has no critic. What is it most at risk of?",
            "options": ["Slower replies", "Its own errors shipping unchecked",
                        "Losing tools", "Lower temperature"],
            "correct": 1,
            "explanation": "Without an internal critic, nothing catches mistakes before they ship.",
        },
    ]

    def _setup_practice(self):
        self.edge_index = 0
        self.sim = TeamSimulator()
        for name, kind, caps in self.AGENTS:
            self.sim.add_agent(name, kind, caps)
        self.ever_valid = False

    def _practice_keys(self, event):
        if event.key == pygame.K_UP:
            self.edge_index = (self.edge_index - 1) % len(self.CANDIDATE_EDGES)
        elif event.key == pygame.K_DOWN:
            self.edge_index = (self.edge_index + 1) % len(self.CANDIDATE_EDGES)
        elif event.key == pygame.K_SPACE:
            src, dst = self.CANDIDATE_EDGES[self.edge_index]
            if (src, dst) in self.sim.edges:
                self.sim.edges.remove((src, dst))
            else:
                self.sim.connect(src, dst)
            result = self.sim.evaluate(self.REQUIRED_CAPS)
            if result["ok"]:
                self.ever_valid = True
        else:
            return
        self.player_understanding = min(100, self.player_understanding + 3)

    def _practice_lines(self):
        lines = [("Goal: one orchestrator, research + writing covered, feedback loop, no delegation cycle.",
                  (200, 220, 255))]
        for i, (src, dst) in enumerate(self.CANDIDATE_EDGES):
            on = (src, dst) in self.sim.edges
            cursor = "> " if i == self.edge_index else "  "
            state = "ON " if on else "off"
            color = (120, 255, 120) if on else (150, 150, 150)
            lines.append((f"{cursor}{src} -> {dst:<12} [{state}]", color))
        result = self.sim.evaluate(self.REQUIRED_CAPS)
        if result["ok"]:
            lines.append((f"Team score: {self.sim.score(self.REQUIRED_CAPS)}/100 - VALID", (120, 255, 120)))
        else:
            lines.append(("Problems:", (255, 150, 120)))
            for p in result["problems"]:
                lines.append(("  " + p, (255, 180, 140)))
        return lines

    def _practice_ready(self):
        return self.ever_valid


# ---------------------------------------------------------------------------
# Level 11: Verification Valley
# ---------------------------------------------------------------------------

class VerificationValleyChallenge(AgentTeamChallenge):
    """Verifier loops: independence determines whether review catches errors."""

    LEVEL_KEY = "verification_loops"
    TITLE = "Verification Valley"
    BOSS_NAME = "The Echo Wraith"

    STORY = [
        "Verification Valley looks safe: every agent here checks its work twice.",
        "But the Echo Wraith whispers: what if the verifier shares the worker's blind spot?",
        "A reviewer that agrees with the worker is an echo, not a check.",
        "Retries only help when the check can actually disagree.",
        "Break the echo: make verification independent, and accuracy climbs.",
    ]

    THEORY = [
        "A retry loop redraws the worker only if the reviewer flags a problem.",
        "The reviewer catches an error only when it disagrees with the worker: chance = 1 - agreement.",
        "Perfectly correlated reviewer (agreement 1.0): retries change nothing.",
        "Independent reviewer (agreement 0.5): each retry meaningfully improves accuracy.",
        "LEFT/RIGHT selects a dial, UP/DOWN adjusts it. Worker accuracy is fixed at 0.6.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "A verifier always agrees with the worker. What do retries achieve?",
            "options": ["Double accuracy", "Nothing: errors pass every check",
                        "Faster answers", "Lower cost"],
            "correct": 1,
            "explanation": "Agreement 1.0 means the check can never disagree, so errors are never caught.",
        },
        {
            "question": "Why does the SAME self-correcting agent sometimes fail in a team?",
            "options": ["Teams add randomness", "Reviewers can be correlated with the worker's error",
                        "Self-correction is impossible", "Tools are missing"],
            "correct": 1,
            "explanation": "Correlated verification lets a wrong answer pass every gate: the error persists.",
        },
        {
            "question": "Best design for catching a subtle reasoning error?",
            "options": ["Five retries with the same reviewer",
                        "One reviewer with an independent method/perspective",
                        "No reviewer, trust the worker", "Higher temperature"],
            "correct": 1,
            "explanation": "Independence, not repetition, is what makes verification work.",
        },
    ]

    def _setup_practice(self):
        self.worker_accuracy = 0.6
        self.reviewer_agreement = 1.0   # start correlated: the echo
        self.retries = 3
        self.dial = 0  # 0: reviewer agreement, 1: retries
        self.saw_correlated = False
        self.saw_independent = False
        self.sim = None
        self._refresh()

    def _refresh(self):
        self.sim = VerificationSimulator(self.worker_accuracy, self.reviewer_agreement, self.retries)
        acc = self.sim.final_accuracy()
        if self.reviewer_agreement >= 0.9:
            self.saw_correlated = True
        if self.reviewer_agreement <= 0.4 and acc >= 0.9:
            self.saw_independent = True

    def _practice_keys(self, event):
        if event.key == pygame.K_LEFT:
            self.dial = (self.dial - 1) % 2
        elif event.key == pygame.K_RIGHT:
            self.dial = (self.dial + 1) % 2
        elif event.key == pygame.K_UP:
            if self.dial == 0:
                self.reviewer_agreement = min(1.0, round(self.reviewer_agreement + 0.1, 2))
            else:
                self.retries = min(5, self.retries + 1)
        elif event.key == pygame.K_DOWN:
            if self.dial == 0:
                self.reviewer_agreement = max(0.0, round(self.reviewer_agreement - 0.1, 2))
            else:
                self.retries = max(0, self.retries - 1)
        else:
            return
        self._refresh()
        self.player_understanding = min(100, self.player_understanding + 3)

    def _practice_lines(self):
        acc = self.sim.final_accuracy()
        lines = [
            (f"Worker accuracy (fixed): {self.worker_accuracy:.1f}", (200, 220, 255)),
        ]
        cursor0 = "> " if self.dial == 0 else "  "
        cursor1 = "> " if self.dial == 1 else "  "
        lines.append((f"{cursor0}Reviewer agreement: {self.reviewer_agreement:.1f} "
                      f"(1.0 = echo, 0.0 = perfect check)", (255, 220, 120)))
        lines.append((f"{cursor1}Retries: {self.retries}", (255, 220, 120)))
        color = (120, 255, 120) if acc >= 0.9 else (255, 180, 120)
        lines.append((f"Final accuracy after verification loop: {acc:.3f}", color))
        if self.saw_correlated:
            lines.append(("You have seen the echo: retries with agreement 1.0 change nothing.",
                          (255, 160, 120)))
        if self.saw_independent:
            lines.append(("You have seen independence lift accuracy above 0.9.", (120, 255, 120)))
        return lines

    def _practice_ready(self):
        return self.saw_correlated and self.saw_independent


# ---------------------------------------------------------------------------
# Level 12: Cascade Caverns (the flagship)
# ---------------------------------------------------------------------------

class CascadeCavernsChallenge(AgentTeamChallenge):
    """Error persistence: an organization outliving its own correction."""

    LEVEL_KEY = "error_cascade"
    TITLE = "Cascade Caverns"
    BOSS_NAME = "The Entrenched Echo"

    STORY = [
        "Deep in Cascade Caverns, a recommendation agent makes a mistake.",
        "Downstream agents adopt it, quote it, and defend it in their own outputs.",
        "The source agent checks its work and corrects itself.",
        "Yet the organization keeps answering with the original error.",
        "The Entrenched Echo guards the question: can a corrected error still win the vote?",
    ]

    THEORY = [
        "Agents adopt claims from the source (weight: trust) and from peers (weight: coupling x trust).",
        "Publicly emitting a claim entrenches it: stickiness grows every round it is repeated.",
        "An agent abandons an error only when the correction signal beats its stickiness bar.",
        "The organization's answer is a majority vote of all agent outputs.",
        "Persistence: source corrected itself, and the vote is still wrong.",
        "LEFT/RIGHT selects a dial, UP/DOWN adjusts, SPACE runs one more round.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "The source agent self-corrects. What can still keep the org wrong?",
            "options": ["Nothing: correction fixes everything",
                        "Entrenched peers reinforcing each other can outvote the correction",
                        "Temperature", "The source's tools"],
            "correct": 1,
            "explanation": "Once downstream agents entrench and reinforce each other, majority stays wrong.",
        },
        {
            "question": "Why does emitting a claim in an output make it harder to abandon?",
            "options": ["Outputs cost tokens", "Public commitment raises the psychological/economic bar",
                        "It lowers trust", "It changes temperature"],
            "correct": 1,
            "explanation": "Having defended it publicly, agents face consistency pressure: stickiness grows.",
        },
        {
            "question": "Which intervention best stops a cascade BEFORE it starts?",
            "options": ["Wait for self-correction", "Early correction and independent verification",
                        "More peers", "Higher peer coupling"],
            "correct": 1,
            "explanation": "Correct early, before entrenchment; verify independently, so errors cannot pass.",
        },
        {
            "question": "The org answers wrong although its best agent is now right. This is...",
            "options": ["A temperature bug", "Error persistence through majority voting",
                        "A tool failure", "Impossible"],
            "correct": 1,
            "explanation": "The organization's answer is the vote, not its best member: errors can outlive correction.",
        },
    ]

    AGENTS = ["Ada", "Bo", "Cy", "Dee"]

    def _setup_practice(self):
        self.dial = 0
        self.trust = 0.7
        self.peer_coupling = 0.6
        self.stickiness = 0.5
        self.correction_round = 3
        self.rounds_run = 0
        self.history = []
        self.org_answer = None
        self.witnessed_persistence = False
        self.witnessed_recovery = False
        self.sim = self._sim()

    def _sim(self):
        return ErrorCascadeSimulator(
            self.AGENTS,
            trust={a: self.trust for a in self.AGENTS},
            stickiness={a: 0.0 if a == "Ada" else self.stickiness for a in self.AGENTS},
            correction_round=self.correction_round,
            peer_coupling=self.peer_coupling,
        )

    def _rerun(self):
        self.sim = self._sim()
        self.history, self.org_answer = self.sim.run(rounds=max(6, self.rounds_run))
        if self.sim.error_persists(rounds=max(6, self.rounds_run)):
            self.witnessed_persistence = True
        elif self.org_answer == "right":
            self.witnessed_recovery = True

    def _practice_keys(self, event):
        changed = True
        if event.key == pygame.K_LEFT:
            self.dial = (self.dial - 1) % 4
        elif event.key == pygame.K_RIGHT:
            self.dial = (self.dial + 1) % 4
        elif event.key == pygame.K_UP:
            if self.dial == 0:
                self.trust = min(1.0, round(self.trust + 0.1, 2))
            elif self.dial == 1:
                self.peer_coupling = min(1.0, round(self.peer_coupling + 0.1, 2))
            elif self.dial == 2:
                self.stickiness = min(1.0, round(self.stickiness + 0.1, 2))
            else:
                self.correction_round = min(5, self.correction_round + 1)
        elif event.key == pygame.K_DOWN:
            if self.dial == 0:
                self.trust = max(0.0, round(self.trust - 0.1, 2))
            elif self.dial == 1:
                self.peer_coupling = max(0.0, round(self.peer_coupling - 0.1, 2))
            elif self.dial == 2:
                self.stickiness = max(0.0, round(self.stickiness - 0.1, 2))
            else:
                self.correction_round = max(1, self.correction_round - 1)
        elif event.key == pygame.K_SPACE:
            self.rounds_run = min(10, self.rounds_run + 1)
            self._rerun()
            self.player_understanding = min(100, self.player_understanding + 5)
            return
        else:
            changed = False
        if changed:
            self._rerun()
            self.player_understanding = min(100, self.player_understanding + 2)

    def _practice_lines(self):
        dials = [
            ("Trust in evidence", self.trust),
            ("Peer coupling", self.peer_coupling),
            ("Stickiness", self.stickiness),
            ("Correction round", self.correction_round),
        ]
        lines = [("Dials (LEFT/RIGHT to select, UP/DOWN to adjust, SPACE to add a round):",
                  (200, 220, 255))]
        for i, (name, val) in enumerate(dials):
            cursor = "> " if i == self.dial else "  "
            lines.append((f"{cursor}{name:<20} {val}", (255, 220, 120)))
        if self.history:
            lines.append((f"Rounds run: {len(self.history)}", (200, 200, 200)))
            for h in self.history:
                outs = h["outputs"]
                row = "  ".join(f"{a}:{'W' if outs[a] == 'wrong' else ('R' if outs[a] == 'right' else '-')}"
                                for a in self.AGENTS)
                lines.append((f"  round {h['round']}: {row}", (200, 200, 220)))
            if self.org_answer == "wrong":
                lines.append(("ORG VOTE: WRONG (error persists after correction)", (255, 150, 120)))
            else:
                lines.append(("ORG VOTE: RIGHT (organization recovered)", (120, 255, 120)))
        if self.witnessed_persistence:
            lines.append(("Witnessed: corrected source, wrong org answer.", (255, 200, 120)))
        if self.witnessed_recovery:
            lines.append(("Witnessed: parameter fix that recovers the org answer.", (120, 255, 120)))
        return lines

    def _practice_ready(self):
        return self.witnessed_persistence and self.witnessed_recovery


# ---------------------------------------------------------------------------
# Registry
# ---------------------------------------------------------------------------

CHALLENGE_CLASSES = {
    "token_temperature": TokenTowerChallenge,
    "prompt_engineering": PromptPeaksChallenge,
    "tool_use_safety": ToolTerrainChallenge,
    "team_assembly": TeamAssemblyChallenge,
    "verification_loops": VerificationValleyChallenge,
    "error_cascade": CascadeCavernsChallenge,
}
