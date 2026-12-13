#!/usr/bin/env python3
"""Listening episodes: one evenly paced mp3 per story, and the list the app reads.

    python3 tools/listen.py lessons/<date>-sluchanie-<slug>.story.txt          # dry run
    python3 tools/listen.py lessons/<date>-sluchanie-<slug>.story.txt --go     # synthesise
    python3 tools/listen.py --index                                            # rebuild the list only
    python3 tools/listen.py <story> --go --retake     # ask for a new take of the whole story
    python3 tools/listen.py <story> --go --voice Sarah  # read by another voice (audio.VOICES)
    python3 tools/listen.py <story> --go --per-sentence [--redo 3,7]   # the old way, see below

**The default since 2026-10-25 is one take of the whole story** (`main_whole`):
the per-character timestamps from /with-timestamps say where each sentence
ends, and the pause there is lengthened to SENT_GAP / PARA_GAP. The teacher
heard the sentence-by-sentence version as "a bunch of sentences stitched
together" — the tone reset and an in-breath came at every join — and chose
this one. Pauses *inside* a sentence are the voice's own: in "Ania mówi:
Dobrze!" the colon got almost none, which only splitting the line would fix.
The notes below describe the per-sentence mode, kept for comparison.

Writes `listen/<slug>.mp3` (served by the site, and the file to send by hand)
and rebuilds `listen/episodes.json` from every story whose mp3 exists. The list is
generated, never edited: the story file is the one source for the text and
the questions.

The story file is the usual storycheck format, with the questions in their
own section so storycheck covers their words too:

    Jest sobota. Jest rano. ...

    --- pytania ---

    Co pije Marek rano? | wodę | *kawę | lody      (* marks the right answer)

    --- lemmas ---
    ...

Run storycheck first.

**Each sentence's take is kept** in out/listen-parts/<slug>/NNN.mp3 with its
text beside it, and reused on the next run while the text is unchanged. A
TTS take is different every time and now and then comes back with a tap or
a glitch in it (episode 2, 2026-10-25); regenerating the whole episode to
fix one sentence throws away the good takes with the bad. `--redo` names the
sentences to take again; the run prints each sentence's start time in the
finished mp3, so "a tap at 0:23" maps to a number.

Every choice here was made by ear on 2026-10-21, on the first episode:

- **Voice River** (`SAz9YHcvj6GT2YYXdXww`). Antoni, the deck's sentence voice,
  sounded aggressive over a whole minute. Six calm premade voices were
  auditioned and River was picked. Cards keep Antoni, so the deck stays
  consistent.
- **One request per sentence**, joined with silence made here: SENT_GAP between
  sentences, PARA_GAP between paragraphs. Whole paragraphs in one request
  came out with the first sentences run together, and `<break>` tags only
  helped between paragraphs.
- **Each request carries its neighbours as `previous_text` / `next_text` and
  is pinned to Polish** (`eleven_turbo_v2_5`, `language_code: "pl"`). Splitting
  into sentences starved the model of context: "Sven kupuje lody" and
  "On kupuje ser" both came back read as English. A test of six variants
  showed either fix alone cured it; both are used.
- **Polish names only.** Even pinned to Polish and with context, "Swen" got an
  English W. Foreign names invite the model to switch language, so the
  listening stories have their own cast (Marek, Ania, their cat) rather than
  Sven and Ewa from the reading stories.
- **Speed 0.85.** Slow enough for a beginner, still natural.
- A dialogue tag stays with its line ("Idziemy do parku? pyta Ania.") so it
  is read as one utterance; dashes are dropped because they are not spoken.
"""
import argparse, base64, json, re, subprocess, sys, tempfile, urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import audio  # noqa: E402  (load_key, TTS_API)
from deckio import out_dir  # noqa: E402

VOICE = "SAz9YHcvj6GT2YYXdXww"   # River; main() replaces it with the episode's voice
DEFAULT_VOICE = "River"
MODEL = "eleven_turbo_v2_5"
SETTINGS = {"stability": 0.6, "similarity_boost": 0.75, "speed": 0.85}
SENT_GAP, PARA_GAP = 0.7, 1.5
TRIM = ("silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
        "silenceremove=start_periods=1:start_threshold=-50dB,areverse")


