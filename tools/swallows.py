# Ласточка и листья с верха фото №16 -> assets/img/swallow-*.webp, leaf-*.webp   python -I tools/swallows.py
import os, numpy as np, cv2
from PIL import Image
from rembg import remove, new_session
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
im = Image.open(os.path.join(ROOT, 'raw/ya/16.jpg')).convert('RGB')
sess = new_session('isnet-general-use')
OFF = (91, 8)
JOBS = {'swallow-big': (600, 0, 1040, 530), 'swallow-small': (258, 100, 378, 275), 'leaf-a': (795, 500, 922, 712), 'leaf-b': (414, 440, 480, 545)}
for name, box in JOBS.items():
    c = im.crop(box)
    m = np.asarray(remove(c, session=sess, only_mask=True))
    fg = (m > 120).astype(np.uint8) * 255
    if name != 'swallow-big':
        m = cv2.GaussianBlur(cv2.erode(fg, np.ones((3, 3), np.uint8)), (3, 3), .8)
        rgba = np.dstack([np.asarray(c), m]); ys, xs = np.where(m > 10)
        rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        o = Image.fromarray(rgba, 'RGBA'); o.save(os.path.join(ROOT, f'raw/{name}.png'))
        o.save(os.path.join(ROOT, f'assets/img/{name}.webp'), 'WEBP', quality=84, method=6); print(name, o.size); continue
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
    if n > 1: fg = np.where(lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
    hull = np.zeros_like(fg); cv2.fillConvexPoly(hull, cv2.convexHull(cv2.findNonZero(fg)), 255)
    a = np.asarray(c).astype(int)
    white = ((a.min(2) > 222) & (hull > 0)).astype(np.uint8) * 255
    fg = cv2.morphologyEx(fg | white, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
    ff = fg.copy(); fm = np.zeros((fg.shape[0] + 2, fg.shape[1] + 2), np.uint8); cv2.floodFill(ff, fm, (0, fg.shape[0] - 1), 128)
    fg = np.where(ff == 128, 0, 255).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
    if n > 1: fg = np.where(lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
    # кусок телевизора снизу и стена под хвостом (координаты в кадре 600..1040 x 0..530)
    print('trim offset', np.where(fg > 0)[0].min(), np.where(fg > 0)[1].min())
    yy, xx = np.mgrid[0:fg.shape[0], 0:fg.shape[1]]
    oy, ox = OFF
    blue = (a[..., 2] > a[..., 0] + 22)
    dark = a.max(2) < 95
    wall = (~blue) & (a.min(2) < 222) & (a.max(2) - a.min(2) < 40)
    fg[(xx - ox > 262) & (yy - oy > 335) & dark] = 0
    fg[(xx - ox > 95) & (xx - ox < 165) & (yy - oy < 230) & (yy - oy > 1.2 * (xx - ox - 105) + 40) & wall] = 0
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
    if n > 1: fg = np.where(lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
    m = cv2.GaussianBlur(cv2.erode(fg, np.ones((3, 3), np.uint8)), (3, 3), .8)
    rgba = np.dstack([np.asarray(c), m]); ys, xs = np.where(m > 10)
    rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    o = Image.fromarray(rgba, 'RGBA'); o.save(os.path.join(ROOT, f'raw/{name}.png'))
    o.save(os.path.join(ROOT, f'assets/img/{name}.webp'), 'WEBP', quality=84, method=6); print(name, o.size)
