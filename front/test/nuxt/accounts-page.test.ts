import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Account, AccountOverview } from '@mint/shared/types/accounts'
import type { PaymentMethod } from '@mint/shared/types/payment-methods'
import AccountGroupCard from '~/components/AccountGroupCard.vue'
import AccountsPage from '~/pages/accounts/index.vue'
import { installFakeApi } from '../fake-api'
import { signIn, testProfile } from '../session'
import { mountInApp } from '../app'

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }))

mockNuxtImport('$fetch', () => fetchMock)

function euros(cents: number): string {
  return new Intl.NumberFormat('fr', {
    style: 'currency',
    currency: 'EUR',
  }).format(cents / 100)
}

function account(overrides: Partial<Account>): Account {
  return {
    id: '00000000-0000-4000-8000-0000000000a1',
    name: 'Compte courant',
    nature: 'current_account',
    regulatedProduct: null,
    usage: 'current',
    institution: 'Crédit Agricole',
    initialBalanceCents: 200_000,
    initialBalanceDate: '2026-11-11',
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

const current = account({})
const lep = account({
  id: '00000000-0000-4000-8000-0000000000a2',
  name: 'LEP',
  nature: 'regulated_savings',
  regulatedProduct: 'lep',
  usage: 'emergency',
  institution: null,
  currentBalanceCents: 500_000,
})
const livretA = account({
  id: '00000000-0000-4000-8000-0000000000a3',
  name: 'Livret A',
  nature: 'regulated_savings',
  regulatedProduct: 'livret_a',
  usage: 'savings',
  currentBalanceCents: 1_200_000,
})

const usOverview: AccountOverview = {
  totalCents: 1_900_000,
  groups: [
    { usage: 'current', subtotalCents: 200_000, accounts: [current] },
    { usage: 'emergency', subtotalCents: 500_000, accounts: [lep] },
    { usage: 'savings', subtotalCents: 1_200_000, accounts: [livretA] },
  ],
  archived: [],
}

const card: PaymentMethod = {
  id: '00000000-0000-4000-8000-0000000000b1',
  label: 'Carte CA',
  kind: 'card',
  accountId: current.id,
  archivedAt: null,
}

const expiredCard: PaymentMethod = {
  ...card,
  id: '00000000-0000-4000-8000-0000000000b2',
  label: 'Ancienne carte',
  archivedAt: '2026-11-01T10:00:00.000Z',
}

function findInBody(selector: string): HTMLElement | null {
  return document.body.querySelector<HTMLElement>(selector)
}

async function fillInput(selector: string, value: string): Promise<void> {
  const input = findInBody(`${selector} input`) ?? findInBody(selector)
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`No input for ${selector}`)
  }
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

const mounted: { unmount: () => void }[] = []

async function mountAccountsPage() {
  const wrapper = await mountInApp(AccountsPage, { route: '/accounts' })
  mounted.push(wrapper)
  return wrapper
}

beforeEach(() => {
  resetCsrfToken()
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount()
  }
  fetchMock.mockReset()
  useAmountMaskStore().forget()
  document.body.innerHTML = ''
})

