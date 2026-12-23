# Mode: documents (email, web, docs, reports, legal, admin, people)

Anything longer than a UI slot. UI strings: `modes/ui.md`. Format data: `glossary/formats.tsv`, read through `vi.mjs` only.

## 1. Brief, write, check, edit
MCP tool `vi_brief`, else `node $SKILL_DIR/scripts/vi.mjs brief --format <id> --size xs|s|m|l|xl --product <p> --industry <id> --audience <a>`: word range (chữ), shape of the format, register, address term, platform limits. Read it once, then write the whole text in one go to that reader; do not work through it line by line. Then check (§9) and edit only what is flagged. `vi.mjs formats` and `vi.mjs voices` list the ids.
- Format: closest id. Size: the user's word count first, else the format default. One format per document.
- `locked_formal` (contract, policy, terms, administrative documents): voice, brand tone and audience never change it.
- `hard_chars`, `title_max` are hard limits.
- Project style guide beats voice. Unknown product/industry/audience: state the assumption in one line.

## 2. Plan
Contracts and administrative documents have fixed parts, listed in the brief. Other formats do not: skip a part you have no facts for, and never print a part's name as a heading just because the format usually has it. Over 400 chữ, write `part: ~N chữ` first; total inside the range. Start with the point (answer, decision, result), no warm-up.

## 3. Flow
What blind readers call unnatural, in order of frequency:
- **Labels instead of sentences**: "Hỗ trợ: 1900 1234." → "Cần hỗ trợ, bạn gọi 1900 1234 nhé." (`LABEL`). Fine in tables, forms and reference docs.
- **Clipped sentences**, usually from cutting to length: "Có mẫu nào?" → "LuậtBạn có những mẫu hợp đồng nào?"; "giảm 10% trước 15/01" → "giảm 10% khi đặt trước 15/01". Drop an idea, keep the small words.
- **Orders without softening**: "Ông đóng phí qua ứng dụng." → "Ông có thể đóng phí qua ứng dụng."
- **Company names and codes stuffed mid-sentence**: full legal name once, in the signature or last line.
- **The sender in the third person**: whoever signs writes "tôi" or "chúng tôi", not "xin liên hệ ông Bình" above their own signature.
- Join related ideas: "Hết 14 ngày, gói tự dừng nên anh/chị không bị trừ tiền." not "Hết 14 ngày. Gói tự dừng. Anh/chị không bị trừ tiền."
- After two longer sentences, one short one. Never three clipped sentences in a row (`CHOPPY`).
- Greeting, transition and closing lines are allowed when the format has them (emails, letters, invitations, speeches); one line each.
- Split only when a sentence carries two unrelated ideas or the check flags it.

## 4. Shorten, expand
Cut in order: preamble → repeated ideas → adjectives, superlatives → "để có thể", "một cách", "tiến hành", "thực hiện việc" → hedges → weaker examples. Never cut numbers, dates, conditions, negation, owner, next step.
Expand only with what the reader lacks: concrete example, sourced number, condition or exception, expected result of a step, reason for a rule, next action. Not synonyms, restating, praise. Nothing true to add → stay short.

## 5. Headings, lists, tables
- Headings: sentence case, noun phrase or short question, no final period; same grammar per level; numbering only where the format numbers (Điều, I./II.).
- Lists: parallel items; steps numbered, one action each, verb first; lead-in ends ":"; items end "." only if full sentences.
- Tables: compare 3+ attributes of 2+ things; units in header, decimal comma, no empty cells (use "Không áp dụng").
- Administrative documents: follow the format `pattern` (Nghị định 30/2020/NĐ-CP): Quốc hiệu, Số/ký hiệu, V/v, Nơi nhận, capitals per its Phụ lục II.

## 6. One address term
Choose once from brief/audience: bạn / quý khách / anh chị + name / impersonal; first person chúng tôi / mình / tôi. Keep it across headings, buttons, FAQ, footer. "anh/chị", "ông/bà", "cô/chú" read like a form; in warm copy write "anh chị", "cô chú". Use them only when the reader is unknown and the brief says so; with a known name use the right one ("chị Lan").

## 7. Long documents (l/xl or 5+ sections)
1. Outline: sections, budgets, one claim each.
2. Draft per section; before each, reread brief, terms used, last paragraph before it.
3. Consistency pass: one word per concept, address term, repeated numbers/dates, units, defined terms, cross-references.
4. Check; fix errors; rerun until none.
5. Report warnings and missing facts.
Subagent: give brief output, glossary, outline; ask for sections.

## 8. Never invent, never pad
Use only facts from the user or a source you read: no numbers, prices, dates, quotes, names, results, certifications, legal references, warnings, promises or product behavior of your own. Voice rules say how to talk about a topic, not that the topic must appear.
No fact for a point → leave the point out, then tell the user in your reply, outside the document (never as a "Ghi chú" inside it). Use every fact given, exactly as given; do not compute totals or draw conclusions the user did not. A finished text has no `[cần bổ sung: …]` inside; use it only when the user asked for a template, or when a sentence cannot exist without the missing fact. Official documents keep blank lines for number, date and signature ("Số: …/TB").
"Nhất", "số một", "duy nhất", "tốt nhất" need documents: avoid.

## 9. Check
MCP tool `vi_check` with `docs`, else `node $SKILL_DIR/scripts/vi.mjs check < docs.json`, input
`{"docs":[{"id":"…","text":"…","facts":["…"],"ctx":{"format":"…","size":"s","product":"…","industry":"…","audience":"…","words":420}}]}`
(`words`, a target or `[min, max]`, beats `size`). `facts` lists what the user gave: `FACT_MISSING` and `FACT_NEW` compare names, numbers, dates and contacts. Fix every error, then warnings unless the fix sounds worse; `info` needs no action. Check again after editing. `CLICHE` and `VOICE_AVOID` name the phrase to replace; keep one only inside a quotation.

## Examples
- "Trong bài viết này, chúng ta sẽ cùng tìm hiểu cách đặt lại mật khẩu." → "Cách đặt lại mật khẩu khi mất email cũ."
- "Chúng tôi xin trân trọng thông báo rằng đơn hàng của quý khách đã được giao." → "Đơn hàng #A1024 đã giao lúc 14:20."
