// Writers for the document A/B eval (docs.mjs): the same model in the same harness, alone or with this repo's MCP server connected.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { resolveVoice, voiceRows } from '../skills/vietnamese/scripts/voice.mjs';
import { checkDocs } from '../skills/vietnamese/scripts/vi.mjs';

const CWD = mkdtempSync(`${tmpdir()}/vi-docs-`), SERVER = 'vietnamese-drill';
writeFileSync(`${CWD}/.mcp.json`, JSON.stringify({ mcpServers: { [SERVER]: { command: 'node', args: [fileURLToPath(new URL('../mcp/server.mjs', import.meta.url))] } } }));
mkdirSync(`${CWD}/p`);

const name = (k, id) => voiceRows(k).find(r => r.id === id)?.name_vi ?? id;
// The request already states format, length, reader and facts, so A/B measures the skill, not missing information.
export function request(t) {
  const [lo, hi] = resolveVoice(t).words;
  return [`Viết bằng tiếng Việt: ${name('format', t.format)}.`, `Độ dài: ${lo}–${hi} chữ (đếm theo tiếng, cách nhau bằng dấu cách).`,
    `Ngành: ${name('industry', t.industry)}.`, t.product && `Loại sản phẩm: ${name('product', t.product)}.`, `Người đọc: ${name('audience', t.audience)}.`,
    `Mục đích: ${t.goal}`, `Dữ kiện (chỉ dùng những dữ kiện này, không thêm số liệu khác):\n${t.facts.map(f => `- ${f}`).join('\n')}`].filter(Boolean).join('\n');
}
const ONLY = 'Chỉ trả về nội dung hoàn chỉnh (Markdown nếu cần tiêu đề), không giải thích, không đặt trong khối code.';
const clean = s => s.replace(/^```(?:markdown|md)?\n([\s\S]*?)\n```$/, '$1').trim();

let n = 0;
// Returns { text, tools }: the last assistant message and the names of the tools called on the way.
export function write(t, model, mcp) {
  const file = `${CWD}/p/${n++}.txt`;
  writeFileSync(file, `${request(t)}\n\n${mcp ? 'Dùng MCP vietnamese-drill khi viết. ' : ''}${ONLY}`);
  const flags = ['--cwd', CWD, '--no-session', '--no-title', '--no-rules', '--no-skills', '--no-context-files', '--no-extensions', '--no-lsp', '--tools=read', '--approval-mode=yolo', '--model', model, '--thinking', 'low', '--max-time', '280', '--mode', 'json', ...(mcp ? [`--only-mcp=${SERVER}`] : ['--no-tools'])];
  return new Promise(res => {
    const p = spawn(process.env.OMP_BIN || 'omp', [...flags, '-p', `@${file}`, 'Do the task in the attached file.'], { stdio: ['ignore', 'pipe', 'ignore'] });
    let out = ''; p.stdout.on('data', d => out += d);
    p.on('close', () => {
      const ev = out.split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
      const last = ev.filter(e => e.type === 'message_end' && e.message.role === 'assistant').at(-1)?.message;
      res({ text: clean((last?.content ?? []).filter(c => c.type === 'text').map(c => c.text).join('')), tools: ev.filter(e => e.type === 'tool_execution_start').map(e => e.toolName) });
    });
  });
}
export const inspect = (t, text) => checkDocs({ docs: [{ id: t.id, text: text || '-', facts: t.facts, ctx: { format: t.format, words: resolveVoice(t).words, product: t.product, industry: t.industry, audience: t.audience } }], limit: 200 });
