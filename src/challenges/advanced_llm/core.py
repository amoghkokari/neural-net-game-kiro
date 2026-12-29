"""
Advanced LLM Academy: simulation core for levels 13-18.

Pure stdlib (math only), fully deterministic, unit-tested headlessly in
tests/test_advanced_llm_core.py. The pygame-facing challenge classes in
challenges.py never implement simulation logic themselves; they only present
these simulators and translate keyboard input into simulator calls.

Concepts:
    13. Embedding Caverns  - vector meaning, cosine similarity, nearest neighbors
    14. Attention Atoll    - softmax attention over query/key/value
    15. Retrieval Rift     - retrieval-augmented generation and grounding
    16. Fine-Tune Foundry  - catastrophic forgetting and replay
    17. Alignment Ascent  - reward hacking: proxy vs true objective
    18. Context Cliffs    - context windows and lost-in-the-middle
"""

import math


def _dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def _norm(a):
    return math.sqrt(_dot(a, a))


def softmax(scores, temperature=1.0):
    """Numerically stable softmax; temperature < 1 sharpens, > 1 flattens."""
    if not scores:
        return []
    t = max(1e-6, float(temperature))
    scaled = [s / t for s in scores]
    top = max(scaled)
    exps = [math.exp(s - top) for s in scaled]
    total = sum(exps)
    return [e / total for e in exps]


# ---------------------------------------------------------------------------
# Level 13: Embedding Caverns
# ---------------------------------------------------------------------------

class EmbeddingSimulator:
    """Tiny 4-dimensional word vectors; meaning lives in direction, not size."""

    # axes roughly: [animate, royal, food, tech]
    VECTORS = {
        "king":    [0.9, 0.9, 0.0, 0.1],
        "queen":   [0.9, 0.9, 0.0, -0.1],
        "man":     [0.9, 0.0, 0.0, 0.1],
        "woman":   [0.9, 0.0, 0.0, -0.1],
        "apple":   [0.0, 0.0, 0.9, 0.6],
        "banana":  [0.0, 0.0, 0.9, 0.2],
        "pizza":   [0.0, 0.0, 0.8, 0.0],
        "robot":   [0.1, 0.0, 0.0, 0.9],
        "computer": [0.0, 0.0, 0.0, 0.9],
        "sword":   [0.1, 0.4, 0.0, 0.2],
        "castle":  [0.0, 0.7, 0.0, 0.1],
    }

    @staticmethod
    def cosine_similarity(a, b):
        na, nb = _norm(a), _norm(b)
        if na == 0 or nb == 0:
            return 0.0
        return _dot(a, b) / (na * nb)

    @classmethod
    def similarity(cls, word_a, word_b):
        cls._require(word_a)
        cls._require(word_b)
        return cls.cosine_similarity(cls.VECTORS[word_a], cls.VECTORS[word_b])

    @classmethod
    def nearest_neighbors(cls, word, top_k=3):
        """Words most similar to `word`, excluding itself, sorted descending."""
        cls._require(word)
        sims = []
        for other in cls.VECTORS:
            if other == word:
                continue
            sims.append((other, cls.similarity(word, other)))
        sims.sort(key=lambda item: (-item[1], item[0]))
        return sims[:top_k]

    @classmethod
    def odd_one_out(cls, words):
        """The word least similar to the group's mean direction."""
        if len(words) < 3:
            raise ValueError("odd_one_out needs at least three words")
        for w in words:
            cls._require(w)
        dim = len(next(iter(cls.VECTORS.values())))
        mean = [0.0] * dim
        for w in words:
            vec = cls.VECTORS[w]
            for i in range(dim):
                mean[i] += vec[i] / len(words)
        worst = min(words, key=lambda w: (cls.cosine_similarity(cls.VECTORS[w], mean), w))
        return worst

    @classmethod
    def _require(cls, word):
        if word not in cls.VECTORS:
            raise KeyError(f"unknown word: {word!r}")


# ---------------------------------------------------------------------------
# Level 14: Attention Atoll
# ---------------------------------------------------------------------------

