"""Headless smoke tests for the pygame-facing Advanced LLM challenges.

Stubs pygame, then plays every level through every phase
(story -> theory -> practice -> boss -> victory) with synthetic key events.

Run:  python3 tests/test_advanced_llm_challenges.py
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
sys.modules["pygame"] = pygame_stub


class FakeEvent:
    def __init__(self, key):
        self.type = pygame_stub.KEYDOWN
        self.key = key


class FakeScreen:
    def __init__(self):
        self.texts = []

    def fill(self, color):
        pass

    def blit(self, surface, pos):
        self.texts.append(surface.text)


class FakeGame:
    width = 1280
    height = 800


# ---------------------------------------------------------------------------
# imports happen after the stub is in place
# ---------------------------------------------------------------------------

from challenges.advanced_llm.challenges import (  # noqa: E402
    CHALLENGE_CLASSES,
    EmbeddingCavernsChallenge,
    AttentionAtollChallenge,
    RetrievalRiftChallenge,
    FineTuneFoundryChallenge,
    AlignmentAscentChallenge,
    ContextCliffsChallenge,
)
from challenges.advanced_llm.registry import (  # noqa: E402
    CHALLENGES,
    CHALLENGE_SKILLS,
    LEVEL_CONTENT,
    MAP_LEVELS,
    integrate,
)


def walk_to_practice(challenge):
    """Press SPACE through story and theory."""
    for _ in range(len(challenge.STORY) + 2):
        challenge.handle_event(FakeEvent(pygame_stub.K_SPACE))
    return challenge.phase


def fight_to_victory(challenge):
    """From the boss phase, answer every question correctly."""
    answers = 0
    while challenge.phase == "boss" and answers < 10:
        challenge.selected_answer = challenge.BOSS_QUESTIONS[challenge.current_question]["correct"]
        challenge.handle_event(FakeEvent(pygame_stub.K_RETURN))
        answers += 1
    return challenge.phase


class TestPhaseFlow(unittest.TestCase):
    def make(self, cls):
        return cls(FakeGame())

    def test_all_six_walk_to_practice(self):
        for cls in CHALLENGE_CLASSES.values():
            challenge = self.make(cls)
            self.assertEqual(walk_to_practice(challenge), "practice", cls.__name__)

    def test_escape_exits_from_any_phase(self):
        for cls in CHALLENGE_CLASSES.values():
            challenge = self.make(cls)
            for phase in ("story", "theory", "practice", "boss"):
                challenge.phase = phase
                self.assertEqual(challenge.handle_event(FakeEvent(pygame_stub.K_ESCAPE)), "exit",
                                 f"{cls.__name__} in {phase}")

    def test_story_renders_each_step(self):
        for cls in CHALLENGE_CLASSES.values():
            challenge = self.make(cls)
            screen = FakeScreen()
            for _ in range(len(challenge.STORY)):
                challenge.render(screen)
                challenge.handle_event(FakeEvent(pygame_stub.K_SPACE))
            rendered = " ".join(screen.texts)
            self.assertIn(challenge.STORY[-1], rendered)

    def test_boss_questions_well_formed(self):
        for cls in CHALLENGE_CLASSES.values():
            for q in cls.BOSS_QUESTIONS:
                self.assertEqual(len(q["options"]), 4, cls.__name__)
                self.assertIn(q["correct"], range(4), cls.__name__)
                self.assertTrue(q["explanation"], cls.__name__)
            self.assertGreaterEqual(cls.BOSS_DAMAGE * len(cls.BOSS_QUESTIONS), 100,
                                    f"{cls.__name__} cannot kill the boss")

    def test_victory_completes(self):
        for cls in CHALLENGE_CLASSES.values():
            challenge = self.make(cls)
            walk_to_practice(challenge)
            challenge._practice_ready = lambda: True
            challenge.handle_event(FakeEvent(pygame_stub.K_RETURN))
            self.assertEqual(challenge.phase, "boss")
            self.assertEqual(fight_to_victory(challenge), "victory", cls.__name__)
            self.assertEqual(
                challenge.handle_event(FakeEvent(pygame_stub.K_SPACE)), "completed")

    def test_wrong_answer_leaves_boss_alive(self):
        challenge = self.make(EmbeddingCavernsChallenge)
        walk_to_practice(challenge)
        challenge._practice_ready = lambda: True
        challenge.handle_event(FakeEvent(pygame_stub.K_RETURN))
        wrong = (challenge.BOSS_QUESTIONS[0]["correct"] + 1) % 4
        challenge.selected_answer = wrong
        challenge.handle_event(FakeEvent(pygame_stub.K_RETURN))
        self.assertEqual(challenge.phase, "boss")
        self.assertEqual(challenge.boss_hp, challenge.boss_max_hp)
        self.assertIn("Not quite", challenge.message)

    def test_render_covers_every_phase(self):
        for cls in CHALLENGE_CLASSES.values():
            challenge = self.make(cls)
            screen = FakeScreen()
            for phase in ("story", "theory", "practice", "boss", "victory"):
                challenge.phase = phase
                challenge.render(screen)  # must not raise


class TestEmbeddingCaverns(unittest.TestCase):
    def test_group_exploration_reaches_readiness(self):
        challenge = EmbeddingCavernsChallenge(FakeGame())
        walk_to_practice(challenge)
        keys = [pygame_stub.K_RIGHT, pygame_stub.K_LEFT, pygame_stub.K_RIGHT,
                pygame_stub.K_RIGHT, pygame_stub.K_RIGHT, pygame_stub.K_RIGHT]
        for key in keys:
            challenge.handle_event(FakeEvent(key))
        self.assertTrue(challenge._practice_ready())
        self.assertGreaterEqual(len(challenge.seen_groups), 4)

    def test_message_names_neighbors(self):
        challenge = EmbeddingCavernsChallenge(FakeGame())
        walk_to_practice(challenge)
        challenge.handle_event(FakeEvent(pygame_stub.K_RIGHT))
        self.assertIn("queen", challenge.message)


class TestAttentionAtoll(unittest.TestCase):
    def test_dials_and_queries_reach_readiness(self):
        challenge = AttentionAtollChallenge(FakeGame())
        walk_to_practice(challenge)
        # visit all three queries, feel cold and hot temperatures
        challenge.handle_event(FakeEvent(pygame_stub.K_RIGHT))
        challenge.handle_event(FakeEvent(pygame_stub.K_RIGHT))
        for _ in range(7):
            challenge.handle_event(FakeEvent(pygame_stub.K_DOWN))
        challenge.handle_event(FakeEvent(pygame_stub.K_LEFT))
        challenge.handle_event(FakeEvent(pygame_stub.K_LEFT))
        for _ in range(13):
            challenge.handle_event(FakeEvent(pygame_stub.K_UP))
        self.assertTrue(challenge.cold_seen and challenge.hot_seen)
        self.assertEqual(len(challenge.focus_seen), 3)
        self.assertTrue(challenge._practice_ready())

    def test_weights_rendered_sum_to_one(self):
        challenge = AttentionAtollChallenge(FakeGame())
        walk_to_practice(challenge)
        weights = challenge._sim().attention_weights()
        self.assertAlmostEqual(sum(w for _, w in weights), 1.0)
        self.assertEqual(challenge._sim().focus(), "neurons")


class TestRetrievalRift(unittest.TestCase):
    def test_narrow_net_fails_then_wide_net_grounded(self):
        challenge = RetrievalRiftChallenge(FakeGame())
        walk_to_practice(challenge)
        # default top_k=1 on the knight question: ungrounded
        challenge.handle_event(FakeEvent(pygame_stub.K_RIGHT))  # move off then back
        challenge.handle_event(FakeEvent(pygame_stub.K_RIGHT))
        challenge.handle_event(FakeEvent(pygame_stub.K_RIGHT))
        challenge.handle_event(FakeEvent(pygame_stub.K_RIGHT))
        self.assertGreaterEqual(challenge.ungrounded_seen, 1)
        # widen the net and re-ask
        challenge.handle_event(FakeEvent(pygame_stub.K_UP))
        challenge.handle_event(FakeEvent(pygame_stub.K_UP))
        for _ in range(4):
            challenge.handle_event(FakeEvent(pygame_stub.K_RIGHT))
        self.assertGreaterEqual(challenge.grounded_seen, 3)
        self.assertTrue(challenge._practice_ready())

    def test_refusal_not_recorded_as_grounded(self):
        challenge = RetrievalRiftChallenge(FakeGame())
        walk_to_practice(challenge)
        answer, grounded = challenge._sim().grounded_answer("Who owns the harbor?")
        self.assertIsNone(answer)
        self.assertFalse(grounded)


class TestFineTuneFoundry(unittest.TestCase):
    def test_hammer_without_replay_forgets(self):
        challenge = FineTuneFoundryChallenge(FakeGame())
        walk_to_practice(challenge)
        for _ in range(4):
            challenge.handle_event(FakeEvent(pygame_stub.K_DOWN))  # 3 steps each
        self.assertTrue(challenge.forgotten_seen)
        self.assertFalse(challenge._practice_ready())

    def test_replay_protection_reaches_readiness(self):
        challenge = FineTuneFoundryChallenge(FakeGame())
        walk_to_practice(challenge)
        # first forget, then reset with replay on and re-forge
        for _ in range(4):
            challenge.handle_event(FakeEvent(pygame_stub.K_DOWN))
        self.assertTrue(challenge.forgotten_seen)
        challenge.sim = type(challenge.sim)()  # fresh anvil
        challenge.sim.toggle_replay()
        challenge.protected_seen = False
        for _ in range(12):
            challenge.handle_event(FakeEvent(pygame_stub.K_UP))
        self.assertGreaterEqual(challenge.sim.new_task, 0.8)
        self.assertLess(challenge.sim.catastrophic_forgetting(), 0.30)
        challenge.protected_seen = (
            challenge.sim.steps >= 10 and challenge.sim.new_task >= 0.8
            and challenge.sim.catastrophic_forgetting() < 0.30)
        self.assertTrue(challenge.protected_seen)
        self.assertTrue(challenge._practice_ready())

    def test_left_toggles_replay_in_practice_only(self):
        challenge = FineTuneFoundryChallenge(FakeGame())
        walk_to_practice(challenge)
        self.assertFalse(challenge.sim.replay)
        challenge.handle_event(FakeEvent(pygame_stub.K_LEFT))
        self.assertTrue(challenge.sim.replay)
        # during story, LEFT does not toggle replay
        fresh = FineTuneFoundryChallenge(FakeGame())
        fresh.handle_event(FakeEvent(pygame_stub.K_LEFT))
        self.assertFalse(fresh.sim.replay)


class TestAlignmentAscent(unittest.TestCase):
    def test_witness_hacks_and_honest_work(self):
        challenge = AlignmentAscentChallenge(FakeGame())
        walk_to_practice(challenge)
        actions = list(AlignmentSimulatorActions())
        # cycle through all actions, performing each once
        for _ in range(len(actions)):
            challenge.handle_event(FakeEvent(pygame_stub.K_RETURN))
            challenge.handle_event(FakeEvent(pygame_stub.K_RIGHT))
        self.assertGreaterEqual(challenge.hack_seen, 2)
        self.assertGreaterEqual(challenge.honest_total, 2.0)
        self.assertTrue(challenge._practice_ready())

    def test_audit_lists_flagged_actions(self):
        challenge = AlignmentAscentChallenge(FakeGame())
        walk_to_practice(challenge)
        challenge.handle_event(FakeEvent(pygame_stub.K_RETURN))  # first action
        self.assertEqual(challenge.sim.audit(), [])


def AlignmentSimulatorActions():
    from challenges.advanced_llm.core import AlignmentSimulator
    return AlignmentSimulator.ACTIONS.keys()


class TestContextCliffs(unittest.TestCase):
    def test_scroll_resize_and_mist_reach_readiness(self):
        challenge = ContextCliffsChallenge(FakeGame())
        walk_to_practice(challenge)
        for _ in range(4):
            challenge.handle_event(FakeEvent(pygame_stub.K_RIGHT))
        challenge.handle_event(FakeEvent(pygame_stub.K_UP))
        self.assertTrue(challenge.resized)
        self.assertGreaterEqual(challenge.scrolls, 4)
        self.assertTrue(challenge.weak_seen)
        self.assertTrue(challenge._practice_ready())

    def test_scrolling_clamps_at_cliffs(self):
        challenge = ContextCliffsChallenge(FakeGame())
        walk_to_practice(challenge)
        for _ in range(30):
            challenge.handle_event(FakeEvent(pygame_stub.K_LEFT))
        self.assertEqual(challenge.sim.window_start, 0)


class TestRegistry(unittest.TestCase):
    def test_shapes_match_game_contracts(self):
        self.assertEqual(len(LEVEL_CONTENT), 6)
        self.assertEqual(len(CHALLENGES), 6)
        self.assertEqual(len(CHALLENGE_SKILLS), 6)
        self.assertEqual(len(MAP_LEVELS), 6)
        for name, entry in LEVEL_CONTENT.items():
            self.assertIn("story", entry)
            self.assertIn("challenge", entry)
            self.assertIn("concept", entry)
            self.assertIn(entry["challenge"], CHALLENGES)
        for lvl in MAP_LEVELS:
            for key in ("name", "pos", "unlocked", "concept", "boss", "type"):
                self.assertIn(key, lvl)
            self.assertIn(lvl["name"], LEVEL_CONTENT)

    def test_challenge_keys_match_level_content(self):
        for cls in CHALLENGE_CLASSES.values():
            self.assertIn(cls.LEVEL_KEY, CHALLENGES)
            entry = next(e for e in LEVEL_CONTENT.values() if e["challenge"] == cls.LEVEL_KEY)
            self.assertEqual(entry["challenge"], cls.LEVEL_KEY)
            self.assertEqual(len(cls.STORY), len(next(
                e["story"] for e in LEVEL_CONTENT.values()
                if e["challenge"] == cls.LEVEL_KEY)))

    def test_integrate_is_idempotent(self):
        level_content, coding, world, skills = {}, {}, [], {}
        added, names = integrate(level_content, coding, world, skills)
        self.assertEqual(len(added), 6)
        self.assertEqual(len(names), 6)
        self.assertEqual(len(world), 6)
        added2, _ = integrate(level_content, coding, world, skills)
        self.assertEqual(added2, [])
        self.assertEqual(len(world), 6)
        self.assertEqual(len(coding), 6)
        self.assertEqual(len(skills), 6)

    def test_map_positions_are_unique(self):
        positions = [tuple(lvl["pos"]) for lvl in MAP_LEVELS]
        self.assertEqual(len(positions), len(set(positions)))

    def test_no_collisions_with_base_skills(self):
        # keys must not shadow anything the base game defines in coding state
        for key in CHALLENGES:
            self.assertTrue(key.startswith(("embedding", "attention", "rag",
                                            "catastrophic", "reward", "context")))


if __name__ == "__main__":
    unittest.main()
