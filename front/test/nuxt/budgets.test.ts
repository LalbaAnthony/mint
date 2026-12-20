import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BudgetConsumption from '~/components/BudgetConsumption.vue'
import BudgetFormModal from '~/components/BudgetFormModal.vue'
import BudgetMonthAmountModal from '~/components/BudgetMonthAmountModal.vue'
import BudgetsPage from '~/pages/budgets/index.vue'
import { installFakeApi } from '../fake-api'
import {
  budgetLine,
  budgetMonth,
  euros,
  fillInput,
  findInBody,
  ids,
  livret,
  overview,
  referentialHandlers,
  selectByTestId,
  setViewportWidth,
  submit,
} from '../planning-fixtures'
import { setDefaultAccount } from '../session'
import { mountInApp } from '../app'

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }))

mockNuxtImport('$fetch', () => fetchMock)

const initialWidth = window.innerWidth
const mounted: { unmount: () => void }[] = []

beforeEach(() => {
  resetCsrfToken()
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount()
  }
  setViewportWidth(initialWidth)
  fetchMock.mockReset()
  useAmountMaskStore().forget()
  document.body.innerHTML = ''
})

function secondLine() {
  const line = budgetLine(12_500, {
    amountCents: 10_000,
    availableCents: -2_500,
    availablePerDayCents: 0,
  })
  return {
    ...line,
    budget: {
      ...line.budget,
      id: '00000000-0000-4000-8000-0000000000f3',
      label: 'Sorties',
      monthlyAmountCents: 10_000,
    },
  }
}

describe('budget tones (CHG-64, CA-06)', () => {
  it.each([
    [24_000, 'primary'],
    [24_001, 'warning'],
    [30_000, 'warning'],
    [30_001, 'error'],
  ])('colours %i cents consumed out of 300 EUR in %s', (consumed, tone) => {
    expect(budgetTone(consumed, 30_000)).toBe(tone)
  })

  it('caps the progress at 100 % and shows the overrun', async () => {
    installFakeApi(fetchMock, referentialHandlers())
    const wrapper = await mountInApp(BudgetConsumption, {
      props: { status: budgetLine(31_000).status },
    })
    mounted.push(wrapper)

    expect(budgetProgress(31_000, 30_000)).toBe(100)
    expect(
      wrapper.get('[data-testid="budget-progress"]').attributes('data-tone'),
    ).toBe('error')
    expect(wrapper.get('[data-testid="budget-overrun"]').text()).toContain(
      euros(1_000),
    )
  })
})

describe('budgets view (BUD-06, BUD-08)', () => {
  it('shows one table line per budget and the totals of the month (US-11)', async () => {
    installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /budgets': () => budgetMonth([budgetLine(12_000), secondLine()]),
    })

    const wrapper = await mountInApp(BudgetsPage, { route: '/budgets' })
    mounted.push(wrapper)

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="budgets-table"]').exists()).toBe(true)
    })
    expect(wrapper.get('[data-testid="budgets-month"]').text()).toBe(
      'novembre 2026',
    )
    expect(wrapper.text()).toContain('20 jours restants dans le mois')
    expect(wrapper.findAll('tbody tr[data-slot="tr"]')).toHaveLength(2)
    expect(wrapper.get('[data-testid="budgets-totals-row"] th').text()).toBe(
      'Total',
    )
    expect(wrapper.get('[data-testid="budget-consumed"]').text()).toBe(
      `${euros(12_000)} sur ${euros(30_000)}`,
    )
    expect(wrapper.get('[data-testid="budget-available"]').text()).toBe(
      euros(18_000),
    )
    expect(wrapper.get('[data-testid="budget-per-day"]').text()).toBe(
      euros(900),
    )
    expect(wrapper.get('[data-testid="budgets-total-amount"]').text()).toBe(
      euros(40_000),
    )
    expect(wrapper.get('[data-testid="budgets-total-consumed"]').text()).toBe(
      euros(24_500),
    )
    expect(wrapper.get('[data-testid="budgets-total-available"]').text()).toBe(
      euros(15_500),
    )
  })

  it('masks the amounts, the consumption, the availability and the totals in masked mode (DSH-05)', async () => {
    installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /budgets': () => budgetMonth([budgetLine(12_000), secondLine()]),
    })
    useAmountMaskStore().toggle()

    const wrapper = await mountInApp(BudgetsPage, { route: '/budgets' })
    mounted.push(wrapper)

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="budgets-table"]').exists()).toBe(true)
    })
    const consumed = wrapper.get('[data-testid="budget-consumed"]')
    expect(consumed.get('[aria-hidden="true"]').text()).toBe('**** sur ****')
    expect(consumed.get('.sr-only').text()).toBe(
      'montant masqué sur montant masqué',
    )
    expect(
      wrapper.get('[data-testid="budget-progress"]').attributes('aria-label'),
    ).not.toContain(euros(12_000))
    expect(
      wrapper.get('[data-testid="budget-progress"]').attributes('data-tone'),
    ).toBe('primary')
    for (const testId of [
      'budget-row-amount',
      'budget-available',
      'budget-per-day',
      'budgets-total-amount',
      'budgets-total-available',
    ]) {
      expect(
        wrapper.get(`[data-testid="${testId}"]`).attributes('data-masked'),
      ).toBe('true')
    }
    expect(
      wrapper.get('[data-testid="budgets-total-consumed"]').text(),
    ).toContain('****')
    expect(wrapper.text()).not.toContain(euros(24_500))
    expect(wrapper.text()).not.toContain(euros(15_500))
  })

  it('lists the budgets in rows with their totals under 1024 px', async () => {
    setViewportWidth(390)
    installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /budgets': () => budgetMonth([budgetLine(12_000), secondLine()]),
    })

    const wrapper = await mountInApp(BudgetsPage, { route: '/budgets' })
    mounted.push(wrapper)

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="budgets-totals"]').exists()).toBe(true)
    })
    expect(wrapper.find('[data-testid="budgets-table"]').exists()).toBe(false)
    expect(wrapper.find(`[data-testid="budget-${ids.budget}"]`).exists()).toBe(
      true,
    )
    expect(
      wrapper
        .get(
          '[data-testid="budgets-totals"] [data-testid="budgets-total-available"]',
        )
        .text(),
    ).toBe(euros(15_500))
  })

  it('flags an amount specific to the month (BUD-07)', async () => {
    installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /budgets': () =>
        budgetMonth([
          budgetLine(0, {
            amountCents: 45_000,
            overridden: true,
            availableCents: 45_000,
          }),
        ]),
    })

    const wrapper = await mountInApp(BudgetsPage, {
      route: '/budgets',
    })
    mounted.push(wrapper)

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="budget-overridden"]').exists()).toBe(
        true,
      )
    })
    expect(wrapper.get('[data-testid="budget-overridden"]').text()).toBe(
      `Exception Montant mensuel : ${euros(30_000)}`,
    )
    expect(wrapper.get('[data-testid="budget-row-amount"]').text()).toBe(
      euros(45_000),
    )
  })

  it('navigates to the next month', async () => {
    const api = installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /budgets': () => budgetMonth([budgetLine(0)]),
      'GET /budgets?month=2026-12-01': () =>
        budgetMonth([budgetLine(0)], '2026-12-01'),
    })
    const wrapper = await mountInApp(BudgetsPage, { route: '/budgets' })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="budget-per-day"]').exists()).toBe(true)
    })

    await wrapper.get('[data-testid="budgets-next"]').trigger('click')

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="budget-per-day"]').exists()).toBe(
        false,
      )
    })
    expect(wrapper.get('[data-testid="budgets-month"]').text()).toBe(
      'décembre 2026',
    )
    expect(api.requests.map((request) => request.path)).toContain(
      '/budgets?month=2026-12-01',
    )
  })
})

