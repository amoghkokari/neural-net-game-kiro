"""Headless smoke tests for the pygame-facing Agent Team challenges.

Stubs pygame and BaseChallenge, then plays every level through every phase
(story -> theory -> practice -> boss -> victory) with synthetic key events.

Run:  python3 tests/test_agent_team_challenges.py
"""

import os
import sys
import types
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))


# ---------------------------------------------------------------------------
# pygame stub
# ---------------------------------------------------------------------------

class FakeRect:
    def __init__(self, *a, **k):
        self.center = (0, 0)
        self.bottomleft = (0, 0)

    def get_rect(self, **k):
        for key, val in k.items():
            setattr(self, key, val)
        return self


class FakeSurface:
    def __init__(self, text=""):
        self.text = text
        self.rect = FakeRect()

    def get_rect(self, **k):
        for key, val in k.items():
            setattr(self.rect, key, val)
        return self.rect


class FakeFont:
    def __init__(self, *a, **k):
        pass

    def render(self, text, antialias, color):
        return FakeSurface(text)


class FakeDraw:
    @staticmethod
    def rect(surface, color, rect, width=0):
        pass


pygame_stub = types.ModuleType("pygame")
pygame_stub.KEYDOWN = "KEYDOWN"
pygame_stub.K_SPACE = "K_SPACE"
pygame_stub.K_LEFT = "K_LEFT"
pygame_stub.K_RIGHT = "K_RIGHT"
pygame_stub.K_UP = "K_UP"
pygame_stub.K_DOWN = "K_DOWN"
pygame_stub.K_RETURN = "K_RETURN"
pygame_stub.K_ESCAPE = "K_ESCAPE"
pygame_stub.font = types.SimpleNamespace(Font=FakeFont)
pygame_stub.draw = FakeDraw()
sys.modules.setdefault("pygame", pygame_stub)


class FakeEvent:
    def __init__(self, key):
        self.type = "KEYDOWN"
        self.key = key


class FakeScreen:
    def fill(self, color):
        pass

    def blit(self, surface, pos):
        pass


class FakeGame:
    width = 1280
    height = 800


# base_challenge stub under the package path the fallback import expects
base_stub = types.ModuleType("challenges.base_challenge")


class BaseChallenge:
    def __init__(self, game):
        self.game = game
        self.font = FakeFont()
        self.code_font = FakeFont()
        self.completed = False

    def initialize(self):
        pass

    def handle_event(self, event):
        pass

    def update(self, dt):
        pass

    def render(self, screen):
        pass

    def check_solution(self, code):
        return False


base_stub.BaseChallenge = BaseChallenge
sys.modules.setdefault("challenges.base_challenge", base_stub)

from challenges.agent_team.challenges import (  # noqa: E402
    CHALLENGE_CLASSES,
    TokenTowerChallenge,
    PromptPeaksChallenge,
    ToolTerrainChallenge,
    TeamAssemblyChallenge,
    VerificationValleyChallenge,
    CascadeCavernsChallenge,
)
from challenges.agent_team.registry import (  # noqa: E402
    CHALLENGES,
    CHALLENGE_SKILLS,
    LEVEL_CONTENT,
    MAP_LEVELS,
    integrate,
)


def press(challenge, key, times=1):
    for _ in range(times):
        challenge.handle_event(FakeEvent(key))


def render(challenge):
    challenge.render(FakeScreen())


