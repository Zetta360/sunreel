#!/usr/bin/env bash
# Runs the Blood of .tools, see tools/setup.sh. Everything Blood keeps for itself stays in .tools too.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
tools=$root/.tools
[ -x "$tools/blood/blood" ] || { echo "Run tools/setup.sh first." >&2; exit 1; }
mkdir -p "$tools/home" "$tools/cache"
export HOME=$tools/home BLOOD_CACHE_DIR=$tools/cache BLOOD_DB=$tools/cache/db BLOOD_PKG_CACHE=$tools/cache/pkgs BLOOD_TOOLCHAIN_AUTO=0
case " $* " in *" wasm32-"*) export BLOOD_CC=$tools/wasi/bin/clang BLOOD_WASM_LD=$tools/wasi/bin/wasm-ld ;; esac
cd "$root"
exec "$tools/blood/blood" "$@"
