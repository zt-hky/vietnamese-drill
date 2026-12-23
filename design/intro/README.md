# Phim giới thiệu

64 giây, 1920×1080, 30 khung/giây, có nhạc và hiệu ứng, không lời đọc. Dựng bằng [HyperFrames](https://github.com/heygen-com/hyperframes), GSAP và Three.js. Xem trên [YouTube](https://youtu.be/GVfKTLPSSrc) hoặc tải [`assets/film.mp4`](../../assets/film.mp4).

Dấu nặng màu hồng là nhân vật chính. Nó đứng đầu mỗi yêu cầu gửi cho Claude, rồi lần lượt thành dấu tích, dấu chữ "Việt", con dấu, tô phở, ly cà phê, mặt trời và cuối cùng rơi xuống dưới chữ ê để thành logo.

## Các cảnh và cách chuyển

| Giây | Cảnh | Chuyển sang cảnh sau |
| --- | --- | --- |
| 0–4 | Câu dịch máy bay ngang ống kính, sập lại thành "Đã lưu" | Dấu tích co thành dấu nặng |
| 4–8 | Tên phim, dấu rơi vào từng chữ theo nhịp | Lao thẳng vào dấu nặng cho tới khi cả khung thành màu hồng |
| 8–15,5 | Chữ giao diện: một khái niệm, một cách gọi | Lia máy thật nhanh sang phải |
| 15,5–21 | Nội dung trong app: nút bấm lớn lên thành cuốn sổ, trang giấy cong khi lật | Ảnh Hội An mở ra phủ kín khung |
| 21–27 | Thông báo: máy quay lướt qua từng tấm kính trong ánh đèn lồng | Tờ giấy bay lên che ống kính |
| 27–33 | Công văn: cận cảnh, vọt lên cao, đóng dấu | Vòng mực của con dấu khớp với miệng tô phở |
| 33–40 | Thực đơn | Miệng ly cà phê khớp với mặt trời |
| 40–45 | Lời giới thiệu vườn cà phê | Cắt thẳng theo nhịp trống |
| 45–52 | Tám loại văn bản, mỗi loại nửa giây, rồi bay trong đường hầm chữ | Liền một cú máy |
| 52–64 | Đường hầm xoáy vào một điểm, điểm đó thành logo | |

Bốn cảnh 3D (sổ tay, thông báo, công văn, thực đơn) và đường hầm chạy trên WebGL thật: máy quay phối cảnh, ánh sáng, chiều sâu trường ảnh. Phần còn lại là HTML và CSS 3D, nhòe chuyển động do HyperFrames tính.

## Dựng lại

Cần Node 22.19 trở lên, Python 3, ffmpeg có libwebp và libvorbis, GPU chạy được WebGL.

```bash
cd design/intro
npm install
npm run build                       # assets/kit.js, kit.css, gsap.min.js
pip install numpy scipy soundfile pyloudnorm
npm run mix                         # assets/audio/mix.wav từ nhạc nền và cues.json
npm run render                      # renders/film.mp4, dựng từng cảnh rồi ghép, khoảng 12 phút
node render.mjs s6-menu             # chỉ dựng lại một cảnh rồi ghép
```

Mỗi lượt chỉ nạp một cảnh, vì mở cả chín khung WebGL cùng lúc làm GPU treo.

Hai cảnh được sinh từ mã, đừng sửa thẳng trong `compositions/`:

```bash
python3 kit/title/build.py          # s1-title.html; cần fonttools, uharfbuzz, brotli
python3 kit/finale/build.py         # s8-many.html, s9-mark.html; thêm --cards để lấy lại chữ từ bảng thuật ngữ
```

Xuất bản nhẹ:

```bash
X="-c:v libx264 -preset veryslow -tune animation -pix_fmt yuv420p -b:v 1050k"
ffmpeg -i renders/film.mp4 $X -pass 1 -an -f null -
ffmpeg -i renders/film.mp4 $X -pass 2 -maxrate 6M -bufsize 12M -c:a aac -b:a 128k -movflags +faststart ../../assets/film.mp4
```

Ảnh bìa YouTube: `python3 tools/thumbnail.py renders/thumbnail.html` (cần fonttools, uharfbuzz, brotli), rồi chụp trang đó ở 1280×720, tỉ lệ 2.

Trình phát trong README: GitHub chỉ phát video được đính kèm, tối đa 10 MB, và lấy khung đầu làm ảnh bìa. Thay khung 0 của phim bằng ảnh bìa, đính kèm vào một issue, rồi đặt link `user-attachments` trên một dòng riêng trong README:

```bash
ffmpeg -i ../../assets/film.mp4 -i thumbnail.jpg -filter_complex "[1:v]scale=1920:1080:out_color_matrix=bt709:out_range=tv,format=yuv420p[t];[0:v][t]overlay=enable='eq(n,0)',format=yuv420p[v]" -map "[v]" -map 0:a -c:v libx264 -preset slow -b:v 1050k -c:a copy -movflags +faststart renders/vietnamese-drill.mp4
gh issue create --title "Phim giới thiệu" --body "" --attach renders/vietnamese-drill.mp4
```

## Giấy phép

- Ảnh: Unsplash License, tác giả và đường dẫn từng ảnh trong [`assets/credits.json`](assets/credits.json). Vài ảnh đã được tách nền và chỉnh màu.
- Emoji 3D: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) của Microsoft, MIT.
- Nhạc: "Turbo Signal" của Kainotomic ([kaino.dev](https://kaino.dev/library/music)), CC0, chỉnh về 120 BPM và cắt còn 64 giây.
- Hiệu ứng: một phần từ Pixabay (Pixabay Content Licence), phần còn lại tự tổng hợp bằng `tools/make_sfx.py`. Chi tiết trong [`assets/audio/credits.json`](assets/audio/credits.json).
- Font: Mona Sans (SIL OFL 1.1), Tinos (Apache-2.0).
- Three.js: MIT. GSAP: GSAP Standard License. HyperFrames: Apache-2.0. Cả ba tải qua npm khi build, không nằm trong repo.
