import fs from 'fs'
import { describe, expect, it } from 'vitest'
import { snappyCompress, snappyUncompress, snappyUncompressor } from '../js/index.js'

describe('snappy uncompress', () => {
  const testCases = [
    { compressed: new Uint8Array([0x00]), expected: '' },
    { compressed: new Uint8Array([0x01, 0x00, 0x68]), expected: 'h' },
    { compressed: new Uint8Array([0x02, 0x04, 0x68, 0x79]), expected: 'hy' },
    {
      compressed: new Uint8Array([0x03, 0x08, 0x68, 0x79, 0x70]),
      expected: 'hyp',
    },
    {
      compressed: new Uint8Array([0x05, 0x10, 0x68, 0x79, 0x70, 0x65, 0x72]),
      expected: 'hyper',
    },
    {
      compressed: new Uint8Array([0x0a, 0x24, 0x68, 0x79, 0x70, 0x65, 0x72, 0x70, 0x61, 0x72, 0x61, 0x6d]),
      expected: 'hyperparam',
    },
    {
      compressed: new Uint8Array([0x15, 0x08, 0x68, 0x79, 0x70, 0x46, 0x03, 0x00]),
      expected: 'hyphyphyphyphyphyphyp',
    },
    {
      // from rowgroups.parquet
      compressed: new Uint8Array([
        80, 4, 1, 0, 9, 1, 0, 2, 9, 7, 4, 0, 3, 13, 8, 0, 4, 13, 8, 0, 5, 13,
        8, 0, 6, 13, 8, 0, 7, 13, 8, 0, 8, 13, 8, 60, 9, 0, 0, 0, 0, 0, 0, 0,
        10, 0, 0, 0, 0, 0, 0, 0,
      ]),
      expected: new Uint8Array([
        1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0,
        0, 4, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 6, 0, 0, 0, 0, 0,
        0, 0, 7, 0, 0, 0, 0, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 9, 0, 0, 0, 0,
        0, 0, 0, 10, 0, 0, 0, 0, 0, 0, 0,
      ]),
    },
  ]

  testCases.map(({ compressed, expected }, i) => {
    it(`decompress test input ${i}`, () => {
      const output = snappyUncompress(compressed, expected.length)
      if (typeof expected === 'string') {
        const outputStr = new TextDecoder().decode(output)
        expect(outputStr).toBe(expected)
      } else {
        expect(output).toEqual(expected) // Uint8Array
      }
    })
  })

  it('decompress test jpg', () => {
    const compressed = fs.readFileSync('test/files/hysnappy.jpg.snappy')
    const expected = fs.readFileSync('hysnappy.jpg')
    const output = snappyUncompress(compressed, expected.length)
    expect(Array.from(output)).toEqual(Array.from(expected))
  })

  it('throws for invalid input', () => {
    expect(() => snappyUncompress(new Uint8Array([]), 10))
      .toThrow('invalid snappy length header')
    expect(() => snappyUncompress(new Uint8Array([0xff]), 10))
      .toThrow('invalid snappy length header')
    expect(() => snappyUncompress(new Uint8Array([0x03, 0x61]), 3))
      .toThrow('missing eof marker')
    expect(() => snappyUncompress(new Uint8Array([0x03, 0xf1]), 3))
      .toThrow('missing eof marker')
    expect(() => snappyUncompress(new Uint8Array([0x02, 0x00, 0x68]), 2))
      .toThrow('premature end of input')
  })

  it('does not return data from previous calls', () => {
    const uncompress = snappyUncompressor()
    const secret = new TextEncoder().encode('secret '.repeat(100))
    uncompress(snappyCompress(secret), secret.length)
    // empty stream, but caller expects 300 bytes
    expect(() => uncompress(new Uint8Array([0x00]), 300))
      .toThrow('snappy length does not match expected length')
  })

  it('throws when the stream is longer than expected', () => {
    const compressed = new Uint8Array([0x05, 0x10, 0x68, 0x79, 0x70, 0x65, 0x72])
    expect(() => snappyUncompress(compressed, 3))
      .toThrow('snappy length does not match expected length')
  })

  it('still works after many oversized streams', () => {
    const uncompress = snappyUncompressor()
    const text = Array.from({ length: 2000 }, (_, i) => `row ${i} value ${i * 7919 % 1000}\n`).join('')
    const expected = new TextEncoder().encode(text)
    const compressed = snappyCompress(expected)

    // 50mb header, one literal byte, then copies that run past the end of wasm memory
    const evil = new Uint8Array(6 + 3 * 4000)
    evil.set([0x80, 0xe1, 0xeb, 0x17, 0x00, 0x41])
    for (let i = 6; i < evil.length; i += 3) evil.set([0xfe, 0x01, 0x00], i)

    // each wasm trap used to leak 32 bytes of the 64kb stack
    for (let i = 0; i < 2100; i += 1) {
      expect(() => uncompress(evil, 10)).toThrow()
    }
    expect(uncompress(compressed, expected.length)).toEqual(expected)
  })
})
