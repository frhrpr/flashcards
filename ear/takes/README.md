# Source recordings

The original takes, before splitting. `ear/raw/` holds the per-word clips cut
out of these; `ear/audio/` holds the trimmed and levelled mp3s built from
those. Both of those are regenerable — **these files are not.**

They live here rather than on somebody's desktop because the settings below
are only useful next to the audio they describe, and because a pipeline whose
sources sit outside the repo is a trap the first time a take needs re-cutting
— a different `--reps`, a corrected reading order, a better silence floor.

| file | speaker | read | reps | split with |
|---|---|---|---|---|
| `frank0.wav` | frank | all 23 s/sz/ś words | 1 | defaults, in the original SETS order |
| `frank1.wav` | frank | the 16 c/cz/ć words | 1 | `--subset nic,nic-acute,…` |
| `frank2.wav` | frank | all 39 | 3 | `--reps 3 --noise=-40dB` |
| `alan0.mov` | alan | the first 10 of the reading order | 2 | `--reps 2 --speaker alan` |
| `alan1.mov` | alan | all 39 | 2 | `--reps 2 --noise=-30dB --speaker alan` |
| `teacher0.wav` | the teacher | the 8 words of the four new pairs | 3 | `--reps 3 --speaker teacher --subset bicz,koszy,basia,miecz,kosi,bic,basza,miec` |
| `mikolaj0.mp3` | Mikołaj | words 7–31 of the 2026-11-22 sheet | 5 | first cut the last 0.45 s off (a click when he stopped): `ffmpeg -i mikolaj0.mp3 -t 195.0 -c copy`, then `--reps 5 --pad 0.5 --gap 0.5 --speaker mikolaj --subset kasia,moc,kos,placze,miec,owcza,pas-acute,kasa,czar,bicz,kos-acute,miecz,basza,czy,owca,kosz,prosze,piec,basia,bic,mocz,kosi,pas,car,place` |
| `mikolaj1.mp3` | Mikołaj | words 1–6 of the 2026-11-22 sheet, recorded after `mikolaj0` | 5 | `--reps 5 --pad 0.5 --gap 0.5 --speaker mikolaj --subset koszy,kasza,piecz,pasz,ci,prosie` |

The `--subset` argument always comes from `ear/reading-order.txt`, which is
the one fixed order every reader is given. `frank0` and `frank1` predate it
and were read in SETS order instead, which is why their entries above name a
different order — if either is ever re-cut, use the order it was actually
read in, not the current sheet.

## teacher0.wav (2026-11-29) — held until 2026-12-09, now live

Recorded by the teacher while the volunteer take was still awaited, so that the
four pairs added on 2026-11-22 had any audio at all. **The 23 clips are in
`ear/held/`, not `ear/raw/`**, on purpose: the app switches a pair on as soon
as it has audio, and the teacher did not want these pairs live on one voice
with two or three takes a word. When the volunteer take arrives, split it,
then move every `ear/held/<word>/` folder into `ear/raw/` and run
`ear_build.py`. The pairs go live with two speakers.

Edits made after the teacher listened, all in the held clips:

- **Endings.** The default 0.2 s pad cut off the slow fade of a final *-ć*
  and *-cz*. Bić ×3, the first bicz and mieć -023/-024 were re-cut with
  `--pad 0.5` and the first 0.30 s taken off again, so they start as before
  and end 0.3 s later. **Use `--pad 0.5` on the volunteer take** for the
  same reason.
- **Hum.** The first second of the file has a low hum, louder than the rest
  of the room, and it joined the first `bicz` take. That clip starts at
  0.40 s of its `--pad 0.5` cut, with a 10 ms fade-in.
- **Removed.** `miec/teacher__20261129-145413-022`: the teacher rejected it.
  Mieć has two takes.

A re-cut of `teacher0.wav` loses all three edits.

## Removed and edited after audition

On 2026-11-29 the teacher went through every clip of the seven weakest pairs
and took these out of `ear/raw/` for not sounding clearly like their word.
**A re-cut of a take, or a re-copy of `tts/`, brings them back.** Delete them
again afterwards:

    pas-acute/river__tts-ctx    kos-acute/frank0__20260725-151120-03
    kosz/river__tts-bare        kos-acute/sarah__tts
    ci/river__tts-bare

`kasza/frank0__20260725-151120-08.wav` had a click before the word (small
spikes at 180, 189 and 200 ms). 177–213 ms is silenced, with 2 ms fades, in
the raw clip itself, so a re-cut of `frank0.wav` brings the click back too.

## Mikołaj's take of the 2026-11-22 sheet (2026-12-09)

The sheet sent 2026-11-22 was the 31 words of the hardest sets plus the four new
pairs, in this order (look-alikes such as kosz/koszy and Kasia/Basia at least
five apart). It is not the full reading order:

    koszy,kasza,piecz,pasz,ci,prosie,kasia,moc,kos,placze,miec,owcza,pas-acute,kasa,czar,bicz,kos-acute,miecz,basza,czy,owca,kosz,prosze,piec,basia,bic,mocz,kosi,pas,car,place

