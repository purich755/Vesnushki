# Солнце из ладошек (фото №7) -> assets/sun.json (шарики) + raw/sun-flat.png (выправленное солнце).
#   python -I tools/sun.py
# 1) вырезаем жёлтое пятно, 2) выбеливаем ковариацию маски (эллипс -> круг, снято сбоку),
# 3) сетка ~56x56 со сдвигом рядов, в клетке средний цвет -> палитра, размер от покрытия и тона,
# 4) черты лица (глаза, щёки, улыбка) усиливаем по найденным пятнам.
import os, json, math
import numpy as np, cv2

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
img = cv2.imread(os.path.join(ROOT, 'raw/ya/07.jpg'))
X0, Y0, X1, Y1 = 22, 225, 178, 462
crop = img[Y0:Y1, X0:X1].copy()
big = cv2.resize(crop, None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)
hsv = cv2.cvtColor(big, cv2.COLOR_BGR2HSV)
h, s, v = [hsv[..., k].astype(int) for k in range(3)]
yellow = ((h >= 16) & (h <= 40) & (s > 80) & (v > 140)).astype(np.uint8) * 255
yellow = cv2.morphologyEx(yellow, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(yellow)
b = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); mask = np.where(lab == b, 255, 0).astype(np.uint8)
# дырки (глаза, рот, щёки) внутрь
ff = mask.copy(); fm = np.zeros((mask.shape[0] + 2, mask.shape[1] + 2), np.uint8)
cv2.floodFill(ff, fm, (0, 0), 128); mask = np.where(ff == 128, 0, 255).astype(np.uint8)
cv2.imwrite(os.path.join(ROOT, 'raw/sun-mask.png'), mask)

ys, xs = np.nonzero(mask)
cx, cy = xs.mean(), ys.mean()
C = np.cov(np.vstack([xs - cx, ys - cy]))
l, R = np.linalg.eigh(C)
Wh = R @ np.diag(1 / np.sqrt(l)) @ R.T  # симметричное выбеливание: ориентация почти не меняется
S = 1.0 / np.sqrt(1 / l).mean()        # масштаб, чтобы размер остался прежним
A = Wh * math.sqrt(l.mean())
OUT = 640
# точка (x,y) -> A @ ((x,y)-c) + OUT/2
M = np.hstack([A, (np.array([OUT / 2, OUT / 2]) - A @ np.array([cx, cy]))[:, None]])
flat = cv2.warpAffine(big, M, (OUT, OUT), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 255, 255))
fmask = cv2.warpAffine(mask, M, (OUT, OUT), flags=cv2.INTER_LINEAR)
cv2.imwrite(os.path.join(ROOT, 'raw/sun-flat.png'), np.where(fmask[..., None] > 127, flat, 255))
print('eig', l, 'center', cx, cy)

# ---- выровнять глаза по горизонтали ----
ang = math.degrees(math.atan2(270 - 255, 410 - 318))
Rm = cv2.getRotationMatrix2D((OUT / 2, OUT / 2), ang, 1.0)
flat = cv2.warpAffine(flat, Rm, (OUT, OUT), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255))
fmask = cv2.warpAffine(fmask, Rm, (OUT, OUT), flags=cv2.INTER_LINEAR)
flat = np.where(fmask[..., None] > 127, flat, 255).astype(np.uint8)
cv2.imwrite(os.path.join(ROOT, 'raw/sun-flat.png'), flat)

fh = cv2.cvtColor(flat, cv2.COLOR_BGR2HSV)
H_, S_, V_ = [fh[..., k].astype(int) for k in range(3)]
Bc, Gc, Rc = [flat[..., k].astype(int) for k in range(3)]
inside = fmask > 127
eye = inside & (V_ < 150) & (Bc + 10 > Rc)                           # тёмно-сине-зелёные
mouth = inside & ((H_ < 9) | (H_ > 168)) & (S_ > 110) & (V_ < 215) & ~eye  # красный рот
cheek = inside & (H_ < 15) & (S_ > 55) & ~mouth & ~eye & (Rc - Gc > 45)   # щёки и нос, розово-коричневые
cv2.imwrite(os.path.join(ROOT, 'raw/sun-feat.png'), np.dstack([eye * 255, cheek * 255, mouth * 255]).astype(np.uint8))

