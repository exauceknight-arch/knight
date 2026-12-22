#!/bin/bash
# Usage: bash build_all.sh   (needs node+playwright, ffmpeg)
set -e
cd "$(dirname "$0")"
S=${TMPDIR:-/tmp}/reels_frames; mkdir -p $S
declare -A NAMES=([1]=reel_01_le_defi [3]=reel_03_pieces_thermocycleur [4]=reel_04_adn_de_banane [5]=reel_05_cycle_pcr_simulation [6]=reel_06_lire_le_code [7]=reel_07_plan_du_labo [8]=reel_08_pourquoi)
for e in 1 3 4 5 6 7 8; do ( rm -rf $S/$e; node render2.js $e $S/$e 24 >/dev/null ) & 
  while [ $(jobs -r | wc -l) -ge 4 ]; do sleep 1; done
done; wait
for e in 1 3 4 5 6 7 8; do
  N=${NAMES[$e]}; D=$(node -e "console.log(require('fs').readdirSync('$S/$e').length/24)")
  ffmpeg -loglevel error -y -framerate 24 -i $S/$e/%04d.jpg \
    -f lavfi -i "aevalsrc='0.05*sin(2*PI*220*t)+0.035*sin(2*PI*277.18*t)+0.035*sin(2*PI*329.63*t)+0.02*sin(2*PI*440*t)*sin(2*PI*0.2*t)':s=44100:d=$D" \
    -af "afade=t=in:d=1.5,afade=t=out:st=$(node -e "console.log($D-1.5)"):d=1.5" \
    -c:v libx264 -pix_fmt yuv420p -crf 20 -c:a aac -b:a 128k -shortest ${N}.mp4
done
echo done
