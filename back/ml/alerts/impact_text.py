"""Non-destructive normalization for the alert classifiers only."""
import html
import re
import unicodedata

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion

BAD = re.compile(r"[ÃÂâð][^\s]|ƒ|€[™œž]|ï¿½")
SPACES = re.compile(r"\s+")


def repair(match):
    word = match.group()
    for _ in range(4):
        before = len(BAD.findall(word))
        if not before:
            break
        for encoding in ("cp1252", "latin1"):
            try:
                candidate = word.encode(encoding).decode("utf8")
            except UnicodeError:
                continue
            if len(BAD.findall(candidate)) < before:
                word = candidate
                break
        else:
            break
    return word


def clean(text):
    text = html.unescape(text)
    if BAD.search(text):
        text = re.sub(r"\S+", repair, text)
    text = unicodedata.normalize("NFKC", text).translate(
        str.maketrans({"’": "'", "‘": "'", "–": "-", "—": "-", "\u200b": "", "\ufeff": ""}))
    return SPACES.sub(" ", text).strip().lower()


def group_key(text):
    # Keep variants of the same report with different dates or totals together.
    return re.sub(r"[\W_]+", " ", re.sub(r"\d[\d,.]*", " NUM ", text)).strip()


def features(hybrid):
    words = TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_features=60000,
                            sublinear_tf=True)
    if not hybrid:
        return words
    chars = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5),
                            min_df=3, max_features=35000, sublinear_tf=True)
    return FeatureUnion([("word", words), ("char", chars)],
                        transformer_weights={"word": 1.0, "char": 0.7})
