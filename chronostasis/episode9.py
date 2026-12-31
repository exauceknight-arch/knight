"""Épisode 9 : le combat contre les dragons de l'ouragan et le Directeur Noir.
Usage : VOIX=dossier python3 episode9.py clip.mp4 episode9.mp4
"""
import pathlib
from voix import doubler

# mêmes outils de dessin que l'épisode 2
exec(pathlib.Path(__file__).with_name("episode2.py").read_text().split("# ---------- les plans")[0])

def ciel_orage(noir=False):
    y = np.linspace(0, 1, H)[:, None, None]
    haut, bas = (np.array([3, 2, 6]), np.array([52, 8, 18])) if noir else (np.array([8, 20, 40]), np.array([60, 110, 120]))
    img = Image.fromarray(np.repeat(haut + (bas - haut) * y ** 1.4, W, 1).astype(np.uint8))
    m = Image.new("L", (W, H)); d = ImageDraw.Draw(m)
    for _ in range(70):
        x, yy, l = random.uniform(-200, W), random.uniform(-30, 430), random.uniform(160, 460)
        d.ellipse((x, yy, x + l, yy + l * .16), fill=random.randint(60, 170))
    img.paste((2, 2, 5) if noir else (14, 30, 48), (0, 0), m.filter(ImageFilter.GaussianBlur(14)))
    p = Perso(); pts = [(-20, H), (-20, 600)]
    for x in range(0, W + 80, 70):
        pts.append((x, random.uniform(560, 625)))
    p.poly(pts + [(W + 20, H)], (12, 10, 16))
    return poser(img, p.fini((120, 20, 30, 255) if noir else (110, 190, 200, 255), 2, 3))
ORAGE, NOIR = ciel_orage(), ciel_orage(True)

def cyclone(img, x, t, force=1.0):
    def d_(d):
        for i in range(34):
            y = 640 - i * 15; l = 14 + i * 4.6
            cx = x + math.sin(t * 3 + i * .33) * (6 + i)
            a = (t * 420 + i * 47) % 360
            c = tuple(int(v * force) for v in (80, 150, 165))
            d.arc((cx - l, y - l * .16, cx + l, y + l * .16), a, a + 230, fill=c, width=4)
    return lumiere(img, d_, 7)

def serpent(teinte):
    """Un dragon d'ouragan : long corps ondulant, tête à gauche."""
    p = Perso()
    corps = [(640, 190), (790, 120), (560, 380), (760, 470), (720, 660)]
    for i in range(90):
        t = i / 89; x, y = bezier(corps, t); r = mix(44, 8, t)
        p.rond(x, y, r, teinte)
        if i % 6 == 2:
            p.poly([(x + r * .5, y - r * .7), (x + r * 2.1, y - r * 1.3), (x + r, y + r * .1)], (16, 34, 46))
    p.poly([(700, 150), (620, 140), (520, 180), (470, 215), (570, 215), (650, 235), (710, 215)], teinte)
    p.poly([(660, 228), (570, 235), (490, 268), (590, 270), (690, 232)], (20, 42, 54))
    for i in range(5):
        p.poly([(500 + i * 24, 214), (508 + i * 24, 238), (516 + i * 24, 214)], (230, 245, 245))
    for dy in (0, 26):
        p.poly([(660, 160 + dy), (810, 60 + dy * 2), (710, 190 + dy)], (10, 20, 28))
    img = p.fini((140, 245, 255, 255), 5, 4)
    ImageDraw.Draw(img).polygon([(585, 170), (625, 164), (612, 186)], fill=(235, 255, 255, 255))
    return img
SERPENT = serpent((34, 78, 96))

