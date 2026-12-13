/* Render every card face and every ear trial against the real deck, in node.
 *
 *     node tools/smoke.mjs
 *
 * `node --check` only parses; it will happily pass a file that calls a
 * function which no longer exists. That is not hypothetical — an edit once
 * deleted the whole rendering block and the app got as far as the Start
 * button before dying on a missing `side()`. This catches that class of
 * fault by actually running the render functions.
 *
 * The code is sliced out of index.html rather than copied, so the test
 * cannot drift from the app. If the markers move, this fails loudly.
 */
import fs from "fs";
import { execFileSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const src = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const deck = JSON.parse(fs.readFileSync(path.join(ROOT, "deck/notes.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "ear/manifest.json"), "utf8"));

/* Each slice is [from, to); `to` is left out of the slice. */
const SLICES = [
  ["const WORDS = {", "/* ── end of ear content ──"],
  ["const cardKey = (noteId, type) =>", "/* Daily intake:"],
  ["const UNLOCK_REPS = ", "/* At most one *new* card per note per day."],
  ["const FUZZ = 0.05;", "/* ── load, build today's queue ──"],
  ["function bankOrder(cards){", "/* ── end of bank order ──"],
  ['const barEl = $("#bar");', "function grade(g){"],
  ["/* ══ ear training ══", "/* ══ boot ══"],
];
const cut = ([from, to]) => {
  const a = src.indexOf(from), b = src.indexOf(to);
  if (a < 0 || b < 0 || b < a) {
    console.error(`smoke: cannot find slice markers in index.html\n` +
                  `  looked for ${JSON.stringify(from)} and ${JSON.stringify(to)}`);
    process.exit(1);
  }
  return src.slice(a, b);
};

/* A DOM element stub rich enough for the render paths: they set innerHTML,
   toggle classes, read children and attach listeners, and nothing else. */
const el = () => ({
  innerHTML: "", textContent: "", className: "", disabled: false,
  style: {}, dataset: {},
  classList: { add(){}, remove(){}, toggle(){} },
  firstElementChild: { style: {} },
  children: new Proxy({}, { get: () => ({ className: "" }) }),
  addEventListener(){}, querySelectorAll: () => [], querySelector: () => el(),
});

const stubs = `
const MS_DAY = 86400000;
const today = () => t;
const t = (() => { const d = new Date(); d.setHours(0,0,0,0); return d.getTime(); })();
/* False, because unlocked() is now sliced in for real and its first line is
   an early return on TEST_MODE — with it on, the maturity gate would be
   stubbed out by another name. TEST_MODE appears nowhere else inside any
   slice, so nothing else changes. (No backticks in here: this whole block
   is a template literal.) */
const TEST_MODE = false;
const NOTES = ${JSON.stringify(Object.fromEntries(deck.notes.map(n => [n.id, n])))};
const allCards = ${JSON.stringify(deck.notes.flatMap(n =>
  (n.cards || []).map(c => `${n.id}__${c}`)))};
let cardStates = {}, reviewLog = [], fresh = [], lockedCount = 0;
let earStates = {}, doneDays = {}, hintOpens = {}, listenStates = {}, readingStates = {};
let nudges = {};
let queue = [], current = null, revealed = false, writeError = null, earLoadError = null;
const dueCards = [];
let vocabLight = false;
let writeChain = Promise.resolve(), docExists = false;
const docRef = {}, arrayUnion = (...a) => a, FieldPath = function(){};
const READ_ONLY = true, PEEK = false;
const write = { set: async () => {}, update: async () => {} };
const updateDoc = async () => {}, firstWrite = async () => {};
const logBytes = () => JSON.stringify(reviewLog).length;
let rndSeed = 12345;
const rand = () => (rndSeed = (rndSeed * 1103515245 + 12345) % 2147483648) / 2147483648;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Also the preloader's cache-warming call, so preloads still register.
const fetch = async (u) => { if (u) asked.push(u);
  return { ok: true, json: async () => (${JSON.stringify(manifest)}) }; };
let html = "";
const appEl = { set innerHTML(v){ html = v; }, get innerHTML(){ return html; },
  appendChild(el){ html += (el && el.innerHTML) || ''; },
  querySelectorAll: () => [], querySelector: () => ${"({ children: new Proxy({}, { get: () => ({ className: \"\" }) }) })"} };
const countEl = { textContent: "" };
const document = { createElement: () => ({ className: '', id: '', innerHTML: '',
  addEventListener(){}, querySelectorAll: () => [],
  querySelector: () => ({ addEventListener(){} }),
  remove(){}, appendChild(){} }), body: { appendChild(){} } };
const _stub = ${el.toString()};
const $ = sel => sel === "#bar" ? _barStub : _stub();
const _barStub = { className: "", firstElementChild: { style: {} } };
const asked = [];
const Image = function(){ return { set src(v){ asked.push(v); } }; };
const Audio = function(){ let _s = ""; return {
  play: () => Promise.resolve(), pause: () => {}, preload: "", currentTime: 0,
  set src(v){ _s = v; asked.push(v); }, get src(){ return _s; } }; };
const location = { href: "https://example.test/" };
const history = { state: null, pushState(st){ this.state = st; }, back(){ this.state = null; }, replaceState(){} };
const addEventListener = () => {};
const URL = globalThis.URL;
const grade = () => {};
const renderWarning = () => {};
const renderCard_ = null;
`;

const mod = `${stubs}
${SLICES.map(cut).join("\n")}
export { renderDone, renderLanding, startEar, earPlan, nextEarTrial, answerEar, startVocab, vocabPending , TASK, SUBTASK };
export const state = () => ({ html, PAIRS, livePairs, earQueue, earIdx, earStates, queue, doneDays, vocabLight });
export const requested = () => asked;
export { bankOrder, introducible, interleave, NOTES, openHint, hintOpens, HINT_SETS };
export { cardRetired, RETIRE_IVL, stats, cardStates };
export { schedule, fuzzDays, FUZZ };
export { WORDS };
export { requeue, isPractice, RELEARN_SHORT, RELEARN_LONG, RELEARN_GAP };
export const relearnSize = () => relearn.size;
export const setQueue = q => { queue = q; relearn = new Map(); };
export { renderEpisode, renderListenList, questionsHtml, newStories, listenStates, episodeWordsHtml, wordStatus };
export const setEpisodes = e => { EPISODES = e; };
export { nudgeListening };
export const setNudges = v => { nudges = v; };
export { renderStory, renderReadList, storyHtml, wordPopHtml, readingStates };
export const setStories = s => { STORIES = s; };
export { renderBook, renderBookIntro };
export const setBooks = b => { BOOKS = b; };
export { unlocked, UNLOCK_REPS, extraPlan };
export { typicalSession, catchUp, CATCHUP_RATIO, reviewLog };
export const forgetPreloads = () => { preloaded.clear(); asked.length = 0; };
export const seed = (due, nw) => { dueCards.length = 0; dueCards.push(...due);
  fresh.length = 0; fresh.push(...nw); queue = [...due, ...nw]; };
export function face(key, side){
  current = key; queue = [key]; revealed = false;
  renderCard();
  if (side === "back") { revealed = false; showBack(); }
  return html;
}`;

const tmp = path.join(ROOT, ".smoke.mjs");
fs.writeFileSync(tmp, mod);
let fail = 0;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) fail++; };

try {
  const m = await import("file://" + tmp);
  for (const n of deck.notes) {
    for (const type of (n.cards || []).filter(c => c !== "listening" || n.audio)) {
      for (const which of ["front", "back"]) {
        let out;
        try {
          out = m.face(`${n.id}__${type}`, which);
        } catch (e) {
          check(false, `${n.id} ${type} ${which} threw: ${e.message}`);
          continue;
        }
        check(out.length > 0 && !out.includes("undefined") && !out.includes("[object"),
              `${n.id} ${type} ${which} renders cleanly`);
        // The IPA tie bar drew as boxes on Evert's phone (2026-12-11).
        if (out.includes("\u0361")) check(false, `${n.id} ${type} ${which} shows an IPA tie bar`);
      }
    }
  }
  // The whole point of the layouts: a front must not leak its own answer.
  // Compare visible text only — attributes and class names produce false
  // positives ("play-big" contains the gloss of duży) — and compare whole
  // words, not substrings: the listening card's own instruction, "This card
  // is sound only", contains the gloss of samochód.
  // Strip the fixed chrome first. Every listening front carries "What does
  // this word mean?", which contains the gloss of słowo; every card carries
  // its task line. Boilerplate is not a leak, and leaving it in makes the
  // check fire on whichever note happens to collide with the instructions.
  const chrome = [...Object.values(m.TASK), ...Object.values(m.SUBTASK)];
  const text = h => chrome.reduce((s, c) => s.split(c).join(" "),
                                  h.replace(/<[^>]*>/g, " "));
  const toks = s => s.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  const says = (haystack, phrase) => {
    const hay = toks(haystack), want = toks(phrase);
    return want.length > 0 &&
      hay.some((_, i) => want.every((w, j) => hay[i + j] === w));
  };
  const englishInGlosses = new Set(deck.notes.flatMap(n => toks(n.gloss || "")));
  const otherHeads = [...new Set(deck.notes.filter(n => n.kind !== "form").map(n => n.word))]
    .filter(w => w !== "nie" && !englishInGlosses.has(w.toLowerCase()));
  // parts (na + prawda) are back-only on every type, and must reach the back.
  for (const n of deck.notes.filter(n => n.parts)) {
    for (const t of n.cards || []) {
      check(!m.face(`${n.id}__${t}`, "front").includes('class="parts"'),
            `${n.id} ${t} front hides parts`);
      if (t !== "form")
        check(m.face(`${n.id}__${t}`, "back").includes('class="parts"'),
              `${n.id} ${t} back shows parts`);
    }
  }
  // back_note (the plural is uszy) is about the answer's form: backs only.
  for (const n of deck.notes.filter(n => n.back_note)) {
    for (const t of n.cards || []) {
      check(!says(text(m.face(`${n.id}__${t}`, "front")), n.back_note),
            `${n.id} ${t} front hides back_note`);
      if (t !== "form")
        check(says(text(m.face(`${n.id}__${t}`, "back")), n.back_note),
              `${n.id} ${t} back shows back_note`);
    }
  }
  for (const n of deck.notes) {
    // Skipped where the English gloss IS the Polish word (park, park) — the
    // card is fine, the string check simply cannot tell them apart.
    if ((n.cards || []).includes("production") && n.gloss !== n.word) {
      const f = text(m.face(`${n.id}__production`, "front"));
      check(!says(f, n.word), `${n.id} production front hides the word`);
      // ...and the form the gap wants, which is not always the headword. The
      // check above passed "the plural is uszy" above "Pies ma duże ___."
      const ans = (n.sentence || {}).answer;
      if (ans && ans.toLowerCase() !== n.word.toLowerCase())
        check(!says(f, ans), `${n.id} production front hides the gap's answer`);
    }
    // A production front's note never names another Polish word (2026-12-04,
    // the teacher's rule). "One trip, right now, is iść" on chodzić's front
    // turns the card into "the other one from iść": he answers from the pair,
    // not from the meaning. The front separates by meaning or by Dutch; the
    // rival goes in back_note, where seeing it after answering is useful.
    // Exempt: nie ("always with nie" is grammar, not a rival), and headwords
    // spelled like an English word in some gloss (list, film, park), which
    // the string check cannot tell from the English.
    if ((n.cards || []).includes("production") && n.note) {
      const named = otherHeads.filter(w => w !== n.word && says(n.note, w));
      check(named.length === 0,
            `${n.id} production front names no other Polish word` +
            (named.length ? ` (names ${named.join(", ")})` : ""));
    }
    if ((n.cards || []).includes("listening") && n.audio) {
      const f = text(m.face(`${n.id}__listening`, "front"));
      check(!says(f, n.word) && !says(f, n.gloss),
            `${n.id} listening front hides word and gloss`);
    }
  }

  // ── ear training ────────────────────────────────────────────────
  const s0 = m.state();
  check(s0.PAIRS.length > 0, `${s0.PAIRS.length} minimal pairs derived from SETS`);
  check(s0.livePairs.length > 0, `${s0.livePairs.length} of them have recordings`);
  check(s0.PAIRS.every(p => p.length === 2), "every trial is a two-way choice");
  // A minimal pair differs in the sibilant and nothing else. The letters
  // around it must match (bar a name's capital), or something else, usually
  // the vowel, gives the answer away: czy/ci, leci/leczy and kosi/koszy were
  // live for months like that. Before i/y it cannot be done at all, because
  // ś/ć take [i] and sz/cz take [ɨ].
  const around = id => [m.WORDS[id].w[0].toLowerCase(), m.WORDS[id].w[2]].join("|");
  const notMinimal = s0.PAIRS.filter(([a, b]) => around(a) !== around(b));
  check(notMinimal.length === 0,
        "every ear pair differs only in its sibilant" +
        (notMinimal.length ? `: not ${notMinimal.map(p => p.join("/")).join(", ")}` : ""));

  // Drive a whole session: the queue builder, every trial face, grading,
  // the trailing window, and the closing screen.
  m.startEar();
  let guard = 0;
  while (m.state().earIdx < m.state().earQueue.length && guard++ < 200) {
    const st = m.state();
    const tr = st.earQueue[st.earIdx];
    const out = st.html;
    check(out.includes("opt-word") && !out.includes("undefined") && !out.includes("\u0361"),
          `ear ${tr.key} trial renders cleanly, no IPA tie bar`);
    // Alternate right and wrong so both feedback paths and both branches of
    // the retirement rule get exercised.
    m.answerEar(st.earIdx % 2 ? tr.other : tr.target);
    m.nextEarTrial();
  }
  check(guard < 200, "ear session terminates");
  check(m.state().html.includes("done-h"), "ear closing screen renders");
  check(Object.keys(m.state().earStates).length > 0, "ear state was recorded");

  // ── the "just reviews" session ──────────────────────────────────
  const due = deck.notes.slice(0, 3).map(n => `${n.id}__recognition`);
  const nw  = deck.notes.slice(3, 5).map(n => `${n.id}__recognition`);
  m.seed(due, nw);
  m.renderLanding();
  check(m.state().html.includes("go-light"), "landing offers the light session");
  m.startVocab(true);
  check(m.state().queue.length === due.length &&
        nw.every(k => !m.state().queue.includes(k)), "light session drops the new cards");
  m.startVocab(false);
  check(m.state().queue.length === due.length + nw.length, "full session keeps them");

  // Offered only when there is both something to review and something to skip.
  m.seed(due, []);
  m.renderLanding();
  check(!m.state().html.includes("go-light"), "no light option when nothing new is due");
  m.seed([], nw);
  m.renderLanding();
  check(!m.state().html.includes("go-light"), "no light option when nothing is due to review");

  // A finished light session must not re-offer the new cards after a reload:
  // they are still sitting in `fresh`, so only `done` can suppress them.
  m.seed(due, nw);
  const day = String((() => { const d = new Date(); d.setHours(0,0,0,0); return d.getTime(); })());
  check(m.vocabPending() > 0, "vocab is pending before the session");
  m.state().doneDays[day] = ["vocab-light"];
  check(m.vocabPending() === 0, "a finished light session suppresses the new cards");
  m.renderLanding();
  check(m.state().html.includes("reviews only"), "landing says it was reviews only");
  delete m.state().doneDays[day];

  /* Module-scope ordering. Everything above runs against slices with the
     loader stubbed, so the real boot order — which top-level `let` is
     evaluated before which assignment — is never exercised here. It broke:
     extraRuns was declared with the session state and assigned by the loader
     two hundred lines earlier, and the page died on load with "can't access
     lexical declaration before initialization". Nothing caught it but the
     student's browser. */
  const raw = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const lines = raw.split("\n");
  const declaredAt = name => lines.findIndex(
    l => new RegExp(`^\\s*(let|const|var)\\s+${name}\\b`).test(l));
  let tdz = [];
  lines.forEach((l, i) => {
    const m = l.match(/^\s*([A-Za-z_$][\w$]*)\s*=\s*docExists\s*\?/);
    if (!m) return;
    const d = declaredAt(m[1]);
    if (d < 0 || d > i) tdz.push(`${m[1]} (assigned line ${i + 1}, declared ${d + 1})`);
  });
  /* One module scope, two halves. `retired` already meant pair retirement in
     the ear trainer when card retirement wanted the same name, and a repeat
     top-level declaration is a SyntaxError that kills the page on load — not
     a shadowed variable, the whole app.

     Where two clashing functions both land in a slice, importing the module
     above throws first and this never runs. It earns its place on the rest:
     grade(), stats(), the queue build and the loader are in no slice at all,
     so a duplicate there would reach the browser and nothing else here would
     see it. */
  const topFns = [...raw.matchAll(/^function\s+([A-Za-z_$][\w$]*)\s*\(/gm)]
    .map(m2 => m2[1]);
  const dupes = topFns.filter((n, i) => topFns.indexOf(n) !== i);
  check(dupes.length === 0,
        `no top-level function is declared twice${dupes.length ? ": " + [...new Set(dupes)].join(", ") : ""}`);

  /* The maturity gate, for real. It used to be stubbed to always-true here,
     which meant extra study's use of it was never exercised — and the gate is
     exactly what changed on 2026-09-09. A card offered before its recognition
     card is solid is not a visible failure: it just looks like a hard card. */
  const g0 = deck.notes.find(n => n.cards.length === 3 && n.kind !== "form");
  const rec = `${g0.id}__recognition`;
  const wants = { production: 2, listening: 3 };
  check(m.unlocked(`${g0.id}__production`) === false,
        "with no recognition state at all, nothing else unlocks");
  for (const [type, need] of Object.entries(wants)) {
    for (const reps of [need - 1, need]) {
      m.cardStates[rec] = { ivl: 1, ease: 1.3, reps, due: 0 };
      check(m.unlocked(`${g0.id}__${type}`) === (reps >= need),
            `${type} ${reps >= need ? "unlocks at" : "waits below"} ${need} reps`);
    }
  }
  /* The bug that prompted this: a low ease made the interval undershoot, so
     the card waited an extra step. Reps do not care about ease. */
  m.cardStates[rec] = { ivl: 14, ease: 1.3, reps: 4, due: 0 };
  check(m.unlocked(`${g0.id}__listening`) === true,
        "and a card at the ease floor unlocks on reps like any other");

  /* Composition: everything extra study offers must pass that gate. */
  const offered = m.extraPlan().fresh3;
  check(offered.length > 0 && offered.every(k => m.unlocked(k)),
        `extra study only offers unlocked cards (${offered.length} offered)`);
  check(new Set(offered.map(k => k.slice(0, k.lastIndexOf("__")))).size
        === offered.length, "and at most one card per note");
  delete m.cardStates[rec];

  /* Intake. The loop sits outside every slice, so these are text checks; the
     behaviour was verified by simulation. The invariant that matters is the
     ordering — new words claim their reservation before siblings are offered
     anything, or a backlog spends the whole day's budget before the loop ever
     reaches a new word. */
  check(!/NEW_SIBLINGS_PER_DAY/.test(raw),
        "the separate sibling pool is gone — one total, one reservation");
  const intake = raw.slice(raw.indexOf("const ordered = bankOrder("),
                           raw.indexOf("const dueCards = shuffle("));
  check(/for \(const wantWords of \[true, false\]\)/.test(intake),
        "new words are offered before siblings");
  check(intake.indexOf("words + siblings >= cardBudget") <
        intake.indexOf("isNewWord && words >= wordBudget"),
        "the day's total is checked before the word reservation");
  check(/fresh\.sort\(/.test(intake),
        "and the two passes are put back into bank order, not left as blocks");

  /* Retired cards leave rotation entirely. The dueCards build sits outside
     every slice, so this half is a text check; the behaviour is exercised
     against stats() below. */
  check(/dueCards = shuffle\(allCards\.filter\([\s\S]{0,120}!cardRetired\(k\)/.test(raw),
        "the due queue excludes retired cards");

  /* grade() is not inside any slice, so this is a text check rather than a
     behavioural one — but the invariant is worth pinning: a practice answer
     must not touch cardStates, or it becomes the base the next real answer is
     scheduled from. */
  const gradeBody = raw.slice(raw.indexOf("function grade(g){"),
                              raw.indexOf("// resurface later this session"));
  check(gradeBody.indexOf("extraSaves.has(key)") <
        gradeBody.indexOf("cardStates[key] = next"),
        "grade() only writes card state for cards that are being saved");

  /* Playback must never reuse an element the preloader made: one that has
     never been played inside a user gesture is refused permission, which is
     what silenced whole sessions. One player, made once, is the invariant. */
  // Strip block comments first: the explanation above the player quotes the
  // very expression this counts, and would fail its own test.
  const code = raw.replace(/\/\*[\s\S]*?\*\//g, "");
  const players = (code.match(/new Audio\(/g) || []).length;
  check(players === 2,
        `exactly two Audio elements are constructed — the player and the ear ` +
        `cache (found ${players})`);
  check(!/function preload\(url\)[\s\S]{0,400}new Audio/.test(raw),
        "the preloader does not build media elements");

  check(tdz.length === 0,
        "loader globals are declared before the loader assigns them" +
        (tdz.length ? ` — ${tdz.join("; ")}` : ""));

  /* The all-done landing is where the extra-study button lives, and it is a
     branch nothing else here reaches: the template only evaluates
     extraAvailable() when both modes are satisfied, so a fault in it would
     ship unseen. */
  m.seed([], []);
  m.state().doneDays[day] = ["vocab", "ear"];
  m.renderLanding();
  check(m.state().html.includes("All done for today"), "the all-done landing renders");
  check(m.state().html.includes("sz.html"), "and carries the sibilant drill link");

  // ── listening ───────────────────────────────────────────────────
  /* Against the real generated list, so a malformed episodes.json fails
     here rather than on his phone. */
  const eps = JSON.parse(fs.readFileSync(path.join(ROOT, "listen/episodes.json"), "utf8")).episodes;
  check(eps.length > 0 && eps.every(e => e.questions.every(q =>
          q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length)),
        "every episode question has options and an answer inside them");
  check(eps.every(e => fs.existsSync(path.join(ROOT, e.audio))), "every episode's mp3 exists");
  m.setEpisodes(eps);
  m.renderLanding();
  check(m.state().html.includes("go-listen") && m.state().html.includes(m.newStories(eps.length)),
        "landing offers a new listening episode as a tile");
  const iso = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const aged = n => [{ ...eps[0], date: iso(Date.now() - n * 86400000) }];
  m.setEpisodes(aged(8));
  m.renderLanding();
  check(m.state().html.includes('mode urge" id="go-listen"') && m.state().html.includes("waiting for you!"),
        "an episode unfinished for more than a week lights the Listening tile up");
  m.setEpisodes(aged(7));
  m.renderLanding();
  check(!m.state().html.includes('mode urge" id="go-listen"') && m.state().html.includes("go-listen"),
        "a week-old one does not, yet");
  // the once-ever listening note
  check(m.nudgeListening() === null, "no listening note when nothing is over a week old");
  m.setEpisodes(aged(8));
  const nudge = m.nudgeListening();
  check(nudge && nudge.innerHTML.includes("1 short listening story") === false &&
        nudge.innerHTML.includes("A short listening story is") && nudge.innerHTML.includes("No pressure"),
        "an overdue episode brings the listening note");
  check(m.nudgeListening() === null, "and it is shown only once");
  m.setNudges({});
  m.setEpisodes([...aged(8), { ...eps[0], id: "x2", date: iso(Date.now()) }]);
  check((m.nudgeListening() || {}).innerHTML.includes("2 short listening stories are"),
        "the note counts every unfinished episode, not only the old ones");
  m.setNudges({});
  m.setEpisodes(eps);
  // the words box: every headword carries a gloss, card ids are real, and
  // grammar words and names never reach it
  const deckIds = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "deck/notes.json"), "utf8")).notes.map(n => n.id));
  check(eps.every(e => e.words && Object.values(e.words).every(w => w.gloss && (!w.note || deckIds.has(w.note)))),
        "every episode word has a gloss, and any card it names exists");
  check(eps.every(e => !("i" in e.words) && !("w" in e.words) && !("Marek" in e.words)),
        "grammar words and names are not in an episode's word list");
  const big = eps.find(e => Object.keys(e.words).length > 8);
  const allNew = m.episodeWordsHtml(big, () => "new");
  check((allNew.match(/<li>/g) || []).length === 8 && allNew.includes("ew-more"),
        "the words box shows eight, with the rest behind 'and N more'");
  check((m.episodeWordsHtml(big, () => "new", true).match(/<li>/g) || []).length === Object.keys(big.words).length,
        "and all of them once expanded");
  check(m.episodeWordsHtml(big, () => null) === "", "a learner who knows every word gets no box");
  const cardedInBox = Object.values(big.words).filter(w => w.note).length;
  check((m.episodeWordsHtml(big, () => "new", true).match(/ew-play/g) || []).length === cardedInBox,
        "every carded word in the box has its own play button");
  const mixed = m.episodeWordsHtml(big, w => w === Object.values(big.words)[0] ? "learning" : w === Object.values(big.words)[1] ? "new" : null);
  check(mixed.indexOf("still learning") > mixed.indexOf(">new<"), "new words come before shaky ones");
  check(m.wordStatus({ gloss: "x" }) === "new" && m.wordStatus({ gloss: "x", note: "no_such_note" }) === "new",
        "a word with no approved card counts as new");
  m.renderEpisode(eps[0].id);
  const ep0 = m.state().html;
  check(ep0.includes("<audio") && ep0.includes("lq-gate") && !ep0.includes("lq-opt"),
        "an episode opens on the player, with no questions before he has listened");
  const q0 = m.questionsHtml(eps[0], new Set(), {});
  check((q0.match(/class="lq-q"/g) || []).length === eps[0].questions.length &&
        !q0.includes(" correct"), "questions render, none marked before answering");
  const q1 = m.questionsHtml(eps[0], new Set([0]), { 1: [0] });
  check((q1.match(/lq-opt correct/g) || []).length === 1 && q1.includes("lq-opt wrong"),
        "a solved question shows its answer; a wrong try is marked");
  check([1, 2].map(m.newStories).join("|") === "1 new story|2 new stories",
        "singular and plural for new stories");
  for (const e of eps) m.listenStates[e.id] = { heard: 1, done: 1 };
  m.renderLanding();
  check(m.state().html.includes('is-done reopen" id="go-listen"') && !m.state().html.includes("new story"),
        "with everything heard, listening stays a tile, finished-looking but tappable");
  for (const e of eps) delete m.listenStates[e.id];
  m.setEpisodes([]);

  // ── reading ─────────────────────────────────────────────────────
  // Against the real read/stories.json, like listening.
  const sts = JSON.parse(fs.readFileSync(path.join(ROOT, "read/stories.json"), "utf8")).stories;
  check(sts.length > 0 && sts.every(st => st.questions.length && st.questions.every(q =>
          q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length)),
        "every reading story has questions with answers inside their options");
  check(sts.every(st => st.paras.every(p => p.every(([, h]) => !h || (st.words[h] && st.words[h].gloss)))),
        "every tappable word has a gloss");
  check(sts.every(st => Object.values(st.words).every(w => !w.note || (m.NOTES[w.note] && m.NOTES[w.note].reviewed))),
        "every word linked to a card links to an approved one");
  m.setStories(sts);
  m.renderLanding();
  check(m.state().html.includes("go-read") && m.state().html.includes(m.newStories(sts.length)),
        "landing offers new reading stories as a tile");
  m.renderStory(sts[0].id);
  const rd0 = m.state().html;
  check(rd0.includes("lq-gate") && rd0.includes('class="rw"') && !rd0.includes("lq-opt"),
        "a story opens tappable, with its questions behind I've read it");
  const nTaps = sts[0].paras.flat().filter(([, h]) => h).length;
  check((m.storyHtml(sts[0]).match(/class="rw"/g) || []).length === nTaps,
        "one tappable span per word, names left plain");
  const carded = Object.keys(sts[0].words).find(h => sts[0].words[h].note && m.NOTES[sts[0].words[h].note].image);
  const pop = m.wordPopHtml(sts[0], carded);
  check(pop.includes("<img") && pop.includes(sts[0].words[carded].gloss),
        "a tapped carded word shows its picture and gloss");
  for (const st of sts) m.readingStates[st.id] = { read: 1, done: 1 };
  m.renderLanding();
  check(m.state().html.includes('is-done reopen" id="go-read"') && m.state().html.includes("stories done"),
        "with everything done, reading stays a tile, finished-looking but tappable");
  for (const st of sts) delete m.readingStates[st.id];
  m.setStories([]);

  // ── books ───────────────────────────────────────────────────────
  // Every part, approved or not, built by the real tool: a draft part that
  // will not render should fail here, before anyone approves it.
  const books = JSON.parse(execFileSync("python3", [path.join(ROOT, "tools/reading.py"), "--books-all"],
                                        { encoding: "utf8" })).books;
  const parts = books.flatMap(b => b.parts);
  check(books.length > 0 && parts.length > 0, "at least one book with parts builds");
  check(parts.every(pt => pt.questions.length && pt.questions.every(q =>
          q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length)),
        "every book part has questions with answers inside their options");
  check(parts.every(pt => pt.paras.every(p => p.every(([, h]) => !h || (pt.words[h] && pt.words[h].gloss)))),
        "every tappable word in a book has a gloss");
  check(!parts.some(pt => sts.some(st => st.id === pt.id)), "book part ids never clash with story ids");
  check(books.every(b => b.intro.length && b.parts.every((pt, i) => pt.n === i + 1)),
        "every book has an introduction and its parts are numbered in order");
  for (const pt of parts) {
    const html = m.storyHtml(pt);
    const marked = (html.match(/class="rw nt"/g) || []).length;
    check(marked === (pt.notes || []).length,
          `${pt.id}: each context note is marked once in the text (${marked} of ${(pt.notes || []).length})`);
    check((html.match(/class="rw/g) || []).length === pt.paras.flat().filter(([, h]) => h).length,
          `${pt.id}: one tappable span per word, noted or not`);
  }
  const noted = parts.find(pt => pt.notes && pt.notes.length);
  if (noted) {
    const [t, h, k] = noted.paras.flat().find(s => s.length === 3);
    const withNote = m.wordPopHtml(noted, h, String(k));
    check(withNote.includes("rw-note") && withNote.includes(noted.notes[k].slice(0, 30).replace(/"/g, "&quot;")),
          "tapping a marked word shows its note under the gloss");
    check(!m.wordPopHtml(noted, h).includes("rw-note"), "an unmarked tap shows no note");
  }
  for (const pt of parts.filter(pt => pt.phrases)) {
    const segs = pt.paras.flat().filter(s => s.length === 4 && s[3] != null);
    check(pt.phrases.every((ph, i) => segs.filter(s => s[3] === i).length >= ph.text.split(/[^\p{L}]+/u).filter(Boolean).length),
          `${pt.id}: every word of each glossed phrase is marked`);
    check((m.storyHtml(pt).match(/data-p="/g) || []).length === segs.length,
          `${pt.id}: phrase words carry their phrase in the page`);
  }
  const phrased = parts.find(pt => pt.phrases);
  if (phrased) {
    const [, h, k, ph] = phrased.paras.flat().find(s => s.length === 4 && s[3] != null);
    const pop = m.wordPopHtml(phrased, h, k, String(ph));
    check(pop.includes("rw-word") && pop.includes(phrased.phrases[ph].text) && pop.includes(phrased.phrases[ph].gloss.slice(0, 12)),
          "tapping a word of a phrase shows the whole phrase, its gloss, and the word underneath");
    check(!pop.includes("<img"), "a phrase tap shows no card picture");
  }
  m.setBooks(books);
  m.renderLanding();
  check(m.state().html.includes(`go-book-${books[0].id}`) && /\d new parts?</.test(m.state().html),
        "landing offers a book with unread parts as a tile");
  m.renderBook(books[0].id);
  const bk = m.state().html;
  check(bk.includes("read this first") && books[0].parts.every(pt => bk.includes(`data-st="${pt.id}"`)),
        "a book's contents put the introduction first and list every part");
  m.renderBookIntro(books[0].id);
  check(m.state().html.includes("Start reading") && m.state().html.includes("bk-intro"),
        "the introduction leads into part 1 the first time");
  m.renderStory(books[0].parts[0].id);
  const bp = m.state().html;
  check(bp.includes(`1. ${books[0].parts[0].title}`.replace(/"/g, "&quot;")) && bp.includes("← contents") && bp.includes("lq-gate"),
        "a book part opens like a story, numbered, with the way back to the contents");
  for (const pt of books[0].parts) m.readingStates[pt.id] = { read: 1, done: 1 };
  m.renderLanding();
  check(m.state().html.includes(`is-done reopen" id="go-book-${books[0].id}"`) && m.state().html.includes("parts done"),
        "with every part done, the book stays a tile, finished-looking but tappable");
  m.renderBook(books[0].id);
  check(!m.state().html.includes("read this first"), "once part 1 is read, the introduction is no longer pushed");
  for (const pt of books[0].parts) delete m.readingStates[pt.id];
  m.setBooks([]);
  delete m.state().doneDays[day];
  // Preloading: the cards behind the current one must already have been
  // requested, or every flip waits on a round trip it could have started.
  const withImg = deck.notes.filter(n => n.image).slice(0, 5);
  m.forgetPreloads();
  m.seed(withImg.map(n => `${n.id}__recognition`), []);
  m.startVocab(false);
  const got = m.requested();
  const ahead = withImg.slice(1, 4).filter(n => got.includes(n.image));
  check(ahead.length === 3,
        `preloads the next 3 cards' images (got ${ahead.length} of 3)`);
  check(!got.includes(withImg[4].image),
        "does not pull the whole session down at once");

  // Priority pulls a word out of the bank first, and nothing else.
  const ids = deck.notes.filter(n => n.kind !== "form").slice(0, 6).map(n => n.id);
  const bank = ids.map(i => `${i}__recognition`);
  const plain = m.bankOrder(bank);
  check(plain.join() === bank.join(), "no priority leaves the order alone");
  m.NOTES[ids[4]].priority = true;
  const withPrio = m.bankOrder(bank);
  check(withPrio[0] === `${ids[4]}__recognition`, "a prioritised word comes out first");
  check(withPrio.slice(1).join() ===
        bank.filter(k => k !== `${ids[4]}__recognition`).join(),
        "everything else keeps its shuffled order");
  m.NOTES[ids[1]].priority = true;
  const two = m.bankOrder(bank);
  check(two.slice(0, 2).sort().join() ===
        [`${ids[1]}__recognition`, `${ids[4]}__recognition`].sort().join(),
        "two prioritised words both come first");
  check(two[0] === `${ids[1]}__recognition`,
        "and keep their relative order — the sort is stable");

  /* An unread note must never be introduced. The app is served straight out
     of the repo, so this is the only thing standing between a half-written
     sentence and the student. */
  const nid = ids[0], key = `${nid}__recognition`;
  m.NOTES[nid].reviewed = true;
  check(m.introducible(key) === true, "an approved note can be introduced");
  m.NOTES[nid].reviewed = false;
  check(m.introducible(key) === false, "an unapproved note cannot be introduced");
  delete m.NOTES[nid].reviewed;
  check(m.introducible(key) === false,
        "and neither can one whose flag has gone missing");
  m.NOTES[nid].reviewed = true;
  check(deck.notes.every(n => typeof n.reviewed === "boolean"),
        "every note in the real deck carries a boolean reviewed flag");

  /* Jitter. It moves the due date and must never touch the interval, because
     RETIRE_IVL, the maturity buckets and (until this was fixed) the unlock
     gate all read `ivl` directly. */
  const sixDay = { ivl: 6, ease: 2.5, reps: 2, due: 0 };
  const sched = (st, k) => m.schedule(st, "good", k);
  const inDays = ms => Math.round((ms - Date.now()) / 86400000);
  check(m.fuzzDays("a__recognition", { ivl: 1, reps: 1 }) === 0 &&
        m.fuzzDays("a__recognition", { ivl: 5, reps: 2 }) === 0,
        "no jitter below a 6-day interval — reps 1 always means tomorrow");
  const offsets = deck.notes.map(n => m.fuzzDays(`${n.id}__recognition`,
                                                 { ivl: 38, reps: 4 }));
  check(offsets.every(o => Math.abs(o) <= 2),
        "at 38 days the offset stays inside ±2 (5%, floor 1)");
  check(new Set(offsets).size > 1, "and different cards get different offsets");
  check(m.fuzzDays("x__recognition", { ivl: 95, reps: 5 }) ===
        m.fuzzDays("x__recognition", { ivl: 95, reps: 5 }),
        "the same card in the same state always gets the same offset");
  const grown = sched(sixDay, "kot__recognition");
  check(grown.ivl === 15, "the interval itself is never jittered");
  check(Math.abs(inDays(grown.due) - 15) <= 1,
        "only the due date moves, and by at most the fuzz");
  /* The cohort bug in miniature: nine cards, same state, same day. */
  const dues = new Set(deck.notes.slice(0, 9).map(
    n => sched({ ivl: 38, ease: 2.5, reps: 4, due: 0 }, `${n.id}__recognition`).due));
  check(dues.size > 1, "nine identical cards no longer land on one day");
  check(sched({ ivl: 6, ease: 2.5, reps: 2, due: 0 }, "z__x").ivl === 15 &&
        m.schedule({ ivl: 38, ease: 2.5, reps: 4, due: 0 }, "again", "z__x").ivl === 1,
        "a lapse still resets to a 1-day interval, unjittered");
  {
    /* After a miss: 1, 3, 6, then growth. A card never missed: 1, 6, 15. */
    const run = (st, gs) => gs.map(g => (st = m.schedule(st, g, "z__x")).ivl);
    check(run({ ivl: 38, ease: 2.5, reps: 4, due: 0 }, ["again", "good", "good", "good", "good"]).join()
          === "1,1,3,6," + Math.round(6 * 2.45),
          "after a lapse the ladder is 1, 3, 6 days, then ivl * ease");
    check(run({ ivl: 0, ease: 2.5, reps: 0, due: 0 }, ["good", "good", "good"]).join() === "1,6,15",
          "a card never missed still runs 1, 6, 15");
    check(run({ ivl: 1, ease: 1.3, reps: 1, due: 0 }, ["good", "good"]).join() === "3,6",
          "a card already part way up the old ladder joins the new one");
    check(run({ ivl: 9, ease: 1.45, reps: 3, due: 0 }, ["good"]).join() === String(Math.round(9 * 1.6)),
          "past the third correct answer, a low-ease card grows as before");
  }

  /* Relearning a miss. Three cards on, then ten cards on, and only the first
     correct answer after the miss is a review. requeue() is sliced in, so
     this drives it for real; grade() is not, so its use is a text check. */
  {
    const q = () => m.state().queue;
    const answer = g => { const k = q().shift(); const p = m.isPractice(k); m.requeue(k, g); return p; };
    m.setQueue(["A", ...Array.from({ length: 60 }, (_, i) => `x${i}`)]);
    check(answer("again") === false, "the answer that misses is a real review");
    check(q().indexOf("A") === m.RELEARN_SHORT, "a missed card comes back three cards on");
    q().splice(0, m.RELEARN_SHORT);
    check(answer("good") === false, "the first correct answer after a miss is still a real review");
    check(q().indexOf("A") === m.RELEARN_LONG, "then once more, ten cards on");
    q().splice(0, m.RELEARN_LONG);
    check(answer("again") === true, "a miss on the check is practice, not a second lapse");
    check(q().indexOf("A") === m.RELEARN_SHORT, "and starts the two steps over");
    q().splice(0, m.RELEARN_SHORT);
    check(answer("good") === true && q().indexOf("A") === m.RELEARN_LONG,
          "every answer after the first correct one stays practice");
    q().splice(0, m.RELEARN_LONG);
    check(answer("good") === true && !q().includes("A") && m.relearnSize() === 0,
          "passing the long check lets the card go for today");

    m.setQueue(["B", "y0"]);
    answer("again");
    check(!q().includes("B") && m.relearnSize() === 0,
          "with fewer than two cards left to put between, the repeat is dropped");
    m.setQueue(["C", "y0", "y1", "y2"]);
    answer("again"); q().splice(0, 3); answer("good");
    check(q().length === 0 && m.relearnSize() === 0,
          "a correct answer is never followed by the same card straight away");
    m.setQueue(["D", "y0", "y1"]);
    answer("again");
    check(q().indexOf("D") === 2, "short of three cards, it goes to the end if two fit");
    m.setQueue(["E", "y0"]);
    answer("good");
    check(q().length === 1, "a card answered right first time is not repeated");

    const gb = raw.slice(raw.indexOf("function grade(g){"), raw.indexOf("/* ══ ear training ══"));
    check(/if \(!practice && \(!extraMode \|\| extraSaves\.has\(key\)\)\)/.test(gb),
          "grade() writes neither state nor log for a practice answer");
    check(gb.indexOf("isPractice(key)") < gb.indexOf("requeue(key, g)"),
          "grade() reads the practice flag before requeue() moves it on");
    check((raw.match(/relearn = new Map\(\);/g) || []).length === 3,
          "relearn is cleared when a vocab or extra session starts");
  }

  /* The unlock gate counts reps. It read `ivl >= 15`, which only a card at the
     full 2.5 ease ever hits exactly — 6 * 2.35 rounds to 14 — so any card that
     had ever lapsed waited an extra step for its listening card. */
  check(!/UNLOCK_IVL/.test(raw), "the interval-based unlock gate is gone");
  const gate = raw.slice(raw.indexOf("function unlocked(key){"),
                         raw.indexOf("/* At most one *new* card per note"));
  check(!/\.ivl\s*>=/.test(gate), "unlocked() compares reps, not intervals");
  check((gate.match(/\.reps\s*>=/g) || []).length === 2,
        "both branches of it — ordinary notes and form drills");

  /* Retirement. Derived from the interval, so there is nothing to migrate and
     the constant can be moved either way; the tests pin the boundary and the
     effect on the two summary screens. */
  const rk = `${ids[2]}__recognition`, lk = `${ids[3]}__recognition`;
  check(m.cardRetired(rk) === false, "a card with no state is not retired");
  m.cardStates[rk] = { ivl: m.RETIRE_IVL - 1, ease: 2.5, reps: 6, due: 0 };
  check(m.cardRetired(rk) === false, "one interval short of the threshold is not");
  m.cardStates[rk] = { ivl: m.RETIRE_IVL, ease: 2.5, reps: 6, due: 0 };
  check(m.cardRetired(rk) === true, "exactly at the threshold is");
  m.cardStates[lk] = { ivl: 6, ease: 2.5, reps: 2, due: 0 };
  const sr = m.stats();
  check(sr.due === 1, "a retired card is not due, an ordinary overdue one is");
  check(sr.retired === 1, "and it is counted as retired");
  check(sr.started === 2, "but it still counts as started — he did learn it");
  /* The bug this guards: nextDue reading a retired card's due date and the
     closing screen saying "come back in eight months". */
  m.cardStates[lk] = { ivl: 6, ease: 2.5, reps: 2, due: Date.now() + 3 * 86400000 };
  m.cardStates[rk] = { ivl: 400, ease: 2.5, reps: 8, due: Date.now() + 400 * 86400000 };
  check(m.stats().nextDue === m.cardStates[lk].due,
        "nextDue ignores retired cards");
  delete m.cardStates[rk]; delete m.cardStates[lk];

  /* New cards must not all land at the end: that put the gapped production
     cards, which unlock latest and so are new most often, where he is most
     tired. */
  const rev = Array.from({ length: 40 }, (_, i) => `r${i}__recognition`);
  const fresh8 = Array.from({ length: 8 }, (_, i) => `n${i}__production`);
  const q = m.interleave(rev, fresh8);
  check(q.length === 48, "interleave keeps every card");
  check(new Set(q).size === 48, "and duplicates none");
  check(q.filter(k => k.startsWith("r")).join() === rev.join(),
        "due cards keep their order");
  const at = q.map((k, i) => (k.startsWith("n") ? i : -1)).filter(i => i >= 0);
  check(at.every(i => i >= 3), "no new card before the warm-up");
  check(at[at.length - 1] < q.length - 3,
        "and the last new card is not at the very end");
  const gaps = at.slice(1).map((v, i) => v - at[i]);
  check(Math.max(...gaps) - Math.min(...gaps) <= 2, "they are evenly spread");
  check(m.interleave([], fresh8).length === 8 && m.interleave(rev, []).length === 40,
        "an empty side on either hand is fine");
  delete m.NOTES[ids[1]].priority; delete m.NOTES[ids[4]].priority;

  // The hint sheet: every word it offers must actually have audio, or it
  // shows a dead button on a card whose whole point is the sound.
  const haveAudio = new Set(Object.keys(JSON.parse(
    fs.readFileSync(path.join(ROOT, "ear/manifest.json"), "utf8")).words));
  const hinted = m.HINT_SETS.flat();
  check(hinted.every(w => haveAudio.has(w)),
        `hint sheet only offers words with recordings (${hinted.length} words)`);
  const before = Object.values(m.hintOpens).reduce((a, b) => a + b, 0);
  m.openHint();
  check(Object.values(m.hintOpens).reduce((a, b) => a + b, 0) === before + 1,
        "opening the hint sheet is counted");

  /* The catch-up nudge. It judges tonight against his own median, so it has
     to stay quiet on an ordinary evening and speak up after a gap — a link
     that shouts every night is one he stops reading. */
  const logDay = (d, n) => { for (let i = 0; i < n; i++)
    m.reviewLog.push({ card: `d${d}c${i}__recognition`, grade: "good",
                       ts: Date.now() - d * 86400000 }); };
  for (let d = 1; d <= 10; d++) logDay(d, 40);          // ten ordinary evenings
  check(m.typicalSession() === 40, "typical session is his own median");
  check(m.catchUp(40) === false, "an ordinary night says nothing");
  check(m.catchUp(59) === false, "nor does a slightly bigger one");
  check(m.catchUp(60) === true, `${m.CATCHUP_RATIO}x his median does`);
  m.reviewLog.length = 0;
  /* Three days is not enough to have an opinion: the first fortnight of any
     deck is all unusual. */
  logDay(1, 40); logDay(2, 40); logDay(3, 40);
  check(m.typicalSession() === null && m.catchUp(999) === false,
        "with three days of history it has no opinion yet");
  /* Ear trials sit in the same log. An ear-only evening is not a vocab
     evening, so it must not count as one of the days that make a median —
     ten of them beside four vocab days is still too little history. */
  m.reviewLog.length = 0;
  logDay(1, 40); logDay(2, 40); logDay(3, 40); logDay(4, 40);
  for (let d = 5; d <= 14; d++)
    m.reviewLog.push({ card: "kos__ear", grade: "good", ts: Date.now() - d * 86400000 });
  check(m.typicalSession() === null, "ear-only days are not vocab evenings");
  /* Today is excluded. With four earlier days it is the difference between
     having an opinion and not having one. */
  logDay(0, 200);
  check(m.typicalSession() === null, "and today is not one either, however long");
  m.reviewLog.length = 0;
  for (let d = 1; d <= 10; d++) logDay(d, 4);
  check(m.catchUp(20) === false,
        "and it stays quiet on a deck too small for the advice to matter");
  m.reviewLog.length = 0;

  /* And the landing itself: the note and the highlight appear together, or
     the link is left looking like the lesser option it usually is. */
  const rid = deck.notes.slice(0, 70).map(n => `${n.id}__recognition`);
  m.reviewLog.length = 0;
  for (let d = 1; d <= 10; d++) logDay(d, 40);
  m.seed(rid.slice(0, 30), rid.slice(60, 63));        // 33 cards: an ordinary night
  m.renderLanding();
  check(!m.state().html.includes("urge"),
        "an ordinary night leaves the reviews-only link quiet");
  check(m.state().html.includes("go-light"), "but still offers it");
  m.seed(rid.slice(0, 57), rid.slice(60, 63));        // 60 cards: 1.5x his median
  m.renderLanding();
  const html = m.state().html;
  check(html.includes("urge-note") && html.includes("More due than usual"),
        "a catch-up night explains itself");
  check(html.includes('class="mode urge"'), "and turns the link into a tile");
  check(html.indexOf('id="go-light"') < html.indexOf("urge-note"),
        "with the explanation under it");
  check(html.includes("57 reviews"), "naming the number of reviews waiting");
  m.reviewLog.length = 0;

  m.renderDone();    check(true, "renderDone runs");
  m.renderLanding(); check(true, "renderLanding runs");
} finally {
  if (!process.env.SMOKE_KEEP) fs.unlinkSync(tmp);
}

console.log(fail ? `\n${fail} FAILED` : `\nall render faces ok`);
process.exit(fail ? 1 : 0);
