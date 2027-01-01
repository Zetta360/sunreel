#!/usr/bin/env bash
# Puts the JavaScript package together in build/js, ready to be tested and published.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
out=$root/build/js
rm -rf "$out"
mkdir -p "$out"
"$root/tools/blood.sh" build sunreel_js.root --target wasm32-unknown-unknown --emit cdylib --release --opt z -o build/sunreel_js.wasm
# As text inside a module it loads the same way in browsers, in Node and through every bundler.
{ echo "// Made from examples/js and packages/sunreel by tools/js.sh."; printf 'export const BYTES = "'; base64 < "$root/build/sunreel_js.wasm" | tr -d '\n'; echo '";'; } > "$out/wasm.js"
"$root/tools/blood.sh" build sunreel_sun.root --target wasm32-unknown-unknown --emit cdylib --release --opt s -o build/sunreel_sun.wasm
node "$root/tools/sun-js.mjs" "$root/build/sunreel_sun.wasm" "$out/sun.js"
cp "$root"/js/{index.d.ts,sun.d.ts,times.d.ts,README.md} "$root"/{LICENSE,CHANGELOG.md} "$out/"
node "$root/tools/index-js.mjs" "$out"
# js/ on its own is not finished, so it says "private", and npm refuses to publish it. Only this folder can be published.
grep -v '"private"' "$root/js/package.json" > "$out/package.json"
{ echo "Sunreel"; echo; cat "$root/LICENSE"
  printf '\n\n==== Blood, with the notices of what it took from others ====\n\n'; cat "$root/licences/blood.txt"
} > "$out/licences.txt"
echo "Now test it: node --test js/test.mjs"