def combattant(tunique, cheveux, lame, x=640, y=640):
    p = Perso()
    for c in (-1, 1):
        p.trait([(x + c * 16, y - 120), (x + c * 62, y - 14)], 28, (20, 20, 28))
        p.rond(x + c * 66, y - 10, 17, (20, 20, 28))
    p.poly([(x - 46, y - 228), (x + 46, y - 228), (x + 30, y - 115), (x - 30, y - 115)], tunique)
    p.poly([(x - 30, y - 125), (x - 95, y - 75), (x - 40, y - 105)], tunique)  # pan qui flotte
    p.trait([(x - 36, y - 215), (x - 92, y - 170), (x - 108, y - 120)], 21, tunique)
    p.trait([(x + 36, y - 215), (x + 90, y - 225), (x + 128, y - 262)], 21, tunique)
    p.rond(x, y - 262, 27, (150, 104, 76))
    p.poly([(x - 30, y - 262), (x - 62, y - 296), (x - 22, y - 288), (x - 26, y - 322), (x + 4, y - 292), (x + 26, y - 318),
            (x + 26, y - 284), (x + 52, y - 290), (x + 28, y - 254)], cheveux)
    p.trait([(x + 118, y - 250), (x + 215, y - 345)], 9, lame)
    return p.fini((190, 240, 255, 255), 4, 3)
LINO = combattant((44, 128, 92), (18, 18, 22), (170, 255, 190))
MIDO = combattant((58, 46, 110), (226, 230, 240), (190, 170, 255))

def directeur(x=640, y=640):
    p = Perso(); noir = (4, 2, 6)
    for i in range(11):  # des aiguilles d'horloge en éventail dans son dos
        a = math.radians(-105 + i * 21)
        x2, y2 = x + math.sin(a) * (250 if i % 2 else 320), y - 290 - math.cos(a) * (250 if i % 2 else 320)
        nx, ny = math.cos(a) * 14, math.sin(a) * 14
        p.poly([(x - nx, y - 290 - ny), (x + nx, y - 290 + ny), (x2, y2)], noir)
    for c in (-1, 1):
        p.trait([(x + c * 26, y - 160), (x + c * 40, y - 4)], 34, noir)
        p.trait([(x + c * 56, y - 318), (x + c * 118, y - 230), (x + c * 132, y - 130)], 27, noir)
        for k in (-1, 0, 1):
            p.trait([(x + c * 132, y - 132), (x + c * (146 + k * 16), y - 80)], 6, noir)
    p.poly([(x - 70, y - 335), (x + 70, y - 335), (x + 40, y - 150), (x - 40, y - 150)], noir)
    p.rond(x, y - 378, 38, noir)
    img = p.fini((255, 40, 60, 255), 5, 4)
    d = ImageDraw.Draw(img)
    for c in (-1, 1):
        d.polygon([(x + c * 7, y - 380), (x + c * 28, y - 392), (x + c * 24, y - 378)], fill=(255, 255, 255, 255))
    d.polygon([(x - 7, y - 334), (x + 7, y - 334), (x + 13, y - 250), (x, y - 232), (x - 13, y - 250)], fill=(190, 14, 34, 255))
    return img
DIRNOIR = directeur()

# ---------- effets de combat ----------
def geler_calque(c):
    a = c.getchannel("A"); g = geler(c.convert("RGB"), .85).convert("RGBA"); g.putalpha(a); return g
def vitesse(img, t, x=640, y=360, force=1.0, couleur=(255, 255, 255)):
    g = random.Random(int(t * 24))
    def d_(d):
        for _ in range(int(90 * force)):
            a = g.uniform(0, 6.283); r = g.uniform(260, 520); l = g.uniform(120, 600)
            d.line((x + math.cos(a) * r, y + math.sin(a) * r, x + math.cos(a) * (r + l), y + math.sin(a) * (r + l)), fill=couleur, width=g.randint(1, 4))
    return lumiere(img, d_, 3)

def taillade(img, x, y, angle, k, couleur, taille=260):
    if not 0 < k < 1: return img
    def d_(d):
        r = taille * (.6 + .6 * k)
        d.arc((x - r, y - r, x + r, y + r), angle - 80 + k * 40, angle + 40 + k * 90, fill=couleur, width=int(34 * (1 - k)) + 3)
    return lumiere(img, d_, 12)

def eclair(img, x1, y1, x2, y2, t, couleur=(190, 170, 255)):
    g = random.Random(int(t * 18) + int(x1))
    pts = [(mix(x1, x2, i / 9) + (g.uniform(-45, 45) if 0 < i < 9 else 0), mix(y1, y2, i / 9)) for i in range(10)]
    return lumiere(img, lambda d: d.line(pts, fill=couleur, width=7), 14)

