# Fish drawings for the app from the originals in fish_illustrations/ (1024×1024, transparent PNG):
# public/fish/<key>.webp (336×240, the cards) and public/fish/hd/<key>.webp (840×600, the «Виды рыб» hero).
# Cropped to the fish by its alpha, fitted to the box, centred, kept transparent (no background is added).
# 14.12.2026 for the 5–6 wave fish; the hd copy is made the same way as scripts/fish-hero-images.py.
# Run from the repo root: python3 web/scripts/fish-card-images.py <key> [<key> …]   (no keys: every drawing)
import os
import sys
from PIL import Image

SRC = 'fish_illustrations'
RENAME = {'chernomorskaya_seld': 'chernomorskaya_selyd', 'kaspiyskaya_seld': 'kaspiyskaya_selyd'}
SIZES = [('web/public/fish', 336, 240, 3), ('web/public/fish/hd', 840, 600, 5)]

keys = sys.argv[1:] or sorted(f[:-4] for f in os.listdir(SRC) if f.endswith('.png'))
total = 0
for name in keys:
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')
    im = im.crop(im.getchannel('A').getbbox())
    key = RENAME.get(name, name)
    for out, w, h, margin in SIZES:
        k = min((w - 2 * margin) / im.width, (h - 2 * margin) / im.height)
        fish = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        canvas = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        canvas.alpha_composite(fish, ((w - fish.width) // 2, (h - fish.height) // 2))
        p = os.path.join(out, key + '.webp')
        canvas.save(p, 'WEBP', quality=82, method=6)
        total += os.path.getsize(p)
print(len(keys), 'fish,', round(total / 1024), 'KB')
