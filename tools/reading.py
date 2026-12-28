#!/usr/bin/env python3
"""Reading stories for the app: story files → read/stories.json, and
books told in parts (book/<id>/) → read/books.json.

    python3 tools/reading.py          # rebuild the list, and read/books.json
    python3 tools/reading.py --books-all   # every book part, approved or not, to stdout

Every story file in lessons/ dated FIRST or later that has a `--- pytania ---`
section AND whose id is listed in read/approved.txt goes in, listening
scripts excepted. **Nothing goes live without the teacher's approval**: on
2026-10-25 a lesson story was pushed to the app before they had read it, and
they had to find it there. Add the id to approved.txt only when they have
said yes to that story; the tool prints what is waiting. Earlier stories stay paper-only
(asked 2026-10-24: "not the previous ones, all the ones from now on"). The
list is generated, never edited: the story file is the one source.

What goes in:

- **The story**, as paragraphs of tokens. Each word carries the headword its
  lemma block maps it to, so the app can show a gloss when it is tapped
  without knowing any Polish morphology. The story ends at the questions, or
  at the first paragraph with a `(…)` gap — lesson stories carry their gap
  exercises after the text, and those are for paper.
- **A gloss for every headword**: the card's gloss and note id where there is
  an approved card (the app then shows its picture and plays its recording),
  else FUNCTION_GLOSS below. A headword with no gloss is an error: a tap
  that shows nothing is worse than no tap.

  Not vocab.csv's `notes` column. That is a record of why a word has no
  card ("possessive; given free"), not a definition, and the first version
  showed it to him as one: tapping *mój* said "possessive; given free".
- **The questions**, in the listening format (see tools/listen.py).

Run storycheck on the story first; this trusts the lemma block it checked.
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from listen import questions  # noqa: E402  (same question format)

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "read" / "stories.json"
APPROVED = ROOT / "read" / "approved.txt"
FIRST = "2026-10-21"
WORD = re.compile(r"[^\W\d_]+", re.U)

# Glosses for words with no card: grammar words, and the odd word kept off
# the cards on purpose. Written for him to read when he taps the word, so
# plain English, no bookkeeping. The tool says when a story needs a new one.
FUNCTION_GLOSS = {
    "wczoraj": "yesterday", "sam": "alone", "za": "in (za miesiąc: in a month)",
    "no": "well (no dobrze: all right then)",
    "a": "and, while", "ale": "but", "i": "and", "albo": "or", "bo": "because",
    "że": "that", "więc": "so", "czy": "whether; or (question word)",
    "do": "to", "na": "on, onto", "pod": "under", "nad": "above, by (a river)",
    "w": "in", "z": "with; from", "dla": "for", "od": "from", "o": "about (myśli o meczu: thinks about the match)",
    "się": "oneself (with some verbs)", "to": "this, it", "ten": "this",
    "co": "what", "kto": "who", "gdzie": "where", "jak": "how", "który": "which",
    "ja": "I", "ty": "you", "on": "he", "ona": "she", "my": "we", "wy": "you (all)",
    "oni": "they", "mój": "my", "twój": "your", "jego": "his", "jej": "her",
    "nie": "no, not", "tak": "yes",
    "dziękuję": "thank you", "otwierać": "to open (is opening, opens often)",
    # new in a lesson, not carded yet: cards come after the lesson
    "cytryna": "lemon",
    "pierogi": "pierogi (filled dumplings)", "ryż": "rice", "czekolada": "chocolate",
    "kelner": "waiter", "rachunek": "the bill", "smacznego": "enjoy your meal!",
    "naleśniki": "pancakes", "miło": "nicely (miło mi: pleased to meet you)",
    "u": "at (someone's place): u nas, at our place",
    "po": "after; po polsku: in Polish", "trochę": "a little",
    "Polska": "Poland",
    "jeździć": "to go by car, tram or bike (regularly, or around)",
    "biegać": "to run (regularly, or around: jogging)",
    "latać": "to fly (regularly, or around)", "płynąć": "to swim, to sail (one trip, now)",
    # words to guess (a trailing "?" in the lemma block): glossed on a tap,
    # never on the sheet
    "koncert": "concert", "mecz": "match, game (football)", "pizza": "pizza",
    "gol": "goal (football)", "fantastyczny": "fantastic",
    "lista": "list", "telewizja": "television",
    "gitara": "guitar", "muzyka": "music",
    "przyjeżdżać": "to arrive (by car, tram, train)",
    "dziewczynka": "little girl",
}


def title_of(story):
    md = story.with_name(story.name.replace(".story.txt", ".md"))
    head = md.read_text(encoding="utf-8").splitlines()[0] if md.exists() else ""
    m = re.search(r"—\s*(.+?)\s*(\(|$)", head)
    if not m:
        sys.exit(f"reading: {md.name}: no '# … — Title' heading to take the title from")
    return m.group(1)


def glosses():
    notes = json.loads((ROOT / "deck/notes.json").read_text(encoding="utf-8"))["notes"]
    cards = {n["word"]: n for n in notes if n.get("kind") != "form" and n.get("reviewed")}

    def look(head):
        if head in cards:
            return {"gloss": cards[head]["gloss"], "note": cards[head]["id"]}
        if head in FUNCTION_GLOSS:
            return {"gloss": FUNCTION_GLOSS[head]}
        return None
    return look


def build(story, look, sid=None, title=None, date=None, notes=None, phrases=None):
    """One story as the app wants it. A book part passes its own id, title
    and date (its file name carries none), its context notes, a list of
    (word, text), and the book's phrases, a list of (phrase, gloss).

    A word segment is [token, headword], extended for books to
    [token, headword, note, phrase]: note indexes "notes" (the note sits on
    the first token spelled like its word), phrase indexes "phrases" (every
    word of every occurrence of the phrase), either null when absent."""
    text = story.read_text(encoding="utf-8")
    body, _, block = text.partition("--- lemmas ---")
    lemmas = {}
    for line in block.splitlines():
        line = line.split("#", 1)[0]
        if "=" in line:
            tok, head = (x.strip() for x in line.split("=", 1))
            # a trailing "?" marks a word to guess (see storycheck); the app
            # still glosses it on a tap, and the tap count says whether he did
            lemmas[tok.lower()] = head.rstrip("?").strip()
    paras = []
    for p in body.split("--- pytania ---")[0].strip().split("\n\n"):
        if "(…)" in p:
            break
        segs, at = [], 0
        for m in WORD.finditer(p):
            if m.start() > at:
                segs.append([p[at:m.start()]])
            head = lemmas.get(m.group().lower())
            if head is None:
                sys.exit(f"reading: {story.name}: {m.group()!r} is not in the lemma block "
                         "— run storycheck")
            segs.append([m.group()] if head == "-" else [m.group(), head])
            at = m.end()
        if at < len(p):
            segs.append([p[at:]])
        paras.append(segs)
    heads = sorted({s[1] for p in paras for s in p if len(s) == 2})
    words, missing = {}, []
    for h in heads:
        g = look(h)
        if g:
            words[h] = g
        else:
            missing.append(h)
    if missing:
        sys.exit(f"reading: {story.name}: no gloss for {', '.join(missing)} — "
                 "add it to FUNCTION_GLOSS")
    qs = questions(story, dated=date)
    if not qs:
        sys.exit(f"reading: {story.name}: no questions")
    out = {"id": sid or story_id(story), "title": title or title_of(story),
           "date": date or story.name[:10], "paras": paras, "words": words,
           "questions": qs}
    if notes:
        segs = [s for p in paras for s in p if len(s) == 2]
        for i, (word, _) in enumerate(notes):
            hit = next((s for s in segs if s[0].lower() == word.lower()
                        and len(s) == 2), None)
            if hit is None:
                sys.exit(f"reading: {story.name}: note on {word!r}, but no such word "
                         "in the text (names cannot carry a note)")
            hit.append(i)
        out["notes"] = [text for _, text in notes]
    if phrases:
        used = []
        for p in paras:
            words = [s for s in p if len(s) >= 2]
            low = [s[0].lower() for s in words]
            for text, gloss in phrases:
                want = [w.lower() for w in WORD.findall(text)]
                for i in range(len(low) - len(want) + 1):
                    if low[i:i + len(want)] != want:
                        continue
                    if text not in [u["text"] for u in used]:
                        used.append({"text": text, "gloss": gloss})
                    idx = [u["text"] for u in used].index(text)
                    for s in words[i:i + len(want)]:
                        if len(s) == 4 and s[3] is not None:
                            sys.exit(f"reading: {story.name}: phrases overlap at {s[0]!r}")
                        while len(s) < 4:
                            s.append(None)
                        s[3] = idx
        if used:
            out["phrases"] = used
    return out


def story_id(path):
    return re.sub(r"^\d{4}-\d{2}-\d{2}-(homework-)?", "", path.name.replace(".story.txt", ""))


# ── books ────────────────────────────────────────────────────────────
# A book is a public-domain novel retold in parts, one folder under book/
# (see book/README.md). Its parts are story files in the usual format, with a
# glossary that grows part by part and context notes in notes.txt. A part goes
# live only when its id ("dyzma-01a") is in read/approved.txt, like a story.
BOOKS = ROOT / "book"
BOOKS_OUT = ROOT / "read" / "books.json"


def _lines(path):
    """Non-blank, non-comment lines, split on " | "."""
    out = []
    for n, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        parts = [x.strip() for x in raw.split(" | ")]
        if any(not x for x in parts):
            sys.exit(f"reading: {path.relative_to(ROOT)}:{n}: empty field: {raw!r}")
        out.append((n, parts))
    return out


def book_glossary(folder):
    """headword -> gloss. Wins over a card's gloss: a book uses words in senses
    the cards do not (drogi is "dear" in Panie drogi, not "expensive"), and a
    card's picture would then show the wrong one, so an entry here shows none."""
    path, gl = folder / "glossary.txt", {}
    for n, parts in _lines(path):
        if len(parts) != 2:
            sys.exit(f"reading: {path.relative_to(ROOT)}:{n}: want 'headword | gloss'")
        if parts[0] in gl:
            sys.exit(f"reading: {path.relative_to(ROOT)}:{n}: {parts[0]!r} twice")
        gl[parts[0]] = parts[1]
    return gl