def explosion(img, x, y, k, couleur=(255, 210, 140)):
    if not 0 <= k < 1: return img
    g = random.Random(int(x))
    def d_(d):
        r = 30 + 330 * doux(k)
        d.ellipse((x - r, y - r, x + r, y + r), outline=couleur, width=int(46 * (1 - k)) + 2)
        for _ in range(70):
            a = g.uniform(0, 6.283); q = r * g.uniform(.4, 1.6); s = g.uniform(3, 14) * (1 - k)
            d.ellipse((x + math.cos(a) * q - s, y + math.sin(a) * q - s, x + math.cos(a) * q + s, y + math.sin(a) * q + s), fill=couleur)
    img = lumiere(img, d_, 16)
    if k < .18:
        img = Image.blend(img, Image.new("RGB", (W, H), (255, 250, 240)), 1 - k / .18)
    return img

def secousse(img, t, k):
    if k <= 0: return img
    return cadrer(img, 1 + .09 * k, .5 + math.sin(t * 71) * .03 * k, .5 + math.cos(t * 57) * .03 * k)

def choc_noir(img):
    """L'image d'impact en noir et blanc inversé."""
    return Image.fromarray(np.where(np.asarray(img.convert("L")) > 70, 12, 242).astype(np.uint8)).convert("RGB")

def vole(img, calque, x, y, z=1.0):
    return poser(img, calque, x - 640, y - 640 * 1, z, (640, 500))

def arene(t, fond=None, dragons=True):
    img = (fond or ORAGE).copy()
    if dragons:
        for k, (x, z) in enumerate(((250, .8), (650, 1.0), (1050, .8))):
            img = cyclone(img, x, t + k)
            img = poser(img, SERPENT, x - 640 + math.sin(t * 2 + k * 2) * 25, math.cos(t * 2.4 + k) * 22 + (0 if k == 1 else 70), z, (640, 500))
    if fond is None and int(t * 7) % 17 == 0:
        img = eclair(img, 100 + (int(t * 7) * 97) % 1000, 0, 300 + (int(t * 7) * 53) % 800, 450, t, (200, 245, 255))
    return img

# ---------- les plans ----------
def menace(t, p):
    return cadrer(braises(arene(t), t, (170, 230, 240)), mix(1.5, 1.0, doux(p)), .5, mix(.75, .5, p))
def heros(t, p):
    img = arene(t)
    img = poser(img, KNIGHT, 310)
    img = poser(img, LINO, mix(-900, -420, doux(t * 2.5)), 40)
    img = poser(img, MIDO, mix(900, 420, doux(t * 2.5 - .8)), 40)
    return cadrer(braises(img, t), mix(1.0, 1.12, p), .5, .65)
def rivaux(qui):
    def plan(t, p):
        g = qui == LINO
        img = vitesse(ORAGE.copy(), t, force=.7, couleur=(120, 255, 170) if g else (180, 150, 255))
        return poser(img, qui, mix(-500 if g else 500, -40 if g else -90, doux(t * 3)), 130, 1.55, (640, 500))
    return plan
def assaut(t, p):
    img = arene(t)
    a = doux(t / 1.3); b = doux((t - 1.6) / 1.3)
    for g in (3, 2, 1, 0):  # images rémanentes
        aa = doux((t - g * .07) / 1.3)
        c = LINO if g == 0 else Image.blend(Image.new("RGBA", (W, H)), LINO, .28)
        img = poser(img, c, mix(-560, -330, aa), mix(120, -200, math.sin(aa * math.pi / 2)))
    img = poser(img, MIDO, mix(600, 270, b), mix(120, -170, b))
    img = taillade(img, 330, 270, 180, (t - 1.0) / .7, (140, 255, 180), 230)
    img = eclair(img, 1000, -10, 980, 300, t) if 2.4 < t < 3.6 else img
    img = explosion(img, 980, 300, (t - 2.6) / .9, (200, 180, 255))
    img = explosion(img, 300, 290, (t - 1.25) / .8, (170, 255, 200))
    return secousse(img, t, max(0, 1 - abs(t - 1.35) * 3, 1 - abs(t - 2.75) * 3))
