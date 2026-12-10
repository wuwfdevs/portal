import { describe, expect, it } from 'vitest'

import { audioDurationSeconds } from './duration'

// Files built byte by byte: the parser reads headers only, so silent frames are enough.

/** MPEG-1 Layer III, 128 kbps, 44.1 kHz, stereo, no padding: 417 bytes a frame, 1152 samples. */
function mp3Frame(body?: (frame: Uint8Array) => void): Uint8Array {
  const frame = new Uint8Array(417)
  frame.set([0xff, 0xfb, 0x90, 0x00])
  body?.(frame)
  return frame
}

const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

const id3 = (size: number) => {
  const tag = new Uint8Array(10 + size)
  tag.set([0x49, 0x44, 0x33, 4, 0, 0, (size >> 21) & 0x7f, (size >> 14) & 0x7f, (size >> 7) & 0x7f, size & 0x7f])
  return tag
}

const u32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]
const box = (type: string, body: number[] | Uint8Array) => {
  const content = Array.from(body)
  return Uint8Array.from([...u32(8 + content.length), ...Array.from(type, (c) => c.charCodeAt(0)), ...content])
}

describe('an audio file\'s length', () => {
  it('reads a constant-bitrate MP3 from its bytes and bitrate, past an ID3 tag', () => {
    const frames = Array.from({ length: 100 }, () => mp3Frame())
    const file = concat(id3(300), ...frames)
    // 100 frames × 417 bytes × 8 / 128 000 bit/s
    expect(audioDurationSeconds(file, 'audio/mpeg')).toBeCloseTo(2.6, 1)
  })

  it('takes a variable-bitrate MP3\'s frame count from its Xing header', () => {
    const header = mp3Frame((f) => {
      f.set(Array.from('Xing', (c) => c.charCodeAt(0)), 36)
      f.set([0, 0, 0, 1], 40) // the frames field is present
      f.set(u32(38_281), 44) // 38 281 frames × 1152 / 44 100 = 1000 s
    })
    const file = concat(header, mp3Frame(), mp3Frame())
    expect(audioDurationSeconds(file, 'audio/mpeg')).toBe(1000)
  })

  it('reads an MP4\'s movie header', () => {
    const mvhd = box('mvhd', [0, 0, 0, 0, ...u32(0), ...u32(0), ...u32(600), ...u32(600 * 241), ...new Array(80).fill(0)])
    const file = concat(box('ftyp', Array.from('M4A isom', (c) => c.charCodeAt(0))), box('moov', mvhd), box('mdat', new Array(64).fill(0)))
    expect(audioDurationSeconds(file, 'audio/mp4')).toBe(241)
  })

  it('answers null for anything it cannot read, and never throws', () => {
    expect(audioDurationSeconds(new Uint8Array(0), 'audio/mpeg')).toBeNull()
    expect(audioDurationSeconds(Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9]), 'audio/wav')).toBeNull()
    expect(audioDurationSeconds(concat(box('ftyp', [0, 0, 0, 0]), box('moov', [0, 0, 0, 200])), 'audio/mp4')).toBeNull()
    expect(audioDurationSeconds(Uint8Array.from([0x49, 0x44, 0x33, 4, 0, 0, 0x7f, 0x7f, 0x7f, 0x7f]), 'audio/mpeg')).toBeNull()
  })
})
