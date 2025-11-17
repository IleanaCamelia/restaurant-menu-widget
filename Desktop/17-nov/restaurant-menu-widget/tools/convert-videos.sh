#!/bin/bash
# convert-videos.sh – convertește toate fișierele din public/raw-videos în public/videos
# creează WebM + MP4 + poster jpg

INPUT_DIR="public/raw-videos"
OUTPUT_DIR="public/videos"
POSTER_DIR="$OUTPUT_DIR/posters"

mkdir -p "$OUTPUT_DIR" "$POSTER_DIR"

for f in "$INPUT_DIR"/*; do
  [ -f "$f" ] || continue
  filename=$(basename -- "$f")
  name="${filename%.*}"

  echo ">> Converting $filename …"

  # WebM VP9
  ffmpeg -y -ss 0 -t 5 -i "$f" -an -vf "scale=-2:720" \
    -c:v libvpx-vp9 -b:v 1.6M -row-mt 1 -deadline good -cpu-used 2 \
    "$OUTPUT_DIR/$name.webm"

  # MP4 H.264
  ffmpeg -y -ss 0 -t 5 -i "$f" -an -vf "scale=-2:720" \
    -c:v libx264 -preset veryfast -crf 23 -movflags +faststart \
    "$OUTPUT_DIR/$name.mp4"


  # Poster image (first frame, high quality, overwrite)
   ffmpeg -y -i "$f" -frames:v 1 -q:v 2 -vf "scale=-2:720" "$POSTER_DIR/$name.jpg"


done

echo "✅ All videos converted!"
