import sys
import unittest
from pathlib import Path

# The ML scripts import sibling modules directly.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ml" / "alerts"))

from duplicates import matches


class DuplicateTests(unittest.TestCase):
    def test_exact_copies_are_not_pairs(self):
        text = "The university confirmed an outage across its online services on Friday."
        self.assertEqual(matches([{"description": s} for s in ("", text, " "+text)]), [])

    def test_only_one_pair_per_distinct_description(self):
        text = "The university confirmed an outage across its online services on Friday."
        rows = [{"description": s} for s in (text, text, text.upper(), "Short notice.",
                "A separate announcement describes the introduction of new controls for remote employees.")]
        pairs = matches(rows)
        self.assertEqual(len(pairs), 1)
        self.assertAlmostEqual(pairs[0]["score"], 1.0)
        self.assertNotEqual(pairs[0]["a"], pairs[0]["b"])


if __name__ == "__main__":
    unittest.main()
