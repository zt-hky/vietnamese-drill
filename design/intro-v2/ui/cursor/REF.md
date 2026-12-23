# UI.cursor: sources

Target: Cursor 3.36.4 classic editor with the agent side panel, default dark theme ("Cursor Dark"). In Dec 2026 the vendor brands the product "Grok Build" (banner on cursor.com), but the 3.36 build still ships as "Cursor", so no product name is drawn in the chrome. The app is login-gated, so nothing here is a live capture: the layout is composed from the shipped theme and CSS tokens of the real binary (AppImage from cursor.com, extracted in a work dir) and the official screenshots.

| Part | Source |
|---|---|
| All UI colours (editor #191919, chrome #141414, borders, line numbers, diff line/gutter colours, button #1372DA) | `extensions/theme-cursor/themes/cursor-dark-color-theme.json` and `--cursor-*` tokens in `molten/dist/renderer/assets/theme-tokens-*.css` |
| TypeScript token colours (keyword #FF9690 italic for storage, const #ACCFFF, string #AD90FF) | same theme file |
| Icons (activity bar, chevrons, toolbar, status bar, composer) | `codicon.ttf` copied from the app (`out/media`), codepoints read from the app's icon registry |
| File icons (TS, JSON, tsconfig) | `seti.woff` from `extensions/theme-seti` (the app's default vs-seti icon theme); folders have no icon in that theme, only the chevron |
| Chat grammar: bordered user box, muted `Thought 4s`, `Read <file>` / `Ran <tool> in <server>` rows (verb muted, object lighter), file card with `+5 -5` | official Cursor 3 screenshots (`cursor.com` product page, light theme) and the strings in `molten/dist/renderer/assets` (Read/Ran/Thought/Worked for, `{toolName} in {serverName}`) |
| `Undo`, `Keep`, `Undo All`, `Keep All` | strings in `out/vs/workbench/workbench.desktop.main.js` |
| Composer placeholders `Plan, search, build anything` and `Send follow-up` | app strings / official screenshot |
| Status-bar, tab, breadcrumb, explorer layout | standard VS Code workbench, which Cursor inherits |
| Text | prompt from the brief; messages from `content/messages.ts`; new strings and the closing message (lead line plus the first two bullets, code block and `Kiểm tra` section left out) from `content/07-dev-co-skill.txt` |

## Substitutions and inferred parts
- UI sans: Inter (macOS uses SF Pro, not redistributable). Editor mono: DejaVu Sans Mono (the Menlo ancestor), with Google Sans Code only for Vietnamese glyphs that DejaVu draws badly.
- No dark screenshot of the real chat panel exists in public. The panel's dark colours are the dark values of the real tokens applied to the light screenshot's layout.
- Invented filler: project name `app`, the panel title, the `package.json`/`tsconfig.json` explorer entries, "4s" thinking time, model label `Opus 5.5` (`opts.model`; cursor.com/docs/models lists it as "Claude Opus 5.5", the short form is assumed for the picker), mode pill `Agent`, the `3 of 5` counter in the review bar, hunk Undo/Keep placement and the bar's layout.
- macOS traffic lights are drawn as plain circles in the standard three colours.
- Light theme not provided.
