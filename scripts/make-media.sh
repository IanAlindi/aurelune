#!/usr/bin/env bash
# Builds every web derivative from the full-resolution masters.
#   usage: scripts/make-media.sh <folder with the master .png / .mp4 / .mp3 files>
# Landscapes get two widths for wide screens plus a 3:4 crop, cut at native resolution
# around the subject, for portrait phones and tablets (no upscaling on a phone).
set -euo pipefail
RAW="${1:?folder with masters}"
OUT="$(dirname "$0")/../public/assets"
mkdir -p "$OUT/img" "$OUT/media"
webp() { ffmpeg -v error -y -i "$1" -vf "$2" -c:v libwebp -quality "$3" -compression_level 6 -preset photo "$4"; }

# name:focal-x (0..1, where the subject sits horizontally)
for item in hero:0.40 kiri:0.58 lumen:0.52 namib:0.66 salar:0.63 atacama:0.55 aurora:0.52; do
  n="${item%%:*}"; fx="${item##*:}"
  q=82; [ "$n" = hero ] && q=88   # smooth dawn gradients need more bits
  webp "$RAW/$n.png" "scale=1600:-2:flags=lanczos" "$q" "$OUT/img/$n-1600.webp"
  webp "$RAW/$n.png" "scale='min(2600,iw)':-2:flags=lanczos" "$q" "$OUT/img/$n-2600.webp"
  crop="crop=trunc(ih*3/4/2)*2:ih:max(0\,min(iw-ih*3/4\,iw*$fx-ih*3/8)):0"
  webp "$RAW/$n.png" "$crop" 86 "$OUT/img/$n-p1152.webp"
  webp "$RAW/$n.png" "$crop,scale=768:-2:flags=lanczos" 82 "$OUT/img/$n-p768.webp"
done

for n in suite tea dinner float cave igloo; do
  webp "$RAW/$n.png" "scale=900:-2:flags=lanczos" 82 "$OUT/img/$n-900.webp"
  webp "$RAW/$n.png" "scale='min(1800,iw)':-2:flags=lanczos" 82 "$OUT/img/$n-1800.webp"
done

# Hero film: an 8 s seamless loop (the last 2 s dissolve into the first 2 s).
loop() { # $1 = extra filters, $2 = crf, $3 = output
  ffmpeg -v error -y -i "$RAW/cielo.mp4" -filter_complex \
    "[0:v]split[s1][s2];[s1]trim=start=2:end=10,setpts=PTS-STARTPTS[a];[s2]trim=start=0:end=2,setpts=PTS-STARTPTS,format=yuva420p,fade=t=in:st=0:d=2:alpha=1,setpts=PTS+6/TB[b];[a][b]overlay=eof_action=pass,$1,format=yuv420p[v]" \
    -map "[v]" -an -c:v libx264 -profile:v high -preset slow -crf "$2" -r 24 -movflags +faststart "$3"
}
loop "scale=1920:-2:flags=lanczos" 22 "$OUT/media/cielo-1920.mp4"
# Portrait phones: a 3:4 window around the pool at full 1080 p height, lightly sharpened.
loop "crop=810:1080:360:0,unsharp=5:5:0.45:5:5:0" 20 "$OUT/media/cielo-portrait.mp4"

ffmpeg -v error -y -i "$RAW/music.mp3" -c:a libmp3lame -b:a 128k "$OUT/media/ambience.mp3"
echo "done"; ls -la "$OUT/img" "$OUT/media"
