import compress from './compress.wasm'
import uncompress from './uncompress.wasm'
import { createCompressor } from './compress.js'
import { createUncompressor } from './uncompress.js'

/**
 * Compress data using snappy compression.
 *
 * @param {Uint8Array} input
 * @returns {Uint8Array}
 */
export function snappyCompress(input) {
  return snappyCompressor()(input)
}

/**
 * Load wasm and return compressor function.
 *
 * @returns {(input: Uint8Array) => Uint8Array}
 */
export function snappyCompressor() {
  return createCompressor(new WebAssembly.Instance(compress))
}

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
  return createUncompressor(new WebAssembly.Instance(uncompress))
}