describe('US-04 where my money is (CPT-08)', () => {
  it('shows three groups with subtotals of 2 000, 5 000 and 12 000 EUR and a total of 19 000 EUR', async () => {
    installFakeApi(fetchMock, {
      'GET /accounts/overview': () => usOverview,
      'GET /payment-methods': () => [card],
    })

    const wrapper = await mountAccountsPage()

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="accounts-total"]').exists()).toBe(true)
    })
    expect(wrapper.get('[data-testid="accounts-total"]').text()).toContain(
      euros(1_900_000),
    )
    const groups = wrapper.findAll('[data-testid^="usage-group-"]')
    expect(
      groups.map((group) => [
        group.attributes('data-testid'),
        group.get('[data-testid="usage-subtotal"]').text(),
      ]),
    ).toEqual([
      ['usage-group-current', euros(200_000)],
      ['usage-group-emergency', euros(500_000)],
      ['usage-group-savings', euros(1_200_000)],
    ])
    expect(groups[0]?.text()).toContain('Courant')
    expect(groups[1]?.text()).toContain('Épargne de précaution')
    expect(groups[1]?.text()).toContain('Livret réglementé (LEP)')
    expect(groups[0]?.text()).toContain(
      'Compte courant · Crédit Agricole · 1 moyen de paiement',
    )
    expect(groups[0]?.find('.bg-data-current').exists()).toBe(true)
  })

  it('masks the total, the subtotals and the balances in masked mode (DSH-05)', async () => {
    installFakeApi(fetchMock, {
      'GET /accounts/overview': () => usOverview,
      'GET /payment-methods': () => [card],
    })
    useAmountMaskStore().toggle()

    const wrapper = await mountAccountsPage()

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="accounts-total"]').exists()).toBe(true)
    })
    const total = wrapper.get('[data-testid="accounts-total"]')
    expect(total.text()).toContain('****')
    expect(total.text()).not.toContain(euros(1_900_000))
    const amounts = wrapper.findAll(
      '[data-testid="usage-subtotal"], [data-testid="account-balance"]',
    )
    expect(amounts).toHaveLength(6)
    expect(amounts.map((amount) => amount.attributes('data-masked'))).toEqual(
      Array.from({ length: 6 }, () => 'true'),
    )
    expect(wrapper.text()).not.toContain(euros(500_000))
    expect(wrapper.text()).toContain('Livret A')
  })

  it('flags a balance below its alert threshold (CHG-20)', async () => {
    installFakeApi(fetchMock, {
      'GET /accounts/overview': () => ({
        totalCents: 15_000,
        groups: [
          {
            usage: 'current',
            subtotalCents: 15_000,
            accounts: [
              account({
                currentBalanceCents: 15_000,
                lowBalanceThresholdCents: 20_000,
              }),
            ],
          },
        ],
        archived: [],
      }),
      'GET /payment-methods': () => [],
    })

    const wrapper = await mountAccountsPage()

    await vi.waitFor(() => {
      expect(
        wrapper.get('[data-testid="account-balance"]').attributes('data-state'),
      ).toBe('belowThreshold')
    })
  })

  it('shows the empty state without any account (CHG-66)', async () => {
    installFakeApi(fetchMock, {
      'GET /accounts/overview': () => ({
        totalCents: 0,
        groups: [],
        archived: [],
      }),
      'GET /payment-methods': () => [],
    })

    const wrapper = await mountAccountsPage()

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Aucun compte')
    })
    expect(wrapper.find('[data-testid="accounts-total"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="accounts-reorder"]').exists()).toBe(
      false,
    )
  })

  it('lists archived accounts in a collapsed section, outside the groups (CPT-07)', async () => {
    const archived = account({
      id: '00000000-0000-4000-8000-0000000000a9',
      name: 'Compte Revolut',
      archivedAt: '2026-11-01T10:00:00.000Z',
      currentBalanceCents: 0,
    })
    installFakeApi(fetchMock, {
      'GET /accounts/overview': () => ({ ...usOverview, archived: [archived] }),
      'GET /payment-methods': () => [],
    })

    const wrapper = await mountAccountsPage()

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="archived-accounts"]').exists()).toBe(
        true,
      )
    })
    const section = wrapper.get('[data-testid="archived-accounts"]')
    expect(section.text()).toContain('Comptes archivés (1)')
    expect(section.text()).not.toContain('Compte Revolut')

    await section
      .get('[data-testid="archived-accounts-toggle"]')
      .trigger('click')

    await vi.waitFor(() => {
      expect(section.text()).toContain('Compte Revolut')
    })
    expect(section.text()).toContain('Archivé')
  })
})

