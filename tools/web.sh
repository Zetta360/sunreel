#!/usr/bin/env bash
# Puts the page together in build/web, ready for any web server, and the page that measures speed in build/bench.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
out=$root/build/web
rm -rf "$out" "$root/build/bench"
mkdir -p "$out"
# Built for size. That saves 100 KB and the graphics chip does most of the work anyway.
"$root/tools/blood.sh" build room_web.root --target wasm32-unknown-unknown --emit cdylib --release --opt z -o build/web/room_web.wasm
# Fletch's part of the page comes with its package.
bridges=("$root"/.blood/pkgs/*/web/bridge.mjs)
[ ${#bridges[@]} = 1 ] || { echo "More than one Fletch in .blood. Delete .blood and try again." >&2; exit 1; }
cp "$(dirname "${bridges[0]}")"/{bridge,webgl2,wgsl}.mjs "$root"/web/* "$root"/docs/{living-room,preview}.jpg "$out/"
# Parts of Blood and Fletch are in the page, and their licences ask for these notices.
{ echo "Daylight Room"; echo; cat "$root/LICENSE"
  printf '\n\n==== Fletch ====\n\n'; cat "$root/licences/fletch.txt"
  printf '\n\n==== Blood, with the notices of what it took from others ====\n\n'; cat "$root/licences/blood.txt"
} > "$out/licences.txt"
cp -R "$root/tools/bench" "$root/build/bench"
echo "Now serve build, for example: python3 -m http.server --bind 127.0.0.1 --directory build"
