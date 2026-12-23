"""PNG frames -> looping WebP without ghosting.

libwebp's animation encoder keeps pixels that are only *nearly* unchanged, so at low quality old frames
shine through on flat backgrounds. Here every pixel that differs from the previous source frame is repainted:
each frame is the exact changed rectangle, encoded on its own, and equal frames become one longer frame.
Usage: webp.py FRAMES_DIR OUT.webp [quality] [fps]"""
import glob, io, struct, sys
import numpy as np
from PIL import Image

src, out, q, fps = sys.argv[1], sys.argv[2], int((sys.argv[3:] or [70])[0]), float((sys.argv[4:] or [25])[0])
u24 = lambda n: int(n).to_bytes(3, 'little')
chunk = lambda tag, b: tag + struct.pack('<I', len(b)) + b + b'\0' * (len(b) & 1)

def encode(a):
    b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', quality=q, method=6); d = b.getvalue()
    return d[12:]  # the VP8 chunk, without the RIFF header

files, frames, prev = sorted(glob.glob(src + '/*.png')), [], None
for f in files:
    a = np.asarray(Image.open(f).convert('RGB'))
    if prev is None: box = (0, 0, a.shape[1], a.shape[0])
    else:
        ch = (a != prev).any(2)
        if not ch.any(): frames[-1][1] += 1; continue
        ys, xs = np.flatnonzero(ch.any(1)), np.flatnonzero(ch.any(0))
        box = (int(xs[0]) & ~1, int(ys[0]) & ~1, int(xs[-1]) + 1, int(ys[-1]) + 1)  # offsets must be even
    x0, y0, x1, y1 = box
    frames.append([box, 1, encode(a[y0:y1, x0:x1])]); prev = a

h, w = prev.shape[:2]; t, body = 0, b''
for (x0, y0, x1, y1), n, data in frames:
    ms = round((t + n) * 1000 / fps) - round(t * 1000 / fps); t += n
    body += chunk(b'ANMF', u24(x0 // 2) + u24(y0 // 2) + u24(x1 - x0 - 1) + u24(y1 - y0 - 1) + u24(ms) + b'\x02' + data)  # no blending, keep
data = b'WEBP' + chunk(b'VP8X', b'\x02\0\0\0' + u24(w - 1) + u24(h - 1)) + chunk(b'ANIM', b'\xff\xff\xff\xff\0\0') + body
open(out, 'wb').write(b'RIFF' + struct.pack('<I', len(data)) + data)
print(len(files), 'frames,', len(frames), 'kept,', len(data) // 1024, 'KB')
