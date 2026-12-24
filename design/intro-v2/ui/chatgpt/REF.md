# UI.chatgpt: sources

Target: the new ChatGPT desktop app (one app: ChatGPT = Chat + Work, plus Codex; the Codex app became ChatGPT), Chat view, Windows 11 26H2 frame, light theme. Default component size 1000x620 CSS px (`opts.width/height`). Replaces `ui/codex` for the film.

## Real sources
- Official package `persistent.oaistatic.com/codex-app-prod/ChatGPT.dmg` (build ChatGPT-26.1218.51550, published 2026-12-23), unpacked only, never run, no login. From it:
  - `webview/index.html`: the startup logo clip path = the current ChatGPT blossom (21-unit icon). Copied verbatim into `logo.svg` (path, `translate(0.098245 0.40908)`) and `tile.svg` (white rounded square, radius 23%, same path). `electron.icns` shows the app icon is that mark on a white tile (checked visually).
  - react-intl strings used verbatim: "Ask anything" (composer), "What's on your mind today?" (home), "New chat", "Library", "Projects", "Recents", "Chat" / "Work" toggle, "Reading {skillName} skill" / "Read ...", "Calling {toolName}" / "Called {toolName}", "Worked for {time}", "Copy message", footer "ChatGPT can make mistakes. Check important info."
- help.openai.com article 20001276 ("Moving to the new ChatGPT desktop app"): Chat and Work under ChatGPT, Codex separate; Recents lists Chat and Work chats together. learn.chatgpt.com/docs/windows/windows-app: Windows app, menu File/Edit/View/Window/Help in the docs mock.
- Official screenshot `chatgpt.com/features` "Chat.png" (ctfassets 1HKIsAZ11GjpEEyopYfLIW): layout, spacing, greys (#f9f9f9 sidebar, #f4f4f4 user bubble, #ececec selected row, #e3e3e3 composer border), composer pill with mic and round black send button, action row (copy, thumbs up/down, share, regenerate). `compare.png` puts it next to our `short` state at the same sidebar width.
- Icons: copied from the official docs set where it exists (sidebar, search, compose, plus, mic, arrow-up, chevron, lightning), the rest redrawn as 1.5 px outline icons (books, projects, chat, check, book, tool, thumbs, share, regenerate).

## Inferred / not matched
- Font: the app ships OpenAI Sans (woff2 in the package); it is not redistributable, so Inter (OFL, `fonts/Inter.ttf`) stands in.
- Windows title strip (app icon, File Edit View Window Help, caption buttons) follows the docs mock; the exact strip height/colours of 26H2 Mica are approximated (#f9f9f9).
- MCP/skill rows: wording from the strings above; the row layout (check, verb, bold detail, small server tag) is our reading, no screenshot of that exact row exists. Server name `vietnamese-drill`.
- "Worked for 24s" is a fixed placeholder; sidebar shows only New chat / Library / Projects (Scheduled, Plugins, More hidden on purpose).
- Anonymous: chat title "Thông báo đổi giờ khám", recents are the stock examples; no user name is shown.

## API
`UI.chatgpt.mount(el, {width, height, tileSrc})` -> `w.set(state)`, `w.seek(t)`, `w.rect(key)`, `w.metrics()`, `w.find("text")`.
State: `typed` 0..1 (prompt characters), `sent` 0..1, `variant` 'without'|'with', `tools` 0..3 (row i eases in while tools in [i,i+1], runs until the next row starts), `worked` 0..1, `answer` 0..1 (words streamed; the view scrolls to follow), `t` (s, blink and shimmer), `caret` 0|1|null.
Rects: composer, caret, send, bubble, answer, tool:0..2, column, thread, window. `UI.chatgpt.page(el)` builds a standalone copy of the conversation column (same markup and type) for paper pages.
Text: prompt, long answer (up to the closing ---) and short answer are read verbatim from `content/` at build time of chatgpt.js.
