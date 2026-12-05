import { z } from 'zod'
import type { AccountIconFormat, ImageDimensions } from '../types/accounts.js'

export const accountIconSize = 64
export const accountIconMaxBytes = 16 * 1024
export const accountIconMaxLength = 24_000
export const accountIconFormats = ['webp', 'png'] as const

const dataUrlPattern = /^data:image\/(webp|png);base64,([A-Za-z0-9+/]+={0,2})$/

const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function isAccountIconFormat(value: string): value is AccountIconFormat {
  return accountIconFormats.some((format) => format === value)
}

const base64Values = new Map(
  Array.from(
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',
    (character, index) => [character, index],
  ),
)

function decodeBase64(payload: string): Uint8Array | null {
  if (payload.length % 4 !== 0) {
    return null
  }
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0
  const bytes = new Uint8Array((payload.length / 4) * 3 - padding)
  let byteIndex = 0
  for (let index = 0; index < payload.length; index += 4) {
    let chunk = 0
    for (const character of payload.slice(index, index + 4)) {
      const value = character === '=' ? 0 : base64Values.get(character)
      if (value === undefined) {
        return null
      }
      chunk = (chunk << 6) | value
    }
    for (const shift of [16, 8, 0]) {
      if (byteIndex < bytes.length) {
        bytes[byteIndex] = (chunk >>> shift) & 0xff
        byteIndex += 1
      }
    }
  }
  return bytes
}

function matchesAscii(bytes: Uint8Array, offset: number, text: string) {
  return (
    String.fromCharCode(...bytes.subarray(offset, offset + text.length)) ===
    text
  )
}

function pngDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (
    bytes.length < 24 ||
    !pngSignature.every((value, index) => bytes[index] === value) ||
    !matchesAscii(bytes, 12, 'IHDR')
  ) {
    return null
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

function webpDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (
    bytes.length < 30 ||
    !matchesAscii(bytes, 0, 'RIFF') ||
    !matchesAscii(bytes, 8, 'WEBP')
  ) {
    return null
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (matchesAscii(bytes, 12, 'VP8 ')) {
    const startCode =
      view.getUint8(23) === 0x9d &&
      view.getUint8(24) === 0x01 &&
      view.getUint8(25) === 0x2a
    return startCode
      ? {
          width: view.getUint16(26, true) & 0x3fff,
          height: view.getUint16(28, true) & 0x3fff,
        }
      : null
  }
  if (matchesAscii(bytes, 12, 'VP8L')) {
    if (view.getUint8(20) !== 0x2f) {
      return null
    }
    const bits = view.getUint32(21, true)
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
  }
  if (matchesAscii(bytes, 12, 'VP8X')) {
    return {
      width: (view.getUint16(24, true) | (view.getUint8(26) << 16)) + 1,
      height: (view.getUint16(27, true) | (view.getUint8(29) << 16)) + 1,
    }
  }
  return null
}

export function imageDimensions(
  format: AccountIconFormat,
  bytes: Uint8Array,
): ImageDimensions | null {
  return format === 'png' ? pngDimensions(bytes) : webpDimensions(bytes)
}

export function isValidAccountIcon(dataUrl: string): boolean {
  if (dataUrl.length > accountIconMaxLength) {
    return false
  }
  const match = dataUrlPattern.exec(dataUrl)
  const format = match?.[1]
  const payload = match?.[2]
  if (
    format === undefined ||
    payload === undefined ||
    !isAccountIconFormat(format)
  ) {
    return false
  }
  const bytes = decodeBase64(payload)
  if (bytes === null || bytes.length > accountIconMaxBytes) {
    return false
  }
  const dimensions = imageDimensions(format, bytes)
  return (
    dimensions !== null &&
    dimensions.width === accountIconSize &&
    dimensions.height === accountIconSize
  )
}

export const accountIconSchema = z
  .string({ error: 'invalid' })
  .refine(isValidAccountIcon, { error: 'invalid' })
  .meta({
    id: 'AccountIcon',
    description:
      'Data URL of a 64 x 64 WebP or PNG image, at most 16 KiB once decoded (CPT-09)',
  })
