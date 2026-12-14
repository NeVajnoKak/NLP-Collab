import sys
import unittest
from pathlib import Path
import numpy as np

# The ML scripts import sibling modules directly.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ml" / "alerts"))

from weighted_severity import predict, CONTROL


class WeightedTest(unittest.TestCase):
    def test_abstentions_and_cues(self):
        votes = np.array([["Medium", "High", "High"], ["High"]*3,
                          ["High"]*3, ["High"]*3, ["Medium"]*3])
        inputs = (votes, np.ones(5), np.array([1, 0.3, 1, 1, 1]),
                  {"High": np.array([True, True, False, True, False]),
                   "Medium": np.ones(5, dtype=bool)})
        self.assertEqual(list(predict(inputs, CONTROL)),
                         ["Unknown", "Unknown", "Unknown", "High", "Medium"])
        self.assertEqual(list(predict(inputs, (.75, .5, (25, 35, 40), 70))),
                         ["High", "Unknown", "Unknown", "High", "Medium"])
