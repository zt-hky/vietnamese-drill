# Cài đặt chi tiết

Cách nhanh nhất vẫn là một lệnh, cần Node.js 18 trở lên:

```bash
npx skills add zt-hky/vietnamese-drill
```

| Muốn | Lệnh |
|---|---|
| Cài cho tất cả agent mà CLI hỗ trợ, không hỏi (kể cả agent chưa cài) | `npx skills add zt-hky/vietnamese-drill -g --all` |
| Cài cho một agent | `npx skills add zt-hky/vietnamese-drill -g -a <mã agent>` |
| Cài riêng cho một dự án | bỏ `-g`, chạy trong thư mục dự án |
| Cập nhật | `npx skills update` |
| Gỡ | `npx skills remove vietnamese` |

## Bản đầy đủ: thêm subagent review và công cụ MCP

| Agent | Lệnh |
|---|---|
| **Claude Code** | `claude plugin marketplace add zt-hky/vietnamese-drill` rồi `claude plugin install vietnamese-drill@vietnamese-drill`. Có skill, subagent và 3 công cụ MCP (`vi_lookup`, `vi_brief`, `vi_check`) |
| **oh-my-pi** | `omp plugin install github:zt-hky/vietnamese-drill`. Có skill, rule, subagent và 3 công cụ MCP |
| **Codex** | `codex plugin marketplace add zt-hky/vietnamese-drill` rồi `codex plugin add vietnamese-drill@vietnamese-drill`. Có skill và 3 công cụ MCP. Muốn có thêm subagent thì copy [`codex/vietnamese_reviewer.toml`](../codex/vietnamese_reviewer.toml) vào `~/.codex/agents/` |
| **Antigravity** | `agy plugin install https://github.com/zt-hky/vietnamese-drill`. Có skill, rule, subagent và 3 công cụ MCP |

## Công cụ MCP cho agent khác

Ba công cụ `vi_lookup` (tra thuật ngữ, chỉ trả những dòng cần), `vi_brief` (loại văn bản, độ dài, giọng văn) và `vi_check` (kiểm tra độ dài, xưng hô, dấu câu, thuật ngữ) chạy offline qua một server MCP nhỏ, không cần cài thêm gói nào. Không có MCP skill vẫn chạy, chỉ là agent gọi `node` thay vì gọi công cụ.

```bash
# Claude Code, không dùng plugin
claude mcp add --scope user vietnamese-drill -- npx -y github:zt-hky/vietnamese-drill

# Codex
codex mcp add vietnamese_drill -- npx -y github:zt-hky/vietnamese-drill
```

Codex chờ server khởi động 10 giây, còn lần chạy `npx` đầu tiên mất khoảng 20 giây vì phải tải repo. Thêm dòng này vào `~/.codex/config.toml` sau khi chạy lệnh trên:

```toml
[mcp_servers.vietnamese_drill]
startup_timeout_sec = 60
```

Agent khác (Cursor, Windsurf, Cline, Roo, Gemini CLI, Zed…): thêm khối chuẩn `mcpServers` này vào file cấu hình MCP của agent đó (Cursor: `~/.cursor/mcp.json`).

```json
{ "mcpServers": { "vietnamese-drill": { "command": "npx", "args": ["-y", "github:zt-hky/vietnamese-drill"] } } }
```

Agent không dùng subagent riêng thì skill tự làm đủ các bước.

## Mã agent và thư mục cài tay

Không chạy được `npx`? Copy thư mục [`skills/vietnamese`](../skills/vietnamese) vào thư mục bên dưới (`~` là thư mục home; cài riêng cho dự án thì dùng cột cuối, tính từ gốc repo).

### Agent dạng CLI

