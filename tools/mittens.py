# Одиннадцать варежек с фото №6 -> raw/mittens/mitten-NN.png (прозрачный фон).
# Стол = оранжевый по цвету; область стола = выпуклая оболочка самого большого пятна (обои вне её — фон).
# Варежка = «не стол» внутри стола и внутри своей рамки; у двух жёлто-оранжевых добавляем маску rembg,
# потому что их краска совпадает со столом.   python -I tools/mittens.py
import os, numpy as np, cv2
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
src = cv2.imread(os.path.join(ROOT, 'raw/ya/06.jpg'))
H, W = src.shape[:2]
BOX = [  # x0,y0,x1,y1 по исходнику 1600x1201; двенадцатая (обрезана низом) не берётся
    (180, 445, 440, 680), (515, 425, 770, 630), (875, 450, 1120, 705), (1265, 470, 1520, 730),
    (330, 610, 605, 880), (612, 625, 875, 895), (1092, 655, 1368, 930), (1380, 705, 1600, 945),
    (10, 755, 305, 1048), (432, 840, 742, 1140), (838, 845, 1162, 1165),
]
USE_RB = {2, 4}
hsv = cv2.cvtColor(src, cv2.COLOR_BGR2HSV)
h, s, v = [hsv[..., k].astype(int) for k in range(3)]
T = ((h >= 12) & (h <= 28) & (s > 110) & (v > 160)).astype(np.uint8) * 255
T = cv2.morphologyEx(T, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(T)
keep = [k for k in range(1, n) if st[k, cv2.CC_STAT_AREA] > 4000 and st[k, cv2.CC_STAT_TOP] > 380]
pts = cv2.findNonZero(np.isin(lab, keep).astype(np.uint8))
R = np.zeros_like(T); cv2.fillConvexPoly(R, cv2.convexHull(pts), 255)
R = cv2.erode(R, np.ones((5, 5), np.uint8))
cv2.imwrite(os.path.join(ROOT, 'raw/mittens/table-region.png'), R)

sess = None
if USE_RB:
    from rembg import remove, new_session
    sess = new_session('isnet-general-use')


def largest(m):
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    if n <= 1: return m
    b = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); return np.where(lab == b, 255, 0).astype(np.uint8)


def fill_holes(m):
    ff = m.copy(); fm = np.zeros((m.shape[0] + 2, m.shape[1] + 2), np.uint8); hh, ww = m.shape
    for (yy, xx) in [(0, x) for x in range(0, ww, 3)] + [(hh - 1, x) for x in range(0, ww, 3)] + [(y, 0) for y in range(0, hh, 3)] + [(y, ww - 1) for y in range(0, hh, 3)]:
        if ff[yy, xx] == 0: cv2.floodFill(ff, fm, (xx, yy), 128)
    return np.where(ff == 128, 0, 255).astype(np.uint8)


FG = {}
for i, (x0, y0, x1, y1) in enumerate(BOX, 1):
    crop = src[y0:y1, x0:x1]
    fg = ((255 - T[y0:y1, x0:x1]) & R[y0:y1, x0:x1])
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    fg = largest(fg)
    if i in USE_RB:
        rgb = Image.fromarray(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB))
        rb = np.asarray(remove(rgb, session=sess, only_mask=True))
        fg = largest(np.maximum(fg, ((rb > 110).astype(np.uint8) * 255) & R[y0:y1, x0:x1]))
    fg = fill_holes(fg)
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    fg = largest(fill_holes(fg))
    FG[i] = fg

# водораздел: ядра варежек и стол как маркеры, чтобы кусочки соседей ушли своим хозяевам
markers = np.zeros((H, W), np.int32)
union = np.zeros((H, W), np.uint8)
for i, (x0, y0, x1, y1) in enumerate(BOX, 1):
    full = np.zeros((H, W), np.uint8); full[y0:y1, x0:x1] = FG[i]; union |= full
    core = cv2.erode(full, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
    markers[core > 0] = i
bg = cv2.erode(T & (255 - cv2.dilate(union, np.ones((9, 9), np.uint8))), np.ones((5, 5), np.uint8))
markers[(bg > 0) | (R == 0)] = 99
ws = cv2.watershed(src.copy(), markers)
for i, (x0, y0, x1, y1) in enumerate(BOX, 1):
    crop = src[y0:y1, x0:x1]
    w = ws[y0:y1, x0:x1]
    other = (w > 0) & (w != i) & (w != 99)
    fg = FG[i] & np.where(other, 0, 255).astype(np.uint8)
    fg = largest(fill_holes(cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))))
    fg = cv2.erode(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    m = cv2.GaussianBlur(fg, (5, 5), 1.1)
    rgba = np.dstack([cv2.cvtColor(crop, cv2.COLOR_BGR2RGB), m])
    ys, xs = np.where(m > 10); rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    im = Image.fromarray(rgba, 'RGBA')
    im.save(os.path.join(ROOT, f'raw/mittens/mitten-{i:02d}.png'))
    im.save(os.path.join(ROOT, f'assets/img/mitten-{i:02d}.webp'), 'WEBP', quality=84, method=6)
    print(i, rgba.shape[1], rgba.shape[0])
