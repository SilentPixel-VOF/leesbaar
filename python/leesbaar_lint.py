"""leesbaar's optional Dutch helper: a LiNT score per sentence and per document.

leesbaar (Node) starts this once per run and writes JSON to stdin:

    {"documents": [{"id": "out/nl/index.html", "sentences": ["...", "..."]}]}

and reads JSON from stdout:

    {"engine": "alletaal-lint 1.1.0", "documents": [{"id": "...", "score": 61.2, "level": 2,
      "sentences": [{"score": 70.1, "level": 1}, ...]}]}

The score is alletaal-lint's (City of Amsterdam, EUPL-1.2): the LiNT formula with word frequency
from wordfreq and the concrete-noun term left out, so it approximates LiNT and is not comparable to
T-Scan's or LiNT-II's scores. 0 to 100, higher is easier; level 1 (easiest) to 4. A document's
score is the mean of its sentences', as alletaal-lint's own Document does.

leesbaar splits the sentences itself, so the parser never has to guess sentence ends in text taken
from HTML. Sentences are parsed in one batch (nlp.pipe), and scored with alletaal-lint's own
Sentence methods, so the arithmetic stays theirs.

    python leesbaar_lint.py --check   prints the engine and exits 0 when everything loads
"""

import json
import sys
from importlib.metadata import version

import spacy
from alletaal_lint.core import LintScorer, Sentence, WordStats

MODEL = "nl_core_news_sm"  # the model alletaal-lint itself loads
ENGINE = f"alletaal-lint {version('alletaal-lint')}"


def scored(nlp, texts):
    """(score, level) for each sentence, in order."""
    out = []
    for doc in nlp.pipe(texts, batch_size=256):
        # A Sentence without running its constructor, which would parse the text again.
        sentence = Sentence.__new__(Sentence)
        sentence.text = doc.text
        sentence.nlp = nlp
        sentence.doc = doc
        sentence.tokens = list(doc)
        sentence.words = [WordStats(token) for token in sentence.tokens]
        score = sentence.calculate_lint_score()
        out.append((score, LintScorer.get_difficulty_level(score)))
    return out


def main():
    nlp = spacy.load(MODEL, disable=["ner"])
    if "--check" in sys.argv:
        print(ENGINE)
        return
    request = json.load(sys.stdin)
    documents = request["documents"]
    texts = [s for d in documents for s in d["sentences"]]
    scores = iter(scored(nlp, texts))
    result = []
    for d in documents:
        own = [next(scores) for _ in d["sentences"]]
        mean = round(sum(s for s, _ in own) / len(own), 2) if own else None
        result.append(
            {
                "id": d["id"],
                "score": mean,
                "level": LintScorer.get_difficulty_level(mean) if own else None,
                "sentences": [{"score": s, "level": lv} for s, lv in own],
            }
        )
    json.dump({"engine": ENGINE, "documents": result}, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
