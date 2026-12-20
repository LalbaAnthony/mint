import { describe, expect, it } from 'vitest'
import {
  categories,
  budget,
  operation,
  today,
} from '../tests/engine-fixtures.js'
import {
  budgetMonthAmountCents,
  budgetCategoryIndex,
  budgetDailyShares,
  budgetMonthStatus,
} from './budgets.js'

const groceries = budget({ id: 'groceries-budget' })
const index = budgetCategoryIndex([groceries], categories)

function spending(date: string, amountCents: number, categoryId = 'groceries') {
  return operation({
    id: `${date}-${amountCents}`,
    date,
    amountCents,
    categoryId,
  })
}

describe('budgetCategoryIndex (BUD-01)', () => {
  it('includes the subcategories of a budget category', () => {
    expect(Object.fromEntries(index)).toEqual({
      groceries: 'groceries-budget',
      drive: 'groceries-budget',
    })
  })

  it('lets the most specific category win', () => {
    const drive = budget({ id: 'drive-budget', categoryIds: ['drive'] })

    expect(
      Object.fromEntries(budgetCategoryIndex([groceries, drive], categories)),
    ).toEqual({ groceries: 'groceries-budget', drive: 'drive-budget' })
  })

  it('ignores inactive budgets', () => {
    expect(
      budgetCategoryIndex([budget({ active: false })], categories).size,
    ).toBe(0)
  })
})

describe('budgetMonthStatus (BUD-03 to BUD-05)', () => {
  it('subtracts debits and adds back refunds of the month, all origins included', () => {
    expect(
      budgetMonthStatus(
        groceries,
        '2026-11-01',
        [
          spending('2026-11-03', -12_000),
          spending('2026-11-08', 2_000, 'drive'),
          spending('2026-10-31', -9_999),
          spending('2026-11-05', -500, 'leisure'),
          operation({ date: '2026-11-04', amountCents: -700 }),
        ],
        index,
      ),
    ).toEqual({
      budgetId: 'groceries-budget',
      month: '2026-11-01',
      amountCents: 30_000,
      carriedOverCents: 0,
      consumedCents: 10_000,
      availableCents: 20_000,
    })
  })

  it('starts each month from the monthly amount in reset mode', () => {
    expect(
      budgetMonthStatus(
        groceries,
        '2026-11-01',
        [spending('2026-10-03', -40_000)],
        index,
      ).availableCents,
    ).toBe(30_000)
  })

  it('carries the positive or negative remainder over from the creation month', () => {
    const carried = budget({
      id: 'groceries-budget',
      carryOver: true,
      createdOn: '2026-09-15',
    })
    const operations = [
      spending('2026-08-20', -30_000),
      spending('2026-09-20', -25_000),
      spending('2026-10-10', -40_000),
      spending('2026-11-03', -12_000),
    ]

    expect(budgetMonthStatus(carried, '2026-11-01', operations, index)).toEqual(
      {
        budgetId: 'groceries-budget',
        month: '2026-11-01',
        amountCents: 30_000,
        carriedOverCents: -5_000,
        consumedCents: 12_000,
        availableCents: 13_000,
      },
    )
    expect(
      budgetMonthStatus(carried, '2026-08-01', operations, index)
        .carriedOverCents,
    ).toBe(0)
  })

  it('uses the monthly override when there is one (BUD-07)', () => {
    const overridden = budget({
      monthOverrides: [{ month: '2026-12-01', amountCents: 45_000 }],
    })

    expect(budgetMonthAmountCents(overridden, '2026-12-01')).toBe(45_000)
    expect(budgetMonthAmountCents(overridden, '2027-01-01')).toBe(30_000)
  })
})

describe('budgetDailyShares (PRV-04)', () => {
  function shares(
    overrides: Partial<Parameters<typeof budgetDailyShares>[0]> = {},
  ) {
    return budgetDailyShares({
      today,
      endDate: '2027-01-31',
      budgets: [groceries],
      categoryIndex: index,
      operations: [],
      commitments: [],
      ...overrides,
    })
  }

  function totalBetween(
    list: ReturnType<typeof shares>,
    from: string,
    to: string,
  ): number {
    return list
      .filter((share) => share.date >= from && share.date <= to)
      .reduce((total, share) => total + share.amountCents, 0)
  }

  it('subtracts future occurrences of the current month from what remains', () => {
    const list = shares({
      operations: [spending('2026-11-03', -12_000)],
      commitments: [spending('2026-11-20', -8_000, 'drive')],
    })

    expect(totalBetween(list, '2026-11-11', '2026-11-30')).toBe(10_000)
    expect(list.find((share) => share.date === '2026-11-11')).toEqual({
      budgetId: 'groceries-budget',
      label: 'Courses',
      accountId: 'current',
      date: '2026-11-11',
      amountCents: 500,
    })
  })

  it('never debits more than zero once the budget is exhausted', () => {
    const list = shares({ operations: [spending('2026-11-03', -35_000)] })

    expect(totalBetween(list, '2026-11-01', '2026-11-30')).toBe(0)
  })

  it('subtracts recorded operations and occurrences from future months too', () => {
    const list = shares({
      operations: [spending('2026-12-24', -6_000)],
      commitments: [
        spending('2026-12-05', -5_000),
        spending('2027-01-05', -5_000),
      ],
    })

    expect(totalBetween(list, '2026-12-01', '2026-12-31')).toBe(19_000)
    expect(totalBetween(list, '2027-01-01', '2027-01-31')).toBe(25_000)
  })

  it('does not project the carry-over on future months', () => {
    const list = shares({
      budgets: [
        budget({
          id: 'groceries-budget',
          carryOver: true,
          createdOn: '2026-10-01',
        }),
      ],
      operations: [spending('2026-10-03', -10_000)],
    })

    expect(totalBetween(list, '2026-11-11', '2026-11-30')).toBe(50_000)
    expect(totalBetween(list, '2026-12-01', '2026-12-31')).toBe(30_000)
  })

  it('stops at the end of the horizon and skips inactive budgets', () => {
    const list = shares({ endDate: '2026-12-10' })

    expect(list.at(-1)?.date).toBe('2026-12-10')
    expect(
      list.filter((share) => share.date.startsWith('2026-12')),
    ).toHaveLength(10)
    expect(shares({ budgets: [budget({ active: false })] })).toEqual([])
  })
})