def sentences(path):
    body = path.read_text(encoding="utf-8").split("--- lemmas ---")[0]
    body = body.split("--- pytania ---")[0].strip()
    paras = []
    for p in body.split("\n\n"):
        p = re.sub(r"\s*—\s*", " ", p).strip()
        out = []
        for s in re.findall(r"[^.!?]+[.!?]", p):
            s = s.strip()
            if out and s[0].islower():      # dialogue tag: keep with its line
                out[-1] += " " + s
            else:
                out.append(s)
        paras.append(out)
    return paras

REPO = Path(__file__).resolve().parent.parent
LISTEN = REPO / "listen"


def slug_of(path):
    return re.sub(r"^\d{4}-\d{2}-\d{2}-sluchanie-", "", path.name.replace(".story.txt", ""))


# Question rules (2026-12-04, after a learner said the questions could be
# answered by matching words without understanding the story). The rules for
# writing them are in CLAUDE.md under "Story questions"; the mechanical ones are
# enforced here, so the app, the paper sheet and every tool see the same thing.
ORDER_MARK = "[order] "   # keep the options in written order (numbers, times)
COPY_RUN = 4              # a right answer copying this many words in a row is flagged
RULES_FROM = "2026-12-04" # stories before this were written to the old habit


def option_order(q, opts):
    """The order options are shown in: a shuffle seeded on the question and its
    options, so it is the same on screen, on paper and after a reload, and it
    does not depend on where the star was written. Until 2026-12-04 options
    were shown as written, and the right one was written first in 110 of 169
    questions."""
    import hashlib, random
    seed = hashlib.sha256("\x00".join([q, *sorted(opts)]).encode("utf-8")).hexdigest()
    idx = list(range(len(opts)))
    random.Random(seed).shuffle(idx)
    return idx


def _words(s):
    return re.findall(r"[^\W\d_]+", s.lower())


def copied_run(answer, story_text, n=COPY_RUN):
    """The first run of n words the answer shares with the story, else None."""
    a, s = _words(answer), _words(story_text)
    grams = {tuple(s[i:i + n]) for i in range(len(s) - n + 1)}
    for i in range(len(a) - n + 1):
        if tuple(a[i:i + n]) in grams:
            return " ".join(a[i:i + n])
    return None


def questions(path, warn=None, dated=None):
    """One per line: question | option | *right option | option. Exactly one
    star per line, at least two options, or this refuses.

    Options come back shuffled (option_order) unless the line starts with
    ORDER_MARK. For stories dated RULES_FROM or later, a right answer that
    copies COPY_RUN words in a row from the story is reported to `warn`
    (a list) or printed: it should say the same thing in other words."""
    text = path.read_text(encoding="utf-8")
    body = text.split("--- lemmas ---")[0]
    if "--- pytania ---" not in body:
        return []
    story, qpart = body.split("--- pytania ---", 1)
    # Book parts carry no date in their file name; reading.py passes one.
    new_rules = (dated or path.name[:10]) >= RULES_FROM
    out = []
    for line in qpart.strip().splitlines():
        if not line.strip():
            continue
        keep = line.startswith(ORDER_MARK)
        if keep:
            line = line[len(ORDER_MARK):]
        q, *opts = [x.strip() for x in line.split("|")]
        stars = [i for i, o in enumerate(opts) if o.startswith("*")]
        if len(opts) < 2 or len(stars) != 1:
            sys.exit(f"listen: {path.name}: needs 2+ options and exactly one *: {line}")
        opts = [o.lstrip("*").strip() for o in opts]
        if new_rules:
            run = copied_run(opts[stars[0]], story)
            if run:
                msg = (f"{path.name}: the answer to {q!r} copies the story "
                       f"word for word ({run!r}); say it in other words")
                if warn is None:
                    print("  ! " + msg)
                else:
                    warn.append(msg)
        order = list(range(len(opts))) if keep else option_order(q, opts)
        out.append({"q": q, "options": [opts[i] for i in order],
                    "answer": order.index(stars[0])})
    return out


