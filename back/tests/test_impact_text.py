import sys
import unittest
from pathlib import Path

# The ML scripts import sibling modules directly.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ml" / "alerts"))

from impact_text import clean, group_key
from severity import training_examples


class ImpactTextTests(unittest.TestCase):
    def test_repair(self):
        self.assertEqual(clean("FarmÃƒÂ¡cia  &amp;  MÃ©xico"), "farmácia & méxico")
        self.assertEqual(clean("São Paulo’s €2.5 million — ４ hours"), "são paulo's €2.5 million - 4 hours")
        self.assertEqual(clean("No data was stolen."), "no data was stolen.")

    def test_related_reports(self):
        self.assertEqual(group_key("On 2025-05-01 lost $2,000."),
                         group_key("On 2026-06-02 lost $7,000."))

    def test_conflicting_labels(self):
        rows = [{"text": "report", "label": label} for label in ["Medium", "High"]]
        self.assertEqual(training_examples(rows), [])


if __name__ == "__main__":
    unittest.main()