| Agent | Mã `-a` | Cài cho mọi dự án | Cài cho một dự án |
|---|---|---|---|
| Claude Code | `claude-code` | `~/.claude/skills/` | `.claude/skills/` |
| Codex (OpenAI) | `codex` | `~/.agents/skills/` | `.agents/skills/` |
| Gemini CLI | `gemini-cli` | `~/.gemini/skills/` | `.agents/skills/` |
| Antigravity | `antigravity` | `~/.gemini/antigravity/skills/` | `.agents/skills/` |
| GitHub Copilot (CLI, VS Code) | `github-copilot` | `~/.copilot/skills/` | `.agents/skills/` |
| OpenCode | `opencode` | `~/.config/opencode/skills/` | `.agents/skills/` |
| Amp | `amp` | `~/.config/agents/skills/` | `.agents/skills/` |
| Goose | `goose` | `~/.config/goose/skills/` | `.goose/skills/` |
| Crush | `crush` | `~/.config/crush/skills/` | `.crush/skills/` |
| Droid (Factory) | `droid` | `~/.factory/skills/` | `.agents/skills/` |
| Warp | `warp` | `~/.agents/skills/` | `.agents/skills/` |
| Qwen Code | `qwen-code` | `~/.qwen/skills/` | `.qwen/skills/` |
| Kimi Code CLI | `kimi-code-cli` | `~/.agents/skills/` | `.agents/skills/` |
| Kiro CLI | `kiro-cli` | `~/.kiro/skills/` | `.kiro/skills/` |
| Devin for Terminal | `devin` | `~/.config/devin/skills/` | `.devin/skills/` |
| OpenHands | `openhands` | `~/.openhands/skills/` | `.openhands/skills/` |
| Mistral Vibe | `mistral-vibe` | `~/.vibe/skills/` | `.vibe/skills/` |
| Grok Build | `grok` | `~/.grok/skills/` | `.grok/skills/` |
| Rovo Dev (Atlassian) | `rovodev` | `~/.rovodev/skills/` | `.rovodev/skills/` |
| Tabnine CLI | `tabnine-cli` | `~/.tabnine/agent/skills/` | `.tabnine/agent/skills/` |
| oh-my-pi · Pi | `pi` | `~/.agents/skills/` | `.agents/skills/` |

### Agent trong IDE / editor

| Agent | Mã `-a` | Cài cho mọi dự án | Cài cho một dự án |
|---|---|---|---|
| Cursor | `cursor` | `~/.cursor/skills/` | `.agents/skills/` |
| Windsurf | `windsurf` | `~/.codeium/windsurf/skills/` | `.windsurf/skills/` |
| Cline | `cline` | `~/.agents/skills/` | `.agents/skills/` |
| Roo Code | `roo` | `~/.roo/skills/` | `.roo/skills/` |
| Kilo Code | `kilo` | `~/.kilo/skills/` | `.agents/skills/` |
| Zed | `zed` | `~/.agents/skills/` | `.agents/skills/` |
| Trae · Trae CN | `trae` · `trae-cn` | `~/.trae/skills/` · `~/.trae-cn/skills/` | `.trae/skills/` |
| Junie (JetBrains) | `junie` | `~/.junie/skills/` | `.junie/skills/` |
| Augment | `augment` | `~/.augment/skills/` | `.augment/skills/` |
| Continue | `continue` | `~/.continue/skills/` | `.continue/skills/` |
| Qoder | `qoder` | `~/.qoder/skills/` | `.qoder/skills/` |
| Lingma (Alibaba) | `lingma` | `~/.lingma/skills/` | `.lingma/skills/` |
| CodeBuddy (Tencent) | `codebuddy` | `~/.codebuddy/skills/` | `.codebuddy/skills/` |
| Firebender (Android Studio) | `firebender` | `~/.firebender/skills/` | `.agents/skills/` |
| Zencoder | `zencoder` | `~/.zencoder/skills/` | `.zencoder/skills/` |
| Replit Agent | `replit` | `~/.config/agents/skills/` | `.agents/skills/` |

Danh sách đầy đủ hơn 70 agent: `npx skills add zt-hky/vietnamese-drill --list`, hoặc gõ `npx skills add zt-hky/vietnamese-drill` để chọn.

<details>
<summary>Agent không có trong danh sách</summary>

- Hỗ trợ chuẩn [Agent Skills](https://agentskills.io): copy thư mục `skills/vietnamese` vào thư mục skills của agent đó.
- Chưa hỗ trợ skill: dán nội dung `skills/vietnamese/SKILL.md` và `skills/vietnamese/modes/ui.md` (văn bản dài: `modes/docs.md`) vào file hướng dẫn của agent (`AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`…), và sửa đường dẫn `$SKILL_DIR` thành nơi bạn để thư mục skill.
</details>

<details>
<summary>Đang dùng bản 1.x?</summary>

Hai skill cũ đã gộp thành một. Gỡ bản cũ: `npx skills remove vietnamese-product vietnamese-replies`, rồi cài lại như trên.
</details>