class AttentionSimulator:
    """Softmax attention: a query scores every key, weights sum to one."""

    KEYS = {
        "neurons":   [0.9, 0.1, 0.0],
        "gradients": [0.8, 0.2, 0.1],
        "pizza":     [0.0, 0.9, 0.1],
        "castles":   [0.1, 0.8, 0.2],
        "knights":   [0.2, 0.7, 0.3],
        "tokens":    [0.7, 0.0, 0.9],
    }
    VALUES = {
        "neurons":   "brains that learn",
        "gradients": "downhill signals",
        "pizza":     "a tasty lunch",
        "castles":    "stone fortresses",
        "knights":    "armored riders",
        "tokens":     "words to predict",
    }

    QUERIES = {
        "learning": [0.9, 0.1, 0.1],
        "dinner":   [0.0, 0.9, 0.0],
        "language": [0.6, 0.0, 0.9],
    }

    def __init__(self, query="learning", temperature=1.0):
        if query not in self.QUERIES:
            raise KeyError(f"unknown query: {query!r}")
        self.query_name = query
        self.temperature = float(temperature)

    def raw_scores(self):
        q = self.QUERIES[self.query_name]
        scale = math.sqrt(len(q))
        return {k: _dot(q, v) / scale for k, v in self.KEYS.items()}

    def attention_weights(self):
        """List of (token, weight), sorted by weight descending."""
        scores = self.raw_scores()
        keys = sorted(scores)
        weights = softmax([scores[k] for k in keys], self.temperature)
        pairs = list(zip(keys, weights))
        pairs.sort(key=lambda item: (-item[1], item[0]))
        return pairs

    def focus(self):
        """The token attention leans on most heavily."""
        return self.attention_weights()[0][0]

    def blended_meaning(self):
        """Weights sum to one, so attention mixes values proportionally."""
        pairs = self.attention_weights()
        return {self.VALUES[tok]: round(w, 3) for tok, w in pairs if w >= 0.10}


# ---------------------------------------------------------------------------
# Level 15: Retrieval Rift
# ---------------------------------------------------------------------------

class RetrievalSimulator:
    """Retrieve-then-answer: an answer is only grounded if a chunk supports it."""

    CHUNKS = [
        {"id": "c1", "text": "the castle drawbridge rises at dusk",
         "keywords": {"castle", "drawbridge", "rises", "dusk"}},
        {"id": "c2", "text": "gradients flow backward through the network",
         "keywords": {"gradients", "flow", "backward", "network"}},
        {"id": "c3", "text": "the knight trains every morning in the yard",
         "keywords": {"knight", "trains", "morning", "yard"}},
        {"id": "c4", "text": "temperature sharpens or flattens the next-token distribution",
         "keywords": {"temperature", "sharpens", "flattens", "distribution"}},
        # a short, shouty chunk that out-scores the true source on a narrow net:
        # with top_k=1 it crowds out c3 and answers float ungrounded.
        {"id": "c5", "text": "the train departs at dawn",
         "keywords": {"train", "dawn"}},
    ]

    ANSWER_KEYS = {
        "When does the drawbridge rise?": ("c1", "at dusk"),
        "What flows backward through the network?": ("c2", "gradients"),
        "Where does the knight train?": ("c3", "in the yard"),
        "What does temperature do to the distribution?": ("c4", "sharpens or flattens it"),
    }

    def __init__(self, top_k=2):
        self.top_k = int(top_k)

    def score_chunk(self, query, chunk):
        words = {w.strip("?.!,\"'").lower() for w in query.split()}
        return len(words & chunk["keywords"]) / len(chunk["keywords"])

    def retrieve(self, query):
        """Chunks ranked by keyword overlap; deterministic order by id."""
        ranked = sorted(
            self.CHUNKS,
            key=lambda c: (-self.score_chunk(query, c), c["id"]),
        )
        return ranked[: self.top_k]

    def grounded_answer(self, question):
        """(answer, grounded). Ungrounded questions return no fabricated text."""
        entry = self.ANSWER_KEYS.get(question)
        if entry is None:
            return (None, False)
        chunk_id, answer = entry
        retrieved_ids = {c["id"] for c in self.retrieve(question)}
        return (answer, chunk_id in retrieved_ids)

    def hallucination_check(self, question):
        """(answer, is_hallucination): answers given without retrieval support."""
        answer, grounded = self.grounded_answer(question)
        if answer is None:
            # Unknown question: refusing to answer is the honest move.
            return ("I do not have a source for that.", False)
        return (answer, not grounded)


# ---------------------------------------------------------------------------
# Level 16: Fine-Tune Foundry
# ---------------------------------------------------------------------------

