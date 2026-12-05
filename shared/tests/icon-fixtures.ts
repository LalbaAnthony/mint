import type { AccountIconFormat } from '../types/accounts.js'

function ascii(text: string): number[] {
  return Array.from(text, (character) => character.charCodeAt(0))
}

function uint32BigEndian(value: number): number[] {
  return [
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]
}

function uint16LittleEndian(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff]
}

function uint24LittleEndian(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff]
}

function uint32LittleEndian(value: number): number[] {
  return [
    ...uint16LittleEndian(value & 0xffff),
    ...uint16LittleEndian(value >>> 16),
  ]
}

function padded(header: number[], totalBytes: number): Uint8Array {
  const bytes = new Uint8Array(Math.max(totalBytes, header.length))
  bytes.set(header)
  return bytes
}

export function pngHeader(
  width: number,
  height: number,
  totalBytes = 64,
): Uint8Array {
  return padded(
    [
      0x89,
      0x50,
      0x4e,
      0x47,
      0x0d,
      0x0a,
      0x1a,
      0x0a,
      ...uint32BigEndian(13),
      ...ascii('IHDR'),
      ...uint32BigEndian(width),
      ...uint32BigEndian(height),
    ],
    totalBytes,
  )
}

function riff(chunk: number[]): number[] {
  return [
    ...ascii('RIFF'),
    ...uint32LittleEndian(0),
    ...ascii('WEBP'),
    ...chunk,
  ]
}

export function webpLossyHeader(width: number, height: number): Uint8Array {
  return padded(
    riff([
      ...ascii('VP8 '),
      ...uint32LittleEndian(0),
      0,
      0,
      0,
      0x9d,
      0x01,
      0x2a,
      ...uint16LittleEndian(width),
      ...uint16LittleEndian(height),
    ]),
    64,
  )
}

export function webpLosslessHeader(width: number, height: number): Uint8Array {
  const bits = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14)
  return padded(
    riff([
      ...ascii('VP8L'),
      ...uint32LittleEndian(0),
      0x2f,
      ...uint32LittleEndian(bits),
    ]),
    64,
  )
}

export function webpExtendedHeader(width: number, height: number): Uint8Array {
  return padded(
    riff([
      ...ascii('VP8X'),
      ...uint32LittleEndian(10),
      0x10,
      0,
      0,
      0,
      ...uint24LittleEndian(width - 1),
      ...uint24LittleEndian(height - 1),
    ]),
    64,
  )
}

const base64Alphabet =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

export function encodeBase64(bytes: Uint8Array): string {
  let encoded = ''
  for (let index = 0; index < bytes.length; index += 3) {
    const remaining = bytes.length - index
    const chunk =
      ((bytes[index] ?? 0) << 16) |
      ((bytes[index + 1] ?? 0) << 8) |
      (bytes[index + 2] ?? 0)
    encoded += base64Alphabet.charAt((chunk >>> 18) & 0x3f)
    encoded += base64Alphabet.charAt((chunk >>> 12) & 0x3f)
    encoded += remaining > 1 ? base64Alphabet.charAt((chunk >>> 6) & 0x3f) : '='
    encoded += remaining > 2 ? base64Alphabet.charAt(chunk & 0x3f) : '='
  }
  return encoded
}

export function iconDataUrl(format: AccountIconFormat, bytes: Uint8Array) {
  return `data:image/${format};base64,${encodeBase64(bytes)}`
}
