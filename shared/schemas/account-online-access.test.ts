import { describe, expect, it } from 'vitest'
import {
  isValidOnlineAccessUrl,
  onlineAccessUrlMaxLength,
  onlineAccessUrlSchema,
} from './account-online-access.js'
import { createAccountRequestSchema } from './accounts.js'

function addressOfLength(length: number): string {
  const prefix = 'https://banque.example/'
  return `${prefix}${'a'.repeat(length - prefix.length)}`
}

describe('online access address (CPT-10, ADR 0044)', () => {
  it.each([
    'https://www.caisse-epargne.example',
    'https://www.caisse-epargne.example/particuliers/espace-client',
    'http://intranet.example',
    'http://localhost:8080/banque',
    'HTTPS://BANQUE.EXAMPLE/',
    'https://jean:secret@banque.example/',
    'https://banque.example/?compte=1&vue=2#synthese',
    'https://banque.example?compte=1',
    'https://banque.example#synthese',
    'https://192.168.1.10/',
    'https://[2001:db8::1]:8443/',
    'https://banque.example:65535/',
    'https://banque.example/chemin\\avec\\barres',
  ])('accepts %s', (address) => {
    expect(isValidOnlineAccessUrl(address)).toBe(true)
  })

  it.each([
    ['no scheme', 'banque.example'],
    ['another scheme', 'ftp://banque.example'],
    ['a script', 'javascript:alert(1)'],
    ['a data URL', 'data:text/html,<p>banque</p>'],
    ['a single slash', 'https:/banque.example'],
    ['no host', 'https://'],
    ['no host before the path', 'https:///chemin'],
    ['a space', 'https://banque.example/mon compte'],
    ['a line feed', 'https://banque.example/\nchemin'],
    ['a tab', 'https://banque\t.example'],
    ['a control character', 'https://banque.example/\u0000'],
    ['a delete character', 'https://banque.example/\u007f'],
    ['a port out of range', 'https://banque.example:65536/'],
    ['a port that is not a number', 'https://banque.example:port/'],
    ['a backslash in the host', 'https://evil.example\\@banque.example'],
    ['an empty string', ''],
  ])('rejects %s', (_case, address) => {
    expect(isValidOnlineAccessUrl(address)).toBe(false)
  })

  it('accepts 2048 characters and rejects one more', () => {
    expect(
      isValidOnlineAccessUrl(addressOfLength(onlineAccessUrlMaxLength)),
    ).toBe(true)
    expect(
      isValidOnlineAccessUrl(addressOfLength(onlineAccessUrlMaxLength + 1)),
    ).toBe(false)
  })

  it('trims the address before checking it', () => {
    expect(onlineAccessUrlSchema.parse('  https://banque.example  ')).toBe(
      'https://banque.example',
    )
  })

  it('reports invalid_url', () => {
    const result = onlineAccessUrlSchema.safeParse('banque.example')

    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'invalid_url',
    ])
  })

  it('is optional and nullable in an account', () => {
    const base = {
      name: 'Compte courant',
      nature: 'current_account',
      regulatedProduct: null,
      usage: 'current',
      institution: null,
      initialBalanceCents: 0,
      initialBalanceDate: '2026-11-11',
      lowBalanceThresholdCents: null,
    }

    expect(createAccountRequestSchema.safeParse(base).success).toBe(true)
    expect(
      createAccountRequestSchema.safeParse({ ...base, onlineAccessUrl: null })
        .success,
    ).toBe(true)
    expect(
      createAccountRequestSchema.safeParse({
        ...base,
        onlineAccessUrl: 'banque.example',
      }).success,
    ).toBe(false)
  })
})
