# UI.grokbuild: sources

Target: Grok Build desktop app (the former Cursor app, renamed 30 Nov 2026), new **Agents Window** (open beta, rewritten from scratch), light theme, macOS 27 window. The app is login-gated, so nothing here is a live capture; it is composed from the shipped light theme and strings of the real binary plus the official screenshot.

| Part | Source |
|---|---|
| Layout: chat/agent column left, git/diff panel right (tab strip with git, terminal, browser, file tab, `+`; `Local` + branch; `Create PR`; split `Commit & Push`; `N Files Uncommitted +a -b`; file header with undo and check box; line numbers; red/green line tint with darker changed words); bottom of the chat: `Review +a -b` and `Commit & Push` pills, composer `Send follow-up` + model `Composer 2.5 Fast`, round send button | official screenshot of the rewritten Agents Window, "grok-build-agents-window.webp" in animaapp.com/blog/agentic/what-is-grok-build (credit SpaceXSI), see `compare.png`; docs.grok.com/build/agents-window |
| Light colours: ink `#1C1C1C`, white editor, `#FCFCFC` panels, diff line tint `#FB2B3E38` / `#14C16F24`, word tint `#FB2B3E57` / `#00B06838`, gutter `#AD1F2A` / `#10AB61`, strings `#7547D0`, keywords `#8E1921` italic, identifiers `#054991`, primary blue `#1680F3`, line numbers `#1C1C1C5C` | `extensions/theme-cursor/themes/cursor-light-color-theme.json` of the real installer (Cursor 3.36.4 AppImage from downloads.cursor.com, unpacked, never run) |
| Strings `Send follow-up`, `Commit & Push`, `Create PR`, `New Agent`, `Read` / `Ran` / `Running` / `Reading` verbs, `{tool} in {server}` rows | `molten/dist/renderer/assets/*` of the same installer (the Agents Window bundle) |
| Logo: the cube (`logo.svg`, `#0a0a0a`), unchanged by the rename; app tile (`tile.svg`, white rounded square with the cube) | official brand vector, cursor.com/brand (the file the Grok Build lockup in rebrandlog.com/rebrand/grok-build-2026 re-uses) |
| Icons | `codicon.ttf` and `seti.woff` (MIT / vs-seti) from the same app |
| Text | prompt from the brief; the five messages from `content/messages.ts`; their Vietnamese and the closing message (lead line plus first two bullets) from `content/07-dev-co-skill.txt` |

## Substitutions and inferred parts
- UI sans: Inter (macOS uses SF Pro, not redistributable). Code: JetBrains Mono (OFL, Vietnamese glyphs fine), the real app uses the system mono.
- Sidebar collapsed (the real window has a repo/agent list there) and only one file card shown: deliberate, so text can be big.
- Inferred: task title `Dịch thông báo sang tiếng Việt`, branch `dich-thong-bao`, step rows `Read skill vietnamese` / `Ran vi_lookup in vietnamese-drill` / `Ran vi_check in vietnamese-drill` (real tool calls from the transcript, row grammar from the app), the 1-file counts `+5 -5`, check-box turning blue when kept, `1 File Kept`.
- macOS 27 Liquid Glass: only the frame (UI.frame) and the soft translucent chat column; no screenshot of the final macOS 27 build exists.
- Version: Agents Window of Grok Build, Dec 2026 (installer in the repo's source was Cursor 3.36.4, the last build before the rename; its Agents Window bundle is `molten`).
