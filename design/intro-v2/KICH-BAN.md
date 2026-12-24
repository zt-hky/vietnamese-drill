# Kịch bản phim

332 giây, 1920×1080, 60 khung/giây, có nhạc và hiệu ứng, không lời đọc. Khung cuối trùng khung đầu, nhạc cũng nối vòng, nên phim lặp mà không thấy vết cắt.

**Một câu:** AI làm app rất nhanh, nhưng chữ tiếng Việt trong app thì chưa ổn; thêm skill này, chính AI đó sửa lại được ngay.

**Người xem phải nhớ ba điều:** đây là skill cài vào AI agent (Claude, ChatGPT, Grok Build, Antigravity), cài ngay trong app; bên trong có ba công cụ: tra từ trong ngành, dặn cách viết theo người đọc, quét và chỉ lỗi; ghép loại nội dung, ngành, người đọc, độ dài là ra nội dung hợp, từ một nút bấm đến công văn.

## Nguyên tắc hình ảnh

- Chỉ có giao diện đồ họa, đều là nền sáng. Không có terminal.
- Khung cửa sổ macOS 27 (Liquid Glass) và Windows 11 26H2. Tên người dùng, tên máy đều là tên giả.
- Chữ trong cửa sổ to như khi phóng to app, đứng yên đủ lâu để đọc hết.
- Mọi chữ do AI viết là kết quả chạy thật, nguyên văn, lưu trong `content/`. Trước và sau cùng model, cùng yêu cầu.

## Mạch chuyện

