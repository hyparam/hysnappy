/**
 * Uncompress a snappy compressed buffer.
 *
 * @param {Uint8Array} input
 * @param {number} outputLength
 * @returns {Uint8Array}
 */
export function snappyUncompress(input, outputLength) {
  return snappyUncompressor()(input, outputLength)
}

/**
 * Load wasm and return uncompressor function.
 *
 * @returns {(input: Uint8Array, outputLength: number) => Uint8Array}
 */
export function snappyUncompressor() {
  return createUncompressor(instantiateWasm())
}

/**
 * @param {WebAssembly.Instance} wasm
 * @returns {(input: Uint8Array, outputLength: number) => Uint8Array}
 */
export function createUncompressor(wasm) {
  return (input, outputLength) => {
    /** @type {any} */
    const { memory, uncompress } = wasm.exports

    // Input data is passed into wasm memory at inputStart
    // Output data is expected to be written to wasm memory at outputStart
    // clang uses some wasm memory, so we need to skip past that
    const inputStart = 68000 // 68 kb
    const outputStart = inputStart + input.byteLength

    // WebAssembly memory
    const totalSize = inputStart + input.byteLength + outputLength
    if (memory.buffer.byteLength < totalSize) {
      // Calculate the number of pages needed, rounding up
      const pageSize = 64 * 1024 // 64KiB per page
      const currentPages = memory.buffer.byteLength / pageSize
      const requiredPages = Math.ceil(totalSize / pageSize)
      const pagesToGrow = requiredPages - currentPages
      memory.grow(pagesToGrow)
    }

    // Copy the compressed data to WASM memory
    const byteArray = new Uint8Array(memory.buffer)
    byteArray.set(input, inputStart)

    // Call wasm uncompress function
    const result = uncompress(inputStart, input.byteLength, outputStart, outputLength)

    // Check for errors
    if (result === -1) throw new Error('invalid snappy length header')
    if (result === -2) throw new Error('missing eof marker')
    if (result === -3) throw new Error('premature end of input')
    if (result === -4) throw new Error('snappy length does not match expected length')
    if (result) throw new Error(`failed to uncompress data ${result}`)

    // Get uncompressed data from WASM memory
    return byteArray.slice(outputStart, outputStart + outputLength)
  }
}

/**
 * Instantiate WASM module from a base64 string.
 *
 * @returns {WebAssembly.Instance}
 */
function instantiateWasm() {
  const binaryString = atob(wasm64)
  const byteArray = new Uint8Array(binaryString.length)
  for (let i = 0; i < binaryString.length; i += 1) {
    byteArray[i] = binaryString.charCodeAt(i)
  }
  // only works for payload less than 4kb:
  const mod = new WebAssembly.Module(byteArray)
  return new WebAssembly.Instance(mod)
}

// Base64 encoded hysnappy.wasm
export const wasm64 = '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'