def souffle_(t, p):
    img = arene(t)
    img = poser(img, KNIGHT, -20)
    def d_(d):
        for x in (240, 640, 1030):
            k = min(1, t / 2.2)
            d.polygon([(x - 130, 260), (x - 130 + 12, 300), (mix(x - 130, 300, k) + 90 * k, mix(280, 520, k)), (mix(x - 130, 300, k) - 90 * k, mix(280, 470, k))], fill=(120, 225, 255))
            d.ellipse((mix(x - 130, 300, k) - 110 * k, mix(280, 495, k) - 110 * k, mix(x - 130, 300, k) + 110 * k, mix(280, 495, k) + 110 * k), fill=(190, 245, 255))
    return secousse(vitesse(lumiere(img, d_, 34), t, 300, 480, p), t, p * .6)
def oeil(t, p):  return vitesse(cadrer(VISAGE, mix(1.6, 2.0, p), .5, .33), t, force=.25, couleur=(120, 210, 255))
def sort_(t, p):
    img = cadrer(VISAGE, mix(2.1, 1.2, doux(t * 2.2)), .5, .34)
    if .05 < t < .14: return choc_noir(img)
    return onde(img, t, 640, 300)
CIBLES = [(250, 330), (650, 250), (1050, 330)]
def fige_combat(t, p):
    base = geler(braises(arene(1.0), 1.0, (170, 230, 240)), 1)
    chemin = [(300, 640), (250, 420), (650, 340), (1050, 420), (420, 640)]
    def pos(s):
        k = min(1, max(0, s / 3.4)) * 4; i = min(int(k), 3); f = doux(k - i)
        return mix(chemin[i][0], chemin[i + 1][0], f), mix(chemin[i][1], chemin[i + 1][1], f)
    img = base
    for g in range(6, -1, -1):
        x, y = pos(t - g * .06)
        c = KNIGHT if g == 0 else Image.blend(Image.new("RGBA", (W, H)), KNIGHT, .22)
        img = poser(img, c, x - 330, y - 640)
    for i, (x, y) in enumerate(CIBLES):
        if t > (i + 1) * .85:
            for ang in (-35, 55):
                img = lumiere(img, lambda d: d.line((x - 190, y - ang * 2.4, x + 190, y + ang * 2.4), fill=(220, 245, 255), width=9), 12)
    return img
def eclate(t, p):
    img = arene(1.0 + t * .2, dragons=t < .5)
    img = poser(img, KNIGHT, 90)
    for i, (x, y) in enumerate(CIBLES):
        img = explosion(img, x, y, (t - .1 - i * .22) / 1.2)
    img = herbe(img, max(0, t - 1) / 2)
    return secousse(img, t, max(0, 1 - t / 1.5))
def revient(t, p):
    img = braises(NOIR.copy(), t, (255, 50, 60))
    k = doux(t / 3.5)
    img = poser(img, DIRNOIR, 0, mix(520, 20, k), mix(.8, 1.15, k), (640, 500))
    img = secousse(img, t, max(0, 1 - t / 2.5) * .7)
    return cadrer(img, mix(1.0, 1.18, p), .5, .42)
def visage_noir(t, p):
    return vitesse(cadrer(poser(NOIR.copy(), DIRNOIR), mix(2.6, 3.0, p), .5, .37), t, force=.3, couleur=(255, 60, 80))
def bouge(t, p):
    img = geler(braises(NOIR.copy(), 1.0, (255, 50, 60)), .9)
    img = poser(img, KNIGHT, 0)
    z = mix(.9, 1.0, p) if t < 2.2 else mix(1.0, 1.7, doux((t - 2.2) * 3))
    img = poser(img, DIRNOIR, mix(360, 40, doux((t - 2.2) * 3)) + (math.sin(t * 2) * 6), 0, z, (640, 500))
    if t > 2.55:
        img = explosion(img, 360, 430, (t - 2.55) / 1.0, (255, 60, 80))
    if 2.5 < t < 2.62: img = choc_noir(img)
    return secousse(img, t, max(0, 1 - abs(t - 2.7) * 1.6))