describe('payment methods under their account (PAY-01, PAY-05)', () => {
  it('unfolds the payment methods of an account, archived ones with a badge', async () => {
    installFakeApi(fetchMock, {
      'GET /accounts/overview': () => usOverview,
      'GET /payment-methods': () => [card, expiredCard],
    })
    const wrapper = await mountAccountsPage()
    await vi.waitFor(() => {
      expect(
        wrapper.find(`[data-testid="account-${current.id}"]`).exists(),
      ).toBe(true)
    })
    const row = wrapper.get(`[data-testid="account-${current.id}"]`)
    expect(
      row.find(`[data-testid="payment-methods-${current.id}"]`).exists(),
    ).toBe(false)

    await row.get('[data-testid="account-toggle"]').trigger('click')

    const list = row.get(`[data-testid="payment-methods-${current.id}"]`)
    expect(list.text()).toContain('Carte CA')
    expect(list.text()).toContain('Carte bancaire')
    expect(
      list.get(`[data-testid="payment-method-${expiredCard.id}"]`).text(),
    ).toContain('Archivé')
  })

  it('creates a payment method on the unfolded account', async () => {
    const api = installFakeApi(fetchMock, {
      'GET /accounts/overview': () => usOverview,
      'GET /payment-methods': () => [],
      'POST /payment-methods': () => ({ ...card, label: 'Virement CA' }),
    })
    const wrapper = await mountAccountsPage()
    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="account-toggle"]').exists()).toBe(true)
    })
    await wrapper.get('[data-testid="account-toggle"]').trigger('click')

    await wrapper.get('[data-testid="add-payment-method"]').trigger('click')
    await vi.waitFor(() => {
      expect(findInBody('[data-testid="payment-method-form"]')).not.toBeNull()
    })
    await fillInput('[data-testid="payment-method-label"]', 'Virement CA')
    findInBody('[data-testid="payment-method-form"]')?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    )

    await vi.waitFor(() => {
      expect(
        api.requests.find((request) => request.method === 'POST')?.body,
      ).toEqual({ label: 'Virement CA', kind: 'card', accountId: current.id })
    })
  })
})

describe('account form (CPT-01)', () => {
  it('creates an account with amounts typed in euros and sent in cents', async () => {
    const api = installFakeApi(fetchMock, {
      'GET /accounts/overview': () => ({
        totalCents: 0,
        groups: [],
        archived: [],
      }),
      'GET /payment-methods': () => [],
      'POST /accounts': () => current,
      'GET /auth/session': () => ({
        ...testProfile,
        defaultAccountId: current.id,
      }),
    })
    const wrapper = await mountAccountsPage()
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Aucun compte')
    })

    await wrapper.get('[data-testid="accounts-add"]').trigger('click')
    await vi.waitFor(() => {
      expect(findInBody('[data-testid="account-form"]')).not.toBeNull()
    })
    await fillInput('[data-testid="account-name-input"]', 'Compte courant')
    await fillInput('[data-testid="account-initial-balance"]', '2 000,50')
    await fillInput('[data-testid="account-threshold"]', '200')
    findInBody('[data-testid="account-form"]')?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    )

    await vi.waitFor(() => {
      expect(
        api.requests.find((request) => request.method === 'POST')?.body,
      ).toEqual({
        name: 'Compte courant',
        nature: 'current_account',
        regulatedProduct: null,
        usage: 'current',
        institution: null,
        initialBalanceCents: 200_050,
        initialBalanceDate: parisDate(new Date()),
        lowBalanceThresholdCents: 20_000,
        icon: null,
        onlineAccessUrl: null,
      })
    })
    await vi.waitFor(() => {
      expect(useSessionStore().user?.defaultAccountId).toBe(current.id)
    })
  })

  it('reloads the default account of the profile after archiving an account (ADR 0033)', async () => {
    signIn('user', { defaultAccountId: current.id })
    const api = installFakeApi(fetchMock, {
      'GET /accounts/overview': () => usOverview,
      'GET /payment-methods': () => [],
      [`POST /accounts/${current.id}/archive`]: () => ({
        ...current,
        archivedAt: '2026-11-11T10:00:00.000Z',
      }),
      'GET /auth/session': () => testProfile,
    })
    const wrapper = await mountAccountsPage()
    await vi.waitFor(() => {
      expect(wrapper.findComponent(AccountGroupCard).exists()).toBe(true)
    })

    wrapper
      .getComponent(AccountGroupCard)
      .vm.$emit('accountAction', { kind: 'archive', account: current })

    await vi.waitFor(() => {
      expect(useSessionStore().user?.defaultAccountId).toBeNull()
    })
    expect(api.requests.map((request) => request.path)).toContain(
      `/accounts/${current.id}/archive`,
    )
  })

  it('refuses an amount that is not a number', async () => {
    const api = installFakeApi(fetchMock, {
      'GET /accounts/overview': () => ({
        totalCents: 0,
        groups: [],
        archived: [],
      }),
      'GET /payment-methods': () => [],
    })
    const wrapper = await mountAccountsPage()
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Aucun compte')
    })
    await wrapper.get('[data-testid="accounts-add"]').trigger('click')
    await vi.waitFor(() => {
      expect(findInBody('[data-testid="account-form"]')).not.toBeNull()
    })

    await fillInput('[data-testid="account-name-input"]', 'Compte')
    await fillInput('[data-testid="account-initial-balance"]', 'deux mille')
    findInBody('[data-testid="account-form"]')?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    )

    await vi.waitFor(() => {
      expect(findInBody('[data-testid="account-form"]')?.textContent).toContain(
        'Montant invalide',
      )
    })
    expect(api.requests.some((request) => request.method === 'POST')).toBe(
      false,
    )
  })
})