class TestPhaseFlow(unittest.TestCase):
    """Walk every challenge through story -> theory -> practice."""

    def _walk_intro(self, cls):
        game = FakeGame()
        ch = cls(game)
        ch.initialize()
        self.assertEqual(ch.phase, "story")
        press(ch, "K_SPACE", times=len(ch.STORY))
        self.assertEqual(ch.phase, "theory")
        press(ch, "K_SPACE")
        self.assertEqual(ch.phase, "practice")
        render(ch)
        return ch

    def test_all_six_walk_to_practice(self):
        for cls in CHALLENGE_CLASSES.values():
            with self.subTest(cls=cls.__name__):
                ch = self._walk_intro(cls)
                self.assertIsNotNone(ch.sim if hasattr(ch, "sim") else "n/a")

    def test_escape_exits_from_any_phase(self):
        for cls in CHALLENGE_CLASSES.values():
            ch = self._walk_intro(cls)
            self.assertEqual(ch.handle_event(FakeEvent("K_ESCAPE")), "exit")

    def test_story_renders_each_step(self):
        for cls in CHALLENGE_CLASSES.values():
            game = FakeGame()
            ch = cls(game)
            for _ in range(len(ch.STORY)):
                render(ch)
                press(ch, "K_SPACE")

    def test_boss_questions_well_formed(self):
        for cls in CHALLENGE_CLASSES.values():
            for q in cls.BOSS_QUESTIONS:
                self.assertEqual(len(q["options"]), 4, cls.__name__)
                self.assertIn(q["correct"], range(4), cls.__name__)
                self.assertTrue(q["explanation"], cls.__name__)

    def test_victory_completes(self):
        for cls in CHALLENGE_CLASSES.values():
            game = FakeGame()
            ch = cls(game)
            ch.phase = "boss"
            # answer all questions correctly enough times to drop HP to 0
            presses = 0
            while ch.phase == "boss" and presses < 50:
                ch.selected_answer = ch.BOSS_QUESTIONS[ch.current_question]["correct"]
                press(ch, "K_RETURN")
                presses += 1
            self.assertEqual(ch.phase, "victory", cls.__name__)
            self.assertEqual(ch.handle_event(FakeEvent("K_SPACE")), "completed")


class TestTokenTower(unittest.TestCase):
    def test_dials_reach_readiness(self):
        ch = TokenTowerChallenge(FakeGame())
        press(ch, "K_SPACE", times=len(ch.STORY) + 1)  # story + theory
        self.assertEqual(ch.phase, "practice")
        press(ch, "K_UP", times=6)    # temperature up (1.6): hot seen
        press(ch, "K_DOWN", times=14)  # down to 0.2: cold seen
        self.assertTrue(ch._practice_ready())
        press(ch, "K_RETURN")
        self.assertEqual(ch.phase, "boss")

    def test_context_switching(self):
        ch = TokenTowerChallenge(FakeGame())
        press(ch, "K_SPACE", times=len(ch.STORY) + 1)
        press(ch, "K_RIGHT")
        self.assertEqual(ch.context_index, 1)
        render(ch)


class TestPromptPeaks(unittest.TestCase):
    def test_toggle_to_passing(self):
        ch = PromptPeaksChallenge(FakeGame())
        press(ch, "K_SPACE", times=len(ch.STORY) + 1)
        self.assertEqual(ch.phase, "practice")
        # scenario: support_agent; enable role, task, constraints
        for target in (0, 1, 2):  # role, task, constraints
            ch.component_index = target
            press(ch, "K_SPACE")
        self.assertTrue(ch.sim.is_passing())
        self.assertEqual(len(ch.passed), 1)
        self.assertFalse(ch._practice_ready())
        # second scenario: tutor_agent; enable all five components
        press(ch, "K_RIGHT")
        for comp in range(5):
            ch.component_index = comp
            press(ch, "K_SPACE")
        self.assertGreaterEqual(len(ch.passed), 2)
        self.assertTrue(ch._practice_ready())


class TestToolTerrain(unittest.TestCase):
    def test_missions_solved(self):
        ch = ToolTerrainChallenge(FakeGame())
        press(ch, "K_SPACE", times=len(ch.STORY) + 1)
        tool_keys = list(ch.sim.TOOLS)
        for mission in range(3):
            needed = ch.sim.mission["needed"]
            for tool in needed:
                ch.tool_index = tool_keys.index(tool)
                press(ch, "K_SPACE")
            self.assertEqual(ch.sim.result()["status"], "success")
            if mission < 2:
                press(ch, "K_RIGHT")
        self.assertEqual(len(ch.solved), 3)
        self.assertTrue(ch._practice_ready())


class TestTeamAssembly(unittest.TestCase):
    def test_valid_topology_reaches_boss(self):
        ch = TeamAssemblyChallenge(FakeGame())
        press(ch, "K_SPACE", times=len(ch.STORY) + 1)
        # enable orch->researcher, orch->writer, writer->critic, critic->orch
        for edge_index in (0, 1, 2, 3):
            ch.edge_index = edge_index
            press(ch, "K_SPACE")
        result = ch.sim.evaluate(ch.REQUIRED_CAPS)
        self.assertTrue(result["ok"], result)
        self.assertFalse(ch.sim.has_cycle())
        self.assertTrue(ch._practice_ready())
        press(ch, "K_RETURN")
        self.assertEqual(ch.phase, "boss")

    def test_delegation_cycle_flagged(self):
        ch = TeamAssemblyChallenge(FakeGame())
        press(ch, "K_SPACE", times=len(ch.STORY) + 1)
        for edge_index in (0, 4, 5):  # orch->researcher, researcher<->writer
            ch.edge_index = edge_index
            press(ch, "K_SPACE")
        self.assertTrue(ch.sim.has_cycle())
        render(ch)  # problems branch renders