describe('amount of one month (BUD-07)', () => {
  const monthPath = `/budgets/${ids.budget}/months/2026-12-01`

  it('saves an amount of zero for the month', async () => {
    const api = installFakeApi(fetchMock, {
      ...referentialHandlers(),
      [`POST ${monthPath}`]: () => ({
        budgetId: ids.budget,
        month: '2026-12-01',
        amountCents: 0,
      }),
    })
    const wrapper = await mountInApp(BudgetMonthAmountModal, {
      props: { open: true, line: budgetLine(0), month: '2026-12-01' },
    })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(findInBody('[data-testid="budget-month-form"]')).not.toBeNull()
    })
    expect(document.body.textContent).toContain('Montant pour décembre 2026')
    expect(findInBody('[data-testid="budget-month-restore"]')).toBeNull()

    await fillInput('[data-testid="budget-month-amount"]', '0')
    submit('[data-testid="budget-month-form"]')

    await vi.waitFor(() => {
      expect(
        wrapper.getComponent(BudgetMonthAmountModal).emitted('saved'),
      ).toEqual([['Courses']])
    })
    expect(api.requests.find((request) => request.path === monthPath)).toEqual(
      expect.objectContaining({ method: 'POST', body: { amountCents: 0 } }),
    )
  })

  it('goes back to the monthly amount', async () => {
    const api = installFakeApi(fetchMock, {
      ...referentialHandlers(),
      [`DELETE ${monthPath}`]: () => null,
    })
    const wrapper = await mountInApp(BudgetMonthAmountModal, {
      props: {
        open: true,
        line: budgetLine(0, { amountCents: 0, overridden: true }),
        month: '2026-12-01',
      },
    })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(findInBody('[data-testid="budget-month-restore"]')).not.toBeNull()
    })

    findInBody('[data-testid="budget-month-restore"]')?.click()

    await vi.waitFor(() => {
      expect(
        wrapper.getComponent(BudgetMonthAmountModal).emitted('saved'),
      ).toEqual([['Courses']])
    })
    expect(api.requests.map((request) => request.method)).toContain('DELETE')
  })
})

describe('budget form default account (BUD-01, ADR 0033)', () => {
  async function openCreation(handlers = referentialHandlers()) {
    installFakeApi(fetchMock, handlers)
    await useReferentialsStore().load()
    const wrapper = await mountInApp(BudgetFormModal, {
      props: { open: true, budget: null, takenCategoryIds: [] },
    })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(findInBody('[data-testid="budget-form"]')).not.toBeNull()
    })
    return selectByTestId(wrapper, 'budget-source')?.value()
  }

  it('prefills the payment source with the default account', async () => {
    setDefaultAccount(ids.livret)

    expect(await openCreation()).toBe(`account:${ids.livret}`)
  })

  it('leaves the payment source empty without default account among several accounts', async () => {
    expect(await openCreation()).toBeUndefined()
  })

  it('preselects the only active account without default account', async () => {
    expect(
      await openCreation({
        ...referentialHandlers(),
        'GET /accounts/overview': () => overview([livret]),
      }),
    ).toBe(`account:${ids.livret}`)
  })
})