def episode_words(story):
    """The words of the story a learner might need glossed, in order of first use.

    For the box at the top of an episode page (2026-12-10). Each headword
    maps to {"gloss", "note"?}: "note" only when it has an approved card,
    so the app can judge from the learner's own card state whether it is new
    to them or still shaky, and show the card's picture and recording on a
    tap. A word with no approved card yet is "new" to everyone and gets a
    plain gloss. Names ("-") and grammar words (flashcard: no in vocab.csv)
    are left out: they are not what the box is for.

    Glosses come from the card, else from reading.FUNCTION_GLOSS, never from
    vocab.csv's notes column (see the Reading section of CLAUDE.md). A word
    with neither fails the build, as it does in reading.py.
    """
    import csv
    from reading import FUNCTION_GLOSS, WORD
    text = story.read_text(encoding="utf-8")
    body, _, block = text.partition("--- lemmas ---")
    lemmas = {}
    for line in block.splitlines():
        line = line.split("#", 1)[0]
        if "=" in line:
            tok, head = (x.strip() for x in line.split("=", 1))
            lemmas[tok.lower()] = head.rstrip("?").strip()
    with open(REPO / "deck/vocab.csv", encoding="utf-8") as f:
        grammar = {r["word"] for r in csv.DictReader(f) if r["flashcard"] == "no"}
    notes = json.loads((REPO / "deck/notes.json").read_text(encoding="utf-8"))["notes"]
    cards = {n["word"]: n for n in notes if n.get("kind") != "form"}
    out, missing = {}, []
    for m in WORD.finditer(body.split("--- pytania ---")[0]):
        head = lemmas.get(m.group().lower())
        if head is None:
            sys.exit(f"listen: {story.name}: {m.group()!r} is not in the lemma block — run storycheck")
        if head == "-" or head in grammar or head in out:
            continue
        n = cards.get(head)
        if n and n.get("reviewed"):
            out[head] = {"gloss": n["gloss"], "note": n["id"]}
        elif n:
            out[head] = {"gloss": n["gloss"]}
        elif head in FUNCTION_GLOSS:
            out[head] = {"gloss": FUNCTION_GLOSS[head]}
        else:
            missing.append(head)
    if missing:
        sys.exit(f"listen: {story.name}: no gloss for {', '.join(missing)} — "
                 "card it or add it to FUNCTION_GLOSS in tools/reading.py")
    return out


FOLD = str.maketrans("ąćęłńóśźżĄĆĘŁŃÓŚŹŻ", "acelnoszzACELNOSZZ")


def title_of(slug, body):
    """The episode's title, with its Polish letters back.

    The slug is ASCII by necessity, so "10-snieg" read straight off it came out
    as "Snieg" on the page, which the teacher caught (2026-12-10). Each slug
    word is matched to a word of the story that folds to the same letters,
    and spelled as the story spells it. A slug word the story never uses
    (none so far) is kept as it is.
    """
    words = {w.lower().translate(FOLD): w.lower() for w in re.findall(r"[^\W\d_]+", body)}
    parts = [words.get(p, p) for p in re.sub(r"^\d+-", "", slug).split("-")]
    return " ".join(parts).capitalize()


