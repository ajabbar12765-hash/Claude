#!/bin/sh
# Full-quality render in restartable pieces: sh runner.sh <worker 0..3>
# Each piece is 96 frames, saved to out/chunks_full/ as soon as it's done; a stopped runner just starts again and skips finished pieces.
LIB=${LIB:-/root/lemo-opuscar}; HERE=$(cd "$(dirname "$0")" && pwd); W=$1; TOTAL=2604; STEP=96; NW=4
export LEMO_ANGLE=${LEMO_ANGLE:-swiftshader} Q=${Q:-ss=2} CHUNKDIR=chunks_full
cd "$LIB"
i=0; a=0
while [ $a -lt $TOTAL ]; do
  b=$((a + STEP)); [ $b -gt $TOTAL ] && b=$TOTAL
  if [ $((i % NW)) -eq "$W" ]; then node "$HERE/chunk.mjs" "$HERE" $a $b || exit 1; fi
  i=$((i + 1)); a=$b
done
echo "runner $W finished"
