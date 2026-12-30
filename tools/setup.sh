#!/usr/bin/env bash
# Fetches the exact tools this project is built with into .tools, checks them and unpacks them. Nothing goes anywhere
# else on the computer. For Macs with an Apple chip, the only machines this has been tried on.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
[ "$(uname -sm)" = "Darwin arm64" ] || { echo "This script is for Macs with an Apple chip. The README lists what else to get." >&2; exit 1; }
mkdir -p "$root/.tools/downloads"

# name, checksum, address, folder it goes to
get() {
  local file="$root/.tools/downloads/$1"
  [ -f "$file" ] || curl --fail --location --output "$file.part" "$3"
  [ -f "$file" ] || mv "$file.part" "$file"
  echo "$2  $file" | shasum -a 256 --check --quiet || { echo "$1 is not the file it should be. Delete $file and try again." >&2; exit 1; }
  rm -rf "${root:?}/.tools/$4.new"
  mkdir "$root/.tools/$4.new"
  tar -xzf "$file" -C "$root/.tools/$4.new" --strip-components "$5"
  rm -rf "${root:?}/.tools/$4"
  mv "$root/.tools/$4.new" "$root/.tools/$4"
}
get blood-0.0.22-macos-arm64.tar.gz c25990eff1787df0a1be04a66173f5f46c32d0c9c90766ec3b28a70d6f17d5c4 \
  https://github.com/anomalyco/blood/releases/download/v0.0.22/blood-0.0.22-macos-arm64.tar.gz blood 0
get wasi-sdk-35.0-arm64-macos.tar.gz 257b6c4cf1fa06006418c59e7c53a5ccf7d7020a8f18698ddef5550c17db3109 \
  https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-35/wasi-sdk-35.0-arm64-macos.tar.gz wasi 1
# Fletch and the packages of Blood, exactly as package.lock names them.
"$root/tools/blood.sh" pkg fetch
echo "Ready. Try: tools/blood.sh test --release"
