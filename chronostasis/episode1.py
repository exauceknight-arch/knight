"""Monte l'épisode 1 à partir d'un clip d'ouverture.
Usage : python3 episode1.py clip.mp4 episode1.mp4   (Pillow, numpy, ffmpeg)
"""
import math, random, subprocess, sys, tempfile, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

CLIP, SORTIE = sys.argv[1], sys.argv[2]
W, H, FPS = 1280, 720, 24
TMP = pathlib.Path(tempfile.mkdtemp())
subprocess.run(["ffmpeg", "-loglevel", "error", "-i", CLIP, "-vf", f"scale={W}:{H}", str(TMP / "f%04d.png")], check=True)
N = len(list(TMP.glob("f*.png")))

def image(t):
    return Image.open(TMP / f"f{min(N, max(1, int(t * FPS) + 1)):04d}.png").convert("RGB")

def cadrer(img, z, cx=.5, cy=.5):
    w, h = W / z, H / z
    x = min(max(cx * W - w / 2, 0), W - w)
    y = min(max(cy * H - h / 2, 0), H - h)
    return img.resize((W, H), Image.BICUBIC, box=(x, y, x + w, y + h))

def mix(a, b, k):
    return a + (b - a) * min(1, max(0, k))

def vortex(img, angle, centre=(640, 360), rayon=520):
    bx, by = 420, 560   # bords en miroir : pas de coins noirs en tournant
    large = Image.fromarray(np.pad(np.asarray(img), ((by, by), (bx, bx), (0, 0)), mode="reflect"))
    tourne = large.rotate(angle, resample=Image.BICUBIC, center=(centre[0] + bx, centre[1] + by))
    tourne = tourne.crop((bx, by, bx + W, by + H))
    m = Image.new("L", (W, H), 0)
    x, y = centre
    ImageDraw.Draw(m).ellipse((x - rayon, y - rayon, x + rayon, y + rayon), fill=255)
    return Image.composite(tourne, img, m.filter(ImageFilter.GaussianBlur(90)))

def geler(img, k):
    """Le monde perd ses couleurs ; seul le bleu lumineux du pouvoir reste."""
    a = np.asarray(img).astype(np.float32)
    g = a @ np.array([.3, .59, .11], np.float32)
    froid = np.stack([g * .82, g * .86, g * .95], -1)
    garde = np.clip((a[..., 2] - a[..., 0] - 35) / 60, 0, 1) * np.clip((g - 165) / 45, 0, 1)
    froid += (a - froid) * garde[..., None]
    return Image.fromarray((a + (froid - a) * k).clip(0, 255).astype(np.uint8))

random.seed(3)
POUSSIERE = [(random.uniform(0, W), random.uniform(0, H), random.uniform(1, 3.5)) for _ in range(150)]

def calque(img, dessin):
    c = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dessin(ImageDraw.Draw(c))
    lueur = c.filter(ImageFilter.GaussianBlur(5))
    return Image.alpha_composite(Image.alpha_composite(img.convert("RGBA"), lueur), c).convert("RGB")

def suspendu(img, k):
    return calque(img, lambda d: [d.ellipse((x - r, y - r, x + r, y + r), fill=(190, 225, 255, int(170 * k))) for x, y, r in POUSSIERE])

def onde(img, t):
    if t > .8:
        return img
    r = 40 + t * 1100
    return calque(img, lambda d: d.ellipse((640 - r, 300 - r, 640 + r, 300 + r), outline=(200, 240, 255, int(255 * (1 - t / .8))), width=10))

def police(taille, gras=False):
    nom = "DejaVuSans-Bold.ttf" if gras else "DejaVuSans.ttf"
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/{nom}", taille)

def texte(img, lignes, y, taille=31, alpha=1.0, couleur=(255, 255, 255), gras=False):
    c = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(c)
    f = police(taille, gras)
    for i, l in enumerate(lignes):
        d.text((W / 2, y + i * taille * 1.35), l, font=f, anchor="mm", fill=couleur + (int(255 * alpha),),
               stroke_width=3, stroke_fill=(0, 0, 0, int(230 * alpha)))
    return Image.alpha_composite(img.convert("RGBA"), c).convert("RGB")

# --- les plans : (durée, sous-titre, fonction(t, p) -> image) ; p va de 0 à 1
def couloir(t, p):   return cadrer(image(.2), mix(1.0, 1.18, p), mix(.5, .62, p), .5)
def sako(t, p):      return cadrer(image(.2), mix(1.7, 2.3, p), .79, mix(.55, .3, p))
def clavier(t, p):   return cadrer(image(.45 + (t * .5) % 1.35), mix(1.0, 1.08, p))
def ecran(t, p):     return cadrer(image(.45 + (t * .35) % 1.35), mix(1.5, 2.4, p), .66, .32)
def coffre(t, p):    return cadrer(image(1.95), mix(1.0, 1.22, p))
def ouverture(t, p): return cadrer(image(mix(1.95, 3.15, t / 4.0)), mix(1.05, 1.0, p))
def aspire(t, p):
    base = image(min(3.7, 3.15 + t * .2))
    return cadrer(vortex(base, t * 40 * p, (640, 360), mix(260, 620, p)), mix(1.0, 1.35, p))
