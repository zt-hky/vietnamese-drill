# Phim giới thiệu, bản 2

5 phút 32 giây, 1920×1080, 60 khung/giây, có nhạc và hiệu ứng, không lời đọc. Khung cuối trùng khung đầu, nhạc cũng nối vòng. Dựng bằng [HyperFrames](https://github.com/heygen-com/hyperframes), GSAP và Three.js. Kịch bản từng cảnh: [`KICH-BAN.md`](KICH-BAN.md). Bản 1 nằm ở [`../intro/`](../intro/).

Phim kể một chuyện: Claude làm xong một web đặt lịch khám, web chạy tốt nhưng chữ thì chưa. Thêm skill, vẫn model đó, chữ trên web được sửa lại. Sau đó là ba công cụ bên trong, bộ ghép loại nội dung × ngành × người đọc × độ dài, bộ quét lỗi, rồi ChatGPT, Grok Build và Antigravity.

## Chữ trong phim lấy từ đâu

Chữ do AI viết là kết quả chạy thật của Claude Opus 5.5, giữ nguyên văn, lưu trong [`content/`](content/). Cửa sổ ChatGPT, Grok Build và Antigravity cũng hiện các kết quả này, skill chưa được chạy trên model riêng của từng app. Ba con số cuối phim lấy từ [`evals/`](../../evals/).

| Cảnh | Nguồn |
| --- | --- |
| Web đặt lịch khám và 18 câu được sửa | [`content/app/`](content/app/), `09-app-khong-skill.md`, `10-app-co-skill.txt` |
| Bộ ghép: ba tin nhắn, nút bấm, màn hình trống, thông báo, thực đơn, văn bản trường học | `11-lap-rap.md` |
| Quét lỗi | `12-vi-check.json`, chạy `vi_check` |
| ChatGPT | `01-khong-skill-claude.md`, `04-co-skill-claude.txt` |
| Grok Build | `messages.ts`, `07-dev-co-skill.txt` |
| Antigravity | `05-facebook-khong-skill.md`, `08-facebook-co-skill.txt` |

Tên người, phòng khám, số điện thoại và tên máy trong phim đều là tên đặt ra.

## Giao diện

Tất cả là cửa sổ app dựng lại bằng HTML, nền sáng, chữ phóng to để đọc được trong video.

| Thư mục | Cách làm |
| --- | --- |
| `ui/frame` | Khung cửa sổ macOS 27 (Liquid Glass) và Windows 11 |
| `ui/claudeapp` | Claude Desktop, tab Code. Dựng theo ảnh chụp bản cài thật |
| `ui/chatgpt` | Ứng dụng ChatGPT mới trên Windows 11. Chữ và logo theo bản cài, bố cục theo ảnh trên trang chính thức |
| `ui/grokbuild` | Grok Build (tên mới của Cursor) trên macOS, theo theme và icon trong bản cài gần nhất |
| `ui/antigravity` | Antigravity trên Windows 11, theo ảnh trên trang chính thức |
| `ui/clinicapp` | Web đặt lịch khám do Claude viết, chuyển từ `content/app` |

Trừ `ui/frame`, mỗi thư mục có `REF.md` ghi nguồn và những chỗ chưa khớp. Tên và giao diện sản phẩm thuộc về chủ của chúng. Phim này không do Anthropic, OpenAI, SpaceXAI, Google, Apple hay Microsoft làm hoặc tài trợ.

## Dựng lại

Cần Node 22.19 trở lên, Python 3, ffmpeg có libx264, GPU chạy được WebGL.

```bash
cd design/intro-v2
npm install
npm run build                       # assets/kit.js, kit.css, gsap.min.js
pip install numpy scipy soundfile pyloudnorm
npm run mix                         # tools/cues.py ghi danh sách hiệu ứng, mix.py trộn với nhạc
npm run draft                       # renders/draft, 60 khung/giây, để xem nhanh
npm run render                      # renders/final/film.mp4
node render.mjs c1-skill            # chỉ dựng lại một cảnh rồi ghép
```

Bản cuối vẽ 240 hình mỗi giây rồi gộp bốn hình thành một khung, nên chuyển động nhanh được nhòe như máy quay thật. Phim được dựng theo từng đoạn hai giây và chạy lần lượt: mở nhiều cảnh WebGL cùng lúc làm GPU nhỏ bị treo, khung hình sau đó trắng hoặc lặp lại. Mỗi đoạn được so với bản nháp, đoạn nào khác nhiều thì dựng lại.

## Giấy phép

- Nhạc: "Wandering Station" và "Quiet Monsoon" của Kainotomic ([kaino.dev](https://kaino.dev/library/music)), CC0, đã tách lớp và phối lại. Đoạn đầu và cuối tự tổng hợp bằng `tools/build_music.py`.
- Hiệu ứng: một phần từ Pixabay (Pixabay Content Licence), phần còn lại tự tổng hợp bằng `tools/make_sfx.py`. Chi tiết trong [`assets/audio/credits.json`](assets/audio/credits.json).
- Ảnh: Unsplash License, tác giả từng ảnh trong [`assets/credits.json`](assets/credits.json).
- Emoji: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) của Microsoft (MIT), Noto Color Emoji của Google (SIL OFL 1.1).
- Font: Mona Sans, Inter, Source Serif 4, Be Vietnam Pro, JetBrains Mono, Google Sans, Google Sans Code (SIL OFL 1.1); Tinos (Apache-2.0); DejaVu Sans Mono (Bitstream Vera License).
- Icon: Codicons của Microsoft (CC BY 4.0), Seti UI (MIT), Lucide (ISC).
- Three.js: MIT. GSAP: GSAP Standard License. HyperFrames: Apache-2.0. Cả ba tải qua npm khi build, không nằm trong repo.
