# Phim và ảnh của README

Phim dựng bằng [HyperFrames](https://github.com/heygen-com/hyperframes) (HTML + GSAP, xuất MP4). Chữ được tách thành đường nét, thân chữ và dấu là hai lớp riêng, nên dấu mới rơi được.

```bash
cd design/film
npm install
pip install fonttools uharfbuzz brotli
npm run build      # index.src.html -> index.html
npm run render     # dau.mp4, 1920x1080, 31 giây, không có tiếng
python3 brand.py   # assets/banner.svg, logo.svg, industries.svg, social.svg
```

`assets/social.png` là ảnh chụp `social.svg` ở 1280×640, dùng cho mục Social preview của GitHub.

Cắt clip cho README:

```bash
V="scale=in_color_matrix=bt709,format=bgra,fps=25"; W="-c:v libwebp_anim -quality 84 -compression_level 6 -preset drawing -loop 0"
ffmpeg -ss 4.95 -to 11.6 -i dau.mp4 -vf "$V,tpad=stop_mode=clone:stop_duration=1" $W ../../assets/fix.webp
ffmpeg -ss 12.6 -to 19.5 -i dau.mp4 -vf "$V" $W ../../assets/sizes.webp
ffmpeg -ss 20.5 -to 28.0 -i dau.mp4 -vf "$V" $W ../../assets/voices.webp
ffmpeg -i dau.mp4 -c:v libx264 -crf 20 -preset slow -pix_fmt yuv420p -movflags +faststart -an ../../assets/film.mp4
```

Màu: `#2b3ff2` nền, `#ff7aa8` dấu, `#eef0fb` nền sáng, `#12103a` chữ, `#0b7a5e` nhấn phụ.
Font: [Mona Sans](https://github.com/github/mona-sans) (SIL OFL, `assets/MonaSans-OFL.txt`) và [Tinos](https://fonts.google.com/specimen/Tinos) (Apache-2.0).
