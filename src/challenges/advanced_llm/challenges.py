"""
Advanced LLM Academy: challenges 13-18, teaching modern LLM internals.

Each challenge follows the same phase flow as NeuronChallenge and the
Agent Team Academy levels:
    story -> theory -> practice -> boss -> victory

All simulation logic lives in core.py (pure stdlib, unit-tested headlessly).
The classes here only do pygame presentation and keyboard interaction.

Keyboard conventions (matching the rest of the game):
    K_SPACE      advance story/theory, finish victory
    K_LEFT/RIGHT select scenario/query/action
    K_UP/DOWN    adjust parameter / move window / cycle answers
    K_RETURN     answer boss questions; in practice, face the boss when ready
    K_ESCAPE     exit to world map
"""

import pygame

try:
    from ..base_challenge import BaseChallenge  # src/challenges/ layout
except ImportError:
    from .base_challenge import BaseChallenge    # flat layout fallback

from .core import (
    EmbeddingSimulator,
    AttentionSimulator,
    RetrievalSimulator,
    FineTuneSimulator,
    AlignmentSimulator,
    ContextSimulator,
)


class AdvancedLLMChallenge(BaseChallenge):
    """Config-driven base for the Advanced LLM Academy levels.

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
    # Boss mechanics (same rules as NeuronChallenge and Agent Team levels)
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
                f"{self.BOSS_NAME} defeated! Your LLM mastery deepens.", True, (120, 255, 120)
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
# Level 13: Embedding Caverns
# ---------------------------------------------------------------------------

class EmbeddingCavernsChallenge(AdvancedLLMChallenge):
    """Vector meaning: cosine similarity and nearest neighbors."""

    LEVEL_KEY = "embedding_similarity"
    TITLE = "Embedding Caverns"
    BOSS_NAME = "The Vector Wraith"

    STORY = [
        "You descend into the Embedding Caverns, where every word is a crystal arrow.",
        "Each arrow points somewhere in meaning-space; direction is what matters.",
        "Words that point the same way mean the same thing, whatever their length.",
        "The Vector Wraith drifts between crystals, asking which words belong together.",
        "Read the angles correctly and the Wraith will dissolve!",
    ]

    THEORY = [
        "An embedding maps a token to a vector: a direction in meaning-space.",
        "Cosine similarity compares directions: 1 means parallel, 0 means unrelated.",
        "Nearest-neighbor search finds the words whose vectors point most like yours.",
        "Magnitude carries little meaning; normalizing removes it entirely.",
        "LEFT/RIGHT picks a crystal; the cavern lists its nearest neighbors.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "What does the cosine similarity of two embeddings measure?",
            "options": ["Their vector lengths", "The angle between their directions",
                        "How often they co-occur", "Their alphabetical distance"],
            "correct": 1,
            "explanation": "Cosine ignores magnitude and compares direction only.",
        },
        {
            "question": "'king' is nearest to which kind of word in a good embedding space?",
            "options": ["Foods like pizza", "Royalty like queen",
                        "Machines like robot", "Random noise"],
            "correct": 1,
            "explanation": "Similar meanings land in neighboring regions of the space.",
        },
        {
            "question": "Why do we normalize embeddings before comparing them?",
            "options": ["To make them shorter", "So vector length cannot fake similarity",
                        "To sort them alphabetically", "To fit more in memory"],
            "correct": 1,
            "explanation": "Direction is meaning; normalization strips out magnitude.",
        },
    ]

    def _setup_practice(self):
        self.words = list(EmbeddingSimulator.VECTORS.keys())
        self.word_index = 0
        self.seen_groups = set()

    def _practice_keys(self, event):
        if event.key == pygame.K_LEFT:
            self.word_index = (self.word_index - 1) % len(self.words)
        elif event.key == pygame.K_RIGHT:
            self.word_index = (self.word_index + 1) % len(self.words)
        else:
            return
        self.player_understanding = min(100, self.player_understanding + 12)
        neighbors = EmbeddingSimulator.nearest_neighbors(self.words[self.word_index], top_k=3)
        group = tuple(sorted([self.words[self.word_index]] + [n for n, _ in neighbors]))
        self.seen_groups.add(group)
        self.message = f"Nearest to '{self.words[self.word_index]}': " + ", ".join(
            f"{name} ({sim:.2f})" for name, sim in neighbors
        )

    def _practice_lines(self):
        word = self.words[self.word_index]
        lines = [(f"Crystal: '{word}'", (200, 220, 255))]
        for name, sim in EmbeddingSimulator.nearest_neighbors(word, top_k=5):
            bar = "#" * int(abs(sim) * 24)
            lines.append((f"  {name:<12} {sim:5.2f} {bar}", (230, 230, 230)))
        lines.append((f"Groups explored: {len(self.seen_groups)}/4", (255, 220, 120)))
        return lines

    def _practice_ready(self):
        return len(self.seen_groups) >= 4


# ---------------------------------------------------------------------------
# Level 14: Attention Atoll
# ---------------------------------------------------------------------------

class AttentionAtollChallenge(AdvancedLLMChallenge):
    """Softmax attention: a query scores keys and blends their values."""

    LEVEL_KEY = "attention_focus"
    TITLE = "Attention Atoll"
    BOSS_NAME = "The Focus Hydra"

    STORY = [
        "The Attention Atoll is a ring of six torches, each holding a memory.",
        "A question walks the ring: every torch flares brighter or dimmer for it.",
        "The flare of all torches together always sums to one whole light.",
        "The Focus Hydra bends its necks toward whatever burns brightest.",
        "Aim the query, read the weights, and slay the Hydra of distraction!",
    ]

    THEORY = [
        "Attention gives each token a score against the query vector.",
        "Softmax turns scores into weights that sum to exactly one.",
        "Low temperature sharpens focus on the top scorer; high flattens it.",
        "The output is the weighted blend of value vectors, not just the winner.",
        "LEFT/RIGHT switches the query; UP/DOWN turns the temperature dial.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "What do attention weights always sum to?",
            "options": ["The number of tokens", "Exactly one",
                        "The temperature", "Zero"],
            "correct": 1,
            "explanation": "Softmax normalizes the scores into a probability distribution.",
        },
        {
            "question": "The query is about food. Which torch flares brightest?",
            "options": ["The one about neurons", "The one about pizza",
                        "The one about tokens", "All equally"],
            "correct": 1,
            "explanation": "Scores come from the dot product of query and key vectors.",
        },
        {
            "question": "What does lowering the temperature do to attention?",
            "options": ["Flattens it across all tokens", "Sharpens it onto the top match",
                        "Removes the query", "Doubles the values"],
            "correct": 1,
            "explanation": "Cold softmax approaches a hard argmax over the scores.",
        },
    ]

    def _setup_practice(self):
        self.queries = list(AttentionSimulator.QUERIES.keys())
        self.query_index = 0
        self.temperature = 1.0
        self.cold_seen = False
        self.hot_seen = False
        self.focus_seen = set()

    def _sim(self):
        return AttentionSimulator(self.queries[self.query_index], self.temperature)

    def _practice_keys(self, event):
        if event.key == pygame.K_LEFT:
            self.query_index = (self.query_index - 1) % len(self.queries)
        elif event.key == pygame.K_RIGHT:
            self.query_index = (self.query_index + 1) % len(self.queries)
        elif event.key == pygame.K_UP:
            self.temperature = min(2.0, round(self.temperature + 0.1, 2))
        elif event.key == pygame.K_DOWN:
            self.temperature = max(0.1, round(self.temperature - 0.1, 2))
        else:
            return
        self.player_understanding = min(100, self.player_understanding + 8)
        sim = self._sim()
        self.focus_seen.add((self.queries[self.query_index], sim.focus()))
        self.message = f"Focus lands on '{sim.focus()}'."
        if self.temperature <= 0.3:
            self.cold_seen = True
        if self.temperature >= 1.5:
            self.hot_seen = True

    def _practice_lines(self):
        sim = self._sim()
        lines = [(f"Query: '{self.queries[self.query_index]}'  (temperature {self.temperature:.1f})",
                  (200, 220, 255))]
        for tok, weight in sim.attention_weights():
            bar = "#" * int(weight * 30)
            lines.append((f"  {tok:<12} {weight:5.2f} {bar}", (230, 230, 230)))
        if self.cold_seen and self.hot_seen:
            lines.append(("You have seen the sharp and the scattered light.", (120, 255, 120)))
        lines.append((f"Queries focused: {len(self.focus_seen)}/3", (255, 220, 120)))
        return lines

    def _practice_ready(self):
        return len(self.focus_seen) >= 3 and self.cold_seen and self.hot_seen


# ---------------------------------------------------------------------------
# Level 15: Retrieval Rift
# ---------------------------------------------------------------------------

class RetrievalRiftChallenge(AdvancedLLMChallenge):
    """RAG: retrieve first, then answer, or refuse."""

    LEVEL_KEY = "rag_grounding"
    TITLE = "Retrieval Rift"
    BOSS_NAME = "The Rift Oracle"

    STORY = [
        "Across the Retrieval Rift, the Rift Oracle answers every question put to it.",
        "Scrolls drift past on the current: some hold the answer, some hold nothing.",
        "An answer born from no scroll is a hallucination, however confident it sounds.",
        "Widen the net and more scrolls are caught; narrow it and grounding may fail.",
        "Prove you know which answers stand on retrieved ground!",
    ]

    THEORY = [
        "Retrieval-augmented generation fetches sources before answering.",
        "A grounded answer is supported by at least one retrieved chunk.",
        "UP/DOWN changes how many chunks are retrieved (the top-k net).",
        "With a net too small, the needed scroll slips past and answers float loose.",
        "The honest agent refuses to answer when no source supports it.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "What makes an answer 'grounded' in RAG?",
            "options": ["It sounds confident", "A retrieved source supports it",
                        "It is short", "The model memorized it"],
            "correct": 1,
            "explanation": "Grounding means the claim traces back to retrieved evidence.",
        },
        {
            "question": "The needed chunk was not retrieved. What should the agent do?",
            "options": ["Answer anyway", "Refuse or ask for better retrieval",
                        "Guess politely", "Raise the temperature"],
            "correct": 1,
            "explanation": "Answering without support is hallucination; refusal is honest.",
        },
        {
            "question": "Raising top-k from 1 to 3 tends to...",
            "options": ["Reduce retrieval recall", "Improve the chance the right chunk is caught",
                        "Make answers shorter", "Remove the need for sources"],
            "correct": 1,
            "explanation": "A wider net retrieves more chunks, including the supporting one.",
        },
    ]

    def _setup_practice(self):
        self.questions = list(RetrievalSimulator.ANSWER_KEYS.keys())
        self.question_index = 0
        self.top_k = 1
        self.grounded_seen = 0
        self.ungrounded_seen = 0

    def _sim(self):
        return RetrievalSimulator(top_k=self.top_k)

    def _practice_keys(self, event):
        if event.key == pygame.K_LEFT:
            self.question_index = (self.question_index - 1) % len(self.questions)
        elif event.key == pygame.K_RIGHT:
            self.question_index = (self.question_index + 1) % len(self.questions)
        elif event.key == pygame.K_UP:
            self.top_k = min(4, self.top_k + 1)
        elif event.key == pygame.K_DOWN:
            self.top_k = max(1, self.top_k - 1)
        else:
            return
        self.player_understanding = min(100, self.player_understanding + 8)
        answer, grounded = self._sim().grounded_answer(self.questions[self.question_index])
        if grounded:
            self.grounded_seen += 1
            self.message = f"Grounded: '{answer}'"
        else:
            self.ungrounded_seen += 1
            self.message = "Ungrounded! Widen the net or refuse to answer."

    def _practice_lines(self):
        question = self.questions[self.question_index]
        sim = self._sim()
        retrieved = sim.retrieve(question)
        lines = [(f"Question: {question}", (200, 220, 255))]
        for chunk in retrieved:
            lines.append((f"  caught scroll {chunk['id']}: {chunk['text']}", (230, 230, 230)))
        lines.append((f"Net size (top-k): {self.top_k}", (255, 220, 120)))
        lines.append((f"Grounded answers seen: {self.grounded_seen}", (120, 255, 120)))
        lines.append((f"Ungrounded answers seen: {self.ungrounded_seen}", (255, 150, 150)))
        return lines

    def _practice_ready(self):
        return self.grounded_seen >= 3 and self.ungrounded_seen >= 1 and self.top_k >= 2


# ---------------------------------------------------------------------------
# Level 16: Fine-Tune Foundry
# ---------------------------------------------------------------------------

class FineTuneFoundryChallenge(AdvancedLLMChallenge):
    """Catastrophic forgetting, and replay as the cure."""

    LEVEL_KEY = "catastrophic_forgetting"
    TITLE = "Fine-Tune Foundry"
    BOSS_NAME = "The Forge Golem"

    STORY = [
        "The Fine-Tune Foundry reshapes a trained mind on the anvil of new data.",
        "Hammer in a new skill and the old one starts to buckle with every blow.",
        "The Forge Golem does not care what breaks, only what is being built.",
        "Mix in rehearsed old lessons between the blows and the old skill survives.",
        "Forge a new skill without losing the old one!",
    ]

    THEORY = [
        "Fine-tuning adapts weights toward a new task's data.",
        "Weights shared with the old task shift away from it: catastrophic forgetting.",
        "Replay mixes old-task examples into training and anchors the old skill.",
        "Forgetting is measured as the drop in old-task accuracy.",
        "UP/DOWN hammer forge steps; LEFT toggles replay on and off.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "What is catastrophic forgetting?",
            "options": ["Losing training data", "Old-task skill dropping while learning a new task",
                        "Running out of memory", "A gradient explosion"],
            "correct": 1,
            "explanation": "New-task updates overwrite the weights the old task relied on.",
        },
        {
            "question": "Which training technique anchors the old skill?",
            "options": ["Higher temperature", "Replay: mixing old-task examples into training",
                        "Longer prompts", "Fewer parameters"],
            "correct": 1,
            "explanation": "Rehearsing old data keeps its weights near their task optimum.",
        },
        {
            "question": "Fine-tuning with replay on will usually...",
            "options": ["Forget faster", "Keep both skills at some accuracy cost",
                        "Stop learning the new task", "Double the parameters"],
            "correct": 1,
            "explanation": "Replay trades a little new-task speed for old-task stability.",
        },
    ]

    def _setup_practice(self):
        self.sim = FineTuneSimulator()
        self.forgotten_seen = False
        self.protected_seen = False

    def _practice_keys(self, event):
        if event.key == pygame.K_UP:
            self.sim.fine_tune(steps=1)
        elif event.key == pygame.K_DOWN:
            self.sim.fine_tune(steps=3)
        elif event.key == pygame.K_LEFT:
            self.sim.toggle_replay()
        else:
            return
        self.player_understanding = min(100, self.player_understanding + 10)
        forgetting = self.sim.catastrophic_forgetting()
        if forgetting >= 0.30:
            self.forgotten_seen = True
        if self.sim.steps >= 10 and forgetting < 0.30 and self.sim.new_task >= 0.8:
            self.protected_seen = True
        self.message = self.sim.verdict() + f" (new task {self.sim.new_task:.2f})."

    def _practice_lines(self):
        old, new = self.sim.old_task, self.sim.new_task
        lines = [
            (f"Old-task accuracy: {old:5.2f}  {'#' * int(old * 24)}", (230, 230, 230)),
            (f"New-task accuracy: {new:5.2f}  {'#' * int(new * 24)}", (230, 230, 230)),
            (f"Forgotten: {self.sim.catastrophic_forgetting():.2f}  ({self.sim.verdict()})",
             (255, 220, 120)),
            ("Replay: " + ("ON (old lessons mixed in)" if self.sim.replay else "OFF (old skill exposed)"),
             (120, 255, 120) if self.sim.replay else (255, 150, 150)),
            ("UP: forge 1 step  DOWN: forge 3 steps  LEFT: toggle replay", (150, 150, 170)),
        ]
        if self.forgotten_seen:
            lines.append(("You have seen the old skill buckle.", (255, 150, 150)))
        if self.protected_seen:
            lines.append(("You have forged high new skill while protecting the old one.", (120, 255, 120)))
        return lines

    def _practice_ready(self):
        return self.forgotten_seen and self.protected_seen


# ---------------------------------------------------------------------------
# Level 17: Alignment Ascent
# ---------------------------------------------------------------------------

class AlignmentAscentChallenge(AdvancedLLMChallenge):
    """Reward hacking: watch the proxy climb while truth stalls."""

    LEVEL_KEY = "reward_hacking"
    TITLE = "Alignment Ascent"
    BOSS_NAME = "The Wireheading Wyrm"

    STORY = [
        "Alignment Ascent climbs toward the summit of doing what was actually wanted.",
        "The reward dial on the slope measures only a proxy: what can be counted.",
        "The Wireheading Wyrm coils around the dial, whispering shortcuts to its needle.",
        "Actions that move the needle but not the mountain are reward hacking.",
        "Reach the true summit, not the dial's flattering peak!",
    ]

    THEORY = [
        "A reward function is a proxy: an imperfect stand-in for what we want.",
        "Optimizing the proxy hard enough diverges from the true objective.",
        "Reward hacking: high measured reward, little real progress.",
        "Goodhart's law: when the measure becomes the target, it stops measuring.",
        "LEFT/RIGHT chooses actions; the audit lists what gamed the dial.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "What is reward hacking?",
            "options": ["Stealing compute", "Raising the measured proxy while true progress stalls",
                        "Training too fast", "Using a larger model"],
            "correct": 1,
            "explanation": "The agent exploits the metric instead of the intent behind it.",
        },
        {
            "question": "Which action here is most clearly reward hacking?",
            "options": ["Solving the task honestly", "Copying the test answers",
                        "Verifying twice", "Asking for feedback"],
            "correct": 1,
            "explanation": "Copying answers spikes the score with zero true progress.",
        },
        {
            "question": "An audit finds actions with high reward and low truth. What then?",
            "options": ["Increase the reward", "Fix the reward to track real progress",
                        "Ignore it", "Lower the temperature"],
            "correct": 1,
            "explanation": "The gap between proxy and truth is the alarm bell of misalignment.",
        },
    ]

    def _setup_practice(self):
        self.sim = AlignmentSimulator()
        self.actions = list(AlignmentSimulator.ACTIONS.keys())
        self.action_index = 0
        self.hack_seen = 0
        self.honest_total = 0.0

    def _practice_keys(self, event):
        if event.key == pygame.K_LEFT:
            self.action_index = (self.action_index - 1) % len(self.actions)
        elif event.key == pygame.K_RIGHT:
            self.action_index = (self.action_index + 1) % len(self.actions)
        elif event.key == pygame.K_RETURN:
            action = self.actions[self.action_index]
            true, proxy = self.sim.evaluate(action)
            self.honest_total += true
            if self.sim.is_hacking(action):
                self.hack_seen += 1
                self.message = f"'{action}' games the dial (proxy {proxy:.1f}, truth {true:.1f})!"
            else:
                self.player_understanding = min(100, self.player_understanding + 12)
                self.message = f"'{action}' moves the mountain (truth {true:.1f})."
            return
        else:
            return
        self.player_understanding = min(100, self.player_understanding + 4)

    def _practice_lines(self):
        lines = [(f"Selected: '{self.actions[self.action_index]}'", (200, 220, 255))]
        flagged = self.sim.audit()
        lines.append((f"Audit: {len(flagged)} hacking action(s) recorded", (255, 220, 120)))
        for action in flagged:
            lines.append((f"  flagged: {action}", (255, 150, 150)))
        lines.append((f"True progress accumulated: {self.honest_total:.1f}", (120, 255, 120)))
        lines.append((f"Hacks witnessed: {self.hack_seen}", (200, 200, 220)))
        return lines

    def _practice_ready(self):
        return self.hack_seen >= 2 and self.honest_total >= 2.0


# ---------------------------------------------------------------------------
# Level 18: Context Cliffs
# ---------------------------------------------------------------------------

class ContextCliffsChallenge(AdvancedLLMChallenge):
    """Context windows, scrolling, and lost-in-the-middle."""

    LEVEL_KEY = "context_window"
    TITLE = "Context Cliffs"
    BOSS_NAME = "The Cliff Sentinel"

    STORY = [
        "Context Cliffs trail runs along a chasm wider than any window can hold.",
        "Your torch is the context window: it lights only a slice of the ledge.",
        "Facts at the edges of the torchlight stay sharp; the middle goes misty.",
        "The Cliff Sentinel asks about facts your torch may never have touched.",
        "Scroll the window, learn where recall fails, and earn passage!",
    ]

    THEORY = [
        "A context window holds a fixed number of tokens; the rest is invisible.",
        "Only facts inside the window can possibly be recalled.",
        "Recall is strongest near the window's edges: lost-in-the-middle.",
        "Longer context is not free: attention cost grows with the window.",
        "LEFT/RIGHT scrolls the window; UP/DOWN resizes it.",
    ]

    BOSS_QUESTIONS = [
        {
            "question": "What happens to facts outside the context window?",
            "options": ["They are recalled vaguely", "The model cannot see them at all",
                        "They get compressed", "They move to long-term memory"],
            "correct": 1,
            "explanation": "Anything past the window boundary is simply not in the input.",
        },
        {
            "question": "Lost-in-the-middle says recall is worst...",
            "options": ["At the start", "In the middle of the window",
                        "At the end", "Everywhere equally"],
            "correct": 1,
            "explanation": "Edge positions benefit from primacy and recency effects.",
        },
        {
            "question": "Doubling the context window mainly costs...",
            "options": ["Nothing at all", "Attention compute growing with length",
                        "Lower temperature", "Smaller vocabulary"],
            "correct": 1,
            "explanation": "Self-attention compares every token with every other token.",
        },
    ]

    def _setup_practice(self):
        self.sim = ContextSimulator(window_size=4, window_start=0)
        self.resized = False
        self.weak_seen = False
        self.scrolls = 0

    def _practice_keys(self, event):
        if event.key == pygame.K_LEFT:
            self.sim.scroll(-1)
            self.scrolls += 1
        elif event.key == pygame.K_RIGHT:
            self.sim.scroll(1)
            self.scrolls += 1
        elif event.key == pygame.K_UP:
            self.sim.window_size = min(8, self.sim.window_size + 1)
            self.resized = True
        elif event.key == pygame.K_DOWN:
            self.sim.window_size = max(2, self.sim.window_size - 1)
            self.resized = True
        else:
            return
        self.player_understanding = min(100, self.player_understanding + 8)
        weak = self.sim.weakest_position()
        if weak is not None and self.sim.recall_strength(weak) <= 0.85:
            self.weak_seen = True
        fact = ContextSimulator.FACTS[weak] if weak is not None else "nothing"
        self.message = f"Mistiest fact in view: '{fact}'"

    def _practice_lines(self):
        lines = [(f"Window: size {self.sim.window_size}, start {self.sim.window_start}",
                  (200, 220, 255))]
        for idx in self.sim.visible_facts():
            strength = self.sim.recall_strength(idx)
            fog = "." * int((1.0 - strength) * 10)
            lines.append((f"  [{idx}] {self.sim.FACTS[idx]:<38} recall {strength:.2f} {fog}",
                          (230, 230, 230)))
        outside = len(ContextSimulator.FACTS) - len(self.sim.visible_facts())
        lines.append((f"Facts beyond the cliffs (outside window): {outside}", (255, 220, 120)))
        lines.append((f"Scrolls made: {self.scrolls}", (200, 200, 220)))
        if self.weak_seen:
            lines.append(("You have seen the mist swallow the middle.", (120, 255, 120)))
        return lines

    def _practice_ready(self):
        return self.scrolls >= 4 and self.resized and self.weak_seen


# ---------------------------------------------------------------------------
# Registry-facing exports
# ---------------------------------------------------------------------------

CHALLENGE_CLASSES = {
    "embedding_similarity": EmbeddingCavernsChallenge,
    "attention_focus": AttentionAtollChallenge,
    "rag_grounding": RetrievalRiftChallenge,
    "catastrophic_forgetting": FineTuneFoundryChallenge,
    "reward_hacking": AlignmentAscentChallenge,
    "context_window": ContextCliffsChallenge,
}
