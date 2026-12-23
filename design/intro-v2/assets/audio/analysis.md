# Film v2 sound: music bed + SFX, analysis

Everything here is reproducible with `tools/` (`prepare_stems.py` → `build_music.py` → `analyze.py`, `make_sfx.py`, `mix.py`).
Plot: [`analysis.png`](analysis.png), numbers: [`analysis.json`](analysis.json). Sources and licences: [`credits.json`](credits.json).

## Music bed (`music.ogg`)

- 116.000 s exactly (5 568 000 frames at 48 kHz, stereo, Vorbis q8; `ffprobe` and `soundfile` both report 5 568 000), 120.000 BPM, downbeat at 0.000, key A major.
- Material: two CC0 tracks from Kaino.dev (Kainotomic): "Wandering Station" (house-05, measured 121.996 BPM, stretched to 120.000 with Rubber Band) and "Quiet Monsoon" (house-01, measured 120.00 BPM). Both were split with Demucs `htdemucs` into drums / bass / other / vocals, then re-arranged on the bar grid (blocks aligned to the 4-bar A–D–F#m–A cycle so every join lands on the same chord), drums split into low / mid / high bands, filtered, gated, layered with original synthesis (marimba, plucks, bells, pads, sub, crash, risers, snares, the quiet bed) and a circular hall reverb. The listed key (D major) of both tracks is wrong; chroma analysis gives A major / F# minor, which is what everything added later is tuned to.
- 0–6 s and 112–116 s are the same 4 s periodic bed (every oscillator is an integer number of cycles per 4 s; noise is built on the 0.25 Hz FFT grid; the soft pulse tails wrap inside the period). Difference between 0–4 s and 112–116 s of the decoded file: −53.6 dB rms (the Vorbis noise floor), level −27.5 dB rms in both.

| film s | what it is | short-term loudness (LUFS) |
|---|---|---|
| 0–6 | bed: A1/A2/E3 drone, soft thump on every beat, brush tick, small room | −25.9 |
| 6–16 | kick on 1+3, then all four beats; sparse hats and rim; slightly flat marimba ostinato; Bb/A cluster pad closing in; noise swell; "bwop-bwop" (Bb3→A3) + a beat-sized hole at 11.0 and 13.5 | −23.7 |
| 16–23.5 | one layer more every bar (kick+hat → claps/filtered chords → bass → second groove + 16th marimba + sour detuned pad → snare roll 8ths→16ths→32nds), then a hard stop at 23.5 (2.5 ms fade, reverb cut too) | −19.0 |
| 23.5–26 | near silence: the bed at −23 dB and a reversed-air swell into 26.0 | −42.5 |
| 26 | THE DROP: kick + bass + chords + sub boom + crash + A add9 pad (A2 E3 A3 C#4 E4 B4), bell arpeggio from 26.5 | 26–38: −15.0 |
| 38–62 | same groove, lighter (less mid/high drums and chords); lifts 44, 50 (swell + bells), 56 (2 s riser + snare roll), pay-off 58 (boom, crash, add9 pad, bell flourish) | −16.1 |
| 62–78 | full groove + 16th plucked arpeggio (new layer), lift at 70 | −15.1 |
| 78–84 | tight: chords out, bass gated to 8ths, short staccato marimba | −19.0 |
| 84–92 | playful: bouncy marimba riff (two bars alternating), vocal chops, rim ghost notes | −15.1 |
| 92–100 | fullest: groove + wide chords (M/S ×1.45) + house-01 chords ×1.6 wide + add9 pad + crash every 4 bars + bell arpeggio | −13.4 |
| 100–106 | punchy: chords and bass pumped by the beat, accents 100.5 (A add9), 102.5 (D add9), 104.5 (E) with doubled kick and growing crash | −15.6 |
| 106–112 | all drums/bass out at 106.0: big A add9 pad (A1 … C#5), sub boom, soft kick, crash, bell arpeggio, filtered chords fading; bed fades back in 108→112 | −18.3 |
| 112–116 | the opening bed | −26.3 |

Integrated loudness of the bed alone: −16.1 LUFS, sample peak −1.35 dBFS (limited to −1.5 dBFS before the Vorbis encode; the encoder overshoots by 0.15 dB).

### Loop seam (decoded `music.ogg`, tiled)

| measure | seam | reference |
|---|---|---|
| sample step end→start | 0.00063 | 0.50 × the median sample step of the 16 s around it, and 0.19 × the largest step in that window (0.0034) |
| RMS around the seam (20 ms) | −24.2 dB | the same bed position one 4 s period away: −24.5 dB (at 112 s) and −24.2 dB (at +4 s); the plot's "20 ms RMS at beats" is symmetric about the seam |
| spectral flux (dBFS-floored at −75 dB, 10 ms hop) | 28.3 | the other four bed downbeats (112, 114, 2, 4 s): 55.8 / 27.1 / 24.5 / 26.4, ratio seam / median = 1.06; median of all frames around the seam: 11.7 |
| gap / silence | none | the last frame is not faded; level 0.5 s before −25.4 dB, 0.5 s after −28.2 dB = the bed's own accent pattern (beat 1 strong, beat 4 soft) |
| bed equality | 0–4 s vs 112–116 s | rms −27.47 dB vs −27.49 dB, difference −53.6 dB rms (the Vorbis noise floor) |

Rendering is circular by construction: reverb is an FFT convolution whose tail is wrapped onto the start, filters run on three laps and the middle lap is kept, the limiter and the DC filter do the same. The last chord's tail has decayed below −60 dB before 116 s, so the wrapped part is faint on purpose: 112–116 is the quiet opening, as the picture needs. The same wrap is built into `mix.py` for SFX (an SFX that crosses 116 continues at 0; one that starts before 0 begins at the end; the limiter is circular) and is the place where a cue at 115.9 + its tail is tested below.

The vertical line in the plot at 6.0 s is the first kick and marimba note of the tension section; the thin lines inside 108–112 are the bed's pulse coming back.

### Grid

Onsets are spectral-flux peaks (512-sample window, 1 ms hop), bias-calibrated with a synthetic kick (−4.7 ms), compared with the 120 BPM 1/16 grid (125 ms).

| film s | strong onsets | median offset | within ±10 ms |
|---|---|---|---|
| 26–38 | 19 | +1.0 ms | 100 % |
| 38–62 | 51 | +1.0 ms | 96 % |
| 62–78 | 40 | −1.0 ms | 93 % |
| 78–84 / 84–92 / 92–100 / 100–106 | 22 / 27 / 20 / 17 | −1.5 / −2.0 / −2.0 / −2.0 ms | 77 / 74 / 80 / 77 % |
| 26–106 overall | 196 | −0.5 ms | 87 % (84 % within ±5 ms) |
| beat lattice (0.5 s), 26–106 | 154 | −1.0 ms (σ 7 ms) | |

The remaining 20 % in 78–106 are a second cluster at about −20 ms: the source drum stem of "Wandering Station" bars 44–59 has flam / ghost grace hits ahead of the clap (measured on the unprocessed stem: 25 % of its onsets in 88–118 s sit in −30…−12 ms, 5 % in 40–72 s). Everything I added sits on the grid to the sample (marimba, plucks, stabs, pads, risers).
Track offsets used: house-05 stems read +2 ms, house-01 −5 ms (measured, see `OFFS` in `tools/build_music.py`).

Stereo: L/R correlation 0.86, mono sum −2.7 dB, DC offset < 1e-5 after the 18 Hz high-pass.

## SFX

`sfx/manifest.json` keeps v1's 16 entries unchanged and adds 25 (same fields: `transient_s`, `onset_s`, `peak_s`, `anchor`, `default_gain_db`, `duck_db`, `source`, `note`). All new ones are synthesised by `tools/make_sfx.py` (CC0), peak-normalised to −3 dBFS, tuned to A major where they are pitched.

| names | what | anchor (`transient_s`) |
|---|---|---|
| `key_1` … `key_8`, `key_space` | soft laptop key taps: contact tick + bottom-out thock (110–260 Hz, 11–26 ms) + plastic resonance + a very soft release; eight different pitches/brightness, gains −14…−16 dB | onset |
| `key_enter` | return key: deeper thock, longer travel, second knock | onset |
| `caret_tick` | 2.65 kHz tick, 12 ms, −20 dB | onset |
| `ui_scroll` | soft swipe: band-passed friction rising 1.4→3.2 kHz with faint detents, 0.55 s | peak |
| `ui_ratchet` | 14 detent clicks, spacing 26→85 ms, 0.8 s | first click |
| `glass_whoosh_s` / `_m` / `_l` | 0.7 / 1.5 / 2.8 s air sweep with a glass shimmer (A6 partials 1 : 2.32 : 4.1) and room | peak (0.30 / 0.65 / 1.44 s) |
| `dot_drop` | the pink dot: bubble-resonance water drop with a marble tick on C#6 (1108.7 Hz, the third of A major), ripple a fifth up, bright room, 2 s | onset |
| `dot_drop_b/_c/_d/_e` | the same on E6 / A5 / A6 / F#6 for the split dots (A5–C#6–E6–A6 is an A major arpeggio) | onset |
| `clutter_swell` | 7.5 s babble + clatter + climbing cluster, ends on the climax (last sample): put `t` = the hard stop (23.5) | end |
| `power_down` | relay clack + sub thump 125→30 Hz + collapsing whine, then silence, 1.6 s, ducks the music 3 dB | onset |
| `paper_soft` | sheet lifted and set down, 0.55 s | peak |
| `notify_soft` | glass-marimba arpeggio C#6–E6–A6, 115 ms steps | onset |

Not auditioned by ear in this session; checked by waveform and spectrogram only.

## Demo mix (`tools/demo_cues.json`, 33 cues covering keys, scroll, whooshes, swell + power-down at 23.5, the dot at 26 and its split, impact, stamp, notify, a wrapping cue at 115.9)

`python3 mix.py tools/demo_cues.json -o demo.wav` → 116.000 s, **−14.51 LUFS integrated, −1.08 dBTP** (8× oversampled), sample peak −1.16 dBFS, pre-limiter gain +1.5 dB, step between the last and first sample 0.00087; the cue at 115.9 (`key_enter`) wraps 0.1 s into the start. A test with an `impact_deep` +12 dB at 0.003 s and a `stamp` +10 dB at 115.99 s still ends at −14.52 LUFS / −1.06 dBTP with a 0.0037 step at the seam (the limiter is circular).