def write_index():
    """listen/episodes.json from every story whose mp3 is in listen/. Newest first."""
    eps = []
    for story in sorted((REPO / "lessons").glob("*-sluchanie-*.story.txt")):
        slug = slug_of(story)
        mp3 = LISTEN / f"{slug}.mp3"
        if not mp3.exists():
            continue
        dur = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                              "-of", "csv=p=0", mp3], capture_output=True, text=True).stdout.strip()
        body = story.read_text(encoding="utf-8").split("--- lemmas ---")[0]
        title = title_of(slug, body)
        text = [p.strip() for p in body.split("--- pytania ---")[0].strip().split("\n\n")]
        eps.append({"id": slug, "title": title, "date": story.name[:10],
                    "audio": f"listen/{slug}.mp3", "seconds": round(float(dur)),
                    "text": text, "questions": questions(story),
                    "words": episode_words(story)})
    eps.sort(key=lambda e: (e["date"], e["id"]), reverse=True)
    (LISTEN / "episodes.json").write_text(
        json.dumps({"schema": 1, "episodes": eps}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8")
    print(f"wrote listen/episodes.json ({len(eps)} episode(s))")


def synth(key, text, prev, nxt):
    body = {"text": text, "model_id": MODEL, "language_code": "pl",
            "voice_settings": SETTINGS}
    if prev:
        body["previous_text"] = prev
    if nxt:
        body["next_text"] = nxt
    req = urllib.request.Request(audio.TTS_API + VOICE, data=json.dumps(body).encode(),
                                 headers={"xi-api-key": key, "Content-Type": "application/json",
                                          "Accept": "audio/mpeg"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def stray_tail(path):
    """Where a take should end if it closes on a stray blip, else None.

    Some takes come back with a click or breath after the speech has ended:
    a gap of silence, then 20-80 ms of sound at the very end of the file.
    The -50 dB trim keeps it, so it lands just before the pause and is heard
    as a tap (episode 2, 2026-10-25: five of 21 takes). Speech never ends
    that way, so a final burst under SHORT seconds after a gap of at least
    GAP seconds is cut at the start of the gap."""
    SHORT, GAP, BLIP_DB = 0.12, 0.08, -40
    out = subprocess.run(["ffmpeg", "-i", path, "-af", "silencedetect=n=-45dB:d=%s" % GAP,
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", out)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", out)]
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                "-of", "csv=p=0", path], capture_output=True, text=True).stdout)
    # the last silence that closes before the file does, and what follows it
    gaps = [(st, en) for st, en in zip(starts, ends) if en < dur - 0.005]
    if not (gaps and dur - gaps[-1][1] < SHORT and gaps[-1][0] > 0.3):
        return None
    # silencedetect also "ends" a silence at the end of the file; only a tail
    # that is actually loud is a blip
    out = subprocess.run(["ffmpeg", "-i", path, "-af",
                          f"atrim=start={gaps[-1][1]},astats=metadata=1,"
                          "ametadata=print:key=lavfi.astats.Overall.Peak_level:file=-",
                          "-f", "null", "-"], capture_output=True, text=True).stdout
    peaks = [float(x) for x in re.findall(r"Peak_level=(-?[\d.]+)", out)]
    return gaps[-1][0] if peaks and max(peaks) > BLIP_DB else None


def whole_take(key, paras):
    """The whole story in one request, with per-character timestamps.

    Returns (mp3 bytes, [(sentence, start_s, end_s), ...], [para index per
    sentence]). One take keeps the voice's tone and breathing continuous;
    the timestamps say where each sentence ends so the pauses can be made
    as long as a beginner needs."""
    text, spans, para_of = "", [], []
    for pi, p in enumerate(paras):
        for si, sent in enumerate(p):
            if text:
                text += "\n\n" if si == 0 else " "
            spans.append((len(text), len(text) + len(sent)))
            para_of.append(pi)
            text += sent
    body = {"text": text, "model_id": MODEL, "language_code": "pl", "voice_settings": SETTINGS}
    req = urllib.request.Request(audio.TTS_API + VOICE + "/with-timestamps", data=json.dumps(body).encode(),
                                 headers={"xi-api-key": key, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        res = json.load(r)
    al = res["alignment"]
    if "".join(al["characters"]) != text:
        sys.exit("listen: the timestamps do not line up with the text sent; nothing written")
    st, en = al["character_start_times_seconds"], al["character_end_times_seconds"]
    times = [(s_, st[a], en[b - 1]) for (a, b), s_ in zip(spans, [x for p in paras for x in p])]
    return base64.b64decode(res["audio_base64"]), times, para_of


def ff(*args):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *args], check=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("story", type=Path, nargs="?")
    ap.add_argument("--go", action="store_true")
    ap.add_argument("--index", action="store_true", help="rebuild listen/episodes.json only")
    ap.add_argument("--redo", default="", help="sentence numbers to take again, e.g. 3,7")
    ap.add_argument("--per-sentence", action="store_true", help="the old way: one request per sentence")
    ap.add_argument("--retake", action="store_true", help="ask for a new take of the whole story")
    ap.add_argument("--voice", help="who reads it, a name from audio.VOICES; "
                    "remembered per episode in listen/voices.json (default River)")
    a = ap.parse_args()
    if a.index:
        write_index()
        return 0
    if not a.story:
        ap.error("give a story file, or --index")
    paras = sentences(a.story)
    # Each episode's voice is remembered in listen/voices.json (2026-12-02), so
    # a later --redo or --retake keeps it without anyone having to recall it.
    # Episodes made before that file existed are River, the default.
    global VOICE
    vpath = LISTEN / "voices.json"
    vmap = json.loads(vpath.read_text(encoding="utf-8")) if vpath.exists() else {}
    slug = slug_of(a.story)
    name = a.voice or vmap.get(slug, DEFAULT_VOICE)
    if name not in audio.VOICES:
        sys.exit(f"listen: unknown voice {name!r}; known: {', '.join(audio.VOICES)}")
    # The voice an existing episode was made in: listed, or River from before.
    current = vmap.get(slug, DEFAULT_VOICE if (LISTEN / f"{slug}.mp3").exists() else None)
    if current and name != current and not a.retake:
        sys.exit(f"listen: {slug} is read by {current}; add --retake to re-record it as {name}")
    if a.per_sentence and current and name != current:
        sys.exit("listen: --per-sentence caches takes without their voice; change voice in the default mode")
    VOICE = audio.VOICES[name][0]
    print(f"voice: {name}")
    if a.go and (slug in vmap or name != DEFAULT_VOICE):
        vmap[slug] = name
        vpath.write_text(json.dumps(dict(sorted(vmap.items())), indent=2) + "\n", encoding="utf-8")
    if not a.per_sentence:
        return main_whole(a, paras)
    qs = questions(a.story)
    flat = [s for p in paras for s in p]
    slug = slug_of(a.story)
    dest = LISTEN / f"{slug}.mp3"
    parts_dir = out_dir("listen-parts") / slug
    redo = {int(x) for x in a.redo.split(",") if x.strip()}
    bad = [n for n in redo if not 1 <= n <= len(flat)]
    if bad:
        sys.exit(f"listen: --redo {bad}: there are {len(flat)} sentences")
    def cached(i):
        mp3, txt = parts_dir / f"{i + 1:03d}.mp3", parts_dir / f"{i + 1:03d}.txt"
        return (i + 1 not in redo and mp3.exists() and txt.exists()
                and txt.read_text(encoding="utf-8") == flat[i])
    todo = [i for i in range(len(flat)) if not cached(i)]
    print(f"{len(flat)} sentences, {sum(map(len, flat))} characters spoken; "
          f"{len(todo)} to synthesise ({sum(len(flat[i]) for i in todo)} characters), "
          f"{len(flat) - len(todo)} kept from the last run")
    n = 0
    for p in paras:
        print("  " + " | ".join(f"{n + j + 1}. {x}" for j, x in enumerate(p)))
        n += len(p)
    print(f"{len(qs)} question(s)")
    if not a.go:
        print(f"\ndry run. Re-run with --go to write {dest}")
        return 0
    key = audio.load_key() if todo else None
    parts_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        ff("-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", str(SENT_GAP), td / "s.wav")
        ff("-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", str(PARA_GAP), td / "p.wav")
        parts, i, t, timeline = [], 0, 0.0, []
        def secs(f):
            return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                         "-of", "csv=p=0", f], capture_output=True, text=True).stdout)
        for pi, p in enumerate(paras):
            for si, s in enumerate(p):
                raw = parts_dir / f"{i + 1:03d}.mp3"
                if i in todo:
                    prev = " ".join(flat[max(0, i - 2):i]) or None
                    nxt = " ".join(flat[i + 1:i + 3]) or None
                    raw.write_bytes(synth(key, s, prev, nxt))
                    (parts_dir / f"{i + 1:03d}.txt").write_text(s, encoding="utf-8")
                wav = td / f"{i:03d}.wav"
                cut = stray_tail(raw)
                if cut is not None:
                    print(f"  {i + 1:>2}: stray sound after the speech, cut at {cut:.2f}s")
                ff("-i", raw, "-af", (f"atrim=0:{cut}," if cut is not None else "") + TRIM
                   , "-ar", "44100", "-ac", "1", wav)
                timeline.append((i + 1, t, s, i in todo))
                t += secs(wav)
                parts.append(wav)
                if si < len(p) - 1:
                    parts.append(td / "s.wav"); t += SENT_GAP
                i += 1
            if pi < len(paras) - 1:
                parts.append(td / "p.wav"); t += PARA_GAP
        for num, start, s, new in timeline:
            print(f"  {num:>2}  {int(start // 60)}:{start % 60:04.1f}  {'new ' if new else 'kept'}  {s}")
        (td / "list.txt").write_text("".join(f"file '{x}'\n" for x in parts))
        dest.parent.mkdir(parents=True, exist_ok=True)
        ff("-f", "concat", "-safe", "0", "-i", td / "list.txt",
           "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "44100", "-b:a", "128k", dest)
    dur = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", dest], capture_output=True, text=True).stdout.strip()
    print(f"wrote {dest}  ({float(dur):.0f} s)")
    write_index()
    return 0


def main_whole(a, paras):
    """One take, then the pause after each sentence lengthened to SENT_GAP or
    PARA_GAP. Each cut sits just after the sentence's last sound, so an
    in-breath stays where the voice put it, before the next sentence."""
    flat = [x for p in paras for x in p]
    slug = slug_of(a.story)
    dest = LISTEN / f"{slug}.mp3"
    parts_dir = out_dir("listen-parts") / slug
    cache = parts_dir / "whole.json"
    text_key = json.dumps(paras, ensure_ascii=False)
    have = (not a.retake and cache.exists()
            and json.loads(cache.read_text(encoding="utf-8")).get("paras") == text_key
            and json.loads(cache.read_text(encoding="utf-8")).get("voice", audio.VOICES[DEFAULT_VOICE][0]) == VOICE)
    print(f"{len(flat)} sentences, {sum(map(len, flat))} characters; "
          + ("reusing the saved take" if have else "one new take"))
    if not a.go:
        print(f"\ndry run. Re-run with --go to write {dest}")
        return 0
    parts_dir.mkdir(parents=True, exist_ok=True)
    if have:
        saved = json.loads(cache.read_text(encoding="utf-8"))
        mp3, times, para_of = base64.b64decode(saved["mp3"]), saved["times"], saved["para_of"]
    else:
        mp3, times, para_of = whole_take(audio.load_key(), paras)
        cache.write_text(json.dumps({"paras": text_key, "voice": VOICE, "times": times, "para_of": para_of,
                                     "mp3": base64.b64encode(mp3).decode()}), encoding="utf-8")
    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        (td / "take.mp3").write_bytes(mp3)
        ff("-i", td / "take.mp3", "-ar", "44100", "-ac", "1", td / "take.wav")
        cuts, adds = [0.0], []
        for i in range(len(times) - 1):
            end, nxt = times[i][2], times[i + 1][1]
            gap = max(0.0, nxt - end)
            cuts.append(end + min(0.06, gap / 2))
            want = PARA_GAP if para_of[i + 1] != para_of[i] else SENT_GAP
            adds.append(max(0.0, want - gap))
        parts, t, line = [], 0.0, []
        for i, c in enumerate(cuts):
            seg = td / f"{i:03d}.wav"
            end = f":end={cuts[i + 1]}" if i + 1 < len(cuts) else ""
            ff("-i", td / "take.wav", "-af", f"atrim=start={c}{end},asetpts=PTS-STARTPTS", seg)
            parts.append(seg)
            line.append((i + 1, t + (times[i][1] - c if i else 0), flat[i]))
            t += (cuts[i + 1] - c) if i + 1 < len(cuts) else 0
            if i < len(adds) and adds[i] > 0:
                sil = td / f"s{i:03d}.wav"
                ff("-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", f"{adds[i]:.3f}", sil)
                parts.append(sil)
                t += adds[i]
        (td / "list.txt").write_text("".join(f"file '{x}'\n" for x in parts))
        dest.parent.mkdir(parents=True, exist_ok=True)
        ff("-f", "concat", "-safe", "0", "-i", td / "list.txt",
           "-af", "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5:LRA=11",
           "-ar", "44100", "-b:a", "128k", dest)
    for num, start, sent in line:
        print(f"  {num:>2}  {int(start // 60)}:{start % 60:04.1f}  {sent}")
    print(f"wrote {dest}")
    write_index()
    return 0


if __name__ == "__main__":
    sys.exit(main())