class TestVerificationValley(unittest.TestCase):
    def test_echo_then_independence(self):
        ch = VerificationValleyChallenge(FakeGame())
        press(ch, "K_SPACE", times=len(ch.STORY) + 1)
        self.assertTrue(ch.saw_correlated)  # starts as an echo at agreement 1.0
        # lower reviewer agreement to 0.0 with retries 3: accuracy ~0.94+
        press(ch, "K_DOWN", times=10)
        self.assertGreaterEqual(ch.sim.final_accuracy(), 0.93)
        self.assertTrue(ch.saw_independent)
        self.assertTrue(ch._practice_ready())
        press(ch, "K_RETURN")
        self.assertEqual(ch.phase, "boss")


class TestCascadeCaverns(unittest.TestCase):
    def test_defaults_show_persistence(self):
        ch = CascadeCavernsChallenge(FakeGame())
        press(ch, "K_SPACE", times=len(ch.STORY) + 1)
        self.assertEqual(ch.phase, "practice")
        press(ch, "K_SPACE")  # run the simulation
        self.assertEqual(ch.org_answer, "wrong")
        self.assertTrue(ch.witnessed_persistence)

    def test_player_can_recover_org(self):
        ch = CascadeCavernsChallenge(FakeGame())
        press(ch, "K_SPACE", times=len(ch.STORY) + 1)
        press(ch, "K_SPACE")  # persistent baseline
        # fix: trust 0.7 -> 1.0, coupling 0.6 -> 0.0, stickiness 0.5 -> 0.1
        press(ch, "K_UP", times=3)          # dial 0: trust up
        press(ch, "K_RIGHT")                # dial 1: coupling
        press(ch, "K_DOWN", times=6)        # coupling to 0.0
        press(ch, "K_RIGHT")                # dial 2: stickiness
        press(ch, "K_DOWN", times=4)        # stickiness to 0.1
        self.assertEqual(ch.org_answer, "right")
        self.assertTrue(ch.witnessed_recovery)
        self.assertTrue(ch._practice_ready())
        press(ch, "K_RETURN")
        self.assertEqual(ch.phase, "boss")


class TestRegistry(unittest.TestCase):
    def test_shapes_match_game_contracts(self):
        # LevelState.level_content entries
        for name, entry in LEVEL_CONTENT.items():
            self.assertIn("story", entry)
            self.assertIn("challenge", entry)
            self.assertIn("concept", entry)
            self.assertIsInstance(entry["story"], list)
            self.assertGreaterEqual(len(entry["story"]), 3)
            self.assertEqual(len(entry["story"]) % 1, 0)
        # challenge keys all resolve
        for name, entry in LEVEL_CONTENT.items():
            self.assertIn(entry["challenge"], CHALLENGES, name)
        # world map entries carry required fields
        for lvl in MAP_LEVELS:
            for field in ("name", "pos", "unlocked", "concept", "boss", "type"):
                self.assertIn(field, lvl)
        # map names and level content names agree
        self.assertEqual({l["name"] for l in MAP_LEVELS}, set(LEVEL_CONTENT))
        # skill names present for every challenge key
        self.assertEqual(set(CHALLENGE_SKILLS), set(CHALLENGES))

    def test_integrate_is_idempotent(self):
        level_content = {}
        coding = {}
        world = [{"name": "Neuron Academy", "pos": (0, 0), "unlocked": True,
                  "concept": "x", "boss": "y", "type": "foundation"}]
        skills = {}
        added, names = integrate(level_content, coding, world, skills)
        self.assertEqual(len(added), 6)
        self.assertEqual(len(world), 7)
        added2, _ = integrate(level_content, coding, world, skills)
        self.assertEqual(added2, [])
        self.assertEqual(len(world), 7)  # no duplicates
        self.assertEqual(len(coding), 6)
        self.assertEqual(len(skills), 6)


if __name__ == "__main__":
    unittest.main(verbosity=2)
