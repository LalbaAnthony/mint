import { describe, expect, it } from 'vitest'
import {
  encodeBase64,
  iconDataUrl,
  pngHeader,
  webpExtendedHeader,
  webpLosslessHeader,
  webpLossyHeader,
} from '../tests/icon-fixtures.js'
import {
  accountIconMaxBytes,
  accountIconSchema,
  isValidAccountIcon,
} from './account-icons.js'
import { createAccountRequestSchema } from './accounts.js'

describe('account icon (CPT-09)', () => {
  it('accepts a 64 x 64 PNG', () => {
    expect(isValidAccountIcon(iconDataUrl('png', pngHeader(64, 64)))).toBe(true)
  })

  it('decodes the base64 payload whatever its padding', () => {
    expect(encodeBase64(Uint8Array.from([0x4d, 0x61, 0x6e]))).toBe('TWFu')
    expect(encodeBase64(Uint8Array.from([0x4d, 0x61]))).toBe('TWE=')
    expect(encodeBase64(Uint8Array.from([0x4d]))).toBe('TQ==')
    for (const totalBytes of [64, 65, 66]) {
      expect(
        isValidAccountIcon(iconDataUrl('png', pngHeader(64, 64, totalBytes))),
      ).toBe(true)
    }
  })

  it('accepts a 64 x 64 WebP in its lossy, lossless and extended forms', () => {
    for (const header of [
      webpLossyHeader(64, 64),
      webpLosslessHeader(64, 64),
      webpExtendedHeader(64, 64),
    ]) {
      expect(isValidAccountIcon(iconDataUrl('webp', header))).toBe(true)
    }
  })

  it('rejects other dimensions', () => {
    expect(isValidAccountIcon(iconDataUrl('png', pngHeader(128, 128)))).toBe(
      false,
    )
    expect(isValidAccountIcon(iconDataUrl('png', pngHeader(64, 32)))).toBe(
      false,
    )
    expect(
      isValidAccountIcon(iconDataUrl('webp', webpLossyHeader(63, 64))),
    ).toBe(false)
    expect(
      isValidAccountIcon(iconDataUrl('webp', webpLosslessHeader(64, 65))),
    ).toBe(false)
    expect(
      isValidAccountIcon(iconDataUrl('webp', webpExtendedHeader(32, 32))),
    ).toBe(false)
  })

  it('rejects a signature that does not match the declared format', () => {
    expect(isValidAccountIcon(iconDataUrl('webp', pngHeader(64, 64)))).toBe(
      false,
    )
    expect(
      isValidAccountIcon(iconDataUrl('png', webpLossyHeader(64, 64))),
    ).toBe(false)
  })

  it('rejects other media types, malformed base64 and plain text', () => {
    const png = iconDataUrl('png', pngHeader(64, 64))
    expect(isValidAccountIcon(png.replace('image/png', 'image/jpeg'))).toBe(
      false,
    )
    expect(isValidAccountIcon(png.replace('image/png', 'image/svg+xml'))).toBe(
      false,
    )
    expect(isValidAccountIcon(`${png}A`)).toBe(false)
    expect(isValidAccountIcon(png.replace(';base64,', ';base64,*'))).toBe(false)
    expect(isValidAccountIcon('https://example.org/icon.png')).toBe(false)
    expect(isValidAccountIcon('')).toBe(false)
  })

  it('accepts at most 16 KiB once decoded', () => {
    expect(
      isValidAccountIcon(
        iconDataUrl('png', pngHeader(64, 64, accountIconMaxBytes)),
      ),
    ).toBe(true)
    expect(
      isValidAccountIcon(
        iconDataUrl('png', pngHeader(64, 64, accountIconMaxBytes + 1)),
      ),
    ).toBe(false)
  })

  it('reports invalid as the validation message', () => {
    const result = accountIconSchema.safeParse('data:image/png;base64,AAAA')
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('invalid')
  })

  it('is optional and nullable in an account request', () => {
    const base = {
      name: 'Compte courant',
      nature: 'current_account',
      regulatedProduct: null,
      usage: 'current',
      institution: null,
      initialBalanceCents: 0,
      initialBalanceDate: '2026-11-01',
      lowBalanceThresholdCents: null,
    }
    expect(createAccountRequestSchema.safeParse(base).success).toBe(true)
    expect(
      createAccountRequestSchema.safeParse({ ...base, icon: null }).success,
    ).toBe(true)
    expect(
      createAccountRequestSchema.safeParse({
        ...base,
        icon: iconDataUrl('webp', webpLossyHeader(64, 64)),
      }).success,
    ).toBe(true)
    expect(
      createAccountRequestSchema.safeParse({ ...base, icon: 'icon.png' })
        .success,
    ).toBe(false)
  })
})