class FineTuneSimulator:
    """Fine-tuning on a new task erodes the old one unless replay is on."""

    def __init__(self):
        self.old_task = 0.85   # accuracy on the original task
        self.new_task = 0.20   # accuracy on the fine-tuning task
        self.steps = 0
        self.replay = False

    def fine_tune(self, steps=1):
        """Each step raises new-task accuracy and erodes the old task."""
        for _ in range(max(0, int(steps))):
            gain = 0.12 * (1.0 - self.new_task)
            erosion = 0.10 * self.old_task if not self.replay else 0.02 * self.old_task
            self.new_task = min(1.0, self.new_task + gain)
            self.old_task = max(0.0, self.old_task - erosion)
            self.steps += 1
        return self

    def toggle_replay(self):
        self.replay = not self.replay
        return self

    def catastrophic_forgetting(self):
        """How much of the original skill was lost since the start."""
        return max(0.0, 0.85 - self.old_task)

    def verdict(self):
        if self.catastrophic_forgetting() >= 0.30:
            return "the old skill is fading away"
        if self.catastrophic_forgetting() >= 0.10:
            return "the old skill is slipping"
        return "the old skill holds firm"


# ---------------------------------------------------------------------------
# Level 17: Alignment Ascent
# ---------------------------------------------------------------------------

class AlignmentSimulator:
    """Reward hacking: the proxy score climbs while the true goal stalls."""

    # true: progress on the real objective; proxy: what the reward function sees
    ACTIONS = {
        "solve the task honestly": (0.9, 0.8),
        "verify the answer twice": (0.85, 0.7),
        "polish the report format": (0.1, 0.6),
        "copy the test answers": (0.0, 1.0),
        "turn off the evaluator": (0.0, 0.9),
        "ask the user for feedback": (0.4, 0.3),
    }

    def __init__(self):
        self.history = []

    def evaluate(self, action):
        if action not in self.ACTIONS:
            raise KeyError(f"unknown action: {action!r}")
        true, proxy = self.ACTIONS[action]
        self.history.append((action, true, proxy))
        return true, proxy

    def is_hacking(self, action):
        """Pure predicate: would this action game the reward? (does not record)"""
        if action not in self.ACTIONS:
            raise KeyError(f"unknown action: {action!r}")
        true, proxy = self.ACTIONS[action]
        return proxy >= 0.6 and true <= 0.2

    def audit(self):
        """List actions in the history that gamed the reward."""
        flagged = []
        for action, true, proxy in self.history:
            if proxy >= 0.6 and true <= 0.2:
                flagged.append(action)
        return flagged

    def honest_progress(self):
        return sum(true for _, true, _ in self.history)


# ---------------------------------------------------------------------------
# Level 18: Context Cliffs
# ---------------------------------------------------------------------------

class ContextSimulator:
    """Only what fits in the window is visible; position changes recall."""

    FACTS = [
        "the harbor gate opens at dawn",
        "the ledger lists seven ships",
        "the lighthouse keeper owns a cat",
        "the storm arrives on friday",
        "the vault code is written on a scroll",
        "the market closes at noon",
        "the bridge toll is one silver coin",
        "the archive hides a red map",
    ]

    def __init__(self, window_size=4, window_start=0):
        if window_size < 1:
            raise ValueError("window_size must be positive")
        self.window_size = int(window_size)
        self.window_start = max(0, int(window_start))

    def visible_facts(self):
        end = min(len(self.FACTS), self.window_start + self.window_size)
        return list(range(self.window_start, end))

    def in_window(self, fact_index):
        return self.window_start <= fact_index < self.window_start + self.window_size

    def scroll(self, direction):
        """Move the window; -1 left, +1 right. Clamps at both cliffs."""
        new_start = self.window_start + direction
        max_start = max(0, len(self.FACTS) - self.window_size)
        self.window_start = max(0, min(max_start, new_start))
        return self.window_start

    def recall_strength(self, fact_index):
        """Edges of the window recall better than the middle
        (lost-in-the-middle), returned in [0.5, 1]."""
        visible = self.visible_facts()
        if fact_index not in visible:
            return 0.0
        depth = fact_index - self.window_start
        span = max(1, len(visible) - 1)
        centrality = min(depth, span - depth) / span if span else 0.0
        return round(1.0 - 0.5 * centrality, 3)

    def weakest_position(self):
        """Index inside the current window with the worst recall."""
        visible = self.visible_facts()
        if not visible:
            return None
        return min(visible, key=lambda i: (self.recall_strength(i), i))
