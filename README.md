<p align="center"><img src="assets/banner.webp" alt="vietnamese-drill: Viết tiếng Việt như người Việt" width="100%"></p>

**vietnamese-drill** là một skill cho Claude Code, Codex, Cursor và hơn 70 AI agent khác. Agent viết và dịch tiếng Việt đúng chỗ, đúng cỡ, đúng người đọc: từ cái nút 4 chữ tới công văn, hợp đồng, bài blog vài nghìn chữ.

```bash
npx skills add zt-hky/vietnamese-drill
```

Cần Node.js 18 trở lên, không cần API key. [Cách cài cho từng agent](docs/cai-dat.md) · [Xem phim 35 giây](assets/film.mp4)

## Dịch đúng từ, chưa chắc đúng chỗ

<p align="center"><img src="assets/fix.webp" alt="Ba lỗi thật của AI được sửa ngay trong giao diện: nút chấm công, thẻ chuyến bay và thông báo lỗi trong công cụ CI" width="100%"></p>

| Câu gốc | Ở đâu | Không có drill | Có drill |
|---|---|---|---|
| Check in at the office | App chấm công | Điểm danh tại văn phòng | Chấm công vào tại văn phòng |
| Upload your referral letter | App đặt lịch khám | Tải lên giấy giới thiệu | Tải lên giấy chuyển tuyến |
| Filter listings by price | Web nhà đất | Lọc danh sách theo giá | Lọc tin đăng theo giá |
| Submit homework | App học tập | Gửi bài tập về nhà | Nộp bài tập về nhà |
| Changes saved | Hiện sau khi bấm Lưu | Thao tác lưu đã được thực hiện thành công! | Đã lưu |
| Build failed. Check the logs. | Công cụ CI | Bản dựng thất bại. Vui lòng kiểm tra nhật ký. | Build thất bại. Kiểm tra log. |

## Từ một cái nhãn tới một văn bản

<p align="center"><img src="assets/sizes.webp" alt="Bốn cỡ văn bản: nhãn trạng thái giao hàng 4 chữ, thông báo nhắc tiêm của phòng khám 22 chữ, email homestay 65 chữ, thông báo của trường tiểu học 146 chữ" width="100%"></p>

Bản 3.0 thêm **68 loại văn bản**: email, landing page, blog, bài mạng xã hội, kịch bản video, tài liệu sản phẩm, báo cáo, hợp đồng, công văn, tờ trình… Mỗi loại có tới 5 cỡ, từ `xs` đến `xl`. Bạn cũng có thể nói thẳng số chữ:

```text
Viết email mời phụ huynh họp đầu năm, khoảng 150 chữ.
Viết công văn đề nghị gia hạn hợp đồng, đúng thể thức.
Rút bài blog này còn 400 chữ, giữ nguyên số liệu.
```

Trước khi viết, agent nhận vài dòng gợi ý về thể loại và người đọc. Viết xong, bộ kiểm tra chạy trên máy bạn sẽ đếm chữ, đối chiếu từng dữ kiện bạn đưa, soi câu cụt, câu sáo và xưng hô lẫn lộn; agent chỉ sửa những chỗ bị báo.

Cùng một yêu cầu gửi Claude Opus 5.5, tin Zalo của một trung tâm toán:

> **Không có drill.** Toán Mầm Xanh thông báo: kiểm tra đầu vào khóa Toán tư duy hè 2027 (lớp 3–5) mở 01/06–07/06/2027, làm 40 phút, đăng nhập bằng mã học sinh trong tin nhắn đăng ký. Kết quả xếp lớp gửi qua Zalo OA trước 10/06/2027. Khai giảng 15/06/2027, học phí 1.800.000 đồng/8 tuần. Hotline: 1900 6688 (8:00–20:00).

> **Có drill.** Toán Mầm Xanh mời con lớp 3–5 kiểm tra đầu vào khóa Toán tư duy hè.
>
> Bài trực tuyến 40 phút, mở từ 01/06 đến 07/06/2027, đăng nhập bằng mã học sinh.
>
> Kết quả xếp lớp gửi qua Zalo OA trước 10/06. Khai giảng 15/06/2027, học phí 1.800.000 đồng/8 tuần.
>
> Cần hỗ trợ, xin gọi 1900 6688 (8:00–20:00).

## Nói với ai, nói kiểu đó

<p align="center"><img src="assets/voices.webp" alt="Năm người đọc, năm giọng: Gen Z trong game, cô chú trên 60 tuổi ở phòng khám, phụ huynh trường mầm non, tài xế giao hàng và kế toán doanh nghiệp" width="100%"></p>

Giọng văn ghép từ ba phía: **28 loại sản phẩm**, **21 ngành** và **31 nhóm người đọc**. Khi chúng kéo về hai hướng, bên chặt hơn thắng: app phòng khám cho Gen Z vẫn gọn và trẻ, nhưng không đùa trong tin báo kết quả xét nghiệm. Hợp đồng và văn bản hành chính giữ nguyên giọng trang trọng, dù người đọc là ai.

