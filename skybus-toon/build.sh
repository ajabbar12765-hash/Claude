#!/bin/sh
# Rebuild the Mid-century Toon cut: sh build.sh   (voices are reused from ../skybus-2075/voices)
set -e
LIB=${LIB:-/root/lemo-opuscar}; export LIB LEMO_ANGLE=${LEMO_ANGLE:-swiftshader}
HERE=$(cd "$(dirname "$0")" && pwd)
cd "$LIB"
node core/render/events.mjs "$HERE"
"$LIB/.venv/bin/python" "$HERE/mix.py"
node core/render/video.mjs "$HERE" --fps 24 --workers 4 --out "$HERE/out/video.mp4"
cd "$HERE"
M=$(ffmpeg -hide_banner -i out/mix.wav -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
I=$(echo "$M" | python3 -c "import json,sys;d=json.load(sys.stdin);print(f\"measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}:offset={d['target_offset']}\")")
ffmpeg -hide_banner -v error -y -i out/video.mp4 -i out/mix.wav -map 0:v -map 1:a -c:v copy -af "loudnorm=I=-14:TP=-1.5:LRA=11:$I:linear=true" -c:a aac -b:a 256k -movflags +faststart -shortest skybus-2075-toon.mp4