def yeux(t, p):
    img = cadrer(image(3.9), mix(1.0, 1.3, p), .5, .36)
    return img
def arret(t, p):
    img = cadrer(image(3.9), mix(1.45, 1.05, min(1, t * 2)), .5, .36)
    return onde(suspendu(geler(img, min(1, t * 2.5)), min(1, t)), t)
def fige(t, p):
    img = cadrer(vortex(image(3.6), 25), mix(1.1, 1.3, p))   # plus rien ne tourne
    return suspendu(geler(img, 1), 1)
def compte(t, p):
    img = geler(cadrer(image(3.9), mix(1.15, 1.6, p), .5, .34), 1)
    a = np.asarray(img).astype(np.float32) * mix(1, .45, p)
    return suspendu(Image.fromarray(a.astype(np.uint8)), 1)
def fin(t, p):
    img = cadrer(image(3.9), 1.0)
    a = np.asarray(img).astype(np.float32) * .55
    img = Image.fromarray(a.astype(np.uint8))
    img = texte(img, ["CHRONOSTASIS"], 300, 84, min(1, t), (190, 230, 255), True)
    img = texte(img, ["Épisode 1 : « Le coup parfait »"], 390, 34, min(1, t))
    return texte(img, ["À suivre…"], 620, 28, max(0, min(1, t - 1.5)))

PLANS = [
    (5.0, ["Kinshasa, 23 h 58. Le Boss Dada avait un plan parfait :", "entrer, vider le coffre, sortir en sept minutes."], couloir),
    (5.0, ["Moi, c'est Sako. Le sous-fifre.", "Je porte le sac et je ramasse les téléphones."], sako),
    (5.5, ["Ce soir, Mira me dicte le code dans l'oreillette.", "Moi, je tape."], clavier),
    (4.5, ["Sur l'écran, une heure s'affiche.", "25 h 00."], ecran),
    (4.0, ["Pas de gardien. Pas d'alarme.", "C'est trop facile."], coffre),
    (4.5, ["Derrière la porte, il n'y a pas d'argent."], ouverture),
    (6.0, ["« Vous vouliez mon argent ? »", "« Venez donc le gagner. »"], aspire),
    (3.5, ["Quelque chose brûle derrière mes yeux."], yeux),
    (4.0, ["CHRONOSTASIS."], arret),
    (5.0, ["Les secondes s'arrêtent. Le vortex aussi.", "Je suis le seul à bouger."], fige),
    (6.0, ["Enfin… je croyais.", "Derrière moi, quelqu'un compte. Un. Deux. Trois."], compte),
    (4.5, [], fin),
]
TOTAL = sum(d for d, _, _ in PLANS)
debuts = np.cumsum([0] + [d for d, _, _ in PLANS])
T_ARRET, T_FIN = float(debuts[8]), float(debuts[11])

# bande son de synthèse : grondement, portail, puis silence et tic-tac
SR = 44100
t = np.arange(int(TOTAL * SR)) / SR
rng = np.random.default_rng(1)
son = .11 * np.sin(2 * np.pi * 48 * t) * (.7 + .3 * np.sin(2 * np.pi * .2 * t)) + .05 * np.sin(2 * np.pi * 73 * t)
portail = np.clip((t - debuts[5]) / 5, 0, 1) * (t < T_ARRET)
bruit = np.convolve(rng.standard_normal(len(t)), np.ones(40) / 40, "same")
son += .9 * bruit * portail
son[(t >= T_ARRET) & (t < T_FIN)] *= .25
def coup(a, freq, force, chute):
    i = int(a * SR); n = min(len(t) - i, SR)
    x = np.arange(n) / SR
    son[i:i + n] += force * np.sin(2 * np.pi * freq * x) * np.exp(-x * chute)
coup(T_ARRET, 55, .8, 3)
for k, a in enumerate(np.arange(T_ARRET + 1.0, T_FIN, 1.0)):
    coup(a, 1900 if k % 2 == 0 else 1400, .28, 60)
coup(T_FIN, 40, .7, 2)
pcm = (np.tanh(son) * 30000).astype(np.int16)

ff = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                       "-r", str(FPS), "-i", "-", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", str(TMP / "son.raw"),
                       "-c:v", "libx264", "-crf", "21", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
                       "-shortest", "-movflags", "+faststart", SORTIE], stdin=subprocess.PIPE) if pcm.tofile(TMP / "son.raw") is None else None

for duree, lignes, plan in PLANS:
    n = int(duree * FPS)
    for i in range(n):
        s = i / FPS
        img = plan(s, i / max(1, n - 1))
        if lignes:
            img = texte(img, lignes, 640 - (len(lignes) - 1) * 21, alpha=min(1, s / .4))
        if plan in (arret, fige, compte):
            secondes = s + {arret: 0, fige: 4, compte: 9}[plan]
            img = texte(img, [f"{secondes:05.1f} s empruntées"], 40, 26, couleur=(190, 230, 255), gras=True)
        ff.stdin.write(img.tobytes())
ff.stdin.close()
if ff.wait():
    sys.exit("ffmpeg a échoué")