Mikołaj read each word **5 times**, not the 3 asked for, in two files:
`mikolaj0` (15:14) starts at word 7, Kasia, and runs to the end, and `mikolaj1`
(15:37) is words 1–6. The order was first guessed the other way round, and the
teacher caught it by ear. The segment counts came out exact (125 and 30) either
way, which is the trap the reading-order section below describes. The teacher
listened to all 155 clips and kept every one. The fifth proszę take carries a
small noise after the word, but it was heard and kept.

`--gap 0.5` merges that noise into the take before it rather than counting it
as a word. The ear/held clips from `teacher0.wav` moved into `ear/raw/` the same
day, so the four new pairs went live with two speakers.

## Three pairs out, two to record (2026-12-11)

`czy/ci`, `leci/leczy` and `kosi/koszy` left `SETS`: before i/y the vowel
differs too ([i] after ś/ć, [ɨ] after sz/cz), so they were never minimal
pairs. Their clips stay in `ear/raw/` and their `WORDS` entries stay, so every
`--subset` above still re-cuts correctly. The reading order was regenerated
the same day, so no take so far was read in the current one.

**Waiting:** `leć/lecz` and `cieszę/czeszę`, to be recorded by Polish
speakers when the teacher is in Poland (from 2026-12-15).

## The Poland session (2026-12-17)

Five pairs were added to `WORDS`/`SETS` on 2026-12-17 and are skipped until
they have audio: `leć/lecz`, `cieszę/czeszę`, and three new ś/sz pairs,
`siał/szał`, `siew/szew`, `Kaśka/kaszka`, because ś heard as sz is his main
confusion and its old pairs have all retired. The reading order was
regenerated the same day.

The sheet for this session is **not** `reading-order.txt`. It is a priority
list in two parts, each one recording, each word read five times: part 1 is
the new words plus the hard and under-recorded ones, part 2 the rest. The
exact order of each part, and the `--subset` line that cuts it, are in
`sheet-2026-12-poland.txt`. Use those lines, not the reading order, for any
take read from that sheet: they were shuffled separately, with pair members
at least six places apart.

## The order frank2 and alan1 were read in

The reading order was regenerated on 2026-11-22, when four pairs were added
(mieć/miecz, bić/bicz, Basia/basza, kosi/koszy). `frank2.wav` and `alan1.mov`
were read in the order before that, so a re-cut of either needs this
`--subset`, not the one in the current `ear/reading-order.txt`:

    --subset car,kosz,wies-acute,szum,kasza,nic,leci,mocz,wiesz,nos-acute,pas-acute,kos,kasia,placze,szyk,owcza,ci,nos,siad,piecz,prosze,pasz,moc,szok,sad,sum,kos-acute,pas,owca,czar,piec,syk,czy,prosie,nic-acute,leczy,place,sok,kasa

`alan0.mov` read the first ten of that list.

## Why the noise floors differ

`--noise` sets what counts as silence between words, and the right value is a
property of the room, not of the words. Too sensitive and a breath becomes a
word; too blunt and two words merge. The splitter refuses to write unless the
segment count comes out exactly right, so the value below is simply the one
that made the count match:

- `frank2.wav` needed **-40dB**: at the -35dB default one take was too quiet
  to detect and the count came up one short.
- `alan1.mov` needed **-30dB**: at -35dB it found 79 segments and at -40dB 82,
  both counting breaths as words. -30dB gives 78 stably at every gap setting.

Raising the floor risks clipping a quiet frication onset, which is exactly
what the trainer is about — but `ear_split.py` keeps 0.20s of padding around
every cut, and `ear_build.py` trims with a 0.15s pad at -50dB, so the onset
survives a late detection.

## TTS voices (added 2026-10-25)

`tts/<word>/<name>.mp3` — ElevenLabs clips for the nine hardest sets
(proszę/prosię, czy/ci, kos/kosz/koś, kasa/kasza/Kasia, pas/pasz/paś,
płace/płacze, moc/mocz, piec/piecz, owca/owcza), 21 words × 4 versions:
River alone, River with context, Antoni with context, Sarah with context.
"Context" is a Polish sentence sent as `previous_text` and not spoken, so the
voice reads the word as Polish. `eleven_turbo_v2_5`, `language_code: "pl"`.

Every clip was listened to by the teacher before it went in; one was
rejected (`kos`, River alone). These are the approved takes, already
silence-trimmed at -50 dB and loudness-normalised — copy them into
`ear/raw/<word>/` unchanged. They are not regenerable: TTS gives a
different take each call, and these are the ones that were checked.

Speaker tags are `river`, `antoni`, `sarah`, so the listen-to-both replay
after a miss stays on one voice.
