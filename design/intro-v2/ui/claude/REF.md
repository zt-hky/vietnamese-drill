# UI.claude: sources and API

Replays **real** recordings of Claude Code 2.1.357 (and of `npx skills add`) as DOM text rows inside a macOS-style terminal window.
No Claude Code chrome is redrawn: every cell on screen (character, colour, bold/dim/italic, glyph) is a cell the real program printed into a tmux pane.

## Where each part comes from

| Part | Source |
|---|---|
| Welcome header with mascot (animation included), input box, caret, footer, spinner lines, `Skill(vietnamese)`, collapsed MCP group, answers, markdown bold/italics, status line `✻ Brewed for 5s · done 1:57 AM`, `ctrl+o` detailed transcript (full `vi_brief` / `vi_check` input and output), `◐ medium · /effort`, `⏵⏵ auto mode on` | real binary `~/.local/bin/claude` v2.1.357, run in tmux 3.6 (`TERM=xterm-256color`, truecolor, 96 x 34), isolated HOME, dark theme, model `claude-opus-5-5` (header reads `Opus 5.5 · API Usage Billing`). Captured with `tmux capture-pane -p -e -N` (control-mode client, ~7-10 distinct frames/s: that is the rate at which the app repaints). Raw captures: `record/raw/*.raw.json.gz` |
| Tool results in the transcript | real: the skill is installed in the isolated HOME (`.claude/skills/vietnamese`), MCP server `vietnamese-drill` = `node mcp/server.mjs`; Skill load, `vi_brief` and `vi_check` actually ran |
| What the "model" said | scripted by `record/mock.mjs` (Anthropic Messages API, streaming SSE, `ANTHROPIC_BASE_URL=http://127.0.0.1:<port>`, dummy key, non-essential traffic disabled). Text is taken from `content/01-khong-skill-claude.md` and `content/04-co-skill-claude.txt` by `record/mkscript.py`, nothing retyped. The session title (`Thông báo đổi giờ khám trên app`, shown in the window title) is the scripted reply to Claude Code's title request |
| Scrollback / whole transcript | reconstructed from the real frames (rows that scrolled off the top, detected frame to frame) and verified against a real full-height capture (tmux window resized to 130 rows: `main hist+viewport == tall transcript: True`, 65 = 65 rows). Expanded view: the same 130-row capture |
| `install` session | real `npx skills add zt-hky/vietnamese-drill` (npm `skills@1.12.2`, Vercel Labs) fetching the real GitHub repo, isolated HOME containing `.claude .codex .cursor .gemini/antigravity`, answered by key presses (Enter on scope, Down/Up in the agent list, Enter, `n` to the one-time find-skills prompt). Shell prompt (`kyle@MacBook-Pro phong-kham % `) and the window title are my bashrc, not a real zsh |
| Colours | exact SGR values from the capture (`38;2;215;119;87` mascot, `48;2;50;50;50` user prompt, `38;2;255;193;7` auto-mode, 256-colour banner greys...). ANSI 0-15 (install session only) use the macOS Terminal "Basic" palette |
| Terminal profile | **ours**: background `#1e1e1e`, foreground `#ececec`, block caret. The real program uses the terminal's defaults, so this is a styling choice |
| Window frame | **rebuilt from memory of macOS Terminal/iTerm conventions** (28 px bar, 12 px traffic lights at x=13, radius 10, title centred in Inter 13px as a stand-in for SF Pro). No real macOS screenshot was available: this part is not verified against a real source |
| Font | JetBrains Mono 2.304 (OFL), Regular/Bold/Italic/BoldItalic woff2 subsets (Basic Latin, Latin-1/Extended-A, Vietnamese U+1EA0-1EF9 and U+01A0-01B0, arrows, punctuation, geometric shapes, `❯ ✓`). Ligatures off. Fallbacks (cell width forced to 1ch): Noto Sans Symbols 2 for `✻ ✳ ✶ ✽ ✢ ⏵ ◐ ◑ ◒ ◓` and braille spinner, Maple Mono for `⎿` (no other free font has it). Window title: Inter 500 subset. Licences in `fonts/OFL-*.txt`. Every character in all four sessions is covered (checked by script) |
| Box drawing and block elements | drawn procedurally per cell (CSS gradients), character kept in the DOM as transparent text: `─│┌┐└┘├┤┬┴┼` (+heavy, rounded corners drawn square), `═║╔╗╚╝`, `▀▄█▌▐▖▗▘▙▚▛▜▝▞▟`, 1/8 blocks, shades. This is why the mascot and dividers are seamless |

