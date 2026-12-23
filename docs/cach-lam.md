# Skill được làm và đo thế nào

## Cách hoạt động

Trước khi viết, agent nhận vài dòng gợi ý về thể loại, độ dài và người đọc, cùng những thuật ngữ khớp với câu đang viết. Viết xong, bộ kiểm tra chạy trên máy bạn đếm chữ, đối chiếu từng dữ kiện được giao, soi câu cụt, câu sáo và xưng hô lẫn lộn; agent chỉ sửa những chỗ bị báo. Không có model nào được huấn luyện: skill là hướng dẫn, bảng thuật ngữ và bộ kiểm tra.

Nguồn tham khảo của thuật ngữ và thể thức: [sources.md](../skills/vietnamese/references/sources.md).

## Đo lường

Ba model tự viết 36 văn bản mới, một lần không có gì, một lần nối MCP của drill. Giám khảo là hai model, chấm mù, đổi thứ tự hai bài rồi chấm lại; hai lần không khớp thì tính hòa.

| Không có drill so với có drill | Haiku 5.5 | Sonnet 5.5 | Opus 5.5 |
|---|---|---|---|
| Đúng độ dài yêu cầu, trên 36 bài | 32 → **36** | 22 → **35** | 25 → **35** |
| Lỗi bộ kiểm tra tìm thấy | 31 → **15** | 38 → **13** | 37 → **12** |
| Đọc tự nhiên hơn, giám khảo Opus | 10 : **16** | 14 : 13 | 6 : **17** |
| Đọc tự nhiên hơn, giám khảo Sonnet | 6 : **18** | 7 : **15** | 6 : **19** |
| Chọn để đăng, giám khảo Opus | **16** : 12 | 15 : 15 | 10 : **13** |
| Chọn để đăng, giám khảo Sonnet | 8 : **14** | 9 : **18** | 8 : **17** |

Chuỗi giao diện: tỉ lệ dùng đúng thuật ngữ ngành tăng từ 80,4% lên **94,6%** (Sonnet 5.5, 188 chuỗi).

Còn yếu ở hai chỗ. Về độ hợp người đọc, giám khảo Opus vẫn nghiêng về bài không có drill, 42 : 32 tính chung ba model. Haiku thì hay bỏ sót dữ kiện hơn khi phải viết gọn. Giám khảo là model chứ không phải người, và mẫu còn nhỏ. Biểu đồ ở README lấy các dòng cải thiện rõ nhất, phần chấm tự nhiên theo giám khảo Sonnet. Hai loại văn bản thêm sau, thực đơn và bài giới thiệu, chưa có trong bộ đo này.

Cách chạy lại, các lần thử hỏng và toàn bộ bài đã chấm: [`evals/`](../evals/).

## Bộ dữ liệu mở

[`data/`](../data/) có **99.724 cặp câu Anh–Việt** và **964 văn bản tiếng Việt** (1,19 triệu chữ), gom từ 70 nguồn mở, lọc trùng và chia sẵn train, dev, test. Trong đó có chuỗi giao diện của Firefox, Android, Godot, Mattermost, Open edX; tài liệu Kubernetes và React; văn bản luật trên Wikisource.

```bash
node data/sft.mjs    # xuất file dạng chat để bạn tự fine-tune
```

Mỗi dòng ghi rõ nguồn và giấy phép. Dữ liệu không thuộc giấy phép MIT của repo: xem [`data/LICENSE.md`](../data/LICENSE.md). Repo này chưa huấn luyện model nào.

## Phim và ảnh

Phim dựng bằng [HyperFrames](https://github.com/heygen-com/hyperframes) từ HTML, GSAP và Three.js. Mã nguồn, giấy phép của ảnh, nhạc, chữ: [`design/intro-v2/`](../design/intro-v2/) và [`design/intro/`](../design/intro/) (phim giới thiệu bản 2 và bản 1) và [`design/film/`](../design/film/) (các clip và biểu đồ trong README).
