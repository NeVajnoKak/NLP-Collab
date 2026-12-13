import sys
import unittest
from pathlib import Path

# The ML scripts import sibling modules directly.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ml" / "alerts"))

from four_class import accept, examples


class FourClassTests(unittest.TestCase):
    def test_abstain(self):
        text = "the incident exposed personal information"
        self.assertTrue(accept(text, "High", .8, "High", .7))
        for label in ("Critical", "Low"):
            self.assertFalse(accept(text, label, .99, label, 1))
        self.assertFalse(accept(text, "High", .8, "Medium", .7))
        self.assertFalse(accept(text, "High", .6, "High", .7))
        self.assertFalse(accept(text, "High", .8, "High", .1))
        self.assertFalse(accept("leak site claims stolen data", "High", .95, "High", 1))

    def test_conflicting_groups(self):
        rows = [{"text": "report 123", "label": "High"},
                {"text": "report 456", "label": "Low"},
                {"text": "ambulance", "label": "Critical"}]
        self.assertEqual(examples(rows), [("ambulance", "Critical")])