def book_phrases(folder):
    """[(phrase, gloss)] for the whole book: idioms glossed as one unit."""
    path = folder / "phrases.txt"
    if not path.exists():
        return []
    out = []
    for n, parts in _lines(path):
        if len(parts) != 2:
            sys.exit(f"reading: {path.relative_to(ROOT)}:{n}: want 'phrase | gloss'")
        out.append(tuple(parts))
    return out


def book_notes(folder):
    """part stem -> [(word, note text)], in file order."""
    path, notes = folder / "notes.txt", {}
    if not path.exists():
        return notes
    for n, parts in _lines(path):
        if len(parts) != 3:
            sys.exit(f"reading: {path.relative_to(ROOT)}:{n}: want 'part | word | note'")
        notes.setdefault(parts[0], []).append((parts[1], parts[2]))
    return notes


def build_book(folder, look, approved, everything=False):
    """The book with its approved parts, or every part with everything=True
    (smoke.mjs and the preview use that; read/books.json never does)."""
    meta = json.loads((folder / "book.json").read_text(encoding="utf-8"))
    gl, notes, phrases = book_glossary(folder), book_notes(folder), book_phrases(folder)

    def look_book(head):
        return {"gloss": gl[head]} if head in gl else look(head)

    intro = [p.strip() for p in (folder / "intro.txt").read_text(encoding="utf-8")
             .split("\n\n") if p.strip()]
    stems = [Path(pt["file"]).name.replace(".story.txt", "") for pt in meta["parts"]]
    stray = set(notes) - set(stems)
    if stray:
        sys.exit(f"reading: {folder.name}/notes.txt names parts that do not exist: {sorted(stray)}")
    parts, used, used_ph = [], set(), set()
    for i, (pt, stem) in enumerate(zip(meta["parts"], stems), 1):
        sid = f"{folder.name}-{stem}"
        if not everything and sid not in approved:
            print(f"  waiting for approval, not published: {sid}")
            continue
        part = build(folder / pt["file"], look_book, sid=sid, title=pt["title"],
                     date="9999-12-31", notes=notes.get(stem), phrases=phrases)
        del part["date"]
        part.update({"n": i, "chapter": pt["chapter"]})
        used |= set(part["words"])
        used_ph |= {x["text"] for x in part.get("phrases", [])}
        parts.append(part)
    if everything:
        unused = sorted(set(gl) - used)
        if unused:
            print(f"  {folder.name}/glossary.txt: not used by any part: {', '.join(unused)}",
                  file=sys.stderr)
        unused = [t for t, _ in phrases if t not in used_ph]
        if unused:
            print(f"  {folder.name}/phrases.txt: not found in any part: {'; '.join(unused)}",
                  file=sys.stderr)
    return {"id": folder.name, "title": meta["title"], "author": meta["author"],
            "year": meta["year"], "intro": intro, "parts": parts}


