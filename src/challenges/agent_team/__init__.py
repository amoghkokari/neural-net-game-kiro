"""
Agent Team Academy: challenges 7-12 for neural-net-game-kiro.

Teaches modern multi-agent LLM concepts through the game's challenge flow:
    7. Token Tower          - next-token prediction and temperature
    8. Prompt Peaks         - system prompt engineering
    9. Tool-Use Terrain     - function calling and least privilege
    10. Team Assembly Tower - orchestrator/specialist/critic topologies
    11. Verification Valley - retry loops and correlated reviewers
    12. Cascade Caverns     - error persistence after self-correction

core.py is pure stdlib and unit-tested headlessly (tests/test_agent_team_core.py).
challenges.py holds the pygame-facing classes. registry.py wires them into the game.
"""

from .core import (
    TokenPredictor,
    PromptSimulator,
    ToolSimulator,
    TeamSimulator,
    VerificationSimulator,
    ErrorCascadeSimulator,
)

__all__ = [
    "TokenPredictor",
    "PromptSimulator",
    "ToolSimulator",
    "TeamSimulator",
    "VerificationSimulator",
    "ErrorCascadeSimulator",
]
