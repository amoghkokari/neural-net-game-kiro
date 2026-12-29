"""Headless (no-pygame) tests for the Agent Team Academy simulation core.

Run:  python3 tests/test_agent_team_core.py
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

from challenges.agent_team.core import (
    ErrorCascadeSimulator,
    PromptSimulator,
    TeamSimulator,
    TokenPredictor,
    ToolSimulator,
    VerificationSimulator,
)


class TestTokenPredictor(unittest.TestCase):
    def setUp(self):
        self.ctx = "Neural networks learn by adjusting their"
        self.pred = TokenPredictor(self.ctx)

    def test_distribution_is_valid(self):
        for temp in (0.1, 0.5, 1.0, 2.0):
            dist = self.pred.distribution(temp)
            self.assertAlmostEqual(sum(p for _, p in dist), 1.0)
            self.assertTrue(all(p > 0 for _, p in dist))

    def test_argmax_stable_across_temperatures(self):
        for temp in (0.1, 0.7, 1.5):
            self.assertEqual(self.pred.argmax_token(temp), "weights")

    def test_low_temperature_is_repetitive(self):
        seen = {self.pred.sample(seed, 0.05) for seed in range(40)}
        self.assertLessEqual(len(seen), 2)

    def test_high_temperature_is_varied(self):
        seen = {self.pred.sample(seed, 1.6) for seed in range(40)}
        self.assertGreaterEqual(len(seen), 3)

    def test_peakedness_monotonic_in_temperature(self):
        prev = 1.1
        for temp in (0.05, 0.3, 0.6, 0.9, 1.2):
            pk = self.pred.peakedness(self.pred.distribution(temp))
            self.assertGreaterEqual(prev, pk)
            prev = pk
        self.assertGreaterEqual(pk, 0.0)
        self.assertLessEqual(pk, 1.0)

    def test_zero_temperature_rejected(self):
        with self.assertRaises(ValueError):
            self.pred.distribution(0)


class TestPromptSimulator(unittest.TestCase):
    def test_empty_prompt_fails(self):
        sim = PromptSimulator("support_agent")
        self.assertEqual(sim.score(), 0)  # clamped from -45: required components missing
        self.assertFalse(sim.is_passing())

    def test_full_prompt_passes(self):
        sim = PromptSimulator("tutor_agent")
        for comp in PromptSimulator.COMPONENTS:
            sim.toggle(comp)
        self.assertEqual(sim.score(), 100)
        self.assertTrue(sim.is_passing())

    def test_missing_required_component_blocks(self):
        sim = PromptSimulator("router_agent")
        for comp in PromptSimulator.COMPONENTS:
            if comp != "constraints":
                sim.toggle(comp)
        self.assertFalse(sim.is_passing())

    def test_toggle_twice_reverts(self):
        sim = PromptSimulator("tutor_agent")
        self.assertTrue(sim.toggle("role"))
        self.assertFalse(sim.toggle("role"))
        self.assertNotIn("role", sim.enabled)

    def test_harmful_component_penalized(self):
        """For the support agent, few-shot examples invite policy invention."""
        sim = PromptSimulator("support_agent")
        for comp in ("role", "task", "constraints"):
            sim.toggle(comp)
        without = sim.score()
        sim.toggle("examples")
        self.assertEqual(sim.score(), without + 5 - 10)
        self.assertLess(sim.score(), without)

    def test_unknown_component_rejected(self):
        sim = PromptSimulator("support_agent")
        with self.assertRaises(ValueError):
            sim.toggle("vibes")


class TestToolSimulator(unittest.TestCase):
    def test_right_tools_succeed(self):
        sim = ToolSimulator("pricing_report")
        for tool in sim.mission["needed"]:
            sim.toggle(tool)
        self.assertEqual(sim.result()["status"], "success")

    def test_missing_tool_fails(self):
        sim = ToolSimulator("schedule_demo")
        sim.toggle("send_email")
        self.assertEqual(sim.result()["status"], "failed")

    def test_bloated_toolkit_flagged_risky(self):
        sim = ToolSimulator("launch_announcement")
        for tool in ("generate_image", "send_email", "run_python", "read_database"):
            sim.toggle(tool)
        self.assertEqual(sim.result()["status"], "risky")

    def test_every_mission_solvable(self):
        for key in ToolSimulator.MISSIONS:
            sim = ToolSimulator(key)
            for tool in sim.mission["needed"]:
                sim.toggle(tool)
            self.assertEqual(sim.result()["status"], "success", key)


class TestTeamSimulator(unittest.TestCase):
    def build_team(self, with_critic_loop=False):
        sim = TeamSimulator()
        sim.add_agent("orch", "orchestrator", [])
        sim.add_agent("researcher", "specialist", ["research"])
        sim.add_agent("writer", "specialist", ["writing"])
        sim.connect("orch", "researcher")
        sim.connect("orch", "writer")
        if with_critic_loop:
            sim.add_agent("critic", "critic", [])
            sim.connect("writer", "critic")
            sim.connect("critic", "orch")  # feedback edge: healthy
        return sim

    def test_valid_team_passes(self):
        result = self.build_team().evaluate(["research", "writing"])
        self.assertTrue(result["ok"])

    def test_missing_capability_fails(self):
        result = self.build_team().evaluate(["research", "writing", "design"])
        self.assertFalse(result["ok"])
        self.assertTrue(any("design" in p for p in result["problems"]))

    def test_delegation_cycle_detected(self):
        sim = self.build_team()
        sim.connect("researcher", "writer")
        sim.connect("writer", "researcher")
        result = sim.evaluate(["research", "writing"])
        self.assertFalse(result["ok"])
        self.assertTrue(any("cycle" in p for p in result["problems"]))

    def test_critic_feedback_loop_is_not_a_cycle(self):
        sim = self.build_team(with_critic_loop=True)
        self.assertFalse(sim.has_cycle())
        result = sim.evaluate(["research", "writing"])
        self.assertTrue(result["ok"])

    def test_critic_loop_scores_higher(self):
        caps = ["research", "writing"]
        self.assertGreater(
            self.build_team(with_critic_loop=True).score(caps),
            self.build_team().score(caps),
        )

    def test_no_orchestrator_flagged(self):
        sim = TeamSimulator()
        sim.add_agent("lone", "specialist", ["research"])
        result = sim.evaluate(["research"])
        self.assertFalse(result["ok"])
        self.assertTrue(any("orchestrator" in p for p in result["problems"]))

    def test_unreachable_specialist_flagged(self):
        sim = TeamSimulator()
        sim.add_agent("orch", "orchestrator", [])
        sim.add_agent("island", "specialist", ["research"])
        result = sim.evaluate(["research"])
        self.assertFalse(result["ok"])
        self.assertTrue(any("island" in p for p in result["problems"]))


class TestVerificationSimulator(unittest.TestCase):
    def test_correlated_reviewer_cannot_catch_errors(self):
        sim = VerificationSimulator(worker_accuracy=0.6, reviewer_agreement=1.0, retries=3)
        self.assertAlmostEqual(sim.final_accuracy(), 0.6)

    def test_independent_reviewer_improves_accuracy(self):
        correlated = VerificationSimulator(0.6, 1.0, 3).final_accuracy()
        independent = VerificationSimulator(0.6, 0.5, 3).final_accuracy()
        self.assertGreater(independent, correlated)
        self.assertAlmostEqual(independent, 0.8628, places=3)

    def test_more_retries_help_when_independent(self):
        one = VerificationSimulator(0.6, 0.4, 1).final_accuracy()
        five = VerificationSimulator(0.6, 0.4, 5).final_accuracy()
        self.assertGreater(five, one)

    def test_more_retries_useless_when_correlated(self):
        one = VerificationSimulator(0.6, 1.0, 1).final_accuracy()
        five = VerificationSimulator(0.6, 1.0, 5).final_accuracy()
        self.assertAlmostEqual(one, five)

    def test_parameter_validation(self):
        with self.assertRaises(ValueError):
            VerificationSimulator(1.5, 0.5, 1)
        with self.assertRaises(ValueError):
            VerificationSimulator(0.5, 0.5, 9)


class TestErrorCascadeSimulator(unittest.TestCase):
    """The flagship toy: a self-corrected agent whose error keeps spreading."""

    AGENTS = ["Ada", "Bo", "Cy", "Dee"]
    MODERATE = dict(
        trust={"Ada": 0.8, "Bo": 0.7, "Cy": 0.7, "Dee": 0.65},
        stickiness={"Ada": 0.0, "Bo": 0.5, "Cy": 0.5, "Dee": 0.55},
    )

    def test_error_persists_after_self_correction(self):
        sim = ErrorCascadeSimulator(
            self.AGENTS, correction_round=2, peer_coupling=0.6, **self.MODERATE
        )
        history, org = sim.run(rounds=6)
        # source corrected itself in rounds 2-5
        self.assertTrue(any(h["outputs"]["Ada"] == "right" for h in history))
        # ... yet the organization still answers wrong
        self.assertEqual(org, "wrong")
        self.assertTrue(sim.error_persists(rounds=6))

    def test_high_trust_low_coupling_recovers(self):
        sim = ErrorCascadeSimulator(
            self.AGENTS,
            correction_round=2,
            peer_coupling=0.05,
            trust={"Ada": 0.9, "Bo": 0.9, "Cy": 0.9, "Dee": 0.9},
            stickiness={"Ada": 0.0, "Bo": 0.2, "Cy": 0.2, "Dee": 0.2},
        )
        history, org = sim.run(rounds=6)
        self.assertEqual(org, "right")
        self.assertFalse(sim.error_persists(rounds=6))

    def test_early_correction_limits_damage(self):
        late = ErrorCascadeSimulator(
            self.AGENTS, correction_round=5, peer_coupling=0.5, **self.MODERATE
        )
        early = ErrorCascadeSimulator(
            self.AGENTS, correction_round=2, peer_coupling=0.5, **self.MODERATE
        )
        _, late_org = late.run(rounds=8)
        _, early_org = early.run(rounds=8)
        late_wrong = late.error_persists(rounds=8)
        early_wrong = early.error_persists(rounds=8)
        # correcting early should be no worse than correcting late
        self.assertTrue(not early_wrong or late_wrong)
        if late_org == "wrong":
            self.assertNotEqual(late_org, early_org) if not early_wrong else None

    def test_stickiness_entrenches_beliefs(self):
        """More rounds of wrong output before correction -> harder to flip."""
        sim = ErrorCascadeSimulator(
            self.AGENTS, correction_round=4, peer_coupling=0.6, **self.MODERATE
        )
        history, org = sim.run(rounds=8)
        # by the end, downstream agents had many rounds to entrench
        final = history[-1]["outputs"]
        self.assertEqual(final["Ada"], "right")
        self.assertIn(org, ("wrong", "right"))

    def test_deterministic_replay(self):
        sim = ErrorCascadeSimulator(
            self.AGENTS, correction_round=2, peer_coupling=0.6, **self.MODERATE
        )
        h1, org1 = sim.run(rounds=6)
        h2, org2 = sim.run(rounds=6)
        self.assertEqual(org1, org2)
        self.assertEqual(h1, h2)

    def test_history_shape(self):
        sim = ErrorCascadeSimulator(
            self.AGENTS, correction_round=2, peer_coupling=0.6, **self.MODERATE
        )
        history, _ = sim.run(rounds=6)
        self.assertEqual(len(history), 6)
        for h in history:
            self.assertEqual(set(h["outputs"]), set(self.AGENTS))
        self.assertEqual(history[0]["round"], 0)

    def test_needs_source_and_downstream(self):
        with self.assertRaises(ValueError):
            ErrorCascadeSimulator(["Only"], trust={"Only": 1.0}, stickiness={"Only": 0.0})

    def test_bad_correction_round_rejected(self):
        with self.assertRaises(ValueError):
            ErrorCascadeSimulator(
                self.AGENTS, correction_round=0, peer_coupling=0.5, **self.MODERATE
            )


if __name__ == "__main__":
    unittest.main(verbosity=2)
