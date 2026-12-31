"""Voix françaises hors ligne (piper-tts). Les modèles .onnx vont dans le dossier VOIX.
Modèles : huggingface.co/rhasspy/piper-voices (fr_FR tom, upmc, mls).
"""
import os, subprocess, tempfile, pathlib
import numpy as np

SR = 44100
DOSSIER = pathlib.Path(os.environ.get("VOIX", "voix"))
# personnage : (modèle, locuteur, hauteur, écho)
PERSOS = {
    "knight": ("tom", None, 0.84, False),
    "lino": ("upmc", 1, 0.96, False),
    "mido": ("mls", 4, 0.82, False),
    "boss": ("upmc", 1, 0.72, False),
    "directeur": ("tom", None, 0.65, True),
}

def dire(perso, texte, duree_max=None):
    modele, locuteur, hauteur, echo = PERSOS[perso]
    tmp = pathlib.Path(tempfile.mkdtemp())
    cmd = ["python3", "-m", "piper", "-m", str((DOSSIER / f"fr_FR-{modele}-medium.onnx").resolve()), "-f", str(tmp / "v.wav")]
    if locuteur is not None:
        cmd += ["-s", str(locuteur)]
    subprocess.run(cmd, input=texte, text=True, check=True, cwd=tmp, capture_output=True)

    def lire(vitesse):
        f = f"aresample={SR},asetrate={int(SR * hauteur)},aresample={SR},atempo={vitesse / hauteur:.3f}"
        if echo:
            f += ",aecho=0.8:0.7:70|140:0.4|0.25"
        brut = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(tmp / "v.wav"), "-af", f, "-ac", "1", "-f", "f32le", "-"],
                              check=True, capture_output=True).stdout
        a = np.frombuffer(brut, np.float32)
        return a / max(.05, np.abs(a).max()) * .85

    a = lire(1.0)
    if duree_max and len(a) / SR > duree_max:
        a = lire(min(1.45, len(a) / SR / duree_max))
    return a

def doubler(video, repliques, sortie):
    """repliques : liste de (début en secondes, personnage, texte)."""
    brut = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", video, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                          check=True, capture_output=True).stdout
    fond = np.frombuffer(brut, np.float32).copy()
    voix = np.zeros_like(fond)
    baisse = np.ones_like(fond)
    libre = 0
    for k, (debut, perso, texte) in enumerate(repliques):
        suivant = repliques[k + 1][0] if k + 1 < len(repliques) else len(fond) / SR
        a = dire(perso, texte, max(.8, suivant - debut - .15))
        i = max(int((debut + .1) * SR), libre)
        n = min(len(a), len(voix) - i)
        voix[i:i + n] += a[:n]
        baisse[i:i + n] = .45
        libre = i + n
        if n < len(a):
            raise SystemExit(f"réplique coupée : {texte}")
    mix = np.tanh(fond * baisse + voix).astype(np.float32)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", video, "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                    "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", sortie],
                   input=mix.tobytes(), check=True)