def debout(t, p):
    img = vitesse(NOIR.copy(), t, force=.4, couleur=(255, 80, 90))
    img = poser(img, LINO, -260, 60, 1.25, (640, 500))
    img = poser(img, MIDO, 250, 60, 1.25, (640, 500))
    return cadrer(img, mix(1.0, 1.1, p))
def idee(t, p):  return cadrer(VISAGE, mix(1.0, 1.35, p), .5, .36)
def lui_seul(t, p):
    img = NOIR.copy()
    pris = geler_calque(DIRNOIR)          # lui seul est figé
    img = poser(img, pris)
    img = lumiere(img, lambda d: [d.ellipse((640 - r, 350 - r, 640 + r, 350 + r), outline=(120, 200, 255), width=5) for r in (240, 280)], 9)
    k = doux((t - 1.0) / 1.8)
    img = poser(img, LINO, mix(-620, -200, k), mix(80, -60, k))
    img = poser(img, MIDO, mix(620, 140, k), mix(80, -60, k))
    img = poser(img, KNIGHT, 310, mix(120, 40, k))
    return vitesse(img, t, 640, 350, k, (170, 225, 255))
def final(t, p):
    img = NOIR.copy()
    if t < 1.2:
        img = poser(img, DIRNOIR)
    img = taillade(img, 640, 340, 140, t / .9, (140, 255, 180), 340)
    img = taillade(img, 640, 340, 40, (t - .25) / .9, (200, 170, 255), 340)
    img = taillade(img, 640, 340, 270, (t - .5) / .9, (130, 215, 255), 380)
    img = explosion(img, 640, 340, (t - 1.1) / 1.6)
    if .55 < t < .68 or .95 < t < 1.08: img = choc_noir(img)
    if t > 2.6:
        img = Image.blend(img, Image.new("RGB", (W, H), (255, 244, 214)), max(0, 1 - (t - 2.6) / 1.2))
    return secousse(img, t, max(0, 1 - abs(t - 1.3) / 1.2))
def aube(t, p):
    img = herbe(FOND.copy(), t / 2.5)
    img = poser(img, LINO, -130, 30)
    img = poser(img, MIDO, 420, 30)
    img = poser(img, KNIGHT, 260)
    return cadrer(braises(img, t, (160, 255, 160)), mix(1.25, 1.0, doux(p)), .45, .6)
def fin(t, p):
    img = Image.fromarray((np.asarray(cadrer(VISAGE, 1.05)) * .45).astype(np.uint8))
    img = texte(img, ["CHRONOSTASIS"], 300, 84, min(1, t), (190, 230, 255), True)
    img = texte(img, ["Épisode 9 : « La tempête noire »"], 390, 34, min(1, t))
    return texte(img, ["À suivre…"], 620, 28, max(0, min(1, t - 1.2)))

# (durée, voix, réplique, sous-titre, image, bruit d'impact à ces instants)
PLANS = [
    (4.5, "knight", "Trois dragons d'ouragan. Et le village est derrière nous.", None, menace, [0]),
    (3.5, "knight", "Lino. Mido. Avec moi !", None, heros, [.2, .5]),
    (2.6, "lino", "Celui de gauche est à moi !", None, rivaux(LINO), [0]),
    (3.0, "mido", "Ne traîne pas, Lino. Je ne t'attendrai pas.", None, rivaux(MIDO), [0]),
    (4.2, "lino", "Prends ça !", None, assaut, [1.25, 2.6]),
    (3.0, "mido", "Night ! Ils soufflent tous en même temps !", None, souffle_, [.3]),
    (1.6, "knight", "Sort seconde...", None, oeil, []),
    (1.8, "knight", "Chronostasis !", None, sort_, [0]),
    (4.2, "knight", "Trois gueules. Trois coups.", None, fige_combat, [.85, 1.7, 2.55]),
    (3.4, "lino", "Il les a tous eus !", None, eclate, [.1, .32, .54]),
    (4.0, "directeur", "Tu croyais t'être débarrassé de moi ?", None, revient, [0]),
    (1.8, "knight", "Chronostasis !", None, lambda t, p: geler(revient(3.6, 1), min(1, t * 3)), [0]),
    (4.2, "directeur", "Je me suis adapté, Night.", None, bouge, [2.55]),
    (2.6, "mido", "Debout ! On n'a pas fini.", None, debout, []),
    (5.0, "knight", "Il s'adapte au temps arrêté ? Alors je n'arrête que lui.", None, idee, []),
    (3.6, "knight", "Sort seconde. Chronostasis ! Maintenant !", None, lui_seul, [0, 2.8]),
    (4.0, "lino", "Ensemble !", None, final, [.55, 1.1]),
    (5.0, "knight", "Le ciel se rouvre. Et la terre reverdit.", None, aube, []),
    (3.5, None, None, None, fin, [0]),
]
TOTAL = sum(p[0] for p in PLANS)
DEBUTS = np.cumsum([0] + [p[0] for p in PLANS])