describe('reorder mode (CPT-01)', () => {
  it('moves an account down inside its usage and saves the order', async () => {
    const second = account({
      id: '00000000-0000-4000-8000-0000000000a4',
      name: 'Compte Revolut',
      sortOrder: 1,
    })
    const api = installFakeApi(fetchMock, {
      'GET /accounts/overview': () => ({
        totalCents: 400_000,
        groups: [
          {
            usage: 'current',
            subtotalCents: 400_000,
            accounts: [current, second],
          },
        ],
        archived: [],
      }),
      'GET /payment-methods': () => [],
      'POST /accounts/reorder': () => undefined,
    })
    const wrapper = await mountAccountsPage()
    await vi.waitFor(() => {
      expect(
        wrapper.find(`[data-testid="account-${current.id}"]`).exists(),
      ).toBe(true)
    })
    expect(
      wrapper.get('[data-testid="accounts-reorder"]').attributes('disabled'),
    ).toBeUndefined()
    expect(wrapper.find('[data-testid="move-down"]').exists()).toBe(false)

    await wrapper.get('[data-testid="accounts-reorder"]').trigger('click')
    const firstRow = wrapper.get(`[data-testid="account-${current.id}"]`)
    expect(firstRow.find('[data-drag-handle="account"]').exists()).toBe(true)
    expect(
      firstRow.get('[data-testid="move-up"]').attributes('disabled'),
    ).toBeDefined()
    await firstRow.get('[data-testid="move-down"]').trigger('click')

    await vi.waitFor(() => {
      expect(
        api.requests.find((request) => request.path === '/accounts/reorder')
          ?.body,
      ).toEqual({ usage: 'current', accountIds: [second.id, current.id] })
    })
  })
})

describe('account row on a phone (CHG-108, ADR 0045)', () => {
  function phoneOrder(element: Element): number | null {
    const match = [...element.classList]
      .map((name) => /^max-sm:order-(\d+)$/.exec(name))
      .find((result) => result !== null)
    return match?.[1] === undefined ? null : Number(match[1])
  }

  it('puts the name and the balance on the first line, then the details, the gap and the extras under 640 px', async () => {
    const savings = account({
      id: '00000000-0000-4000-8000-0000000000a5',
      name: 'Livret A',
      nature: 'regulated_savings',
      regulatedProduct: 'livret_a',
      usage: 'savings',
      currentBalanceCents: 2_305_000,
      reconciliationGapCents: -1_000,
      depositCapExcessCents: 5_000,
      interest: {
        annualRatePct: 1.7,
        periodStart: '2026-01-01',
        acquiredCents: 12_345,
        nextCapitalizationDate: '2026-12-31',
        projectedCents: 15_000,
      },
    })
    installFakeApi(fetchMock, {
      'GET /accounts/overview': () => ({
        totalCents: 2_305_000,
        groups: [
          { usage: 'savings', subtotalCents: 2_305_000, accounts: [savings] },
        ],
        archived: [],
      }),
      'GET /payment-methods': () => [],
    })
    const wrapper = await mountAccountsPage()
    await vi.waitFor(() => {
      expect(
        wrapper.find(`[data-testid="account-${savings.id}"]`).exists(),
      ).toBe(true)
    })

    const summary = wrapper.get(
      `[data-testid="account-${savings.id}"] [data-testid="account-summary"]`,
    )
    expect(summary.classes()).toEqual(
      expect.arrayContaining(['flex-wrap', 'sm:contents']),
    )
    const phoneLayout = [...summary.element.querySelectorAll('*')]
      .filter((element) => phoneOrder(element) !== null)
      .sort(
        (first, second) => (phoneOrder(first) ?? 0) - (phoneOrder(second) ?? 0),
      )
      .map(
        (element) =>
          element.getAttribute('data-testid') ??
          (element.classList.contains('basis-full') ? 'line-break' : ''),
      )
    expect(phoneLayout).toEqual([
      'account-name',
      'account-balance',
      'line-break',
      'account-details',
      'account-gap',
      'account-balance-extras',
    ])
    expect(
      summary
        .get('[data-testid="account-balance-extras"]')
        .find('[data-testid="account-interest"]')
        .exists(),
    ).toBe(true)
  })
})

