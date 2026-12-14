#!/bin/sh
# Rebuild SKYBUS from scratch: sh build.sh
set -e
LIB=${LIB:-/root/lemo-opuscar}
export LIB LEMO_ANGLE=${LEMO_ANGLE:-swiftshader}
HERE=$(cd "$(dirname "$0")" && pwd)
PY="$LIB/.venv/bin/python"
cd "$LIB"
echo "== 1. voice + whisper check"
$PY core/tts/tts.py "$HERE/lines.json" "$HERE/voices"
$PY core/tts/asr_check.py "$HERE/lines.json" "$HERE/voices"
echo "== 2. events + subtitles"
node core/render/events.mjs "$HERE"
$PY "$HERE/subs.py"
echo "== 3. score + mix"
$PY "$HERE/mix.py"
echo "== 4. picture"
node core/render/video.mjs "$HERE" --fps 24 --workers 4 --out "$HERE/out/video.mp4"
echo "== 5. master"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/skybus-2075.mp4" 24 2
node core/render/still.mjs "$HERE" 15.5 --prefix poster_ --out "$HERE/out"
cp "$HERE/out/poster_15.5.jpg" "$HERE/poster.jpg"