PAL = ['#FFE07A', '#FFC93C', '#F7B12E', '#EF8E22', '#B8283A', '#E5806C', '#2D6A72', '#B5561F', '#D9473F']
# 0 светло-жёлтый, 1 солнце, 2 густой жёлтый, 3 оранжевый обвод лица, 4 рот, 5 щёки, 6 глаза, 7 нос, 8 красные ладошки
# Лицо и черты взяты с выправленного фото (raw/sun-grid.png): центр лица (355,330), r~158, глаза, щёки, нос, улыбка.
# Пальцев на исходнике не разобрать (снимок мелкий), поэтому ладошки-лучи вылеплены геометрией по силуэту фото:
# 12 отпечатков по кругу, пальцами наружу, правые и левые через одну, как на плакате.
SH = np.array([-35, -10])                   # сдвиг: лицо в центр холста
FC = np.array([355, 330]) + SH; FR = 158
EYES = [np.array([305, 258]) + SH, np.array([402, 262]) + SH]
CHEEKS = [(np.array([250, 322]) + SH, 25), (np.array([472, 322]) + SH, 21)]
NOSE = (np.array([362, 323]) + SH, 10)
SMILE = [np.array(p_) + SH for p_ in [(296, 376), (318, 392), (342, 404), (368, 410), (394, 405), (418, 393), (440, 372)]]

rays = np.zeros((OUT, OUT), np.uint8)
red = np.zeros((OUT, OUT), np.uint8)


def palm(canvas, c, ang, sc=1.0, side=1):
    u = np.array([math.cos(ang), math.sin(ang)]); t = np.array([-u[1], u[0]])
    pc = c
    axes = (int(29 * sc), int(33 * sc))
    cv2.ellipse(canvas, tuple(int(v) for v in pc), axes, math.degrees(ang), 0, 360, 255, -1, cv2.LINE_AA)
    for k, (da, L) in enumerate(zip([-40, -13.5, 13.5, 40], [38, 48, 46, 36])):
        a = ang + math.radians(da) * side
        d = np.array([math.cos(a), math.sin(a)])
        p0 = pc + d * 22 * sc; p1 = pc + d * (22 + L) * sc
        cv2.line(canvas, tuple(int(v) for v in p0), tuple(int(v) for v in p1), 255, int(12 * sc), cv2.LINE_AA)
    a = ang + math.radians(-84) * side; d = np.array([math.cos(a), math.sin(a)])
    p0 = pc + d * 18 * sc - u * 8 * sc; p1 = pc + d * 52 * sc + u * 6 * sc
    cv2.line(canvas, tuple(int(v) for v in p0), tuple(int(v) for v in p1), 255, int(13 * sc), cv2.LINE_AA)


rng = np.random.default_rng(7)
N = 10
for k in range(N):
    ang = 2 * math.pi * k / N - math.pi / 2 + rng.uniform(-.06, .06)
    rr = FR + 22 + rng.uniform(-3, 5)
    palm(rays, FC + np.array([math.cos(ang), math.sin(ang)]) * rr, ang, 1.24 + rng.uniform(-.05, .05), 1 if k % 2 else -1)
# красные ладошки вокруг, как на плакате (дальше от лица, мельче)
for (px_, py_), ang in []:  # красные ладошки на этой сетке читаются как пятна — живут на фото в «Вопросах»
    palm(red, np.array([px_, py_], float), ang, .62, 1)
