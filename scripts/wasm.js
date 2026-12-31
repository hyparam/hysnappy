// Ship the same bytes as the default JS entry, including when packing without clang.
import { writeFileSync } from 'node:fs'
import { wasm64 as compress } from '../js/compress.js'
import { wasm64 as uncompress } from '../js/uncompress.js'

for (const [name, data] of Object.entries({ compress, uncompress })) {
  const bytes = Buffer.from(data, 'base64')
  if (!WebAssembly.validate(bytes)) throw new Error(`Invalid ${name} module`)
  writeFileSync(new URL(`../js/${name}.wasm`, import.meta.url), bytes)
}
