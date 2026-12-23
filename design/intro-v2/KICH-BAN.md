# Kịch bản phim v2

116 giây, 1920×1080, 60 khung/giây, có nhạc và hiệu ứng, không lời đọc. Khung cuối trùng khung đầu, nhạc cũng nối vòng, nên phim lặp mà không thấy vết cắt.

**Một câu:** cùng một AI agent, cùng một câu lệnh, thêm skill này thì tiếng Việt viết ra dùng được ngay.

**Người xem phải nhớ ba điều:** đây là skill cài vào AI agent (Claude Code, Codex, Cursor, Antigravity); có skill thì agent làm thêm hai việc là hiểu người đọc trước khi viết và tự kiểm trước khi giao; cài bằng một lệnh.

## Mạch chuyện

Một nhóm nhỏ làm app đặt lịch khám. Mọi yêu cầu trong phim đều là việc của họ. Phần đầu tối và lạnh, không có màu hồng. Dấu nặng màu hồng chỉ xuất hiện khi skill xuất hiện, từ đó màu sắc mở ra.

Mọi chữ do AI viết trong phim là kết quả chạy thật, nguyên văn, lưu trong `content/`. Trước và sau luôn cùng model, cùng câu lệnh.

| # | Giây | Trên màn hình | Chữ lớn |
|---|---|---|---|
| 1 | 0–6 | Cận cảnh ô nhập của Claude Code, con trỏ nhấp nháy trong nền tối. Câu lệnh được gõ ra: "Viết thông báo cho bệnh nhân: từ 01/08 đổi được giờ khám ngay trên app, chậm nhất 2 tiếng trước giờ khám." Máy lùi dần cho thấy cả cửa sổ. Enter. | |
| 2 | 6–16 | Câu trả lời đổ xuống thành cả trang "Kính gửi Quý bệnh nhân…". Người dùng gõ tiếp "Dài quá, ngắn lại đi", rồi "Vẫn sến, viết cho tự nhiên hơn". Lượt thứ ba mới được. | Hỏi hai ý, nhận cả trang. → Ba lượt mới dùng được. |
| 3 | 16–24 | Bốn câu khác bay ra từ bốn chỗ: lời giải thích lỗi, nút trong app, thông báo, công cụ CI. Chúng chồng lên nhau, chật khung, rồi tắt phụt. | Đọc xong vẫn chưa hiểu. Sai từ trong ngành. Dài dòng. Dịch từng chữ. |
| 4 | 24–30 | Im lặng, nền tối, một dòng chữ thiếu đúng dấu nặng: "Agent giỏi đủ thứ, chỉ kém tiếng Viêt". Dấu nặng màu hồng rơi xuống thành "Việt", nền bừng lên màu cobalt. Logo hiện ra. | vietnamese-drill. Skill tiếng Việt cho AI agent |
| 5 | 30–38 | Terminal chạy `npx skills add zt-hky/vietnamese-drill`. Dấu hồng tách làm bốn, rơi vào ô nhập của Claude Code, Codex, Cursor, Antigravity. | Cài một lệnh → Dùng ngay trong agent bạn quen |
| 6 | 38–62 | Lại Claude Code, vẫn câu lệnh đó. Dòng `Skill(vietnamese)` hiện ra. Máy lao vào từng dòng công cụ: bản tóm tắt người đọc, rồi bước kiểm tra. Cả trang chữ cũ co lại thành hai câu, thành một thông báo bằng kính. | Vẫn câu đó, giờ có skill → Skill dạy cách viết, MCP lo tra và kiểm → Hiểu người đọc trước khi viết → Tự kiểm trước khi giao → 221 chữ còn 27. Đủ hai ý. |
| 7 | 62–78 | Codex: "$vietnamese Dịch locales/en.json sang tiếng Việt". Máy bay qua kho thuật ngữ, nhặt đúng "lịch khám", "giấy chuyển tuyến". File vi.json viết ra tới đâu, app phòng khám đổi chữ tới đó. | 11.446 thuật ngữ, 21 ngành → Một khái niệm, một cách gọi |
| 8 | 78–84 | Cursor: dịch thông báo cho dev, giữ nguyên log, merge, push. | Từ dev quen dùng thì giữ nguyên |
| 9 | 84–92 | Antigravity: bài Facebook mở lớp vẽ. Mưa emoji rơi hết, còn lại một bài đọc là muốn đến. | Bớt màu mè, thêm lời mời |
| 10 | 92–100 | Sản phẩm bay ra khỏi cửa sổ agent: thực đơn quán phở, công văn đóng dấu, tin nhắc tái khám, rồi cả đường hầm văn bản. | 70 loại văn bản. 21 ngành. 31 nhóm người đọc. |
| 11 | 100–106 | Ba con số đo được. | 79 → 106 bài đúng độ dài. 106 → 40 lỗi. 80,4% → 94,6% đúng thuật ngữ. |
| 12 | 106–112 | Logo, lệnh cài, địa chỉ GitHub. | Miễn phí, mã nguồn mở |
| 13 | 112–116 | Con trỏ trong ô lệnh nhấp nháy. Máy lao vào con trỏ, màu cobalt chìm về nền tối. Còn lại ô nhập trống của Claude Code: đúng khung hình đầu phim. | |

## Học từ các phim ra mắt khác

- Tính năng của Linear, "Open in AI tools": khung đầu hóa ra là một phần của giao diện. Phim này mở bằng con trỏ, lùi ra mới thấy là agent.
- Slack, "So Yeah, We Tried Slack": gọi tên đúng một nỗi khổ cụ thể, rồi rẽ bằng một câu. Ở đây là cảnh nhắc AI viết lại ba lần.
- Dia: một vật đi xuyên suốt nối các cảnh. Ở đây là dấu nặng.
- Notion desktop: muốn nói nhanh hơn thì đặt bản cũ cạnh bản mới, có bộ đếm. Ở đây là 221 chữ và 27 chữ.
- Webflow, "Agent presence": giới thiệu ký hiệu một mình trước, sau đó người xem tự nhận ra nó trong màn hình đông.
- Phần lớn phim được xem khi tắt tiếng, nên chữ trên màn hình phải tự kể được chuyện.