red[rays > 0] = 0
face = np.zeros((OUT, OUT), np.uint8); cv2.circle(face, tuple(int(v) for v in FC), FR, 255, -1, cv2.LINE_AA)
feat = np.zeros((OUT, OUT), np.uint8)
for e in EYES: cv2.ellipse(feat, tuple(int(v) for v in e), (15, 19), 0, 0, 360, 6, -1)
for c_, r_ in CHEEKS: cv2.circle(feat, tuple(int(v) for v in c_), r_, 5, -1)
cv2.circle(feat, tuple(int(v) for v in NOSE[0]), NOSE[1], 7, -1)
pts = np.array(SMILE, np.int32)
cv2.polylines(feat, [pts], False, 4, 14, cv2.LINE_AA)
cv2.polylines(feat, [pts[2:5] + np.array([0, 7])], False, 4, 14, cv2.LINE_AA)   # нижняя губа толще посередине
cv2.imwrite(os.path.join(ROOT, 'raw/sun-model.png'), np.dstack([rays, face, red]))


def build(cols):
    sp = OUT / cols; rh = sp * math.sqrt(3) / 2
    dots = []
    rows = int(OUT / rh) + 1
    for r in range(rows):
        y = rh * (r + .5)
        off = (sp / 2) if r % 2 else 0
        for c in range(-1, cols + 1):
            x = sp * (c + .5) + off
            x0, x1, y0, y1 = int(max(0, x - sp / 2)), int(min(OUT, x + sp / 2)), int(max(0, y - rh / 2)), int(min(OUT, y + rh / 2))
            if x1 <= x0 or y1 <= y0: continue
            cf = face[y0:y1, x0:x1].mean() / 255; cr = rays[y0:y1, x0:x1].mean() / 255; cd = red[y0:y1, x0:x1].mean() / 255
            cov = max(cf, cr, cd)
            if cov < .38: continue
            fv = feat[y0:y1, x0:x1]; vals, cnt = np.unique(fv[fv > 0], return_counts=True)
            frac = cnt.max() / fv.size if len(cnt) else 0
            d = math.hypot(x - FC[0], y - FC[1])
            # свет сверху слева, как на пластилине
            lit = .5 + .5 * ((FC[0] - x) * .6 + (FC[1] - y) * .8) / 300
            jit = rng.uniform(-.08, .08)
            if frac > .22:
                ci = int(vals[np.argmax(cnt)]); k = {6: 1.22, 4: 1.15, 5: 1.05, 7: 1.0}[ci]
            elif cd >= max(cf, cr):
                ci, k = 8, .95
            elif abs(d - FR) < sp * .56:
                ci, k = 3, 1.02                                   # обвод лица
            elif cf > .5:
                ci = 1 if lit + jit < .62 else 0; k = .96
            else:
                ci = 0 if lit + jit > .7 else (1 if lit + jit > .4 else 2); k = .92
            rad = sp * .5 * k * (.72 + .28 * min(1, cov / .85)) * (1 + rng.uniform(-.06, .06))
            dots.append([round(x / OUT * 1000), round(y / OUT * 1000), round(rad / OUT * 1000, 1), ci])
    return dots


data = {'pal': PAL, 'face': [round(FC[0] / OUT * 1000), round(FC[1] / OUT * 1000)], 'faceR': round(FR / OUT * 1000), 'd': build(64), 'm': build(40)}
json.dump(data, open(os.path.join(ROOT, 'assets/sun.json'), 'w'), separators=(',', ':'))
print('dots', len(data['d']), 'mobile', len(data['m']), 'face', data['face'])

for key, nm in (('d', 'sun-dots.png'), ('m', 'sun-dots-m.png')):
    prev = np.full((OUT, OUT, 3), (152, 182, 248), np.uint8)
    for x, y, r, ci in data[key]:
        col = tuple(int(PAL[ci][k:k + 2], 16) for k in (5, 3, 1))
        cv2.circle(prev, (int(x * OUT / 1000), int(y * OUT / 1000)), max(1, int(r * OUT / 1000)), col, -1, cv2.LINE_AA)
    cv2.imwrite(os.path.join(ROOT, 'raw/' + nm), prev)
