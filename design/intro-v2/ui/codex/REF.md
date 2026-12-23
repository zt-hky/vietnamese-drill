# UI.codex: sources

Target: ChatGPT desktop app, Codex mode, macOS, light theme. Component size 1600x1000 CSS px (also accepts `opts.width/height`; `compare.png` mounts it at 1200x753).

## Real sources
- Official Codex macOS DMG (`persistent.oaistatic.com/codex-app-prod/Codex.dmg`), unpacked only, never run, no login.
  - 64,749 react-intl `id -> defaultMessage` strings (English). Used verbatim: "What should we work on in {project}?", "Do anything", "Work with Codex", "New chat", "Projects", "Recents", "No chats", "Skills", "Ask for approval", "6 Luna" / "Medium", "Worked for {time}", "Undo", "View changes", "Last turn", "Changes". No Vietnamese Codex strings exist, so the UI is English.
  - Index CSS (tailwind): colours (#1a1c1f text, #5d5d5d / #8f8f8f secondary/tertiary, blue-400 #3a83f7 send, blue-500 #2c67c5 mention/file link, green-500 #00a240, red-500 #e02e2a), 13px UI / 12px code, 4px spacing, dropdown shadow, `Mention` (`selection-pill`, accent, weight 500), diff line-height round(12*1.8).
- Official docs icons (`developers.openai.com/images/codex/icons/`, `learn.chatgpt.com` inline mock): sidebar, home, library, plan, compose, search, folder, branch, mic, arrow-up, chevron, plus, diff, terminal, paperclip, file-document, lightning-bolt-outline, clock (Scheduled). Copies in `icons/`; the same SVGs are embedded in `codex.js`.
- Official screenshots (zh-TW docs): all geometry (titlebar 35, rail 41, card inset, sidebar 229 wide, composer 584x78 r21, bubble #e8f3fe r17, summary card 243 wide, row pitch) and sampled greys (#ededef chrome, #f7f7f7 sidebar, #fdfdfd main, #e1e1e4 selected row).

## Rebuilt from screenshots (no vector source available)
Back/forward arrows, bell, `@`, chats-stack, dots, git-PR rail icon, hand (approval), copy/thumbs/speaker action row, `</>` file-ref glyph, "Changes" square icon, undo arrow, add-panel square, Codex cloud `>_` logo (approximate lobes), avatar tile (plain blue gradient).

## Uncertain / not verifiable from the package
- MCP rows "Called vi_lookup" + server tag: wording follows `callingToolName/calledToolName` strings, row layout not confirmed.
- Skill icon (lightning bolt in chip and popup): the default skill icon is not identified.
- Edited-file card ("1 file changed", Undo, View changes) and the Changes panel layout (tabs, Last turn bar, file header, green added lines): rebuilt from strings + CSS tokens + docs mock, no screenshot of the exact view.
- Skill popup is positioned above the composer; real offsets not captured.

## Not matched
- Font: real stack is SF / system (macOS); Inter (variable, `fonts/Inter.ttf`) with -0.012em tracking stands in. Mono is a Linux fallback (DejaVu Sans Mono), not SF Mono.
- Locale: screenshots are zh-TW; ours English.
- Mouse cursor, window shadow and the Plus upsell button of the screenshots are not drawn.
