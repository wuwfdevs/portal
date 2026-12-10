/**
 * An audio file's length, read from its bytes when it is uploaded (`collections/Audio.ts`): NPR's app needs it to play a shared story
 * (`CDS-DISTRIBUTION.md`, section 4), and the player shows it. Pure, no dependency: it reads only the headers it needs.
 *
 * - **MP3** (MPEG-1/2/2.5 Layer III, and Layers I and II): the first frame's header after any ID3v2 tag; a Xing/Info or VBRI header gives the
 *   frame count of a variable-bitrate file, otherwise the length is the audio's bytes over the first frame's bitrate (exact for constant bitrate).
 * - **MP4 / M4A / AAC in MP4**: the movie header (`moov` → `mvhd`): its duration over its timescale.
 *
 * Anything else, or a file it cannot make sense of, is `null`: the editor types the length, as before. It never throws.
 */

export function audioDurationSeconds(bytes: Uint8Array, mimeType?: string | null): number | null {
  try {
    const seconds = isMp4(bytes, mimeType) ? mp4Duration(bytes) : mp3Duration(bytes)
    return seconds !== null && Number.isFinite(seconds) && seconds > 0 && seconds < 7 * 24 * 3600 ? Math.round(seconds * 10) / 10 : null
  } catch {
    return null
  }
}

const u32 = (b: Uint8Array, at: number) => ((b[at] << 24) >>> 0) + (b[at + 1] << 16) + (b[at + 2] << 8) + b[at + 3]
const u64 = (b: Uint8Array, at: number) => u32(b, at) * 2 ** 32 + u32(b, at + 4)
const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n))

function isMp4(b: Uint8Array, mime?: string | null): boolean {
  if (b.length >= 8 && ascii(b, 4, 4) === 'ftyp') return true
  return Boolean(mime && /^(audio|video)\/(mp4|x-m4a|m4a|aac-mp4)$/i.test(mime) && b.length >= 8 && /^(moov|mdat|free|wide)$/.test(ascii(b, 4, 4)))
}

/** The boxes inside [start, end): type and where its body is. */
function* boxes(b: Uint8Array, start: number, end: number): Generator<{ type: string; body: number; end: number }> {
  let at = start
  while (at + 8 <= end) {
    let size = u32(b, at)
    const type = ascii(b, at + 4, 4)
    let header = 8
    if (size === 1) {
      if (at + 16 > end) return
      size = u64(b, at + 8)
      header = 16
    } else if (size === 0) {
      size = end - at
    }
    if (size < header || at + size > end) {
      // A box that runs past the bytes we have: look inside it as far as we can.
      yield { type, body: at + header, end }
      return
    }
    yield { type, body: at + header, end: at + size }
    at += size
  }
}

function mp4Duration(b: Uint8Array): number | null {
  for (const top of boxes(b, 0, b.length)) {
    if (top.type !== 'moov') continue
    for (const inner of boxes(b, top.body, top.end)) {
      if (inner.type !== 'mvhd') continue
      const version = b[inner.body]
      if (version === 1) {
        const timescale = u32(b, inner.body + 20)
        const duration = u64(b, inner.body + 24)
        return timescale ? duration / timescale : null
      }
      const timescale = u32(b, inner.body + 12)
      const duration = u32(b, inner.body + 16)
      return timescale ? duration / timescale : null
    }
  }
  return null
}

// MPEG audio frame header tables (ISO/IEC 11172-3, 13818-3).
const BITRATES: Record<string, number[]> = {
  // [version 1 | 2/2.5][layer 1|2|3]
  'V1L1': [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  'V1L2': [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  'V1L3': [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  'V2L1': [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  'V2L2': [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  'V2L3': [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
}
const SAMPLE_RATES: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] }

type Frame = { at: number; bitrate: number; sampleRate: number; samples: number; mono: boolean; v1: boolean }

function frameAt(b: Uint8Array, at: number): Frame | null {
  if (at + 4 > b.length || b[at] !== 0xff || (b[at + 1] & 0xe0) !== 0xe0) return null
  const versionBits = (b[at + 1] >> 3) & 3 // 3: V1, 2: V2, 0: V2.5, 1: reserved
  const layerBits = (b[at + 1] >> 1) & 3 // 3: L1, 2: L2, 1: L3
  if (versionBits === 1 || layerBits === 0) return null
  const layer = 4 - layerBits
  const bitrateIndex = b[at + 2] >> 4
  const rateIndex = (b[at + 2] >> 2) & 3
  if (bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) return null
  const v1 = versionBits === 3
  const bitrate = BITRATES[`${v1 ? 'V1' : 'V2'}L${layer}`][bitrateIndex] * 1000
  const sampleRate = SAMPLE_RATES[versionBits][rateIndex]
  const samples = layer === 1 ? 384 : layer === 2 ? 1152 : v1 ? 1152 : 576
  const mono = ((b[at + 3] >> 6) & 3) === 3
  return { at, bitrate, sampleRate, samples, mono, v1 }
}

function id3v2End(b: Uint8Array): number {
  let at = 0
  // Some files carry more than one tag in a row.
  while (at + 10 <= b.length && ascii(b, at, 3) === 'ID3') {
    const size = ((b[at + 6] & 0x7f) << 21) | ((b[at + 7] & 0x7f) << 14) | ((b[at + 8] & 0x7f) << 7) | (b[at + 9] & 0x7f)
    const footer = (b[at + 5] & 0x10) !== 0 ? 10 : 0
    at += 10 + size + footer
  }
  return at
}

function mp3Duration(b: Uint8Array): number | null {
  const start = id3v2End(b)
  // The first frame: a sync whose next frame also syncs (a stray 0xFF in padding is not a frame).
  let frame: Frame | null = null
  for (let at = start; at < Math.min(b.length - 4, start + 64 * 1024); at += 1) {
    const f = frameAt(b, at)
    if (!f) continue
    const length = Math.floor(((f.samples / 8) * f.bitrate) / f.sampleRate) + ((b[at + 2] >> 1) & 1) * (f.samples === 384 ? 4 : 1)
    if (at + length + 4 > b.length || frameAt(b, at + length)) {
      frame = f
      break
    }
  }
  if (!frame) return null

  // Xing / Info (after the side information) and VBRI (32 bytes after the header) carry the number of frames.
  const side = frame.v1 ? (frame.mono ? 17 : 32) : frame.mono ? 9 : 17
  const xing = frame.at + 4 + side
  if (xing + 12 <= b.length && /^(Xing|Info)$/.test(ascii(b, xing, 4)) && (b[xing + 7] & 1) === 1) {
    const frames = u32(b, xing + 8)
    if (frames > 0) return (frames * frame.samples) / frame.sampleRate
  }
  const vbri = frame.at + 4 + 32
  if (vbri + 18 <= b.length && ascii(b, vbri, 4) === 'VBRI') {
    const frames = u32(b, vbri + 14)
    if (frames > 0) return (frames * frame.samples) / frame.sampleRate
  }

  const end = b.length >= 128 && ascii(b, b.length - 128, 3) === 'TAG' ? b.length - 128 : b.length
  return ((end - frame.at) * 8) / frame.bitrate
}
