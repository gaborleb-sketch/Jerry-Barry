#!/usr/bin/env bash
set -euo pipefail

toolchain=1.100.1
if ! command -v rustup >/dev/null; then
  installer=$(mktemp)
  trap 'rm -f "$installer"' EXIT
  curl -fsSL https://sh.rustup.rs -o "$installer"
  sh "$installer" -y --profile minimal --default-toolchain none
  export PATH="$HOME/.cargo/bin:$PATH"
fi
rustup toolchain install "$toolchain" --profile minimal --target wasm32-unknown-unknown
RUSTUP_TOOLCHAIN="$toolchain" node construire-cerveau.cjs
node construire.cjs
