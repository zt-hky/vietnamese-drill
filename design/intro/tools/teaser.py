"""PNG frames -> looping WebP. Every frame is a keyframe: delta frames leave ghosts on skies and white paper.
Usage: teaser.py FRAMES_DIR OUT.webp [quality] [ms per frame]"""
import glob, sys
from PIL import Image
src, out, q, ms = sys.argv[1], sys.argv[2], int((sys.argv[3:] or [62])[0]), int((sys.argv[4:] or [80])[0])
fr = [Image.open(p).convert('RGB') for p in sorted(glob.glob(src + '/*.png'))]
fr[0].save(out, save_all=True, append_images=fr[1:], duration=ms, loop=0, quality=q, method=6, kmin=0, kmax=1, allow_mixed=False)
print(len(fr), 'frames')