# musique de combat : grosse caisse, caisse claire, basse, plus les impacts
t = np.arange(int(TOTAL * SR)) / SR
rng = np.random.default_rng(9)
son = .05 * np.sin(2 * np.pi * 45 * t)
def note(a, freq, force, chute, bruit=0.0, long=.6):
    i = int(a * SR); n = min(len(t) - i, int(SR * long))
    if n <= 0: return
    x = np.arange(n) / SR
    onde_ = np.sin(2 * np.pi * freq * x * (1 + .5 * np.exp(-x * 30))) * (1 - bruit) + rng.standard_normal(n) * bruit
    son[i:i + n] += force * onde_ * np.exp(-x * chute)
idx_bouge = [p[4] for p in PLANS].index(bouge)
for k, a in enumerate(np.arange(0, TOTAL - 4, .2)):
    plan = int(np.searchsorted(DEBUTS, a, "right") - 1)
    if PLANS[plan][4] in (oeil, fige_combat, revient, idee, aube):
        continue
    if k % 4 == 0: note(a, 52, .42, 14)
    if k % 8 == 4: note(a, 190, .2, 22, .75)
    note(a, 9000, .045, 90, 1.0, .1)
    if k % 2 == 0: note(a, [55, 55, 65.4, 49][(k // 16) % 4], .1, 7, 0, .35)
for i, p in enumerate(PLANS):
    for a in p[5]:
        note(DEBUTS[i] + a, 38, .75, 3.5, .12, 1.4)
for a in np.arange(.2, 4.0, .5):  # le tic-tac pendant l'attaque figée
    note(DEBUTS[[p[4] for p in PLANS].index(fige_combat)] + a, 1700, .25, 60)
(np.tanh(son) * 26000).astype(np.int16).tofile(TMP / "son.raw")

muet = str(TMP / "muet.mp4")
ff = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                       "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", str(TMP / "son.raw"), "-c:v", "libx264", "-crf", "22",
                       "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", muet], stdin=subprocess.PIPE)
APERCU = []
for duree, qui, replique, _, plan, _ in PLANS:
    n = int(round(duree * FPS))
    for i in range(n):
        s = i / FPS
        img = plan(s, i / max(1, n - 1))
        if replique:
            nom = {"knight": "Knight", "lino": "Lino", "mido": "Mido", "directeur": "Le Directeur Noir"}[qui]
            img = texte(img, [f"{nom} : {replique.replace('Night', 'Knight')}"], 668, 29, min(1, s / .2))
        if i == int(n * .6): APERCU.append(img.resize((320, 180)))
        ff.stdin.write(img.tobytes())
ff.stdin.close()
if ff.wait(): sys.exit("ffmpeg a échoué")
doubler(muet, [(float(DEBUTS[i]), p[1], p[2]) for i, p in enumerate(PLANS) if p[1]], SORTIE)
planche = Image.new("RGB", (320 * 4, 180 * 5))
for i, a in enumerate(APERCU): planche.paste(a, (320 * (i % 4), 180 * (i // 4)))
planche.save(str(pathlib.Path(SORTIE).with_suffix(".apercu.png")))