describe('operations of an account (OPE-05, ADR 0040, ADR 0045)', () => {
  const archived = account({
    id: '00000000-0000-4000-8000-0000000000a9',
    name: 'Compte Revolut',
    archivedAt: '2026-11-01T10:00:00.000Z',
    currentBalanceCents: 0,
  })

  afterEach(() => {
    useConnectivityStore().backOnline()
  })

  async function mountAccounts() {
    installFakeApi(fetchMock, {
      'GET /accounts/overview': () => ({ ...usOverview, archived: [archived] }),
      'GET /payment-methods': () => [],
    })
    const wrapper = await mountAccountsPage()
    await vi.waitFor(() => {
      expect(
        wrapper.find(`[data-testid="account-${current.id}"]`).exists(),
      ).toBe(true)
    })
    return wrapper
  }

  it('links each active account row to its operations by the first menu entry only', async () => {
    const wrapper = await mountAccounts()
    const row = wrapper.get(`[data-testid="account-${current.id}"]`)

    expect(row.find('[data-testid="account-operations"]').exists()).toBe(false)
    expect(
      row.find(`a[href="/operations?account=${current.id}"]`).exists(),
    ).toBe(false)
    const items: unknown = row
      .getComponent({ name: 'UDropdownMenu' })
      .props('items')
    expect(items).toMatchObject([
      [
        {
          label: 'Voir les opérations',
          icon: icons.operations,
          to: { path: '/operations', query: { account: current.id } },
          disabled: false,
        },
        { label: 'Modifier' },
        { label: 'Ajouter un moyen de paiement' },
        { label: 'Relevés et écarts' },
        { label: 'Archiver' },
      ],
      [{ label: 'Supprimer' }],
    ])
  })

  it('links each archived account row to its operations by the first menu entry only', async () => {
    const wrapper = await mountAccounts()
    const section = wrapper.get('[data-testid="archived-accounts"]')

    await section
      .get('[data-testid="archived-accounts-toggle"]')
      .trigger('click')

    await vi.waitFor(() => {
      expect(section.text()).toContain('Compte Revolut')
    })
    const row = section.get(`[data-testid="archived-account-${archived.id}"]`)
    expect(row.find('[data-testid="account-operations"]').exists()).toBe(false)
    const items: unknown = row
      .getComponent({ name: 'UDropdownMenu' })
      .props('items')
    expect(items).toMatchObject([
      [
        {
          label: 'Voir les opérations',
          to: { path: '/operations', query: { account: archived.id } },
          disabled: false,
        },
        { label: 'Restaurer' },
      ],
      [{ label: 'Supprimer' }],
    ])
  })

  it('disables the menu entry offline', async () => {
    const wrapper = await mountAccounts()

    useConnectivityStore().wentOffline()
    await nextTick()

    const row = wrapper.get(`[data-testid="account-${current.id}"]`)
    const items: unknown = row
      .getComponent({ name: 'UDropdownMenu' })
      .props('items')
    expect(items).toMatchObject([
      [{ label: 'Voir les opérations', disabled: true }, {}, {}, {}, {}],
      [{}],
    ])
  })
})

