# Severity review guide

The training and evaluation labels were drafted by AI. See data/review/annotation_origin.json for the original incident IDs and review status. The checker counts completed fields, not independent human reviews. Use data/review/blank_originals for blinded human annotation and keep second_review.csv independent. Do not describe evaluations against these drafts as human-validated accuracy. The current evaluation draft contains no Critical or Low examples, so it cannot establish performance for those classes.

Open training.csv in Excel and fill only **severity** and **justification**. Leave the ID and report text unchanged. Save as UTF-8 CSV. Each row is a historical incident description. Use only the evidence in the row, independent of dashboard predictions.

| Severity | Decision | Example justification |
|---|---|---|
| Critical | Documented interruption of urgent care or essential services with substantial public impact | The hospital diverted emergency patients after its systems went down. |
| High | Reported theft, exposure of sensitive data, encryption of important systems or substantial financial loss | The company confirmed that customer passwords were stolen. |
| Medium | Reported account compromise, unauthorized access, defacement or service outage without clear evidence of greater harm | The organization confirmed unauthorized entry into a staff mailbox. |
| Low | An explicitly blocked or unsuccessful attempt with no reported successful compromise | The gateway intercepted the phishing messages before delivery. |
| Unknown | The outcome is missing, disputed, speculative or unsupported | A group claimed responsibility but provided no confirmed consequences. |

Choose the highest supported consequence. An attack name, country, industry or incident category alone cannot determine severity. A denial of operational disruption does not rule out data loss. Keep **Unknown** when warranted and explain what evidence is missing. A blank cell means unreviewed.

## Independent review

1. Have a second reviewer complete second_review.csv without seeing the first reviewer's labels. It contains 50 training records in a different order.
2. From back/, run **python ml/alerts/check_reviews.py** to check labels and list disagreements. Discuss differences after both reviews are complete. Keep the original reviews and record agreed decisions separately.
3. Reserve evaluation.csv for independent assessment. Keep its labels out of model selection, training and threshold tuning. Check for overlapping reports in any other training corpora before evaluating.

## Sampling

The generator draws from the deduplicated CEDB Unknown pool with the four-class fallback enabled. It skips empty descriptions and repeated normalized text and keeps at most one side of each indexed near-duplicate pair. It reserves 100 random evaluation records first. Training contains 300 random records and up to 50 each with essential-service or prevention terms. Those terms are sampling cues only. The sample does not estimate the severity distribution of all CEDB incidents.

Run **python ml/alerts/annotation_set.py --out data/review/new_batch** from back/ to generate another directory from current snapshots. Existing directories are protected. The seed is fixed, so unchanged inputs reproduce the same sample. Source descriptions stay in local review files. The expanded ensemble reads training.csv and evaluation.csv from data/review when run manually.
