#!/usr/bin/env bash
# Puts the page together in build/web, ready for any web server.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
out=$root/build/web
rm -rf "$out"
mkdir -p "$out"
# Built for size. That saves 100 KB and the graphics chip does most of the work anyway.
"$root/tools/blood.sh" build sunreel_web.root --target wasm32-unknown-unknown --emit cdylib --release --opt z -o build/web/sunreel.wasm
# Fletch's part of the page comes with its package.
bridges=("$root"/.blood/pkgs/*/web/bridge.mjs)
[ ${#bridges[@]} = 1 ] || { echo "More than one Fletch in .blood. Delete .blood and try again." >&2; exit 1; }
cp "$(dirname "${bridges[0]}")"/{bridge,webgl2,wgsl}.mjs "$root"/web/* "$root/docs/preview.jpg" "$root/bench/results.json" "$out/"
# The sun on its own, for everybody who wants to use it: the same files as in the package.
"$root/tools/blood.sh" build sunreel_sun.root --target wasm32-unknown-unknown --emit cdylib --release --opt s -o build/sunreel_sun.wasm
node "$root/tools/sun-js.mjs" "$root/build/sunreel_sun.wasm" "$out/sun.js"
mkdir -p "$root/build/times" && node "$root/tools/index-js.mjs" "$root/build/times" && cp "$root/build/times/times.js" "$out/"
# Parts of Blood, Fletch, a font and a sign are in the page, and their licences ask for these notices.
{ echo "Sunreel"; echo; cat "$root/LICENSE"
  printf '\n\n==== Fletch ====\n\n'; cat "$root/licences/fletch.txt"
  printf '\n\n==== Blood, with the notices of what it took from others ====\n\n'; cat "$root/licences/blood.txt"
  printf '\n\n==== The font, IBM Plex Mono ====\n\n'; cat "$root/licences/font.txt"
  printf '\n\n==== The sign of indie.md ====\n\n'; cat "$root/licences/indie.txt"
} > "$out/licences.txt"
echo "Now serve build, for example: python3 -m http.server --bind 127.0.0.1 --directory build"
