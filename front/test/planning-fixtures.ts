import type { VueWrapper } from '@vue/test-utils'
import { accountUsages } from '@mint/shared/schemas/accounts'
import type { Account, AccountOverview } from '@mint/shared/types/accounts'
import type { Category } from '@mint/shared/types/categories'
import type {
  EnvelopeLine,
  EnvelopeListResponse,
} from '@mint/shared/types/envelopes'
import type {
  BudgetMonthLine,
  BudgetMonthResponse,
} from '@mint/shared/types/budgets'
import type { Operation } from '@mint/shared/types/operations'
import type { PaymentMethod } from '@mint/shared/types/payment-methods'
import type { Schedule } from '@mint/shared/types/schedules'
import type { Tag } from '@mint/shared/types/tags'
import type { FakeHandler, SelectHandle } from '~~/types/tests'

export const ids = {
  current: '00000000-0000-4000-8000-0000000000a1',
  livret: '00000000-0000-4000-8000-0000000000a2',
  card: '00000000-0000-4000-8000-0000000000b1',
  groceries: '00000000-0000-4000-8000-0000000000c1',
  salary: '00000000-0000-4000-8000-0000000000c2',
  leisure: '00000000-0000-4000-8000-0000000000c3',
  food: '00000000-0000-4000-8000-0000000000c4',
  operation: '00000000-0000-4000-8000-0000000000d1',
  transferGroup: '00000000-0000-4000-8000-0000000000e1',
  schedule: '00000000-0000-4000-8000-0000000000f1',
  budget: '00000000-0000-4000-8000-0000000000f2',
  envelope: '00000000-0000-4000-8000-0000000000f4',
  holidays: '00000000-0000-4000-8000-0000000000a7',
}

export function euros(
  cents: number,
  signDisplay: 'auto' | 'exceptZero' = 'auto',
) {
  return new Intl.NumberFormat('fr', {
    style: 'currency',
    currency: 'EUR',
    signDisplay,
  }).format(cents / 100)
}

export function percents(
  value: number,
  signDisplay: 'auto' | 'exceptZero' = 'auto',
  locale = 'fr',
) {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
    signDisplay,
  }).format(value / 100)
}

export function account(overrides: Partial<Account> = {}): Account {
  return {
    id: ids.current,
    name: 'Compte courant',
    nature: 'current_account',
    regulatedProduct: null,
    usage: 'current',
    institution: null,
    initialBalanceCents: 200_000,
    initialBalanceDate: '2026-11-01',
    lowBalanceThresholdCents: null,
    depositCapCents: null,
    capitalizedInterestCents: null,
    interestMethod: null,
    capitalization: null,
    anniversaryDate: null,
    icon: null,
    onlineAccessUrl: null,
    sortOrder: 0,
    archivedAt: null,
    currentBalanceCents: 200_000,
    reconciliationGapCents: null,
    investment: null,
    interest: null,
    depositCapExcessCents: null,
    ...overrides,
  }
}

export const livret = account({
  id: ids.livret,
  name: 'Livret A',
  nature: 'regulated_savings',
  regulatedProduct: 'livret_a',
  usage: 'savings',
})

export const card: PaymentMethod = {
  id: ids.card,
  label: 'Carte CA',
  kind: 'card',
  accountId: ids.current,
  archivedAt: null,
}

export function category(overrides: Partial<Category> = {}): Category {
  return {
    id: ids.groceries,
    parentId: null,
    kind: 'expense',
    expenseGroup: 'needs',
    name: 'Courses',
    isSystem: false,
    sortOrder: 0,
    archivedAt: null,
    ...overrides,
  }
}

export const holidaysTag: Tag = {
  id: ids.holidays,
  name: 'Vacances',
  operationCount: 1,
  scheduleCount: 0,
  ruleCount: 0,
}

export const categories: Category[] = [
  category(),
  category({ id: ids.food, name: 'Alimentation', sortOrder: 1 }),
  category({
    id: ids.leisure,
    name: 'Loisirs',
    expenseGroup: 'wants',
    sortOrder: 2,
  }),
  category({
    id: ids.salary,
    kind: 'income',
    expenseGroup: null,
    name: 'Salaire',
  }),
]

