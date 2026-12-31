"""Épisode 2 : l'autre monde, dessiné ici, avec le visage de Knight tiré du clip.
Usage : python3 episode2.py clip.mp4 episode2.mp4   (Pillow, numpy, ffmpeg)
"""
import math, random, subprocess, sys, tempfile, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageFont

CLIP, SORTIE = sys.argv[1], sys.argv[2]
W, H, FPS, SR = 1280, 720, 24, 44100
S = 2  # suréchantillonnage des dessins
TMP = pathlib.Path(tempfile.mkdtemp())
subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", "3.9", "-i", CLIP, "-frames:v", "1", "-vf", f"scale={W}:{H}", str(TMP / "visage.png")], check=True)
VISAGE = Image.open(TMP / "visage.png").convert("RGB")
random.seed(11)

def mix(a, b, k): return a + (b - a) * min(1, max(0, k))
def doux(k): k = min(1, max(0, k)); return k * k * (3 - 2 * k)

def cadrer(img, z, cx=.5, cy=.5):
    w, h = W / z, H / z
    x = min(max(cx * W - w / 2, 0), W - w); y = min(max(cy * H - h / 2, 0), H - h)
    return img.resize((W, H), Image.BICUBIC, box=(x, y, x + w, y + h))

# ---------- dessin à plat avec lumière de contour ----------
class Perso:
    """Des formes en aplat, puis un liseré de lumière sur le bord éclairé."""
    def __init__(self):
        self.img = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.img)
    def poly(self, pts, c): self.d.polygon([(x * S, y * S) for x, y in pts], fill=c)
    def rond(self, x, y, r, c): self.d.ellipse(((x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S), fill=c)
    def trait(self, pts, l, c):
        self.d.line([(x * S, y * S) for x, y in pts], fill=c, width=int(l * S), joint="curve")
        for x, y in (pts[0], pts[-1]): self.rond(x, y, l / 2, c)
    def fini(self, lisere, dx=5, dy=4):
        a = self.img.getchannel("A")
        bord = ImageChops.subtract(a, ImageChops.offset(a, dx * S, dy * S))
        self.img.paste(Image.new("RGBA", a.size, lisere), (0, 0), bord)
        return self.img.resize((W, H), Image.LANCZOS)

def poser(fond, calque, x=0, y=0, z=1.0, pied=(640, 640)):
    if z != 1.0:
        c = calque.resize((int(W * z), int(H * z)), Image.BICUBIC)
        x, y = x + pied[0] - pied[0] * z, y + pied[1] - pied[1] * z
        calque = c
    f = fond.convert("RGBA"); f.paste(calque, (int(x), int(y)), calque)
    return f.convert("RGB")

def ciel():
    y = np.linspace(0, 1, H)[:, None]
    haut, bas = np.array([14, 8, 38]), np.array([168, 40, 34])
    a = haut + (bas - haut) * np.clip(y * 1.35, 0, 1)[..., None] ** 1.6
    img = Image.fromarray(np.repeat(a, W, 1).astype(np.uint8))
    halo = Image.new("RGB", (W, H)); d = ImageDraw.Draw(halo)
    d.ellipse((790, 40, 1070, 320), fill=(150, 120, 90))
    img = ImageChops.screen(img, halo.filter(ImageFilter.GaussianBlur(60)))
    d = ImageDraw.Draw(img)
    d.ellipse((845, 95, 1015, 265), fill=(240, 222, 196))           # la lune-horloge
    for i in range(12):
        an = i * math.pi / 6
        d.line((930 + 66 * math.sin(an), 180 - 66 * math.cos(an), 930 + 78 * math.sin(an), 180 - 78 * math.cos(an)), fill=(150, 90, 80), width=5)
    nuages = Image.new("L", (W, H)); d = ImageDraw.Draw(nuages)
    for _ in range(38):
        x, yy, l = random.uniform(-100, W), random.uniform(20, 380), random.uniform(120, 380)
        d.ellipse((x, yy, x + l, yy + l * .09), fill=random.randint(70, 150))
    img.paste((40, 12, 38), (0, 0), nuages.filter(ImageFilter.GaussianBlur(9)))
    for base, teinte, amp in ((500, (66, 20, 40), 190), (545, (38, 12, 30), 120)):
        p = Perso(); pts = [(-20, H)]
        x = -20
        while x < W + 60:
            pts.append((x, base - random.uniform(20, amp))); x += random.uniform(35, 90); pts.append((x, base - random.uniform(0, 30))); x += random.uniform(20, 60)
        p.poly(pts + [(W + 60, H)], teinte)
        img = poser(img, p.fini((150, 60, 60, 255), 2, 3))
    p = Perso()
    p.poly([(-20, 590), (300, 560), (720, 585), (1100, 555), (1300, 575), (1300, 740), (-20, 740)], (20, 9, 20))
    def arbre(x, y, l, an, e):
        x2, y2 = x + l * math.sin(an), y - l * math.cos(an)
        p.trait([(x, y), (x2, y2)], e, (14, 6, 14))
        if e > 3:
            for dv in (-.6, .55): arbre(x2, y2, l * .72, an + dv + random.uniform(-.2, .2), e * .58)
    for x, l in ((90, 95), (215, 55), (1190, 110), (1075, 50)):
        arbre(x, 600, l, random.uniform(-.15, .15), 16)
    return poser(img, p.fini((140, 55, 55, 255), 2, 3))
FOND = ciel()

def bezier(p, t):
    q = list(p)
    while len(q) > 1:
        q = [(mix(a[0], b[0], t), mix(a[1], b[1], t)) for a, b in zip(q, q[1:])]
    return q[0]

def dragon(aile, ouvre):
    p = Perso()
    peau, ombre, or_, corne = (92, 14, 30), (58, 8, 24), (226, 158, 46), (24, 10, 16)
    for c in (-1, 1):  # ailes
        sx, sy = 700 + c * 40, 340
        pts = [(sx, sy), (700 + c * 190, 130 - aile), (700 + c * 450, 120 - aile * 1.6), (700 + c * 395, 260 - aile),
               (700 + c * 420, 370 - aile * .5), (700 + c * 300, 330), (700 + c * 270, 440), (700 + c * 170, 390), (700 + c * 110, 470), (sx, 430)]
        p.poly(pts, ombre)
        for bout in (pts[2], pts[4], pts[6]): p.trait([pts[1], bout], 9, corne)
        p.trait([(sx, sy), pts[1], pts[2]], 18, corne)
    queue = [(760, 560), (1150, 640), (1190, 450), (1080, 470)]
    for i in range(60):
        x, y = bezier(queue, i / 59); p.rond(x, y, mix(48, 7, i / 59), peau)
    cou = [(760, 540), (600, 470), (870, 330), (680, 238)]
    p.rond(730, 505, 118, peau)
    for i in range(70):
        t = i / 69; x, y = bezier(cou, t); p.rond(x, y, mix(105, 46, t), peau)
        if i % 5 == 0:
            r = mix(105, 46, t); p.poly([(x + r * .7, y - r * .5), (x + r * 1.45, y - r * .75), (x + r * .95, y - r * .05)], corne)
    for i in range(3, 66, 3):
        x, y = bezier(cou, i / 69); r = mix(105, 46, i / 69)
        p.poly([(x - r * .45, y - 9), (x - r * .1, y + 4), (x - r * .45, y + 17), (x - r * .72, y + 4)], or_)
    # tête, tournée vers la gauche
    p.poly([(720, 190), (640, 170), (560, 215), (470, 255), (480, 280), (600, 272), (690, 300), (730, 265)], peau)
    p.poly([(690, 280), (600, 282), (495, 300 + ouvre), (515, 320 + ouvre), (630, 318 + ouvre * .5), (715, 305)], ombre)
    for i in range(6):
        x = 495 + i * 24
        p.poly([(x, 277), (x + 8, 298), (x + 17, 275)], (240, 228, 205))
        p.poly([(x + 6, 303 + ouvre * (1 - i / 7)), (x + 14, 286 + ouvre * (1 - i / 7)), (x + 21, 304 + ouvre * (1 - i / 7))], (240, 228, 205))
    for dx in (0, 42):
        p.poly([(665 + dx, 190), (800 + dx, 90 + dx), (715 + dx, 215)], corne)
    img = p.fini((255, 128, 60, 255), 6, 5)
    d = ImageDraw.Draw(img)
    d.polygon([(605, 213), (655, 202), (645, 224), (615, 227)], fill=(255, 226, 90, 255))
    d.ellipse((628, 205, 636, 224), fill=(40, 0, 0, 255))
    return img

def knight(x=330, y=640):
    """De dos : casquette kaki, t-shirt olive, sac noir."""
    p = Perso()
    pantalon, olive, peau, kaki, sac = (24, 26, 34), (78, 92, 56), (122, 80, 56), (92, 100, 62), (28, 30, 38)
    for c in (-1, 1):
        p.trait([(x + c * 17, y - 125), (x + c * 30, y - 16)], 29, pantalon)
        p.poly([(x + c * 30 - 19, y - 22), (x + c * 30 + 19, y - 22), (x + c * 34 + 22, y + 4), (x + c * 34 - 22, y + 4)], (138, 96, 46))
        p.trait([(x + c * 43, y - 215), (x + c * 63, y - 165)], 24, olive)
        p.trait([(x + c * 63, y - 165), (x + c * 68, y - 115)], 17, peau)
    p.poly([(x - 50, y - 232), (x + 50, y - 232), (x + 36, y - 118), (x - 36, y - 118)], olive)
    p.rond(x, y - 265, 27, peau)
    p.rond(x, y - 272, 29, (22, 16, 18))
    p.d.pieslice(((x - 31) * S, (y - 305) * S, (x + 31) * S, (y - 247) * S), 180, 360, fill=kaki)
    p.trait([(x + 20, y - 276), (x + 47, y - 272)], 7, kaki)
    p.trait([(x - 34, y - 228), (x + 22, y - 150)], 11, (12, 12, 16))
    p.d.rounded_rectangle(((x - 18) * S, (y - 182) * S, (x + 56) * S, (y - 92) * S), radius=26 * S, fill=sac)
    return p.fini((255, 148, 92, 255), 4, 3)

def frankenstein(x=175, y=655):
    """Le boss : grand, long manteau, col relevé, cicatrice."""
    p = Perso()
    manteau, peau = (38, 34, 46), (110, 132, 112)
    for c in (-1, 1):
        p.trait([(x + c * 30, y - 110), (x + c * 36, y - 6)], 40, (18, 16, 22))
        p.trait([(x + c * 72, y - 290), (x + c * 100, y - 170)], 38, manteau)
        p.rond(x + c * 103, y - 148, 21, peau)
    p.poly([(x - 84, y - 312), (x + 84, y - 312), (x + 66, y - 200), (x + 94, y - 60), (x + 12, y - 74), (x, y - 140), (x - 12, y - 74), (x - 94, y - 60), (x - 66, y - 200)], manteau)
    p.rond(x + 6, y - 352, 37, peau)
    p.poly([(x - 34, y - 365), (x - 24, y - 396), (x + 4, y - 384), (x + 22, y - 400), (x + 30, y - 382), (x + 46, y - 380), (x + 34, y - 366)], (14, 12, 16))
    p.trait([(x + 8, y - 372), (x + 32, y - 338)], 4, (60, 30, 34))
    for i in range(3): p.trait([(x + 11 + i * 8, y - 360 + i * 11), (x + 22 + i * 8, y - 368 + i * 11)], 3, (60, 30, 34))
    p.poly([(x - 52, y - 345), (x - 20, y - 312), (x - 60, y - 300)], manteau)
    p.poly([(x + 60, y - 345), (x + 30, y - 312), (x + 66, y - 300)], manteau)
    return p.fini((255, 120, 80, 255), 5, 4)

def comptable(x, y, z):
    p = Perso()
    noir = (3, 3, 8)
    p.poly([(x - 34 * z, y - 260 * z), (x + 34 * z, y - 260 * z), (x + 62 * z, y), (x - 62 * z, y)], noir)
    p.rond(x, y - 295 * z, 36 * z, noir)
    p.poly([(x + 30 * z, y - 200 * z), (x + 86 * z, y - 185 * z), (x + 78 * z, y - 110 * z), (x + 30 * z, y - 120 * z)], (30, 22, 30))
    img = p.fini((150, 200, 255, 255), -4, 3)
    d = ImageDraw.Draw(img)
    d.ellipse((x - 21 * z, y - 316 * z, x + 21 * z, y - 274 * z), outline=(215, 235, 255, 255), width=4)
    return img

KNIGHT, BOSS = knight(), frankenstein()

def lumiere(img, dessin, flou=10):
    c = Image.new("RGB", (W, H)); dessin(ImageDraw.Draw(c))
    return ImageChops.screen(ImageChops.screen(img, c.filter(ImageFilter.GaussianBlur(flou))), c.filter(ImageFilter.GaussianBlur(1.5)))

FLAMMES = [(random.random(), random.uniform(-1, 1), random.uniform(.7, 1.3)) for _ in range(420)]
def feu(img, t, force):
    def d_(d):
        for graine, ecart, v in FLAMMES:
            k = (graine + t * .9 * v) % 1
            if k > force: continue
            x = mix(500, 215, k) + ecart * 35 * k; y = mix(292, 320, k) + ecart * 95 * k + math.sin(t * 11 + graine * 40) * 6 * k
            r = 4 + 25 * k
            d.ellipse((x - r, y - r, x + r, y + r), fill=(255, int(mix(225, 70, k)), int(mix(140, 10, k))))
    return lumiere(img, d_, 16) if force > 0 else img

BRAISES = [(random.uniform(0, W), random.uniform(0, H), random.uniform(1, 3), random.uniform(15, 60)) for _ in range(160)]
def braises(img, t, couleur=(255, 170, 80)):
    return lumiere(img, lambda d: [d.ellipse((x - r, (y - t * v) % H - r, x + r, (y - t * v) % H + r), fill=couleur) for x, y, r, v in BRAISES], 4)

HERBE = [(random.gauss(330, 190), random.uniform(585, 715), random.uniform(16, 46), random.uniform(-9, 9)) for _ in range(900)]
def herbe(img, k):
    d = ImageDraw.Draw(img)
    for x, y, h, penche in HERBE:
        g = min(1, max(0, k * 2.4 - abs(x - 330) / 420))
        if g > 0:
            d.polygon([(x - 3, y), (x + penche * g, y - h * g), (x + 3, y)], fill=(40 + int(h), 150 + int(h * 2), 70))
    return img

def scene(t, ouvre=12, boss=True, hero=True, dr=True, sol=0.0, monte=0.0):
    img = FOND.copy()
    if sol: img = herbe(img, sol)
    if dr: img = poser(img, dragon(math.sin(t * 2) * 22, ouvre), y=monte)
    if boss: img = poser(img, BOSS, x=12 * 0)
    if hero: img = poser(img, KNIGHT)
    return img

def geler(img, k):
    a = np.asarray(img).astype(np.float32)
    g = a @ np.array([.3, .59, .11], np.float32)
    froid = np.stack([g * .72, g * .86, g * 1.12], -1)
    chaud = np.clip((a[..., 0] - a[..., 2] - 120) / 80, 0, 1) * np.clip((g - 90) / 60, 0, 1)
    bleu = np.clip((a[..., 2] - a[..., 0] - 35) / 60, 0, 1) * np.clip((g - 165) / 45, 0, 1)
    froid += (a - froid) * np.maximum(chaud * .7, bleu)[..., None]
    return Image.fromarray((a + (froid - a) * k).clip(0, 255).astype(np.uint8))

def onde(img, t, x=330, y=420):
    if t > .8: return img
    r = 30 + t * 1400
    return lumiere(img, lambda d: d.ellipse((x - r, y - r, x + r, y + r), outline=(190, 235, 255), width=14), 8)

def yeux_bleus(img, x=330, y=640):
    return lumiere(img, lambda d: d.ellipse((x + 16, y - 270, x + 28, y - 262), fill=(150, 225, 255)), 8)

def texte(img, lignes, y, taille=31, alpha=1.0, couleur=(255, 255, 255), gras=False):
    c = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(c)
    nom = "DejaVuSans-Bold.ttf" if gras else "DejaVuSans.ttf"
    f = ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/{nom}", taille)
    for i, l in enumerate(lignes):
        d.text((W / 2, y + i * taille * 1.35), l, font=f, anchor="mm", fill=couleur + (int(255 * alpha),), stroke_width=3, stroke_fill=(0, 0, 0, int(230 * alpha)))
    return Image.alpha_composite(img.convert("RGBA"), c).convert("RGB")

# ---------- les plans : (durée, sous-titre, image(t, p)) ----------
def reveil(t, p):
    img = cadrer(braises(scene(t, boss=False, hero=False, dr=False), t), mix(1.3, 1.0, doux(p)), .6, mix(.3, .5, p))
    return Image.blend(Image.new("RGB", (W, H)), img, min(1, t / 1.5))
def equipe(t, p):   return cadrer(braises(scene(t, dr=False), t), mix(1.7, 1.15, doux(p)), .2, .65)
def maitre(t, p):   return cadrer(braises(scene(t, dr=False), t), mix(1.3, 1.9, doux(p)), mix(.55, .72, p), .2)
def boss_(t, p):    return cadrer(braises(scene(t, dr=False), t), mix(2.1, 2.3, p), .14, .5)
def surgit(t, p):
    img = braises(scene(t, ouvre=int(14 + 40 * doux(p * 2 - .6)), monte=mix(520, 0, doux(t / 2.2))), t)
    return cadrer(img, 1.04, .5 + math.sin(t * 45) * .02 * max(0, 1 - t / 2.2), .5)
def crache(t, p):   return cadrer(braises(feu(scene(t, ouvre=55), t, min(.85, t / 1.6)), t), mix(1.0, 1.12, p), .35, .5)
def regard(t, p):   return cadrer(VISAGE, mix(1.15, 1.5, p), .5, .36)
def incant(t, p):   return cadrer(VISAGE, mix(1.75, 1.25, doux(t * 2)), .5, .34)
GEL = 2.0  # l'instant où le monde s'arrête
def arrete(t, p):
    img = braises(feu(scene(GEL, ouvre=55, hero=False), GEL, .85), GEL)
    img = poser(geler(img, min(1, t * 2.5)), KNIGHT)
    return onde(yeux_bleus(img), t)
def sauve(t, p):
    k = doux((t - .8) / 3.0)
    img = braises(feu(scene(GEL, ouvre=55, boss=False, hero=False), GEL, .85), GEL)
    img = geler(img, 1)
    img = poser(img, geler_calque(BOSS), x=mix(0, -70, k), y=0)
    hx = mix(0, -15, k) if t < .8 else mix(-15, -80, k)
    img = yeux_bleus(poser(img, KNIGHT, x=hx), 330 + hx)
    return cadrer(img, mix(1.0, 1.25, p), .3, .6)
def geler_calque(c):
    a = c.getchannel("A"); g = geler(c.convert("RGB"), .85).convert("RGBA"); g.putalpha(a); return g
def compte(t, p):
    img = geler(braises(feu(scene(GEL, ouvre=55, boss=False, hero=False), GEL, .85), GEL), 1)
    img = poser(img, comptable(mix(1180, 800, doux(p)), 690, mix(.75, 1.2, p)))
    img = yeux_bleus(poser(img, KNIGHT, x=-80), 250)
    return cadrer(img, mix(1.05, 1.3, p), mix(.6, .35, p), .62)
def repart(t, p):
    img = scene(GEL + t, ouvre=int(mix(55, 20, t)), boss=False, hero=False, sol=t / 3.5, monte=math.sin(min(1, t / 1.2) * math.pi) * 40)
    img = poser(img, BOSS, x=-70)
    img = poser(braises(feu(img, GEL + t, max(0, .85 - t * .7)), t, (150, 255, 150)), KNIGHT, x=-80)
    return onde(cadrer(img, mix(1.2, 1.0, doux(p)), .4, .55), t, 300, 560)
def fin(t, p):
    img = Image.fromarray((np.asarray(cadrer(VISAGE, 1.05)) * .5).astype(np.uint8))
    img = texte(img, ["CHRONOSTASIS"], 300, 84, min(1, t), (190, 230, 255), True)
    img = texte(img, ["Épisode 2 : « Bienvenue dans le jeu »"], 390, 34, min(1, t))
    return texte(img, ["À suivre…"], 620, 28, max(0, min(1, t - 1.5)))

PLANS = [
    (5.0, ["Quand j'ouvre les yeux, le ciel est rouge.", "Et la lune n'a pas d'aiguilles."], reveil),
    (4.0, ["Frankenstein est là. Et moi, Knight,", "je porte toujours le sac."], equipe),
    (6.0, ["« Bienvenue dans mon jeu. Chaque survivant vaut une pièce.", "Chaque mort en vaut trois. »"], maitre),
    (3.5, ["Frankenstein : « Personne ne bouge sans mon ordre ! »"], boss_),
    (4.5, ["Le sol tremble."], surgit),
    (4.0, ["Le dragon des coffres crache sur le boss."], crache),
    (2.5, ["Sort seconde…"], regard),
    (2.5, ["CHRONOSTASIS !"], incant),
    (4.0, ["La flamme s'arrête. La pluie de braises aussi."], arrete),
    (5.0, ["Je suis le seul à bouger.", "Je tire Frankenstein hors du feu."], sauve),
    (6.0, ["Enfin, pas le seul.", "Quelqu'un compte : « Un. Deux. Trois. »"], compte),
    (5.0, ["Le temps repart.", "Et sous mes pieds, la terre redevient verte."], repart),
    (4.5, [], fin),
]
TOTAL = sum(p[0] for p in PLANS)
debuts = dict(zip((p[2] for p in PLANS), np.cumsum([0] + [p[0] for p in PLANS])))

t = np.arange(int(TOTAL * SR)) / SR
rng = np.random.default_rng(2)
son = .1 * np.sin(2 * np.pi * 52 * t) * (.7 + .3 * np.sin(2 * np.pi * .25 * t)) + .04 * np.sin(2 * np.pi * 78 * t)
souffle = np.convolve(rng.standard_normal(len(t)), np.ones(25) / 25, "same")
def fenetre(a, b, rampe=.4): return np.clip((t - a) / rampe, 0, 1) * np.clip((b - t) / .05, 0, 1)
son += 1.6 * souffle * fenetre(debuts[crache], debuts[regard]) + .5 * souffle * fenetre(debuts[surgit], debuts[crache])
son += 1.2 * souffle * np.exp(-np.clip(t - debuts[repart], 0, None) * 1.5) * (t >= debuts[repart])
def coup(a, freq, force, chute):
    i = int(a * SR); n = min(len(t) - i, SR); x = np.arange(n) / SR
    son[i:i + n] += force * np.sin(2 * np.pi * freq * x) * np.exp(-x * chute)
coup(debuts[surgit], 42, .9, 2.5); coup(debuts[arrete], 55, .9, 3); coup(debuts[repart], 40, .9, 2)
for k, a in enumerate(np.arange(debuts[arrete] + 1, debuts[repart], 1.0)):
    coup(a, 1900 if k % 2 == 0 else 1400, .26, 60)
(np.tanh(son) * 30000).astype(np.int16).tofile(TMP / "son.raw")

ff = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                       "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", str(TMP / "son.raw"), "-c:v", "libx264", "-crf", "21",
                       "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", SORTIE], stdin=subprocess.PIPE)
APERCU = []
for duree, lignes, plan in PLANS:
    n = int(duree * FPS)
    for i in range(n):
        s = i / FPS
        img = plan(s, i / max(1, n - 1))
        if lignes:
            img = texte(img, lignes, 660 - (len(lignes) - 1) * 21, alpha=min(1, s / .3))
        if plan in (arrete, sauve, compte):
            img = texte(img, [f"{s + debuts[plan] - debuts[arrete]:05.1f} s empruntées"], 40, 26, couleur=(190, 230, 255), gras=True)
        if i == int(n * .75): APERCU.append(img.resize((426, 240)))
        ff.stdin.write(img.tobytes())
ff.stdin.close()
if ff.wait(): sys.exit("ffmpeg a échoué")
planche = Image.new("RGB", (426 * 3, 240 * 5))
for i, a in enumerate(APERCU): planche.paste(a, (426 * (i % 3), 240 * (i // 3)))
planche.save(str(pathlib.Path(SORTIE).with_suffix(".apercu.png")))