```bash
node skills/vietnamese/scripts/vi.mjs brief --format email_transactional --size s --industry travel --audience overseas_vietnamese
```

Dự án của bạn có hướng dẫn văn phong hoặc bảng thuật ngữ riêng thì bản riêng đó được ưu tiên.

## 21 ngành, 11.446 thuật ngữ

<p align="center"><img src="assets/industries.webp" alt="21 ngành: fintech, bán hàng, y tế, giáo dục, giao vận, nhân sự, kế toán, bảo hiểm, pháp lý, nhà đất, du lịch, ăn uống, viễn thông, SaaS, lập trình, game, gọi xe, ERP, mạng xã hội, dịch vụ công, bảo mật" width="100%"></p>

Agent tự nhận ra app của bạn thuộc ngành nào và chỉ đọc những dòng cần dùng, không nạp cả từ điển.

## Đo được gì

Ba model tự viết 36 văn bản mới, một lần không có gì, một lần nối MCP của drill. Giám khảo chấm mù, đổi thứ tự hai bài rồi chấm lại; hai lần không khớp thì tính hòa.

| Không có drill so với có drill | Haiku 5.5 | Sonnet 5.5 | Opus 5.5 |
|---|---|---|---|
| Đúng độ dài yêu cầu, trên 36 bài | 32 → **36** | 22 → **35** | 25 → **35** |
| Lỗi bộ kiểm tra tìm thấy | 31 → **15** | 38 → **13** | 37 → **12** |
| Đọc tự nhiên hơn, giám khảo Opus | 10 : **16** | 14 : 13 | 6 : **17** |
| Đọc tự nhiên hơn, giám khảo Sonnet | 6 : **18** | 7 : **15** | 6 : **19** |
| Chọn để đăng, giám khảo Opus | **16** : 12 | 15 : 15 | 10 : **13** |
| Chọn để đăng, giám khảo Sonnet | 8 : **14** | 9 : **18** | 8 : **17** |

Chuỗi giao diện: tỉ lệ dùng đúng thuật ngữ ngành tăng từ 80,4% lên **94,6%** (Sonnet 5.5, 188 chuỗi).

Còn yếu ở hai chỗ. Về độ hợp người đọc, giám khảo Opus vẫn nghiêng về bài không có drill, 42 : 32 tính chung ba model. Haiku thì hay bỏ sót dữ kiện hơn khi phải viết gọn. Giám khảo là model chứ không phải người, và mẫu còn nhỏ. Cách đo, các lần thử hỏng và toàn bộ bài đã chấm: [`evals/`](evals/).

## Bộ dữ liệu mở

[`data/`](data/) có **99.724 cặp câu Anh–Việt** và **964 văn bản tiếng Việt** (1,19 triệu chữ), gom từ 70 nguồn mở, lọc trùng và chia sẵn train, dev, test. Trong đó có chuỗi giao diện của Firefox, Android, Godot, Mattermost, Open edX; tài liệu Kubernetes và React; văn bản luật trên Wikisource.

```bash
node data/sft.mjs    # xuất file dạng chat để bạn tự fine-tune
```

Mỗi dòng ghi rõ nguồn và giấy phép. Dữ liệu không thuộc giấy phép MIT của repo: xem [`data/LICENSE.md`](data/LICENSE.md). Repo này chưa huấn luyện model nào.

## Cài đầy đủ

Lệnh ở đầu trang là đủ để dùng. Bản đầy đủ có thêm subagent review và ba công cụ MCP `vi_lookup`, `vi_brief`, `vi_check`:

| Agent | Lệnh |
|---|---|
| Claude Code | `claude plugin marketplace add zt-hky/vietnamese-drill`<br>`claude plugin install vietnamese-drill@vietnamese-drill` |
| oh-my-pi | `omp plugin install github:zt-hky/vietnamese-drill` |
| Codex | `codex mcp add vietnamese_drill -- npx -y github:zt-hky/vietnamese-drill` |

Cursor, Windsurf, Gemini CLI, Zed và các agent khác: [docs/cai-dat.md](docs/cai-dat.md).

## Dữ liệu của bạn

Tra từ điển và kiểm tra chạy hoàn toàn trên máy, không gọi mạng. Nội dung chỉ đi tới model mà agent của bạn đang dùng.

## Góp sức

Thấy từ chưa đúng, hay thiếu ngành của bạn? [Mở issue](https://github.com/zt-hky/vietnamese-drill/issues) kèm câu gốc, câu agent viết và câu bạn thấy đúng. Muốn sửa thẳng thì các bảng nằm trong [`skills/vietnamese/glossary/`](skills/vietnamese/glossary/).

---

Mã nguồn theo giấy phép [MIT](LICENSE). Nguồn tham khảo: [sources.md](skills/vietnamese/references/sources.md). Phim dựng bằng [HyperFrames](https://github.com/heygen-com/hyperframes), chữ [Mona Sans](https://github.com/github/mona-sans) và [Tinos](https://fonts.google.com/specimen/Tinos); mã nguồn phim ở [`design/film/`](design/film/).
