#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
npm pack --pack-destination "$tmp"
cd "$tmp"
mkdir -p node_modules/hysnappy
tar -xzf ./*.tgz -C node_modules/hysnappy --strip-components=1

node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { snappyCompress, snappyUncompress } from 'hysnappy'
const input = new TextEncoder().encode('hello world')
assert.deepEqual(snappyUncompress(snappyCompress(input), input.length), input)
JS

node --conditions=workerd --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const entry = import.meta.resolve('hysnappy')
assert.match(entry, /\/js\/workerd\.js$/)
for (const name of ['compress', 'uncompress']) {
  const bytes = readFileSync(new URL(name + '.wasm', entry))
  const { wasm64 } = await import('hysnappy/js/' + name + '.js')
  assert.deepEqual(bytes, Buffer.from(wasm64, 'base64'))
  assert(WebAssembly.validate(bytes))
}
JS