## Proof

* `compare.png`: left real terminal (alacritty 0.16.1 on Xvfb, same font and cell size, fed the same raw tmux frame), right UI.claude at 1:1. 10 states: idle, typing, three turns, Skill + MCP call, final answer, ctrl+o transcript, install typing / banner / agent list / success. `compare-diff.png`: left, right, amplified difference (only anti-aliasing and glyph-edge differences between the two rasterisers; the unfocused alacritty caret is hollow).
* `record/check.py`: loads `check.html` in headless Chromium, mounts each session, shows **every recorded frame** (idle 12, without 243, with 189, install 263), reads the cells back out of the DOM (character, computed fg/bg, bold/italic/underline/strike, window title) and compares them with an independent parser of the raw tmux capture. Last run: 2,307,648 cells, **0 mismatches**.

## API

```html
<link rel="stylesheet" href="claude.css">
<script src="data/with.js"></script>   <!-- data/idle.js, without.js, with.js, install.js -->
<script src="claude.js"></script>
```
```js
const w = UI.claude.mount(el, { session: 'without' | 'with' | 'idle' | 'install', rows: 34 /* optional */ });
```
Component px: `w.width` = 884 (96 cols x 9 + 2 x 10 padding), `w.height` = 28 bar + 8 + rows x 20 + 8 = 724 for the recorded 34 rows (changes with `rows` / `tall`). Cell 9 x 20, font 15px. Class prefix `claude-`.

