"""Ajoute les voix aux épisodes 1 et 2. Usage : python3 doubler12.py 1|2 muet.mp4 sortie.mp4"""
import sys
from voix import doubler

EPISODES = {
    "1": [(0, "knight", "Kinshasa, minuit. Mon boss, Frankenstein, avait un plan parfait."),
          (5, "knight", "Moi, c'est Night. Je porte le sac."),
          (10, "knight", "Mira me dicte le code. Moi, je tape."),
          (15.5, "knight", "Sur l'écran : vingt-cinq heures."),
          (20, "boss", "Pas de gardien. C'est trop facile !"),
          (24, "knight", "Derrière la porte, il n'y a pas d'argent."),
          (28.5, "directeur", "Vous vouliez mon argent ? Venez donc le gagner."),
          (34.5, "knight", "Le tourbillon nous avale tous.")],
    "2": [(0, "knight", "Quand j'ouvre les yeux, le ciel est rouge."),
          (5, "knight", "Frankenstein est là."),
          (9, "directeur", "Bienvenue dans mon jeu. Chaque mort vaut trois pièces."),
          (15, "boss", "Personne ne bouge sans mon ordre !"),
          (18.5, "knight", "Le sol tremble."),
          (23, "boss", "Night ! Il crache !"),
          (27, "knight", "Sort seconde..."),
          (29.5, "knight", "Chronostasis !"),
          (32, "knight", "La flamme s'arrête."),
          (36, "knight", "Je suis le seul à bouger."),
          (41, "directeur", "Un. Deux. Trois."),
          (47, "knight", "La terre redevient verte.")],
}
doubler(sys.argv[2], EPISODES[sys.argv[1]], sys.argv[3])
