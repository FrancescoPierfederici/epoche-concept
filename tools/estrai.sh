#!/bin/sh
# Estrae i fotogrammi di una clip Kling per lo scroll.
# Uso: sh tools/estrai.sh clip/t1-roma-medioevo.mp4 1
# Crea assets/seq/<n>/0001.webp ... (1 fotogramma su 2, 1280px, qualità 66: il sito sfuma tra uno e l'altro)
set -e
src="$1"; n="$2"
out="assets/seq/$n"
rm -rf "$out"; mkdir -p "$out"
ffmpeg -v error -y -i "$src" -vf "framestep=2,scale=1280:-2:flags=lanczos" -c:v libwebp -quality 66 -compression_level 6 "$out/%04d.webp"
echo "$out: $(ls "$out" | wc -l) fotogrammi, $(du -sh "$out" | cut -f1)"