describe('online access of an account (CPT-10, ADR 0044)', () => {
  const bankUrl = 'https://www.caisse-epargne.example/particuliers'
  const withAccess = account({ onlineAccessUrl: bankUrl })
  const archived = account({
    id: '00000000-0000-4000-8000-0000000000a9',
    name: 'Compte Revolut',
    archivedAt: '2026-11-01T10:00:00.000Z',
    currentBalanceCents: 0,
    onlineAccessUrl: 'https://app.revolut.example/',
  })

  afterEach(() => {
    useConnectivityStore().backOnline()
  })

  async function mountAccounts(
    routes: Parameters<typeof installFakeApi>[1] = {},
  ) {
    const api = installFakeApi(fetchMock, {
      'GET /accounts/overview': () => ({
        ...usOverview,
        groups: [
          { usage: 'current', subtotalCents: 200_000, accounts: [withAccess] },
          { usage: 'emergency', subtotalCents: 500_000, accounts: [lep] },
        ],
        archived: [archived],
      }),
      'GET /payment-methods': () => [],
      ...routes,
    })
    const wrapper = await mountAccountsPage()
    await vi.waitFor(() => {
      expect(
        wrapper.find(`[data-testid="account-${withAccess.id}"]`).exists(),
      ).toBe(true)
    })
    return { wrapper, api }
  }

  it('opens the address in a new tab, by a button before the menu, hidden under 640 px, and the second menu entry (ADR 0045)', async () => {
    const { wrapper } = await mountAccounts()
    const row = wrapper.get(`[data-testid="account-${withAccess.id}"]`)

    const button = row.get('[data-testid="account-online-access"]')
    expect(button.attributes('href')).toBe(bankUrl)
    expect(button.attributes('target')).toBe('_blank')
    expect(button.attributes('rel')).toBe('noopener noreferrer')
    expect(button.attributes('aria-label')).toBe(
      "Ouvrir l'espace en ligne de Compte courant",
    )
    expect(
      button.element.closest('.contents')?.classList.contains('max-sm:hidden'),
    ).toBe(true)
    const order = row
      .findAll('[data-testid]')
      .map((element) => element.attributes('data-testid'))
      .filter((id) =>
        [
          'account-balance',
          'account-online-access',
          'account-actions',
        ].includes(id ?? ''),
      )
    expect(order).toEqual([
      'account-balance',
      'account-online-access',
      'account-actions',
    ])
    const items: unknown = row
      .getComponent({ name: 'UDropdownMenu' })
      .props('items')
    expect(items).toMatchObject([
      [
        { label: 'Voir les opérations' },
        {
          label: "Ouvrir l'espace en ligne",
          icon: icons.onlineAccess,
          to: bankUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
          external: true,
          disabled: false,
        },
        { label: 'Modifier' },
        { label: 'Ajouter un moyen de paiement' },
        { label: 'Relevés et écarts' },
        { label: 'Archiver' },
      ],
      [{ label: 'Supprimer' }],
    ])
  })

  it('keeps an empty slot and no menu entry for an account without address', async () => {
    const { wrapper } = await mountAccounts()
    const row = wrapper.get(`[data-testid="account-${lep.id}"]`)

    expect(row.find('[data-testid="account-online-access"]').exists()).toBe(
      false,
    )
    const slot = row.get('[data-testid="account-online-access-slot"]')
    expect(slot.attributes('aria-hidden')).toBe('true')
    expect(slot.classes()).toEqual(
      expect.arrayContaining(['size-8', 'min-w-8', 'max-lg:size-11']),
    )
    expect(slot.element.parentElement?.classList).toContain('max-sm:hidden')
    const items: unknown = row
      .getComponent({ name: 'UDropdownMenu' })
      .props('items')
    expect(items).toMatchObject([
      [
        { label: 'Voir les opérations' },
        { label: 'Modifier' },
        { label: 'Ajouter un moyen de paiement' },
        { label: 'Relevés et écarts' },
        { label: 'Archiver' },
      ],
      [{ label: 'Supprimer' }],
    ])
  })

  it('hides the button and the slot in reorder mode', async () => {
    const { wrapper } = await mountAccounts()

    await wrapper.get('[data-testid="accounts-reorder"]').trigger('click')

    expect(wrapper.find('[data-testid="account-online-access"]').exists()).toBe(
      false,
    )
    expect(
      wrapper.find('[data-testid="account-online-access-slot"]').exists(),
    ).toBe(false)
  })

  it('opens the address of an archived account', async () => {
    const { wrapper } = await mountAccounts()
    const section = wrapper.get('[data-testid="archived-accounts"]')

    await section
      .get('[data-testid="archived-accounts-toggle"]')
      .trigger('click')

    await vi.waitFor(() => {
      expect(section.text()).toContain('Compte Revolut')
    })
    const row = section.get(`[data-testid="archived-account-${archived.id}"]`)
    expect(
      row.get('[data-testid="account-online-access"]').attributes('href'),
    ).toBe('https://app.revolut.example/')
    const items: unknown = row
      .getComponent({ name: 'UDropdownMenu' })
      .props('items')
    expect(items).toMatchObject([
      [
        { label: 'Voir les opérations' },
        {
          label: "Ouvrir l'espace en ligne",
          to: 'https://app.revolut.example/',
          target: '_blank',
          disabled: false,
        },
        { label: 'Restaurer' },
      ],
      [{ label: 'Supprimer' }],
    ])
  })

  it('disables the button and the menu entry offline', async () => {
    const { wrapper } = await mountAccounts()

    useConnectivityStore().wentOffline()
    await nextTick()

    const row = wrapper.get(`[data-testid="account-${withAccess.id}"]`)
    const button = row.get('[data-testid="account-online-access"]')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('href')).toBeUndefined()
    const items: unknown = row
      .getComponent({ name: 'UDropdownMenu' })
      .props('items')
    expect(items).toMatchObject([
      [
        {},
        { label: "Ouvrir l'espace en ligne", disabled: true },
        {},
        {},
        {},
        {},
      ],
      [{}],
    ])
  })

  async function openCreationForm(
    wrapper: Awaited<ReturnType<typeof mountAccountsPage>>,
  ) {
    await wrapper.get('[data-testid="accounts-add"]').trigger('click')
    await vi.waitFor(() => {
      expect(findInBody('[data-testid="account-form"]')).not.toBeNull()
    })
  }

  function submitForm(): void {
    findInBody('[data-testid="account-form"]')?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    )
  }

  it('sends an address typed without scheme with https://', async () => {
    const { wrapper, api } = await mountAccounts({
      'POST /accounts': () => withAccess,
      'GET /auth/session': () => testProfile,
    })
    await openCreationForm(wrapper)

    await fillInput('[data-testid="account-name-input"]', 'Compte courant')
    await fillInput('[data-testid="account-initial-balance"]', '0')
    await fillInput(
      '[data-testid="account-online-access-url"]',
      '  www.caisse-epargne.example/particuliers  ',
    )
    submitForm()

    await vi.waitFor(() => {
      expect(
        api.requests.find((request) => request.method === 'POST')?.body,
      ).toMatchObject({
        onlineAccessUrl: 'https://www.caisse-epargne.example/particuliers',
      })
    })
  })

  it('keeps the scheme of an http address', async () => {
    const { wrapper, api } = await mountAccounts({
      'POST /accounts': () => withAccess,
      'GET /auth/session': () => testProfile,
    })
    await openCreationForm(wrapper)

    await fillInput('[data-testid="account-name-input"]', 'Intranet')
    await fillInput('[data-testid="account-initial-balance"]', '0')
    await fillInput(
      '[data-testid="account-online-access-url"]',
      'http://intranet.example:8080',
    )
    submitForm()

    await vi.waitFor(() => {
      expect(
        api.requests.find((request) => request.method === 'POST')?.body,
      ).toMatchObject({ onlineAccessUrl: 'http://intranet.example:8080' })
    })
  })

  it('refuses an address of another scheme', async () => {
    const { wrapper, api } = await mountAccounts()
    await openCreationForm(wrapper)

    await fillInput('[data-testid="account-name-input"]', 'Compte')
    await fillInput('[data-testid="account-initial-balance"]', '0')
    await fillInput(
      '[data-testid="account-online-access-url"]',
      'ftp://banque.example',
    )
    submitForm()

    await vi.waitFor(() => {
      expect(findInBody('[data-testid="account-form"]')?.textContent).toContain(
        'Adresse invalide',
      )
    })
    expect(api.requests.some((request) => request.method === 'POST')).toBe(
      false,
    )
  })

  it('shows the stored address in the form and removes it when cleared', async () => {
    const { wrapper, api } = await mountAccounts({
      [`PATCH /accounts/${withAccess.id}`]: () => ({
        ...withAccess,
        onlineAccessUrl: null,
      }),
    })

    wrapper
      .getComponent(AccountGroupCard)
      .vm.$emit('accountAction', { kind: 'edit', account: withAccess })
    await vi.waitFor(() => {
      expect(findInBody('[data-testid="account-form"]')).not.toBeNull()
    })
    const input =
      findInBody('[data-testid="account-online-access-url"] input') ??
      findInBody('[data-testid="account-online-access-url"]')
    expect(input).toBeInstanceOf(HTMLInputElement)
    if (!(input instanceof HTMLInputElement)) {
      return
    }
    expect(input.value).toBe(bankUrl)
    expect(input.getAttribute('inputmode')).toBe('url')

    await fillInput('[data-testid="account-online-access-url"]', '')
    submitForm()

    await vi.waitFor(() => {
      expect(
        api.requests.find((request) => request.method === 'PATCH')?.body,
      ).toMatchObject({ onlineAccessUrl: null })
    })
  })
})
