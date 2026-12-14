import sys
import unittest
from pathlib import Path

# The ML scripts import sibling modules directly.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ml" / "alerts"))

from severity_features import context, matrices


class SeverityFeatureTests(unittest.TestCase):
    def test_features_ignore_labels(self):
        row = {"text": "a phishing incident lasted 12 hours and affected 300 accounts",
               "category": "Mixed", "industry": "Education"}
        self.assertEqual(context(dict(row, label="High")), context(dict(row, label="Medium")))
        self.assertTrue({"category", "industry", "phishing", "duration", "scale"} <= context(row).keys())

    def test_vocabularies_fit_on_training_only(self):
        train = [{"text": "a network outage", "industry": "Finance"}] * 2
        test = [{"text": "newtoken", "industry": "Unseen"}]
        x, y = matrices(train, test)
        self.assertEqual(x.shape[1], y.shape[1])
        self.assertEqual(y.nnz, 0)


if __name__ == "__main__":
    unittest.main()
