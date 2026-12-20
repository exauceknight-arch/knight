# Courbes en direct : pip install pyserial matplotlib
# Usage : python suivi_pc.py COM3      (Linux/Mac : /dev/ttyUSB0 ou /dev/ttyACM0)
import sys, csv, time, serial
from collections import deque
import matplotlib.pyplot as plt

port = sys.argv[1] if len(sys.argv) > 1 else "COM3"
ser = serial.Serial(port, 115200, timeout=2)
cons, temp = deque(maxlen=900), deque(maxlen=900)
NOMS = {0: "Veille", 1: "Denaturation init.", 2: "Cycles", 3: "Elongation finale", 4: "Maintien 4C", 5: "ERREUR"}
fichier = open(time.strftime("pcr_%Y%m%d_%H%M%S.csv"), "w", newline="")
w = csv.writer(fichier); w.writerow(["consigne", "temperature", "cycle", "etat"])
plt.ion()
while True:
    try:
        c, t, cyc, etat = ser.readline().decode().strip().split(",")
        cons.append(float(c)); temp.append(float(t))
    except ValueError:
        continue
    w.writerow([c, t, cyc, etat]); fichier.flush()
    plt.clf()
    plt.plot(cons, "--", label="Consigne")
    plt.plot(temp, label="Mesuree")
    plt.title(f"{NOMS.get(int(etat), '')} - cycle {cyc} - {float(t):.1f} C")
    plt.ylabel("Temperature (C)"); plt.legend(loc="upper right"); plt.grid(alpha=.3)
    plt.pause(0.01)
