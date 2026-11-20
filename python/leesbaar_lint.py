"""leesbaar's optional Dutch helper: a LiNT score per sentence and per document.

leesbaar (Node) starts this once per run and writes JSON to stdin:

    {"documents": [{"id": "out/nl/index.html", "sentences": ["...", "..."]}]}

and reads JSON from stdout:

    {"engine": "alletaal-lint 1.1.0, unreversed", "documents": [{"id": "...", "score": 61.2, "level": 2,
      "sentences": [{"score": 70.1, "level": 1}, {"score": 40.2, "level": 3,
      "splits": [["heb", "gebeld", 13]]}, ...]}]}

A sentence's "splits" (only when it has any) are its verb groups split across it, with the words
between: see splits().

The features are alletaal-lint's (City of Amsterdam, EUPL-1.2): word frequency from wordfreq,
the longest dependency and the content words per sentence, with the concrete-noun term left out,
so the score approximates LiNT and is not comparable to T-Scan's or LiNT-II's. 0 to 100, higher is
easier; level 1 (easiest) to 4, by alletaal-lint's thresholds. A document's score is the mean of
its sentences', as alletaal-lint's own Document does.

**The score is unreversed.** The LiNT formula already rises as text gets easier, but
alletaal-lint 1.1.0 returns 100 minus it (commit 5eea40d2d16c), so "Ik ga naar huis." scored as
very difficult. 100 minus alletaal-lint's clamped score is the formula itself, clamped to 0..100,
so this keeps its coefficients and arithmetic and only undoes the flip. Decided by the owners on
2026-11-16 (PROGRESS-archive.md).

leesbaar splits the sentences itself, so the parser never has to guess sentence ends in text taken
from HTML. Sentences are parsed in one batch (nlp.pipe), and scored with alletaal-lint's own
Sentence methods, so the arithmetic stays theirs.

    python leesbaar_lint.py --check   prints the engine and exits 0 when everything loads

Rare words. The request may also carry words per language, which the reply returns with their
Zipf frequency when they are rare (below RARE: about once in ten million words or less):

    {"documents": [...], "words": {"nl": ["onversleuteld", ...], "en": ["keystore", ...]}}
    {"engine": ..., "documents": [...], "rare": {"nl": {"onversleuteld": 0.0}, "en": {"keystore": 1.3}}}

The frequencies are wordfreq's, whose data is CC BY-SA 4.0 with attribution (wordfreq's README:
SUBTLEX, OpenSubtitles, Google Books and others). leesbaar uses it only here, under --lint, so none
of that data is part of leesbaar's own MIT package (decided by the owners, 2026-11-20). A Dutch
compound counts as known when it splits into common parts ("klantportaal" is "klant" and
"portaal", with a linking s or e allowed): Dutch writes compounds as one word, which a frequency
list has mostly never seen (211 rare words on SilentPixel's pages without splitting, 41 with).
"""

import json
import sys
from importlib.metadata import version

import spacy
from alletaal_lint.core import LintScorer, Sentence, WordStats
from wordfreq import zipf_frequency

MODEL = "nl_core_news_sm"  # the model alletaal-lint itself loads
ENGINE = f"alletaal-lint {version('alletaal-lint')}, unreversed"
RARE = 2.0  # a word below this Zipf frequency is rare
PART = 3.0  # each part of a Dutch compound must be at least this common
# The particles of Dutch separable verbs ("opbellen", "terechtkomen", "meedelen").
PARTICLES = set(
    "aan af achter bij dicht door heen in kwijt langs los mee mis na neer om onder op open over"
    " rond samen tegen terecht terug thuis toe uit vast voor voorbij vrij weg".split()
)


def verb(stem):
    """The infinitives a Dutch verb stem may come from: "inlog" from "inloggen", "afreken" from
    "afrekenen", "lanceer" from "lanceren", "streef" from "streven". A compound often starts
    with one ("inlogmail", "lanceerdag", "streefdata")."""
    out = {stem + "en", stem + stem[-1] + "en"}
    if len(stem) >= 3 and stem[-2] == stem[-3] and stem[-2] in "aeou":  # a long vowel written once
        last = {"f": "v", "s": "z"}.get(stem[-1], stem[-1])
        out.add(stem[:-2] + last + "en")
    return out


def compound(word, depth=0):
    """Whether a Dutch word splits into common parts, with a linking s or e allowed, and a verb
    stem as the first part."""
    if depth > 2:
        return False
    for i in range(3, len(word) - 2):
        head, tail = word[:i], word[i:]
        heads = [head, head[:-1]] if head.endswith(("s", "e")) else [head]
        heads += list(verb(head))
        if any(zipf_frequency(h, "nl") >= PART for h in heads) and (
            zipf_frequency(tail, "nl") >= PART or compound(tail, depth + 1)
        ):
            return True
    return False


