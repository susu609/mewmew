#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

image=mewgenics-wasm-probe:local
example=${1:?Provide the path to container2wasm/examples/emscripten-simple}
example=$(realpath "$example")

docker build --platform linux/amd64 -t "$image" .
docker run --rm --init --platform linux/amd64 "$image"
mkdir -p web
"${C2W:-c2w}" --to-js --build-arg QEMU_MIGRATION=false --build-arg VM_MEMORY_SIZE_MB=768 "$image" "$PWD/web/"
python3 prepare-page.py "$example/htdocs/index.html" web/index.html
cp game-files.html game-files.mjs web/