| call | meaning |
|---|---|
| `w.seek(t)` | session seconds; exact recorded frame at or before t (clamped). Deterministic, any call order |
| `w.duration` | seconds (idle 7.04, without 33.45, with 22.28, install 34.10) |
| `w.type(k, turn=1)` | k in 0..1 shows the first round(k*N) characters of that turn's prompt (N = its length: 105, 20, 30 for `without`; 105 `with`; 38 `install`), one step per character. `type(0)` = empty input, caret right after `❯ ` (same x as idle; turns 2 and 3: exactly the frame where the previous answer finished); `type(1)` = full prompt before Enter. Real frames are used where the recording has that count; the missing counts are built from the neighbouring real frame by rewriting only the input-row cells (same styles, word wrap at 92 chars as the app does, caret/cursor after the last char). Synthesis is self-tested against every real frame (0 mismatches) and `check.py` verifies all steps |
| `w.caret(on)` | caret steady by default (the app draws it as an inverse cell and showed no blink); `caret(false)` hides it (install: the terminal block cursor) |
| `w.scroll(r)` | r = rows from the top of the whole transcript (fractional allowed, smooth); the footer (divider, input, hints) stays pinned like the real app; `w.scroll(null)` back to follow-bottom (the real view) |
| `w.tall(on)` | one tall virtual screen: the entire transcript (all scrolled-off rows + current screen, trailing blanks trimmed) + pinned footer; `w.height` grows (without at the end: 65 transcript rows; with expanded: 79) so a camera can travel along the whole answer. `w.rect()` then gives positions in that tall layout |
| `w.setRows(n)` / mount `rows` | window height in rows, e.g. `rows: 24` = 884 x 524 px: the same session as in a 24-row terminal: header with mascot at the top, transcript under it, input box and footer pinned at the bottom; only the blank filler between transcript and the spinner/footer block shrinks (one blank row is always kept), spinner rows keep their real spacing; a transcript taller than the window scrolls from the top like the app. `install`: top-anchored shell, scrolls once output or cursor reaches the last row. `tall` ignores `rows` |
| `w.set({t, type:{k,turn}, caret, scroll, tall, rows})` | several at once |
| `w.showRaw(ri)` / `w.showFrame(i)` | frame by raw capture index (`ri < 0`: the (-1-ri)-th synthesized typing frame) / by index into the frame list (`w.frame()`) (tests) |
| `w.text()`, `w.virtual()`, `w.title()`, `w.state()`, `w.frame()` | introspection; `title()` is the OSC window title the app set at that moment (`✳ Claude Code`, then `◐ Thông báo đổi giờ khám trên app` with the app's own spinner glyph) |
| `w.rect(key)` -> `{x,y,w,h}` or `null` | component px (incl. window chrome) in the current layout; rows outside the visible window give y outside 0..height |

Rect keys: `caret`, `input` (both dividers included), `prompt` (typed text in the input box; when it is empty the last submitted prompt block), `prompt:N` (Nth submitted prompt), `header` (mascot + 3 lines), `answer` (last assistant text block), `answer:N`, `line:<text prefix>` (first row, in the whole transcript or footer, whose trimmed text starts with the prefix; box covers the text), `tool:Skill` (the `● Skill(vietnamese)` row + its result row), `tool:vi_brief`, `tool:vi_check` (in the expanded transcript: call + full result block; in the normal view both map to the collapsed `Calling/Called vietnamese-drill ...` row, which is all the real UI shows), `win`, `bar`, `term`.

`w.marks` (session seconds), per turn N = 1..: `type_start:N`, `type_end:N`, `enter:N`, `spinner:N` (first spinner/"esc to interrupt"), `first_token:N`, `answer_end:N`; session: `ready` (mascot animation finished), `with`: `tool:Skill`, `tool:Skill:result`, `tool:vi_brief` (call shown), `tool:vi_brief:result` (= when the group moves on to the second call: the normal view has no separate result), `tool:vi_check`, `tool:vi_check:result`, `answer_start`, `expand` / `expanded:vi_brief` / `expanded:vi_check` (ctrl+o transcript with both tool results shown); `install`: `npx_prompt`, `banner`, `source`, `found_skill`, `scope_prompt`, `agents_list`, `method_prompt`, `summary`, `proceed_prompt`, `complete`, `success`, `find_skills_prompt`.

## Proof for `rows: 24`

`record/check24.py`: the real app was run again in a 96x24 tmux (same mock, `record/raw/{idle,with,without}_b.raw.json.gz`). Each real 24-row frame is paired with the recorded 34-row frame whose transcript is identical, the component is mounted with `rows: 24` on that frame and all 24 rows are compared cell by cell with the real capture: idle 4 frames, with 167, without 201, 0 mismatches (rows with spinner/clock text, the mascot animation and the caret blink are skipped because they differ between two runs by nature). Mid-stream states with no identical 34-row twin (9 of 250 `without` frames) are not covered; they follow the same rule (checked by eye: transcript from the top, one blank row above the input box).

## Sessions (recorded 2026-12-24, 96 x 34)

* `idle`: header animation (mascot builds up, ready at 1.26 s), empty prompt, footer `⏵⏵ auto mode on (shift+tab to cycle) · ← for agents`.
* `without`: three turns from `content/01-khong-skill-claude.md`, prompts typed key by key, answers streamed (answer 1 includes the closing note after `---`).
* `with`: first prompt, `Skill(vietnamese)`, `vi_brief {zalo_oa_message, xs, clinic_booking, healthcare, patients_caregivers}`, `vi_check` with the docs/facts/ctx of `content/04-co-skill-claude.txt`, then the two-sentence answer; at `expand` ctrl+o shows the detailed transcript.
* `install`: see above; 34 s including ~8 s of real network time (`Cloning repository`); scenes can seek over it.

## Known differences / honesty

* Window chrome and the title-bar font are my reconstruction (no real macOS reference); terminal bg/fg/palette are a styling choice.
* Spinner words (`Precipitating`, `Brewed`, `Crunched`), clock times (`done 1:57 AM`) and token counts are whatever the real app printed during the recording.
* Frames are sampled (~7-10 distinct states/s); states between two polls are not in the data, text therefore advances in the app's own repaint steps.
* The install run detects 5 agents (Antigravity, Claude Code, Codex, Cursor, Gemini CLI): `~/.gemini/antigravity` also makes Gemini CLI detectable, unavoidable with the real detection code. Default answers were kept: Universal (`.agents/skills`) + Claude Code, symlink. Codex, Cursor and Antigravity are covered by the Universal entry in the real tool; the list shows `Claude Code` selected and `Universal (.agents/skills) · Amp, Cline +53 more`.
* `settings` were passed with `claude --settings <file outside any .claude dir>` because the sandbox guard refused writing `.claude/settings.json` in the isolated HOME; `~/.claude.json` and the skill copy are in the isolated HOME.
* Rounded box corners would be drawn square (not present in these sessions); symbol fallbacks (`✻`, `⎿`, braille) use Noto/Maple glyphs where macOS would use Apple fallback fonts.
* Reproduce: `record/` (mock server, recorder, builder, check). Raw captures are in `record/raw/`.