def all_books(look, approved, everything=False):
    books = [build_book(f, look, approved, everything)
             for f in sorted(BOOKS.iterdir()) if (f / "book.json").exists()] \
        if BOOKS.exists() else []
    return [b for b in books if b["parts"]]


def main():
    look = glosses()
    approved = {l.split("#")[0].strip() for l in APPROVED.read_text(encoding="utf-8").splitlines()} - {""}
    if "--books-all" in sys.argv:
        # Every part, approved or not, as JSON on stdout: for smoke.mjs and a
        # local preview. Never written to read/.
        json.dump({"schema": 1, "books": all_books(look, approved, everything=True)},
                  sys.stdout, ensure_ascii=False)
        return 0
    cands = [s for s in sorted((ROOT / "lessons").glob("*.story.txt"))
             if s.name[:10] >= FIRST and "-sluchanie-" not in s.name
             and "--- pytania ---" in s.read_text(encoding="utf-8")]
    for s in cands:
        if story_id(s) not in approved:
            print(f"  waiting for approval, not published: {story_id(s)}")
    stories = [build(s, look) for s in cands if story_id(s) in approved]
    ids = [s["id"] for s in stories]
    if len(ids) != len(set(ids)):
        sys.exit(f"reading: duplicate story ids: {ids}")
    stories.sort(key=lambda s: (s["date"], s["id"]), reverse=True)
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({"schema": 1, "stories": stories}, ensure_ascii=False,
                              indent=1) + "\n", encoding="utf-8")
    for s in stories:
        n = sum(len(x) == 2 for p in s["paras"] for x in p)
        print(f"  {s['date']}  {s['title']:<14} {n} words, {len(s['words'])} headwords, "
              f"{len(s['questions'])} questions")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(stories)} stories)")

    books = all_books(look, approved)
    clash = {p["id"] for b in books for p in b["parts"]} & set(ids)
    if clash:
        sys.exit(f"reading: book part ids clash with story ids: {sorted(clash)}")
    BOOKS_OUT.write_text(json.dumps({"schema": 1, "books": books}, ensure_ascii=False,
                                    indent=1) + "\n", encoding="utf-8")
    for b in books:
        for pt in b["parts"]:
            n = sum(len(x) >= 2 for p in pt["paras"] for x in p)
            print(f"  {b['id']} {pt['n']:>2}. {pt['title']:<16} {n} words, "
                  f"{len(pt['words'])} headwords, {len(pt.get('notes', []))} notes, "
                  f"{len(pt['questions'])} questions")
    print(f"wrote {BOOKS_OUT.relative_to(ROOT)} ({len(books)} books, "
          f"{sum(len(b['parts']) for b in books)} parts)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
