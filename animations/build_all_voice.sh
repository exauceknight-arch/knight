#!/bin/bash
# Usage: bash build_all_voice.sh <dossier_modele_piper> <dossier_travail>
set -e
cd "$(dirname "$0")"; M=$1; W=$2; mkdir -p $W
python3 build_voice.py $M $W/audio
declare -A NAMES=([1]=reel_01_le_defi [2]=reel_02_double_helice [3]=reel_03_pieces_thermocycleur [4]=reel_04_adn_de_banane [5]=reel_05_cycle_pcr_simulation [6]=reel_06_lire_le_code [7]=reel_07_plan_du_labo [8]=reel_08_pourquoi)
FPS=20
for e in 1 2 3 4 5 6 7 8; do ( rm -rf $W/f$e; node render3.js $e $W/f$e $FPS $W/audio/timing_$e.json >/dev/null ) &
  while [ $(jobs -r | wc -l) -ge 4 ]; do sleep 1; done
done; wait
for e in 1 2 3 4 5 6 7 8; do
  D=$(python3 -c "import json;print(json.load(open('$W/audio/timing_$e.json'))['dur'])")
  ffmpeg -loglevel error -y -framerate $FPS -i $W/f$e/%05d.jpg -i $W/audio/narration_$e.wav \
    -f lavfi -i "aevalsrc='0.05*sin(2*PI*220*t)+0.035*sin(2*PI*277.18*t)+0.035*sin(2*PI*329.63*t)+0.02*sin(2*PI*440*t)*sin(2*PI*0.2*t)':s=44100:d=$D" \
    -filter_complex "[1:a]aresample=44100,apad[v];[2:a]volume=0.5,afade=t=in:d=2,afade=t=out:st=$(python3 -c "print($D-2)"):d=2[m];[v][m]amix=inputs=2:duration=first:normalize=0[a]" \
    -map 0:v -map "[a]" -t $D -c:v libx264 -pix_fmt yuv420p -crf 21 -c:a aac -b:a 160k ${NAMES[$e]}.mp4
done
echo done