def stems(word):
    """A Dutch word and the forms it may be inflected from: "navigeert" from "navigeren",
    "gemailde" from "mailen", "echts" ("iets echts") from "echt". Rough, as a frequency list only
    needs one of them to be common."""
    out = {word}
    for end in ("t", "s", "e", "de", "te", "en", "ste", "st"):
        if word.endswith(end) and len(word) - len(end) >= 3:
            stem = word[: -len(end)]
            out |= {stem, stem + "en"}
            if len(stem) >= 2 and stem[-1] == stem[-2]:  # "aanvinkt" fine, "zet" -> "zetten"
                out.add(stem[:-1] + "en")
    if word.startswith("ge") and len(word) > 5:  # a participle: "gemailde" from "mailen"
        out |= stems(word[2:])
    return out


def known_nl(part):
    """A Dutch word is known when it, a stem of it, or its parts as a compound are common."""
    return any(zipf_frequency(s, "nl") >= RARE or compound(s) for s in stems(part))


def rare(words):
    """{lang: {word: zipf}} for the words that are rare, per language."""
    out = {}
    for lang, wordlist in words.items():
        found = {}
        for word in wordlist:
            zipf = zipf_frequency(word, lang)
            if zipf >= RARE:
                continue
            if lang == "nl" and all(known_nl(p) for p in word.split("-")):
                continue
            found[word] = round(zipf, 1)
        out[lang] = found
    return out


def splits(doc):
    """The verb groups split across a sentence (tangconstructies, HAN 19): a finite verb and the
    participle or infinitive it belongs with ("heb ... gebeld", "kunt ... wijzigen", "wordt ...
    beoordeeld"), and a separable verb and its particle ("bellen ... op"). Each as [first, last,
    gap], the gap in words between them, punctuation not counted. A verb cluster at the end of a
    subordinate clause ("heeft geschreven") has a gap of 0 and is left out.

    The small model mistags, so a pair counts only when its tags agree (silentpixel-site,
    2026-11-20): the verb an auxiliary belongs with is an infinitive or a participle, not a finite
    verb ("kan ... merkt") or a present participle ("worden ... houdend"); "hebben" with a
    te-infinitive is a main verb ("heeft het recht ... te herroepen"); and a particle is one of
    PARTICLES on a verb ("werkt ... buiten" is a preposition)."""
    out = []
    for token in doc:
        head = token.head
        if token.dep_ in ("aux", "aux:pass") and head.tag_.startswith(("WW|inf", "WW|vd")):
            to = any(c.dep_ == "mark" and c.lower_ == "te" for c in head.children)
            if to and token.lemma_ == "hebben":
                continue
            first, last = token, head
        elif (
            token.dep_ == "compound:prt" and head.pos_ == "VERB" and token.lower_ in PARTICLES
        ):
            first, last = head, token
        else:
            continue
        if first.i >= last.i:
            continue
        gap = sum(1 for t in doc[first.i + 1 : last.i] if not t.is_punct)
        if gap > 0:
            out.append([first.text, last.text, gap])
    return out


def unreversed(score):
    """The LiNT formula's own direction: higher is easier."""
    return round(100 - score, 2)


def scored(nlp, texts):
    """(score, level, splits) for each sentence, in order."""
    out = []
    for doc in nlp.pipe(texts, batch_size=256):
        # A Sentence without running its constructor, which would parse the text again.
        sentence = Sentence.__new__(Sentence)
        sentence.text = doc.text
        sentence.nlp = nlp
        sentence.doc = doc
        sentence.tokens = list(doc)
        sentence.words = [WordStats(token) for token in sentence.tokens]
        score = unreversed(sentence.calculate_lint_score())
        out.append((score, LintScorer.get_difficulty_level(score), splits(doc)))
    return out


def main():
    nlp = spacy.load(MODEL, disable=["ner"])
    if "--check" in sys.argv:
        print(ENGINE)
        return
    # UTF-8 both ways, whatever the console's code page (cp1252 on Windows broke on "ë").
    request = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    documents = request["documents"]
    texts = [s for d in documents for s in d["sentences"]]
    scores = iter(scored(nlp, texts))
    result = []
    for d in documents:
        own = [next(scores) for _ in d["sentences"]]
        mean = round(sum(s for s, _, _ in own) / len(own), 2) if own else None
        result.append(
            {
                "id": d["id"],
                "score": mean,
                "level": LintScorer.get_difficulty_level(mean) if own else None,
                "sentences": [
                    {"score": s, "level": lv, **({"splits": sp} if sp else {})}
                    for s, lv, sp in own
                ],
            }
        )
    reply = {"engine": ENGINE, "documents": result}
    if request.get("words"):
        reply["rare"] = rare(request["words"])
    reply = json.dumps(reply, ensure_ascii=False)
    sys.stdout.buffer.write(reply.encode("utf-8"))


if __name__ == "__main__":
    main()
