"""
Advanced LLM Academy: challenges 13-18 for neural-net-game-kiro.

Teaches modern LLM internals through the game's challenge flow:
    13. Embedding Caverns  - cosine similarity and nearest neighbors
    14. Attention Atoll    - softmax attention over query/key/value
    15. Retrieval Rift     - RAG grounding vs hallucination
    16. Fine-Tune Foundry  - catastrophic forgetting and replay
    17. Alignment Ascent  - reward hacking: proxy vs true objective
    18. Context Cliffs    - context windows and lost-in-the-middle

core.py is pure stdlib and unit-tested headlessly (tests/test_advanced_llm_core.py).
challenges.py holds the pygame-facing classes. registry.py wires them into the game.
"""

from .core import (
    EmbeddingSimulator,
    AttentionSimulator,
    RetrievalSimulator,
    FineTuneSimulator,
    AlignmentSimulator,
    ContextSimulator,
)

__all__ = [
    "EmbeddingSimulator",
    "AttentionSimulator",
    "RetrievalSimulator",
    "FineTuneSimulator",
    "AlignmentSimulator",
    "ContextSimulator",
]
