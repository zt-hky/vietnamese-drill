# UI.antigravity: sources

Target: Antigravity App 2.43 (the agent-first desktop app, not the IDE), Software Engineering layout, dark theme. Rebuilt from official screenshots plus shipped assets. The app itself is login-gated (Google sign-in), so there is no live capture.

| Part | Source |
|---|---|
| Layout, colours, radii, spacing | measured from the official docs screenshots (dark, default): `antigravity.google/docs` images `ag-kw-artifact-comment.png` (1600x900, 1:1), `ag-overview-panel.png` (2x), `ag-app-hero-browser-dark.png` (1920x1080) |
| Font | Google Sans (npm `@fontsource/google-sans`, woff2 latin/latin-ext/vietnamese 400/500/600/700) at 14px, the default in Settings > Appearance. Google Sans Code (`@fontsource/google-sans-code`) is bundled for code spans |
| Icons | Lucide (npm `lucide-static`), the set the app uses; paths embedded in `antigravity.js` |
| Model chip `Claude Opus 5.5` + muted effort `High` (`opts.model`, `opts.effort`): the picker lists models as name + effort (docs/models: Claude Opus 5.5, efforts Low/Medium/High/Max, High first). No icon: the Claude picker icon was not found in any official asset. Permission "Request Review", placeholder `Ask anything, @ to mention, / for actions`, "New Conversation", "Automations", "Customizations", "Projects", "Settings", "Worked for Ns" | strings from the same screenshots / docs / app binary strings |
| Gemini sparkle | four-point star in the Gemini blue-purple-pink gradient (rebuilt, not a vector from the app) |
| Emoji | Noto Color Emoji subset (only the 17 emoji used, COLRv1, 11 KB woff2) in `fonts/noto-color-emoji-subset.woff2`, made with fonttools from the system font |
| Post text | `content/05-facebook-khong-skill.md` (without) and `content/08-facebook-co-skill.txt` (with, up to the closing `---`; the hashtag line is shown unless `hashtags:false`, which drops it when it is the last paragraph) |

- `variant:'without'` shows only a collapsed `Worked for 9s >` (no skill, no MCP rows); `variant:'with'` shows `vi_brief` and `vi_check`.

## Inferred (not seen in a screenshot)
- Tool rows `Ran MCP tool  vi_brief  vietnamese-drill`: the wording comes from the binary strings ("Running MCP tool", "MCP tool: %s/%s") and the row grammar of the real "Analyzed README.md #L1-178" rows. The default "Default summaries" setting would show only a collapsed `Worked for Ns >`; the expanded form is used so the tools are visible (`expanded:false` shows the collapsed header).
- Project name `lop-ve-cho-be`, the conversation titles, the "14s" and "now" labels: invented placeholders for sidebar content.
- New-conversation screen: project chip above a centred composer, after `agp-app-neon.webp`.

## Known differences
- Not a live capture. Glyph rasterisation is Chromium on Linux, so hinting is not identical to the real app on macOS.
- Composer is 792px wide, the real one ~774px at the same scale.
- Dark only.
