import { describe, expect, it } from 'vitest'
import type { EnvelopeInput } from '../types/envelopes.js'
import {
  compareEnvelopes,
  envelopeAvailableCents,
  envelopeMonths,
  envelopeReservedCents,
  envelopeStatus,
  envelopeTotals,
  exceedingEnvelopeParts,
} from './envelopes.js'

function envelope(overrides: Partial<EnvelopeInput> = {}): EnvelopeInput {
  return {
    id: 'car',
    label: 'Voiture',
    targetCents: 1_500_000,
    targetDate: '2027-06-20',
    parts: [
      { accountId: 'livret-a', amountCents: 300_000 },
      { accountId: 'ldds', amountCents: 200_000 },
    ],
    ...overrides,
  }
}

describe('envelopeReservedCents (ENL-02)', () => {
  it('adds the parts', () => {
    expect(envelopeReservedCents(envelope().parts)).toBe(500_000)
  })

  it('is zero without part', () => {
    expect(envelopeReservedCents([])).toBe(0)
  })
})

describe('envelopeMonths (ENL-05)', () => {
  it('counts the current month up to the 14th', () => {
    expect(envelopeMonths('2026-11-14', '2027-06-10')).toBe(7)
    expect(envelopeMonths('2026-11-15', '2027-06-10')).toBe(6)
  })

  it('counts the target month from the 15th', () => {
    expect(envelopeMonths('2026-12-20', '2027-06-15')).toBe(6)
    expect(envelopeMonths('2026-12-20', '2027-06-14')).toBe(5)
  })

  it('counts both ends of US-21', () => {
    expect(envelopeMonths('2026-11-11', '2027-06-20')).toBe(8)
  })

  it('gives zero months when neither end counts', () => {
    expect(envelopeMonths('2026-12-20', '2027-01-10')).toBe(0)
  })

  it('handles a target in the current month', () => {
    expect(envelopeMonths('2026-12-05', '2026-12-20')).toBe(1)
    expect(envelopeMonths('2026-12-05', '2026-12-10')).toBe(0)
    expect(envelopeMonths('2026-12-16', '2026-12-20')).toBe(0)
    expect(envelopeMonths('2026-12-20', '2026-12-20')).toBe(0)
  })

  it('ignores the length of the month', () => {
    expect(envelopeMonths('2027-02-14', '2027-03-15')).toBe(2)
    expect(envelopeMonths('2027-02-15', '2027-03-14')).toBe(0)
  })
})

describe('envelopeStatus (ENL-04, ENL-05)', () => {
  it('computes the remaining amount and the monthly effort', () => {
    expect(envelopeStatus(envelope(), '2026-11-11')).toEqual({
      reservedCents: 500_000,
      remainingCents: 1_000_000,
      excessCents: 0,
      reached: false,
      overdue: false,
      months: 8,
      monthlyEffortCents: 125_000,
    })
  })

  it('rounds the effort up to the cent', () => {
    const status = envelopeStatus(
      envelope({ targetDate: '2027-06-10' }),
      '2026-11-11',
    )

    expect(status.months).toBe(7)
    expect(status.monthlyEffortCents).toBe(142_858)
  })

  it('asks for the whole remaining amount at zero months', () => {
    const status = envelopeStatus(
      envelope({ targetDate: '2027-01-10' }),
      '2026-12-20',
    )

    expect(status.months).toBe(0)
    expect(status.monthlyEffortCents).toBe(1_000_000)
  })

  it('asks for the whole remaining amount on the target date', () => {
    const status = envelopeStatus(
      envelope({ targetDate: '2026-12-20' }),
      '2026-12-20',
    )

    expect(status.overdue).toBe(false)
    expect(status.monthlyEffortCents).toBe(1_000_000)
  })

  it('flags a passed target date without effort', () => {
    const status = envelopeStatus(
      envelope({ targetDate: '2026-12-19' }),
      '2026-12-20',
    )

    expect(status.overdue).toBe(true)
    expect(status.months).toBeNull()
    expect(status.monthlyEffortCents).toBeNull()
  })

  it('plans no effort without target date', () => {
    const status = envelopeStatus(envelope({ targetDate: null }), '2026-12-20')

    expect(status.overdue).toBe(false)
    expect(status.months).toBeNull()
    expect(status.monthlyEffortCents).toBeNull()
  })

  it('reports a reached target and its excess', () => {
    const status = envelopeStatus(
      envelope({ targetCents: 400_000, targetDate: '2026-01-01' }),
      '2026-12-20',
    )

    expect(status).toEqual({
      reservedCents: 500_000,
      remainingCents: 0,
      excessCents: 100_000,
      reached: true,
      overdue: false,
      months: null,
      monthlyEffortCents: null,
    })
  })

  it('reaches the target at exactly 100 %', () => {
    const status = envelopeStatus(
      envelope({ targetCents: 500_000 }),
      '2026-12-20',
    )

    expect(status.reached).toBe(true)
    expect(status.excessCents).toBe(0)
  })
})

