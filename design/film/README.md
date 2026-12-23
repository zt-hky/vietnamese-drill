# Clip và ảnh của README

Phim giới thiệu nằm ở [`design/intro/`](../intro/). Thư mục này dựng các clip lặp, biểu đồ và ảnh tĩnh, cũng bằng [HyperFrames](https://github.com/heygen-com/hyperframes) (HTML + GSAP, xuất MP4). Chữ được tách thành đường nét, thân chữ và dấu là hai lớp riêng, nên dấu mới rơi được. Từ 100 px trở lên, dấu là một giọt kính: viền sáng, tách màu nhẹ, bóng hồng bên dưới (bộ lọc SVG trong `glyphs.py`).

Mọi chuyển động chạy theo một timeline GSAP, tua đến giây nào cũng ra đúng khung đó: không dùng `Date`, `Math.random` hay animation CSS lặp vô hạn. Hiệu ứng tự viết bằng CSS và SVG, không lấy khối nào từ registry của HyperFrames (các khối liquid glass ở đó cần WebGPU, trình render không chạy được).

## Cách chuyển cảnh

| Chỗ cắt | Hiệu ứng |
| --- | --- |
| Tiêu đề → nút bấm | Dấu nặng của chữ "Việt" phồng thành thấu kính kính, mở ra cảnh sau; viền thấu kính bẻ cong cảnh cũ |
| Bên trong cảnh nút bấm | Chữ cũ mờ đi, bản tiếng Việt rơi dấu vào chỗ |
| Nút bấm → số chữ | Ba tấm kính chảy vào nhau như chất lỏng, co lại thành nhãn đầu tiên |
| Bên trong cảnh số chữ | Tấm kính đổi hình liên tục: nhãn, thông báo, email, công văn |
| Các giọng văn | Mép sóng lỏng quét qua, lần lượt từ dưới, phải, trên, trái, dưới; dòng chữ vào với độ rộng và độ đậm của giọng trước rồi chuyển sang giọng mình |
| Giọng cuối → lệnh cài | Dấu nặng của chữ "kịp" thành thấu kính, có vòng sóng lan |

## Dựng lại

Cần Node 22.19 trở lên (yêu cầu của HyperFrames), Python 3, ffmpeg có libwebp.

```bash
cd design/film
npm install                                # hyperframes 0.10.63, gsap
pip install fonttools uharfbuzz brotli
npm run build                              # gsap.min.js, index.html, banner/social/industries.html, ../../assets/logo.svg
npm run render:still                       # dau-still.mp4: 1920x1080, 25 khung/giây, 35,4 giây, nền đứng yên để WebP nhẹ
npm run render:brand                       # banner.mp4 và ảnh chụp social/industries trong .hyperframes/
npm run render:benchmark                   # .hyperframes/benchmark/: 400 khung PNG của benchmark.html, 1600x900, 25 khung/giây, 16 giây
```

`brand.py` kiểm tra từng thuật ngữ trong `industries.json` có trong `skills/vietnamese/glossary/domains/<ngành>.tsv`; thiếu là dừng.

Xuất file cho README:

```bash
V="scale=in_color_matrix=bt709,format=bgra"; W="-c:v libwebp_anim -quality 84 -compression_level 6 -preset drawing -loop 0"
ffmpeg -ss 4.95 -to 11.45 -i dau-still.mp4 -vf "$V,tpad=stop_mode=clone:stop_duration=1" $W ../../assets/fix.webp
ffmpeg -ss 12.6 -to 19.9 -i dau-still.mp4 -vf "$V" $W ../../assets/sizes.webp
ffmpeg -ss 20.85 -to 32.28 -i dau-still.mp4 -vf "$V" $W ../../assets/voices.webp
ffmpeg -i banner.mp4 -vf "$V" -c:v libwebp_anim -quality 86 -compression_level 6 -preset picture -loop 0 ../../assets/banner.webp
ffmpeg -i .hyperframes/industries/frame-00-at-0s.png -c:v libwebp -quality 90 ../../assets/industries.webp
cp .hyperframes/social/frame-00-at-0s.png ../../assets/social.png
ffmpeg -framerate 25 -i .hyperframes/benchmark/frame_%06d.png -vf format=bgra -c:v libwebp_anim -quality 36 -compression_level 6 -preset picture -loop 0 ../../assets/benchmark.webp
```

- `banner.webp`: 1920×800, lặp 5 giây; khung đầu đã là tiêu đề hoàn chỉnh, dấu nhấc lên rồi đáp lại, cuối vòng trùng khung đầu.
- `industries.webp`: 3200×2312 (gấp đôi 1600×1156), 21 ngành.
- `social.png`: 1280×640, dùng cho mục Social preview của GitHub.
- `logo.svg`: chữ ệ trắng trên nền cobalt, dấu hồng bằng kính.
- `benchmark.webp`: 1600×900, lặp 16 giây, khoảng 1,7 MB; bốn biểu đồ kết quả đo làm bằng chấm, cùng một bộ chấm chạy từ biểu đồ này sang biểu đồ kia; khung đầu và khung cuối là trang tóm tắt "Điểm nổi bật". Dựng từ ảnh PNG chứ không qua MP4, vì nhiễu nén của MP4 làm mọi khung đều khác nhau và WebP nặng gấp mấy lần.

Màu: `#2b3ff2` cobalt, `#ff7aa8` dấu, `#eef0fb` nền sáng, `#12103a` chữ, `#0b7a5e` lá.

## Giấy phép

- Font [Mona Sans](https://github.com/github/mona-sans): SIL OFL 1.1 (`assets/MonaSans-OFL.txt`).
- Font [Tinos](https://fonts.google.com/specimen/Tinos): Apache-2.0.
- [GSAP](https://gsap.com/standard-license): GSAP Standard License, tải qua npm khi build, không nằm trong repo.
- [HyperFrames](https://github.com/heygen-com/hyperframes): Apache-2.0, công cụ dựng, chỉ cài khi build, không có mã nào của nó trong repo.
