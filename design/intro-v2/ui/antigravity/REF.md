# UI.antigravity: sources

Target: Antigravity App 2.43.0 (released 2026-12-22, "Latest" in the official changelog; the agent-first desktop app, not the IDE), light theme, Windows 11 frame (`opts.os = 'win'`, default; `'mac'` gives the macOS traffic lights). Mount size 1000x620 CSS px, sidebar collapsed, answer text 18px (the app zoomed in, ~30px on the frame at 1.7x). The app is login-gated (Google sign-in), so there is no live capture; the vendor package 2.43.0 was only unpacked, never run for this rework.

| Part | Source |
|---|---|
| Logo `logo.svg` | official press kit, `antigravity.google/assets/brand/logos/antigravity-symbol-full-color.svg` (byte-identical vector, filters and masks kept). Same mark as the site's favicon (`/favicon.svg`) and the app's `icon.png` |
| App tile `tile.svg` | the same vector centred on a white rounded square (radius 23%), made for this film; used in the Windows title bar |
| Light palette and geometry | official light marketing screenshots of 2.4x: `antigravity.google/assets/image/product/v2/app-neon.webp` (new-conversation screen, light: warm off-white `#f5f3ef`..`#fbf9f7` surface, `#f2f0ee` chrome, white composer r~22, grey strip `#ececea` under it with `Local` / `New Worktree`, dark round send button with the audio-spark glyph, model chip `Gemini Neon` + chevron, placeholder `Ask anything, @ to mention, / for actions`) and `product/antigravity-2/hero.jpg` (composer, project chip `Project One`). Sampled greys are in `antigravity.css` |
| Conversation layout | official docs screenshots (dark, same structure): right-aligned rounded user bubble, `Worked for Ns >` header, steps list, answer in the centre column, copy/thumbs row, composer docked at the bottom. Colours mapped to the light tokens above |
| Model chip | `Gemini Neon` (top of the model selector and default for new conversations per docs/models). Effort is muted text after the name (`opts.effort`, empty by default as in the light screenshot) |
| Title bar | back / forward / panel-left / search icons and the breadcrumb `project / conversation` follow the 2.4x screenshots; Windows caption buttons come from `ui/frame` (`customWindowControls` in the package shows the app draws its own controls on Windows) |
| Font | Google Sans (npm `@fontsource/google-sans`, open licence, woff2 latin/latin-ext/vietnamese 400-700), the default in Settings > Appearance |
| Icons | Lucide (npm `lucide-static`), the set the app uses; paths embedded in `antigravity.js` (plus a hand-drawn `audio-spark` for the send button) |
| Emoji | Noto Color Emoji subset (the emoji used in the post, `fonts/noto-color-emoji-subset.woff2`) |
| Post text | `content/05-facebook-khong-skill.md` (without, between the `---` lines) and `content/08-facebook-co-skill.txt` (with, up to the closing `---`; the hashtag line is dropped with `hashtags:false`). Both verified equal to the embedded strings |

- `variant:'without'` shows only a collapsed `Worked for 9s >`; `variant:'with'` shows `vi_brief` and `vi_check` rows.
- States: `typed` 0..1, `sent` 0..1, `step` 0..2, `answer` 0..1, `variant`, `expanded`, `hashtags`. `rect()` keys: composer, caret, bubble, surface, steps, step:n, answer, answer:n.

## Inferred (not seen in a screenshot)
- Every light-theme conversation view (bubble, steps, answer, action row): no official light screenshot of a conversation exists; tokens are the light analogues of the dark ones in the docs images.
- Rows `Ran MCP tool  vi_brief  vietnamese-drill`: wording from the package strings ("Running MCP tool", "MCP tool: %s/%s"). The default "Default" conversation-steps setting would show only a collapsed `Worked for Ns >`; the expanded form is used so the tools are visible.
- The collapsed-sidebar surface (plain rounded panel on the chrome colour), the project name `lop-ve-cho-be`, the conversation title, `Worked for 14s`: placeholders.
- The title-bar app tile on Windows.

## Known differences
- Not a live capture. Glyph rasterisation is Chromium on Linux.
- The composer is 660px wide in a 1000px window (real: about half the window); chosen so text reads big.
- `compare.png`: left the real light screenshot (macOS frame, magnified), right ours at the same text scale; the real one has a bigger composer padding and a 2-chip worktree strip.