export function overview(accounts: Account[]): AccountOverview {
  return {
    totalCents: accounts.reduce(
      (total, item) => total + item.currentBalanceCents,
      0,
    ),
    groups: accountUsages
      .map((usage) => ({
        usage,
        subtotalCents: 0,
        accounts: accounts.filter((item) => item.usage === usage),
      }))
      .filter((group) => group.accounts.length > 0),
    archived: [],
  }
}

export function referentialHandlers(): Record<string, FakeHandler> {
  return {
    'GET /accounts/overview': () => overview([account(), livret]),
    'GET /payment-methods': () => [card],
    'GET /categories': () => categories,
    'GET /tags': () => [holidaysTag],
  }
}

export function operation(overrides: Partial<Operation> = {}): Operation {
  return {
    id: ids.operation,
    accountId: ids.current,
    paymentMethodId: null,
    date: '2026-11-05',
    amountCents: -4_500,
    label: 'Courses',
    note: null,
    categoryId: ids.groceries,
    tagIds: [],
    status: 'categorized',
    origin: 'manual',
    transferGroupId: null,
    counterpartAccountId: null,
    scheduleId: null,
    occurrenceDate: null,
    bankLabel: null,
    reconciled: false,
    unconfirmed: false,
    ...overrides,
  }
}

export function schedule(overrides: Partial<Schedule> = {}): Schedule {
  return {
    id: ids.schedule,
    kind: 'expense',
    label: 'Musique',
    amountCents: 4_416,
    triggerMode: 'auto',
    reminderDaysBefore: 2,
    note: null,
    active: true,
    isSubscription: true,
    accountId: null,
    paymentMethodId: ids.card,
    categoryId: ids.leisure,
    sourceAccountId: null,
    targetAccountId: null,
    frequency: 'yearly',
    interval: 1,
    startDate: '2027-01-25',
    anchorLastDay: false,
    endDate: null,
    maxOccurrences: null,
    businessDayRule: 'exact',
    amountTolerancePct: 10,
    bankLabelPatterns: [],
    tagIds: [],
    createdAt: '2026-11-11T10:00:00.000Z',
    monthlyEquivalentCents: 368,
    nextOccurrence: {
      originalDate: '2027-01-25',
      effectiveDate: '2027-01-25',
      amountCents: 4_416,
      status: 'pending',
      overridden: false,
      editable: true,
    },
    ended: false,
    capExcess: null,
    ...overrides,
  }
}

export function budgetLine(
  consumedCents: number,
  overrides: Partial<BudgetMonthLine['status']> = {},
): BudgetMonthLine {
  return {
    budget: {
      id: ids.budget,
      label: 'Courses',
      monthlyAmountCents: 30_000,
      accountId: ids.current,
      paymentMethodId: null,
      carryOver: false,
      active: true,
      categoryIds: [ids.groceries],
      createdAt: '2026-10-01T10:00:00.000Z',
    },
    status: {
      amountCents: 30_000,
      overridden: false,
      carriedOverCents: 0,
      consumedCents,
      availableCents: 30_000 - consumedCents,
      availablePerDayCents: Math.floor((30_000 - consumedCents) / 20),
      ...overrides,
    },
  }
}

export function budgetMonth(
  lines: BudgetMonthLine[],
  month = '2026-11-01',
): BudgetMonthResponse {
  const isCurrent = month === '2026-11-01'
  return {
    month,
    currentMonth: '2026-11-01',
    remainingDays: isCurrent ? 20 : null,
    lines: lines.map((line) =>
      isCurrent
        ? line
        : { ...line, status: { ...line.status, availablePerDayCents: null } },
    ),
    totals: lines.reduce(
      (totals, { status }) => ({
        amountCents: totals.amountCents + status.amountCents,
        carriedOverCents: totals.carriedOverCents + status.carriedOverCents,
        consumedCents: totals.consumedCents + status.consumedCents,
        availableCents: totals.availableCents + status.availableCents,
      }),
      {
        amountCents: 0,
        carriedOverCents: 0,
        consumedCents: 0,
        availableCents: 0,
      },
    ),
    inactive: [],
  }
}

