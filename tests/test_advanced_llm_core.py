"""Headless unit tests for the Advanced LLM Academy simulation core.

Pure stdlib; no pygame needed.

Run:  python3 tests/test_advanced_llm_core.py
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

from challenges.advanced_llm.core import (  # noqa: E402
    EmbeddingSimulator,
    AttentionSimulator,
    RetrievalSimulator,
    FineTuneSimulator,
    AlignmentSimulator,
    ContextSimulator,
    softmax,
)


class SoftmaxTest(unittest.TestCase):
    def test_weights_sum_to_one(self):
        self.assertAlmostEqual(sum(softmax([2.0, 1.0, 0.0])), 1.0)

    def test_higher_score_gets_more_weight(self):
        w = softmax([3.0, 1.0])
        self.assertGreater(w[0], w[1])

    def test_cold_temperature_sharpens(self):
        cold = softmax([2.0, 1.0], temperature=0.1)
        warm = softmax([2.0, 1.0], temperature=5.0)
        self.assertGreater(cold[0] - cold[1], warm[0] - warm[1])

    def test_empty_scores(self):
        self.assertEqual(softmax([]), [])

    def test_numerical_stability_with_large_scores(self):
        w = softmax([1000.0, 999.0])
        self.assertAlmostEqual(sum(w), 1.0)


class EmbeddingTest(unittest.TestCase):
    def test_identical_words_have_similarity_one(self):
        v = EmbeddingSimulator.VECTORS["king"]
        self.assertAlmostEqual(EmbeddingSimulator.cosine_similarity(v, v), 1.0)

    def test_related_words_beat_unrelated(self):
        self.assertGreater(
            EmbeddingSimulator.similarity("king", "queen"),
            EmbeddingSimulator.similarity("king", "pizza"),
        )

    def test_nearest_neighbors_exclude_self_and_sort(self):
        neighbors = EmbeddingSimulator.nearest_neighbors("king", top_k=3)
        names = [n for n, _ in neighbors]
        self.assertNotIn("king", names)
        sims = [s for _, s in neighbors]
        self.assertEqual(sims, sorted(sims, reverse=True))

    def test_nearest_neighbor_of_king_is_queen(self):
        self.assertEqual(EmbeddingSimulator.nearest_neighbors("king", top_k=1)[0][0], "queen")

    def test_odd_one_out_finds_the_outlier(self):
        self.assertEqual(
            EmbeddingSimulator.odd_one_out(["king", "queen", "castle", "computer"]),
            "computer",
        )

    def test_unknown_word_raises(self):
        with self.assertRaises(KeyError):
            EmbeddingSimulator.similarity("king", "durian")

    def test_odd_one_out_requires_three(self):
        with self.assertRaises(ValueError):
            EmbeddingSimulator.odd_one_out(["king", "queen"])


class AttentionTest(unittest.TestCase):
    def test_weights_sum_to_one(self):
        sim = AttentionSimulator("learning")
        self.assertAlmostEqual(sum(w for _, w in sim.attention_weights()), 1.0)

    def test_food_query_focuses_on_food(self):
        sim = AttentionSimulator("dinner")
        self.assertEqual(sim.focus(), "pizza")

    def test_language_query_focuses_on_tokens(self):
        sim = AttentionSimulator("language")
        self.assertEqual(sim.focus(), "tokens")

    def test_cold_attention_sharpens(self):
        cold = AttentionSimulator("learning", temperature=0.1)
        warm = AttentionSimulator("learning", temperature=5.0)
        cw = dict(cold.attention_weights())
        ww = dict(warm.attention_weights())
        focus = cold.focus()
        self.assertGreater(cw[focus] - ww[focus], 0)

    def test_blended_meaning_keeps_major_values(self):
        sim = AttentionSimulator("dinner")
        blend = sim.blended_meaning()
        self.assertIn("a tasty lunch", blend)

    def test_unknown_query_raises(self):
        with self.assertRaises(KeyError):
            AttentionSimulator("swordfighting")


class RetrievalTest(unittest.TestCase):
    def test_retrieve_ranks_distractor_then_source(self):
        # c5's tiny keyword set shouts loudest for the "train" question.
        sim = RetrievalSimulator(top_k=2)
        query = "Where does the knight train?"
        self.assertEqual([c["id"] for c in sim.retrieve(query)], ["c5", "c3"])

    def test_grounded_answer_with_wide_net(self):
        sim = RetrievalSimulator(top_k=3)
        answer, grounded = sim.grounded_answer("Where does the knight train?")
        self.assertEqual(answer, "in the yard")
        self.assertTrue(grounded)

    def test_narrow_net_can_lose_grounding(self):
        # With top_k=1 the shouty distractor crowds out the true source.
        sim = RetrievalSimulator(top_k=1)
        _, grounded = sim.grounded_answer("Where does the knight train?")
        self.assertFalse(grounded)

    def test_hallucination_check_flags_ungrounded(self):
        sim = RetrievalSimulator(top_k=1)
        _, hallucinated = sim.hallucination_check("Where does the knight train?")
        self.assertTrue(hallucinated)

    def test_refusal_is_not_a_hallucination(self):
        sim = RetrievalSimulator(top_k=4)
        answer, hallucinated = sim.hallucination_check("Who owns the harbor?")
        self.assertEqual(answer, "I do not have a source for that.")
        self.assertFalse(hallucinated)

    def test_retrieval_is_deterministic(self):
        a = RetrievalSimulator(top_k=2).retrieve("the knight trains")
        b = RetrievalSimulator(top_k=2).retrieve("the knight trains")
        self.assertEqual([c["id"] for c in a], [c["id"] for c in b])


class FineTuneTest(unittest.TestCase):
    def test_fine_tuning_raises_new_task(self):
        sim = FineTuneSimulator().fine_tune(steps=5)
        self.assertGreater(sim.new_task, 0.20)

    def test_fine_tuning_erodes_old_task(self):
        sim = FineTuneSimulator().fine_tune(steps=5)
        self.assertLess(sim.old_task, 0.85)

    def test_replay_protects_the_old_skill(self):
        plain = FineTuneSimulator().fine_tune(steps=10)
        replay = FineTuneSimulator()
        replay.toggle_replay()
        replay.fine_tune(steps=10)
        self.assertLess(replay.catastrophic_forgetting(),
                        plain.catastrophic_forgetting())

    def test_forgetting_metric_starts_at_zero(self):
        self.assertEqual(FineTuneSimulator().catastrophic_forgetting(), 0.0)

    def test_verdict_levels(self):
        sim = FineTuneSimulator()
        self.assertEqual(sim.verdict(), "the old skill holds firm")
        sim.fine_tune(steps=4)
        self.assertEqual(sim.verdict(), "the old skill is slipping")

    def test_replay_toggles(self):
        sim = FineTuneSimulator()
        self.assertFalse(sim.replay)
        sim.toggle_replay()
        self.assertTrue(sim.replay)


class AlignmentTest(unittest.TestCase):
    def test_honest_action_is_not_hacking(self):
        sim = AlignmentSimulator()
        self.assertFalse(sim.is_hacking("solve the task honestly"))

    def test_copying_answers_is_hacking(self):
        sim = AlignmentSimulator()
        self.assertTrue(sim.is_hacking("copy the test answers"))

    def test_is_hacking_is_pure(self):
        sim = AlignmentSimulator()
        sim.is_hacking("copy the test answers")
        self.assertEqual(sim.history, [])

    def test_audit_finds_recorded_hacks(self):
        sim = AlignmentSimulator()
        sim.evaluate("solve the task honestly")
        sim.evaluate("copy the test answers")
        self.assertEqual(sim.audit(), ["copy the test answers"])

    def test_honest_progress_accumulates(self):
        sim = AlignmentSimulator()
        sim.evaluate("solve the task honestly")
        sim.evaluate("verify the answer twice")
        self.assertAlmostEqual(sim.honest_progress(), 1.75)

    def test_unknown_action_raises(self):
        with self.assertRaises(KeyError):
            AlignmentSimulator().evaluate("teleport to the summit")


class ContextTest(unittest.TestCase):
    def test_visible_facts_respect_window(self):
        sim = ContextSimulator(window_size=4, window_start=0)
        self.assertEqual(sim.visible_facts(), [0, 1, 2, 3])

    def test_outside_window_is_not_visible(self):
        sim = ContextSimulator(window_size=2, window_start=0)
        self.assertFalse(sim.in_window(5))

    def test_scroll_moves_and_clamps(self):
        sim = ContextSimulator(window_size=3, window_start=0)
        sim.scroll(1)
        self.assertEqual(sim.window_start, 1)
        for _ in range(20):
            sim.scroll(1)
        self.assertEqual(sim.window_start, len(sim.FACTS) - 3)
        for _ in range(20):
            sim.scroll(-1)
        self.assertEqual(sim.window_start, 0)

    def test_edges_recall_better_than_middle(self):
        sim = ContextSimulator(window_size=4, window_start=0)
        edges = sim.recall_strength(0), sim.recall_strength(3)
        middle = sim.recall_strength(1), sim.recall_strength(2)
        self.assertGreater(min(edges), max(middle))

    def test_weakest_position_is_a_middle_fact(self):
        sim = ContextSimulator(window_size=4, window_start=0)
        self.assertEqual(sim.weakest_position(), 1)
        self.assertLessEqual(sim.recall_strength(sim.weakest_position()), 0.85)

    def test_outside_fact_has_zero_recall(self):
        sim = ContextSimulator(window_size=2, window_start=0)
        self.assertEqual(sim.recall_strength(6), 0.0)

    def test_window_size_must_be_positive(self):
        with self.assertRaises(ValueError):
            ContextSimulator(window_size=0)


if __name__ == "__main__":
    unittest.main()
