<p align="center"><img src="assets/banner.webp" alt="vietnamese-drill: Viết tiếng Việt như người Việt" width="100%"></p>

**vietnamese-drill** là một skill cho Claude Code, Codex, Cursor và hơn 70 AI agent khác. Agent viết và dịch tiếng Việt đúng chỗ, đúng cỡ, đúng người đọc: từ cái nút 4 chữ tới công văn, hợp đồng, bài blog vài nghìn chữ.

```bash
npx skills add zt-hky/vietnamese-drill
```

Cần Node.js 18 trở lên, không cần API key. [Cách cài cho từng agent](docs/cai-dat.md) · [Xem phim trên YouTube](https://youtu.be/GVfKTLPSSrc)

<p align="center"><a href="https://youtu.be/GVfKTLPSSrc"><img src="assets/film.webp" alt="Trích phim giới thiệu: trang sổ du lịch lật mở, con dấu đóng lên công văn rồi hóa thành tô phở, ly cà phê thành mặt trời trên vườn cà phê, và 70 loại văn bản bay quanh" width="100%"></a><br><a href="https://youtu.be/GVfKTLPSSrc">▶ Xem trọn phim 64 giây trên YouTube, có nhạc</a></p>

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

## Nhờ Claude viết gì cũng được

| Bạn cần | Nói với Claude | Bạn nhận được |
|---|---|---|
| Chữ trên giao diện | "Chuẩn hóa chữ trong app đặt lịch khám" | Một khái niệm chỉ có một tên, nút vừa khung, lỗi nào cũng chỉ cách xử lý |
| Nội dung trong app | "Viết màn hình trống và phần chào mừng cho app du lịch" | Lời mời tự nhiên, dẫn người dùng tới việc tiếp theo |
| Thông báo | "Viết tin nhắc tái khám cho người lớn tuổi" | Ngắn, đúng giờ, đúng cách xưng hô |
| Văn bản hành chính | "Viết công văn đề nghị gia hạn hợp đồng" | Đúng thể thức Nghị định 30, đủ quốc hiệu, trích yếu, nơi nhận |
| Thực đơn | "Viết menu cho quán phở, có món chay" | Tên món quen miệng, mỗi món một dòng tả nguyên liệu và cách nấu |
| Lời giới thiệu | "Viết lời giới thiệu vườn cà phê nhà mình" | Chuyện thật, chi tiết thật, không tự khen |
| Bán hàng và mạng xã hội | "Viết bài Facebook mở lớp vẽ cho bé 6 tuổi" | Câu đầu đủ hay để dừng lại đọc, một lời mời rõ ràng |
| Tài liệu kỹ thuật | "Viết sổ tay xử lý khi API trả lỗi 503" | Giữ nguyên thuật ngữ dev vẫn dùng, từng bước làm theo được |

## Từ một cái nhãn tới một văn bản

<p align="center"><img src="assets/sizes.webp" alt="Bốn cỡ văn bản: nhãn trạng thái giao hàng 4 chữ, thông báo nhắc tiêm của phòng khám 22 chữ, email homestay 65 chữ, thông báo của trường tiểu học 146 chữ" width="100%"></p>

**70 loại văn bản**: email, landing page, blog, bài mạng xã hội, kịch bản video, tài liệu sản phẩm, thực đơn, bài giới thiệu, báo cáo, hợp đồng, công văn, tờ trình… Mỗi loại có tới 5 cỡ, từ `xs` đến `xl`. Bạn cũng có thể nói thẳng số chữ:

```text
Viết email mời phụ huynh họp đầu năm, khoảng 150 chữ.
Viết công văn đề nghị gia hạn hợp đồng, đúng thể thức.
Rút bài blog này còn 400 chữ, giữ nguyên số liệu.
```

Viết xong, skill tự đếm chữ, đối chiếu từng dữ kiện bạn đưa, soi câu cụt, câu sáo và xưng hô lẫn lộn, rồi mới giao bài.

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

Dự án của bạn có hướng dẫn văn phong hoặc bảng thuật ngữ riêng thì bản riêng đó được ưu tiên.

## 21 ngành, 11.446 thuật ngữ

<p align="center"><img src="assets/industries.webp" alt="21 ngành: fintech, bán hàng, y tế, giáo dục, giao vận, nhân sự, kế toán, bảo hiểm, pháp lý, nhà đất, du lịch, ăn uống, viễn thông, SaaS, lập trình, game, gọi xe, ERP, mạng xã hội, dịch vụ công, bảo mật" width="100%"></p>

Agent tự nhận ra app của bạn thuộc ngành nào và chỉ đọc những dòng cần dùng, không nạp cả từ điển.

## Khác biệt thấy rõ

<p align="center"><img src="assets/benchmark.webp" alt="Không có drill so với có drill. Đúng độ dài yêu cầu: 79 so với 106 trên 108 bài. Lỗi bộ kiểm tra tìm thấy: 106 so với 40. Dùng đúng thuật ngữ ngành: 80,4% so với 94,6%. Đọc tự nhiên hơn, chấm mù: Haiku 5.5 6 so với 18, Sonnet 5.5 7 so với 15, Opus 5.5 6 so với 19." width="100%"></p>

Đây là những điểm cải thiện rõ nhất, đo trên văn bản và chuỗi giao diện mà skill chưa từng gặp. [Cách đo và bảng đầy đủ](docs/cach-lam.md#đo-lường)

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

Giấy phép [MIT](LICENSE) · [Cách cài](docs/cai-dat.md) · [Skill được làm và đo thế nào](docs/cach-lam.md)
