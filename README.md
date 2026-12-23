<p align="center"><img src="assets/banner.svg" alt="vietnamese-drill: Viết tiếng Việt như người Việt" width="100%"></p>

**vietnamese-drill** là một skill cho Claude Code, Codex, Cursor và hơn 70 AI agent khác. Agent viết và dịch tiếng Việt đúng chỗ, đúng cỡ, đúng người đọc: từ cái nút 4 chữ tới công văn, hợp đồng, bài blog vài nghìn chữ.

```bash
npx skills add zt-hky/vietnamese-drill
```

Cần Node.js 18 trở lên, không cần API key. [Cách cài cho từng agent](docs/cai-dat.md) · [Xem phim 31 giây](assets/film.mp4)

## Dịch đúng từ, chưa chắc đúng chỗ

<p align="center"><img src="assets/fix.webp" alt="Ba lỗi được sửa: Send money từ Gửi tiền thành Chuyển tiền; Commit changes từ Cam kết các thay đổi thành Commit các thay đổi; Payment failed từ Thanh toán thất bại thành Không thanh toán được, tiền chưa bị trừ, thử lại nhé" width="100%"></p>

| Câu gốc | Ở đâu | Không có drill | Có drill |
|---|---|---|---|
| Send money | Ví điện tử | Gửi tiền | Chuyển tiền |
| Submit homework | App học tập | Gửi bài tập về nhà | Nộp bài tập về nhà |
| Delete this card | Nút trong hộp thoại "Xóa thẻ này?" | Xóa thẻ này | Xóa |
| Changes saved | Hiện sau khi bấm Lưu | Thao tác lưu đã được thực hiện thành công! | Đã lưu |
| Commit your changes | Tài liệu cho lập trình viên | Cam kết các thay đổi | Commit các thay đổi |

## Từ một cái nhãn tới một văn bản

<p align="center"><img src="assets/sizes.webp" alt="Cùng một tin bảo trì viết ở bốn cỡ: nhãn 4 chữ, thông báo đẩy 24 chữ, email 67 chữ, văn bản thông báo 143 chữ" width="100%"></p>

Bản 3.0 thêm **68 loại văn bản**: email, landing page, blog, bài mạng xã hội, kịch bản video, tài liệu sản phẩm, báo cáo, hợp đồng, công văn, tờ trình… Mỗi loại có tới 5 cỡ, từ `xs` đến `xl`. Bạn cũng có thể nói thẳng số chữ:

```text
Viết email báo sự cố cho chủ shop dùng ví của mình, khoảng 150 chữ.
Viết công văn đề nghị gia hạn hợp đồng, đúng thể thức.
Rút bài blog này còn 400 chữ, giữ nguyên số liệu.
```

Agent viết nháp trước. Bộ kiểm tra chạy trên máy bạn sẽ đếm chữ, soi câu quá dài, xưng hô lẫn lộn, câu sáo; agent sửa đúng những chỗ bị báo.

## Nói với ai, nói kiểu đó

<p align="center"><img src="assets/voices.webp" alt="Cùng một tin bảo trì viết cho Gen Z, cho cô chú trên 60 tuổi và cho kế toán doanh nghiệp" width="100%"></p>

Giọng văn ghép từ ba phía: **28 loại sản phẩm**, **21 ngành** và **31 nhóm người đọc**. Khi chúng kéo về hai hướng, bên chặt hơn thắng: ví điện tử cho Gen Z vẫn gọn và trẻ, nhưng không đùa trong thông báo trừ tiền. Hợp đồng và văn bản hành chính giữ nguyên giọng trang trọng, dù người đọc là ai.

```bash
node skills/vietnamese/scripts/vi.mjs brief --format email_incident --size s --industry fintech --audience small_shop_owners
```

Dự án của bạn có hướng dẫn văn phong hoặc bảng thuật ngữ riêng thì bản riêng đó được ưu tiên.

## 21 ngành, 11.446 thuật ngữ

<p align="center"><img src="assets/industries.svg" alt="21 ngành: fintech, bán hàng, y tế, giáo dục, giao vận, nhân sự, kế toán, bảo hiểm, pháp lý, nhà đất, du lịch, ăn uống, viễn thông, SaaS, lập trình, game, gọi xe, ERP, mạng xã hội, dịch vụ công, bảo mật" width="100%"></p>

Agent tự nhận ra app của bạn thuộc ngành nào và chỉ đọc những dòng cần dùng, không nạp cả từ điển.

## Đo được gì

So cùng một model (Claude Sonnet 5.5), có và không có drill:

| | Không có | Có drill |
|---|---|---|
| Thuật ngữ ngành đúng, 188 chuỗi giao diện | 80,4% | **94,6%** |
| Văn bản đúng độ dài yêu cầu, 35 bài | 17 | **29** |
| Lỗi bộ kiểm tra tìm thấy, 35 bài | 70 | **12** |
| Giám khảo Claude Opus 5.5 chọn để đăng, 9 bài hòa | 7 | **19** |
| Cùng giám khảo, tiêu chí đọc tự nhiên hơn, 16 bài hòa | **16** | 3 |

Dòng cuối là điểm yếu: ép văn bản vào đúng độ dài và đúng khuôn làm mất một phần độ mượt. Giám khảo là model chứ không phải người, và mẫu còn nhỏ. Cách đo, các lần thử hỏng và 35 bài đã chấm: [`evals/`](evals/).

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