export function envelopeLine(
  reservedCents: number,
  overrides: Partial<EnvelopeLine['envelope']> = {},
  status: Partial<EnvelopeLine['status']> = {},
): EnvelopeLine {
  const targetCents = overrides.targetCents ?? 1_500_000
  const remainingCents = Math.max(0, targetCents - reservedCents)
  return {
    envelope: {
      id: ids.envelope,
      label: 'Voiture',
      targetCents,
      targetDate: '2027-06-20',
      note: null,
      parts:
        reservedCents === 0
          ? []
          : [{ accountId: ids.livret, amountCents: reservedCents }],
      archivedAt: null,
      createdAt: '2026-11-01T10:00:00.000Z',
      ...overrides,
    },
    status: {
      reservedCents,
      remainingCents,
      excessCents: Math.max(0, reservedCents - targetCents),
      reached: reservedCents >= targetCents,
      overdue: false,
      months: reservedCents >= targetCents ? null : 8,
      monthlyEffortCents:
        reservedCents >= targetCents ? null : Math.ceil(remainingCents / 8),
      ...status,
    },
  }
}

export function envelopeList(
  lines: EnvelopeLine[],
  overrides: Partial<EnvelopeListResponse> = {},
): EnvelopeListResponse {
  return {
    today: '2026-11-11',
    lines,
    totals: lines.reduce(
      (totals, { envelope, status }) => ({
        targetCents: totals.targetCents + envelope.targetCents,
        reservedCents: totals.reservedCents + status.reservedCents,
        remainingCents: totals.remainingCents + status.remainingCents,
        monthlyEffortCents:
          totals.monthlyEffortCents + (status.monthlyEffortCents ?? 0),
      }),
      {
        targetCents: 0,
        reservedCents: 0,
        remainingCents: 0,
        monthlyEffortCents: 0,
      },
    ),
    archived: [],
    accounts: [
      {
        accountId: ids.livret,
        usage: 'savings',
        currentBalanceCents: 1_200_000,
        reservedCents: lines.reduce(
          (total, { envelope }) =>
            total +
            envelope.parts
              .filter((part) => part.accountId === ids.livret)
              .reduce((sum, part) => sum + part.amountCents, 0),
          0,
        ),
      },
    ],
    ...overrides,
  }
}

export function findInBody(selector: string): HTMLElement | null {
  return document.body.querySelector<HTMLElement>(selector)
}

export function focusedTestId(): string | null {
  const active = document.activeElement
  if (active === null || active === document.body) {
    return null
  }
  return active.closest('[data-testid]')?.getAttribute('data-testid') ?? null
}

export async function fillInput(
  selector: string,
  value: string,
): Promise<void> {
  const input = findInBody(`${selector} input`) ?? findInBody(selector)
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`No input for ${selector}`)
  }
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

export function selectByTestId(
  wrapper: VueWrapper,
  testId: string,
): SelectHandle | undefined {
  const select = wrapper
    .findAllComponents({ name: 'USelect' })
    .find(
      (candidate) => Reflect.get(candidate.vm.$attrs, 'data-testid') === testId,
    )
  if (select === undefined) {
    return undefined
  }
  function prop(name: string): unknown {
    const value: unknown = Reflect.get(select?.props() ?? {}, name)
    return value
  }
  return {
    value: () => prop('modelValue'),
    items: () => prop('items'),
    choose: (value) => {
      select.vm.$emit('update:modelValue', value)
    },
  }
}

export function submit(selector: string): void {
  findInBody(selector)?.dispatchEvent(
    new Event('submit', { bubbles: true, cancelable: true }),
  )
}

function setHappyDomViewport(viewport: { width: number; height?: number }) {
  const happyDOM: unknown = Reflect.get(window, 'happyDOM')
  if (
    typeof happyDOM !== 'object' ||
    happyDOM === null ||
    !('setViewport' in happyDOM) ||
    typeof happyDOM.setViewport !== 'function'
  ) {
    throw new Error('The front tests require the happy-dom environment')
  }
  happyDOM.setViewport(viewport)
}

export function setViewportWidth(width: number): void {
  setHappyDomViewport({ width })
}

export function setViewportSize(width: number, height: number): void {
  setHappyDomViewport({ width, height })
}

export function typeInto(root: Element, selector: string, value: string): void {
  const host = root.querySelector(selector)
  const input =
    host instanceof HTMLInputElement ? host : host?.querySelector('input')
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`No input for ${selector}`)
  }
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