describe('envelopeTotals (ENL-06)', () => {
  it('adds targets, reserved amounts, remaining amounts and efforts', () => {
    const today = '2026-11-11'
    const car = envelope()
    const television = envelope({
      id: 'tv',
      targetCents: 50_000,
      targetDate: null,
      parts: [{ accountId: 'ldds', amountCents: 70_000 }],
    })

    expect(
      envelopeTotals(
        [car, television].map((item) => ({
          targetCents: item.targetCents,
          status: envelopeStatus(item, today),
        })),
      ),
    ).toEqual({
      targetCents: 1_550_000,
      reservedCents: 570_000,
      remainingCents: 1_000_000,
      monthlyEffortCents: 125_000,
    })
  })

  it('is zero without envelope', () => {
    expect(envelopeTotals([])).toEqual({
      targetCents: 0,
      reservedCents: 0,
      remainingCents: 0,
      monthlyEffortCents: 0,
    })
  })
})

describe('compareEnvelopes (ENL-06)', () => {
  it('orders by target date, undated last, then by label', () => {
    const items = [
      { id: '1', label: 'Vélo', targetDate: null },
      { id: '2', label: 'Voiture', targetDate: '2027-06-20' },
      { id: '3', label: 'abri', targetDate: null },
      { id: '4', label: 'Écran', targetDate: '2027-01-10' },
      { id: '5', label: 'Canapé', targetDate: '2027-06-20' },
    ]

    expect([...items].sort(compareEnvelopes).map((item) => item.id)).toEqual([
      '4',
      '5',
      '2',
      '3',
      '1',
    ])
  })

  it('ignores case and accents, then falls back to the identifier', () => {
    const first = { id: 'a', label: 'Écran', targetDate: null }
    const second = { id: 'b', label: 'ecran', targetDate: null }

    expect(compareEnvelopes(first, second)).toBe(-1)
    expect(compareEnvelopes(second, first)).toBe(1)
    expect(compareEnvelopes(first, first)).toBe(0)
  })
})

describe('available amounts and exceeding parts (ENL-03)', () => {
  const balances = new Map([
    ['livret-a', 1_200_000],
    ['ldds', 250_000],
  ])

  it('subtracts the parts of the other envelopes', () => {
    expect(
      envelopeAvailableCents('ldds', balances, [
        { accountId: 'ldds', amountCents: 200_000 },
        { accountId: 'livret-a', amountCents: 300_000 },
      ]),
    ).toBe(50_000)
  })

  it('gives a negative amount when the balance is already exceeded', () => {
    expect(
      envelopeAvailableCents('ldds', balances, [
        { accountId: 'ldds', amountCents: 300_000 },
      ]),
    ).toBe(-50_000)
  })

  it('treats an unknown balance as zero', () => {
    expect(envelopeAvailableCents('pea', balances, [])).toBe(0)
  })

  it('lists the parts above the available amount of their account', () => {
    expect(
      exceedingEnvelopeParts(
        [
          { accountId: 'livret-a', amountCents: 300_000 },
          { accountId: 'ldds', amountCents: 60_000 },
        ],
        balances,
        [{ accountId: 'ldds', amountCents: 200_000 }],
      ),
    ).toEqual([{ index: 1, availableCents: 50_000 }])
  })

  it('accepts a part equal to the available amount', () => {
    expect(
      exceedingEnvelopeParts(
        [{ accountId: 'ldds', amountCents: 50_000 }],
        balances,
        [{ accountId: 'ldds', amountCents: 200_000 }],
      ),
    ).toEqual([])
  })
})