| # | Cảnh | Giây | Trên màn hình | Chữ lớn |
|---|---|---|---|---|
| 1 | a1-ask | 0–10 | Cận cảnh ô nhập của Claude, con trỏ nhấp nháy. Ô nhập nhấc khỏi cửa sổ thành một phiến dày giữa nền màu, câu yêu cầu được gõ trên đó: "Làm web đặt lịch khám cho Phòng khám An Bình". Phiến hạ về chỗ cũ trong cửa sổ Claude trên macOS. Bấm gửi. | |
| 2 | a2-build | 10–30 | Claude đọc file, viết code. Khung Browser mở ra bên phải; trang web hiện dần từng phần theo đúng lúc Claude viết: đầu trang, thẻ bác sĩ, giờ khám, form. Trang hoàn chỉnh, con trỏ chuột bấm thử: chọn bác sĩ, chọn giờ, đặt lịch. | Claude làm xong cả web |
| 3 | a3-copy | 30–50 | Lao vào trang web. Từng câu chữ nhấc khỏi trang, đứng yên cho người xem đọc: "Lịch hẹn của bạn đã được lưu thành công!", "Khả dụng vào ngày khám", "Không còn khung giờ trống trong ngày này." | Web chạy tốt. Chữ thì chưa. → Dịch từng chữ → Đọc không hiểu → Báo lỗi, không chỉ cách |
| 4 | b1-mark | 50–60 | Nền trống. Từng chữ bay xuyên qua ống kính, xếp thành một dòng thiếu đúng dấu nặng. Dấu nặng màu hồng rơi xuống, "Viêt" thành "Việt", cả màn hình bừng lên màu cobalt. Logo của skill hiện ra. | AI giỏi đủ thứ, chỉ kém tiếng Viêt → vietnamese-drill. Skill tiếng Việt cho AI agent |
| 5 | b2-merge | 60–70 | Logo Claude thật lớn trên phiến kính. Logo skill bay tới, nhập vào làm một. Phiến kính hạ xuống thành biểu tượng Claude trên Dock của macOS; cửa sổ Claude bung ra từ đó, viền kính Liquid Glass. | Dạy Claude viết tiếng Việt |
| 6 | b3-install | 70–82 | Trang Plugins của Claude: Add → Add marketplace → `zt-hky/vietnamese-drill` → Sync → Add. Hiện dòng "Vietnamese drill is added and ready to use." | Cài ngay trong app |
| 7 | c1-skill | 82–100 | Quay lại phiên làm web. Gõ: "Dùng skill vietnamese, sửa lại chữ trong app này cho bệnh nhân dễ đọc." Dòng "Ran skill vietnamese" và "Used vi_lookup" lần lượt nhấc ra, ba thuật ngữ ngành y hiện bên dưới. | Đọc skill trước khi viết → Tra đúng từ ngành y |
| 8 | c2-apply | 100–140 | Từng dòng sửa trong `vi.json` bay từ Claude sang trang web, mỗi câu nhấc khỏi trang, lật từ chữ cũ sang chữ mới rồi dừng lại cho đọc: tiêu đề, báo hết giờ trống, đặt lịch xong, hai nút trên phiếu hẹn, chú thích của nút. Cuối cảnh: cả trang với 18 câu mới. | Sửa tới đâu, app đổi tới đó → Báo lỗi kèm cách xử lý → Nói như người Việt → Đọc là hiểu → 18 câu dễ đọc hơn |
| 9 | t1-tools | 140–160 | Bên trong skill: ba phiến kính, mỗi phiến một công cụ. `vi_lookup`: 11.446 thuật ngữ, 21 ngành. `vi_brief`: 70 loại văn bản, 31 nhóm người đọc. `vi_check`: quét từng câu, chỉ chỗ sai. | Ba công cụ bên trong → Tra đúng từ trong ngành → Dặn viết sao cho hợp người đọc → Quét lỗi, chỉ chỗ sửa |
| 10 | t2-assemble | 160–204 | Bốn khối ghép: loại nội dung, ngành, người đọc, độ dài. Cùng lời nhắc lịch khám răng, chỉ thay khối "người đọc": Gen Z, người cao tuổi, bố mẹ trẻ, ra ba tin nhắn khác giọng. Rồi thay mọi khối: nút bấm, màn hình trống, thông báo ngân hàng, thực đơn, thông báo của trường học. Mỗi ngành một thế giới riêng: thùng hàng, đồng xu, bàn gỗ quán phở, lớp học. Cuối cảnh, tất cả bay thành đường hầm hàng trăm mẩu chữ. | Đổi người đọc, đổi giọng → Đổi khối nào, nội dung đổi theo → Từ một nút bấm đến văn bản hành chính |
| 11 | t3-check | 204–228 | Bản nháp năm câu lỗi. `vi_check` quét qua, từng cờ lỗi bật lên, câu được sửa ngay tại chỗ, quét lại thì sạch. | Quét từng câu, chỉ đúng chỗ sai → Sửa xong, quét lại: sạch lỗi |
| 12 | c3-agents | 228–234 | Logo Claude tách ra thành bốn: Claude, ChatGPT, Grok Build, Antigravity. | Dùng ngay trong agent bạn quen |
| 13 | c4-chatgpt | 234–258 | ChatGPT trên Windows 11. "Viết thông báo cho bệnh nhân: từ 01/08 đổi được giờ khám ngay trên app, chậm nhất 2 tiếng trước giờ khám." Trước: cả trang "Kính gửi Quý bệnh nhân…". Sau: hai câu. | Hỏi hai ý, nhận cả trang → 221 chữ còn 27, đủ hai ý |
| 14 | c5-grok | 258–280 | Grok Build trên macOS: dịch thông báo cho dev, giữ nguyên build, log, merge, push. | Từ dev quen dùng thì giữ nguyên |
| 15 | c6-antigravity | 280–302 | Antigravity trên Windows 11: bài Facebook mở lớp vẽ. Emoji rụng khỏi bài, tờ bài đổi thành tấm áp phích hồng mang nguyên bài viết mới. | Bớt màu mè, thêm lời mời |
| 16 | d2-proof | 302–316 | Ba con số đo được, từng số một. | 79 → 106 bài đúng độ dài. 106 → 40 lỗi. 80,4% → 94,6% đúng thuật ngữ. |
| 17 | e1-end | 316–326 | Logo, cách cài, địa chỉ GitHub. | Miễn phí, mã nguồn mở |
| 18 | e2-loop | 326–332 | Máy lao vào ô nhập trống của Claude: đúng khung hình đầu phim. | |

## Âm thanh

Mỗi loại chuyển động có tiếng riêng, đúng chất liệu trên hình: gõ phím, bấm chuột, thẻ giấy, kính chạm kính, hạt cườm rơi, con dấu, tờ giấy lật, thông báo của app. Không lặp một tiếng "whoosh" cho mọi cú máy; cú máy nhỏ thì để nhạc dẫn.
