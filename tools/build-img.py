# Кадрирование, баланс белого и WebP в нескольких ширинах.
#   python -I tools/build-img.py  -> assets/img/*.webp
# Правило: ни одного узнаваемого детского лица. Кадры подобраны вручную по исходникам (raw/ya, raw/vk).
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'assets', 'img')
os.makedirs(OUT, exist_ok=True)

# name: (source, crop box or None, widths, wb strength)
JOBS = {
    'entrance':   ('raw/ya/01.jpg', None, [720, 480], .45),
    'tree':       ('raw/ya/03.jpg', (905, 220, 1185, 690), [280], .35),
    'holiday':    ('raw/ya/03.jpg', (905, 0, 1600, 690), [695, 480], .35),
    'swallows':   ('raw/ya/16.jpg', (0, 0, 1200, 550), [1200, 800, 480], .35),
    'room':       ('raw/ya/27.jpg', (0, 120, 960, 1280), [960, 560], .45),
    'cloak':      ('raw/ya/07.jpg', (0, 140, 310, 700), [310], .4),
    'palms':      ('raw/ya/07.jpg', (0, 150, 205, 520), [205], .4),
    'lesson':     ('raw/ya/24.jpg', (200, 470, 960, 1280), [760, 480], .45),
    'story':      ('raw/ya/33.jpg', (200, 520, 867, 1156), [667, 420], .45),
    'listen':     ('raw/ya/19.jpg', (470, 420, 1600, 1200), [1180, 800, 480], .45),
    'paints':     ('raw/ya/25.jpg', (0, 1000, 1280, 1707), [1280, 800, 480], .4),
    'plasticine': ('raw/ya/31.jpg', (190, 740, 900, 1360), [710, 440], .4),
    'sand':       ('raw/ya/21.jpg', (430, 840, 1080, 1600), [650, 420], .35),
    'dough':      ('raw/vk/vk377847320.jpg', None, [1280, 800, 480], .5),
    'hands':      ('raw/vk/vk377847604.jpg', None, [1280, 800, 480], .5),
    'vareniki':   ('raw/vk/vk377848463.jpg', None, [1280, 800, 480], .5),
}
# тарелки: квадратный кадр вокруг блюда, потом круг
PLATES = {
    'plate-breakfast': ('raw/vk/vk380493290.jpg', (330, 40, 1130, 840)),
    'plate-lunch':     ('raw/vk/vk380493404.jpg', (560, 210, 1180, 830)),
    'plate-snack':     ('raw/vk/vk390883629.jpg', (180, 120, 1180, 1120)),
    'plate-dinner':    ('raw/vk/vk380493167.jpg', (200, 30, 1020, 850)),
    'hero-hands':      ('raw/vk/vk377847604.jpg', (500, 200, 1140, 840)),
    'hero-plast':      ('raw/ya/31.jpg', (230, 745, 850, 1365)),
}


def balance(im, k):
    """Частичный серый мир: тянем каналы к среднему на k, тёплый сдвиг оставляем. Экспозиция к медиане 0.5."""
    a = np.asarray(im).astype(np.float32) / 255
    m = a.reshape(-1, 3).mean(0)
    g = m.mean()
    gain = (g / np.maximum(m, 1e-3)) ** k
    gain = gain / gain.max() * min(1.08, gain.max())
    gain *= np.array([1.02, 1.0, .97])  # не уводить в холод
    a = a * gain
    med = np.median(a.mean(2))
    e = np.clip(.5 / max(med, .2), .9, 1.18)
    a = 1 - (1 - np.clip(a, 0, 1)) ** e  # осветление тени мягче, чем умножение
    # чуть насыщенности, но без пастели и без кислоты
    l = a.mean(2, keepdims=True)
    a = l + (a - l) * 1.06
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))


def save_widths(im, name, widths):
    out = []
    for w in widths:
        w = min(w, im.width)
        r = im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        f = f'{name}-{w}.webp'
        r.save(os.path.join(OUT, f), 'WEBP', quality=80, method=6)
        out.append([f, w, r.height])
    return out


manifest = {}
for name, (src, box, widths, k) in JOBS.items():
    im = Image.open(os.path.join(ROOT, src)).convert('RGB')
    if box: im = im.crop(box)
    im = balance(im, k)
    manifest[name] = save_widths(im, name, widths)
    print(name, im.size)

for name, (src, box) in PLATES.items():
    im = Image.open(os.path.join(ROOT, src)).convert('RGB').crop(box)
    im = balance(im, .45)
    s = 420 if name != 'hero-hands' else 440
    im = im.resize((s, s), Image.LANCZOS)
    mask = Image.new('L', (s * 4, s * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, s * 4 - 1, s * 4 - 1), fill=255)
    mask = mask.resize((s, s), Image.LANCZOS)
    im.putalpha(mask)
    manifest[name] = save_widths(im, name, [s, s // 2])
    print(name, im.size)

json.dump(manifest, open(os.path.join(ROOT, 'raw', 'img-manifest.json'), 'w'), indent=1)
