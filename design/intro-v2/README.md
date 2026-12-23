# Phim giới thiệu, bản 2

116 giây, 1920×1080, 60 khung/giây, có nhạc và hiệu ứng, không lời đọc. Khung cuối trùng khung đầu, nhạc cũng nối vòng. Dựng bằng [HyperFrames](https://github.com/heygen-com/hyperframes), GSAP và Three.js. Kịch bản từng giây: [`KICH-BAN.md`](KICH-BAN.md). Bản 1 nằm ở [`../intro/`](../intro/).

Phim kể một chuyện: cùng agent, cùng model, cùng câu lệnh, chỉ khác có skill hay không.

## Chữ trong phim lấy từ đâu

Chữ do AI viết là kết quả chạy thật, giữ nguyên văn, lưu trong [`content/`](content/). Ba con số cuối phim lấy từ [`evals/`](../../evals/).

| Cảnh | Người viết |
| --- | --- |
| Claude Code, chưa có skill và có skill | Claude Opus 5.5, cùng câu lệnh |
| Bốn câu ở giây 16–24 | Các lượt chạy không có skill, trong đó một câu từ bộ đo [`evals/`](../../evals/) |
| Codex, Cursor, Antigravity | Claude Opus 5.5 với skill này. Chưa chạy trên GPT, dù cửa sổ Codex ghi model mặc định của app |

## Giao diện các agent

| Thư mục | Cách làm |
| --- | --- |
| `ui/claude` | Quay Claude Code 2.1.357 chạy thật trong terminal, lưu từng ô chữ rồi phát lại. Lời của model được nạp lại từ kết quả chạy thật ở trên. Lệnh `npx skills add` cũng quay thật |
| `ui/codex` | Dựng lại từ màu, chữ, icon trong bản cài chính thức và ảnh chụp trên trang tài liệu |
| `ui/cursor` | Dựng lại từ theme, font, icon trong bản cài chính thức |
| `ui/antigravity` | Dựng lại từ theme trong bản cài chính thức và ảnh chụp trên trang tài liệu |

Mỗi thư mục có `REF.md` ghi nguồn và những chỗ chưa khớp. Tên và giao diện sản phẩm thuộc về chủ của chúng. Phim này không do Anthropic, OpenAI, Cursor hay Google làm hoặc tài trợ.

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
- Font: Mona Sans, Inter, JetBrains Mono, Maple Mono, Noto Sans Symbols 2, Google Sans, Google Sans Code (SIL OFL 1.1); Tinos (Apache-2.0); DejaVu Sans Mono (Bitstream Vera License).
- Icon: Codicons của Microsoft (CC BY 4.0), Seti UI (MIT), Lucide (ISC). Icon trong `ui/codex` lấy từ trang tài liệu của OpenAI, chỉ để dựng lại giao diện.
- Three.js: MIT. GSAP: GSAP Standard License. HyperFrames: Apache-2.0. Cả ba tải qua npm khi build, không nằm trong repo.
