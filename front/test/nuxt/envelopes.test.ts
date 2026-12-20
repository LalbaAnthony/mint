import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AccountFormModal from '~/components/AccountFormModal.vue'
import EnvelopeFormModal from '~/components/EnvelopeFormModal.vue'
import EnvelopesCard from '~/components/EnvelopesCard.vue'
import AccountsPage from '~/pages/accounts/index.vue'
import EnvelopesPage from '~/pages/envelopes/index.vue'
import { installFakeApi } from '../fake-api'
import {
  envelopeLine,
  envelopeList,
  euros,
  fillInput,
  findInBody,
  ids,
  livret,
  overview,
  percents,
  referentialHandlers,
  selectByTestId,
  setViewportWidth,
  submit,
} from '../planning-fixtures'
import { mountInApp } from '../app'

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }))

mockNuxtImport('$fetch', () => fetchMock)

const initialWidth = window.innerWidth
const mounted: { unmount: () => void }[] = []

const tvId = '00000000-0000-4000-8000-0000000000f5'

function tvLine() {
  return envelopeLine(
    50_000,
    { id: tvId, label: 'Télévision', targetCents: 40_000, targetDate: null },
    { months: null, monthlyEffortCents: null },
  )
}

function confirmButton(): HTMLButtonElement | null {
  const button = findInBody('[data-testid="confirm-modal-confirm"]')
  return button instanceof HTMLButtonElement ? button : null
}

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

describe('envelope tones (ENL-04)', () => {
  it.each([
    [1_499_999, false, 'primary', 99],
    [1_500_000, true, 'success', 100],
  ])(
    'colours %i cents reserved out of 15 000 EUR',
    (reserved, reached, tone, percent) => {
      const { status } = envelopeLine(reserved)

      expect(status.reached).toBe(reached)
      expect(envelopeTone(status)).toBe(tone)
      expect(envelopePercent(reserved, 1_500_000)).toBe(percent)
    },
  )

  it('caps the progress at 100 % above the target', () => {
    expect(envelopeProgress(50_000, 40_000)).toBe(100)
    expect(envelopePercent(50_000, 40_000)).toBe(125)
  })
})

describe('envelopes view (ENL-04 to ENL-06, US-21)', () => {
  it('shows one table line per envelope, its effort and the totals', async () => {
    installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /envelopes': () => envelopeList([envelopeLine(600_000), tvLine()]),
    })

    const wrapper = await mountInApp(EnvelopesPage, { route: '/envelopes' })
    mounted.push(wrapper)

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="envelopes-table"]').exists()).toBe(
        true,
      )
    })
    expect(wrapper.findAll('tbody tr[data-slot="tr"]')).toHaveLength(2)
    const car = wrapper.get(`[data-testid="envelope-${ids.envelope}"]`)
    expect(car.text()).toContain('Voiture')
    expect(car.get('[data-testid="envelope-parts"]').text()).toContain(
      'Livret A',
    )
    const [carReserved, tvReserved] = wrapper.findAll(
      '[data-testid="envelope-reserved"]',
    )
    expect(carReserved?.text()).toBe(
      `${euros(600_000)} sur ${euros(1_500_000)}`,
    )
    expect(tvReserved?.text()).toBe(`${euros(50_000)} sur ${euros(40_000)}`)
    const [effort] = wrapper.findAll('[data-testid="envelope-effort"]')
    expect(effort?.text()).toContain(`${euros(112_500)}/mois`)
    expect(effort?.text()).toContain('sur 8 mois')
    expect(wrapper.get('[data-testid="envelope-reached"]').text()).toBe(
      'Objectif atteint',
    )
    expect(wrapper.get('[data-testid="envelope-excess"]').text()).toBe(
      `Excédent : ${euros(10_000)}`,
    )
    expect(
      wrapper
        .findAll('[data-testid="envelope-progress"]')
        .map((progress) => progress.attributes('data-tone')),
    ).toEqual(['primary', 'success'])
    expect(wrapper.get('[data-testid="envelopes-total-target"]').text()).toBe(
      euros(1_540_000),
    )
    expect(wrapper.get('[data-testid="envelopes-total-reserved"]').text()).toBe(
      euros(650_000),
    )
    expect(
      wrapper.get('[data-testid="envelopes-total-remaining"]').text(),
    ).toBe(euros(900_000))
    expect(wrapper.get('[data-testid="envelopes-total-effort"]').text()).toBe(
      euros(112_500),
    )
  })

  it('flags a past target date and the whole remainder due this month', async () => {
    installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /envelopes': () =>
        envelopeList([
          envelopeLine(
            600_000,
            { targetDate: '2026-10-01' },
            { overdue: true, months: null, monthlyEffortCents: null },
          ),
          envelopeLine(
            10_000,
            { id: tvId, label: 'Télévision', targetCents: 40_000 },
            { months: 0, monthlyEffortCents: 30_000 },
          ),
        ]),
    })

    const wrapper = await mountInApp(EnvelopesPage, { route: '/envelopes' })
    mounted.push(wrapper)

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="envelope-overdue"]').exists()).toBe(
        true,
      )
    })
    expect(wrapper.get('[data-testid="envelope-overdue"]').text()).toBe(
      'Date dépassée',
    )
    const efforts = wrapper.findAll('[data-testid="envelope-effort"]')
    expect(efforts).toHaveLength(1)
    expect(efforts[0]?.text()).toContain(euros(30_000))
    expect(efforts[0]?.text()).toContain('reste dû')
  })

  it('masks the amounts and the totals in masked mode (DSH-05)', async () => {
    installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /envelopes': () => envelopeList([envelopeLine(600_000)]),
    })
    useAmountMaskStore().toggle()

    const wrapper = await mountInApp(EnvelopesPage, { route: '/envelopes' })
    mounted.push(wrapper)

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="envelopes-table"]').exists()).toBe(
        true,
      )
    })
    expect(
      wrapper
        .get('[data-testid="envelope-reserved"] [aria-hidden="true"]')
        .text(),
    ).toBe('**** sur ****')
    expect(
      wrapper.get('[data-testid="envelope-progress"]').attributes('aria-label'),
    ).not.toContain(euros(600_000))
    expect(wrapper.get('[data-testid="envelope-effort"]').text()).toContain(
      '****',
    )
    for (const testId of [
      'envelope-remaining',
      'envelopes-total-target',
      'envelopes-total-reserved',
      'envelopes-total-remaining',
      'envelopes-total-effort',
    ]) {
      expect(
        wrapper.get(`[data-testid="${testId}"]`).attributes('data-masked'),
      ).toBe('true')
    }
    expect(wrapper.text()).not.toContain(euros(1_500_000))
  })

  it('lists the envelopes in rows with their totals under 1024 px', async () => {
    setViewportWidth(390)
    installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /envelopes': () => envelopeList([envelopeLine(600_000)]),
    })

    const wrapper = await mountInApp(EnvelopesPage, { route: '/envelopes' })
    mounted.push(wrapper)

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="envelopes-totals"]').exists()).toBe(
        true,
      )
    })
    expect(wrapper.find('[data-testid="envelopes-table"]').exists()).toBe(false)
    expect(
      wrapper.find(`[data-testid="envelope-${ids.envelope}"]`).exists(),
    ).toBe(true)
  })

  it('shows the empty state without envelopes', async () => {
    installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /envelopes': () => envelopeList([]),
    })

    const wrapper = await mountInApp(EnvelopesPage, { route: '/envelopes' })
    mounted.push(wrapper)

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Aucune enveloppe')
    })
    expect(wrapper.find('[data-testid="envelopes-list"]').exists()).toBe(false)
  })
})

describe('envelope archive (ENL-07)', () => {
  it('asks to confirm the archive of an envelope with parts, with the amount removed', async () => {
    const line = envelopeLine(600_000)
    const api = installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /envelopes': () => envelopeList([line]),
      [`POST /envelopes/${ids.envelope}/archive`]: () => ({
        ...line.envelope,
        parts: [],
        archivedAt: '2026-11-11T10:00:00.000Z',
      }),
    })
    setViewportWidth(390)
    const wrapper = await mountInApp(EnvelopesPage, { route: '/envelopes' })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(wrapper.findComponent({ name: 'EnvelopeRow' }).exists()).toBe(true)
    })

    wrapper
      .getComponent({ name: 'EnvelopeRow' })
      .vm.$emit('archive', line.envelope)

    await vi.waitFor(() => {
      expect(confirmButton()).not.toBeNull()
    })
    expect(document.body.textContent).toContain(
      `Voiture sera archivée et ses parts, ${euros(600_000)} au total`,
    )
    expect(api.requests.map((request) => request.path)).not.toContain(
      `/envelopes/${ids.envelope}/archive`,
    )
    confirmButton()?.click()

    await vi.waitFor(() => {
      expect(api.requests.map((request) => request.path)).toContain(
        `/envelopes/${ids.envelope}/archive`,
      )
    })
  })

  it('archives an envelope without parts at once', async () => {
    const line = envelopeLine(0)
    const api = installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /envelopes': () => envelopeList([line]),
      [`POST /envelopes/${ids.envelope}/archive`]: () => ({
        ...line.envelope,
        archivedAt: '2026-11-11T10:00:00.000Z',
      }),
    })
    setViewportWidth(390)
    const wrapper = await mountInApp(EnvelopesPage, { route: '/envelopes' })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(wrapper.findComponent({ name: 'EnvelopeRow' }).exists()).toBe(true)
    })

    wrapper
      .getComponent({ name: 'EnvelopeRow' })
      .vm.$emit('archive', line.envelope)

    await vi.waitFor(() => {
      expect(api.requests.map((request) => request.path)).toContain(
        `/envelopes/${ids.envelope}/archive`,
      )
    })
    expect(confirmButton()).toBeNull()
  })
})

describe('envelope restore and creation shortcut (ENL-07, RAC-03)', () => {
  it('restores an archived envelope from its menu', async () => {
    const archivedEnvelope = {
      ...envelopeLine(0).envelope,
      archivedAt: '2026-11-01T10:00:00.000Z',
    }
    const api = installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /envelopes': () =>
        envelopeList([], { archived: [archivedEnvelope] }),
      [`POST /envelopes/${ids.envelope}/restore`]: () => ({
        ...archivedEnvelope,
        archivedAt: null,
      }),
    })
    const wrapper = await mountInApp(EnvelopesPage, { route: '/envelopes' })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(
        wrapper.find('[data-testid="envelopes-archived-toggle"]').exists(),
      ).toBe(true)
    })

    await wrapper
      .get('[data-testid="envelopes-archived-toggle"]')
      .trigger('click')
    await vi.waitFor(() => {
      expect(
        wrapper
          .find(`[data-testid="archived-envelope-${ids.envelope}"]`)
          .exists(),
      ).toBe(true)
    })
    const items: unknown = wrapper
      .getComponent({ name: 'UDropdownMenu' })
      .props('items')
    const restore = Array.isArray(items) ? items[0]?.[0] : undefined
    expect(restore?.label).toBe('Restaurer')
    restore?.onSelect()

    await vi.waitFor(() => {
      expect(api.requests.map((request) => request.path)).toContain(
        `/envelopes/${ids.envelope}/restore`,
      )
    })
    await vi.waitFor(() => {
      expect(document.body.textContent).toContain('Voiture restaurée.')
    })
  })

  it('opens the creation form with Ctrl+Alt+N', async () => {
    installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'GET /envelopes': () => envelopeList([]),
    })
    const wrapper = await mountInApp(EnvelopesPage, { route: '/envelopes' })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Aucune enveloppe')
    })
    expect(findInBody('[data-testid="envelope-form"]')).toBeNull()

    document.body.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'n',
        code: 'KeyN',
        ctrlKey: true,
        altKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )

    await vi.waitFor(() => {
      expect(findInBody('[data-testid="envelope-form"]')).not.toBeNull()
    })
    expect(document.body.textContent).toContain('Nouvelle enveloppe')
  })
})

describe('envelope form (ENL-01, ENL-03)', () => {
  async function openForm(
    props: Partial<{
      envelope: ReturnType<typeof envelopeLine>['envelope'] | null
    }> = {},
  ) {
    const list = envelopeList([envelopeLine(600_000)])
    const api = installFakeApi(fetchMock, {
      ...referentialHandlers(),
      'POST /envelopes': (request) => ({
        ...envelopeLine(0).envelope,
        ...Object(request.body),
      }),
      [`PATCH /envelopes/${ids.envelope}`]: (request) => ({
        ...envelopeLine(0).envelope,
        ...Object(request.body),
      }),
    })
    await useReferentialsStore().load()
    const wrapper = await mountInApp(EnvelopeFormModal, {
      props: {
        open: true,
        envelope: null,
        accounts: list.accounts,
        ...props,
      },
    })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(findInBody('[data-testid="envelope-form"]')).not.toBeNull()
    })
    return { wrapper, api }
  }

  it('explains the months rule under the target date', async () => {
    await openForm()

    expect(findInBody('[data-testid="envelope-form"]')?.textContent).toContain(
      "le mois en cours compte jusqu'au 14 inclus et le mois de la date cible à partir du 15",
    )
  })

  it('creates an envelope with a part on an eligible account', async () => {
    const { wrapper, api } = await openForm()

    await fillInput('[data-testid="envelope-label"]', 'Voiture')
    await fillInput('[data-testid="envelope-target"]', '15000')
    await fillInput('[data-testid="envelope-target-date"]', '2027-06-20')
    findInBody('[data-testid="envelope-part-add"]')?.click()
    await vi.waitFor(() => {
      expect(selectByTestId(wrapper, 'envelope-part-account')).toBeDefined()
    })
    expect(
      selectByTestId(wrapper, 'envelope-part-account')?.items(),
    ).toMatchObject([{ value: ids.livret }])
    selectByTestId(wrapper, 'envelope-part-account')?.choose(ids.livret)
    await vi.waitFor(() => {
      expect(
        findInBody('[data-testid="envelope-part-0"]')?.textContent,
      ).toContain(`Disponible : ${euros(600_000)}`)
    })
    await fillInput('[data-testid="envelope-part-amount"]', '1000')
    submit('[data-testid="envelope-form"]')

    await vi.waitFor(() => {
      expect(
        api.requests.find((request) => request.path === '/envelopes')?.body,
      ).toEqual({
        label: 'Voiture',
        targetCents: 1_500_000,
        targetDate: '2027-06-20',
        note: null,
        parts: [{ accountId: ids.livret, amountCents: 100_000 }],
      })
    })
  })

  it('blocks a part above the available balance of its account', async () => {
    const { wrapper, api } = await openForm()

    await fillInput('[data-testid="envelope-label"]', 'Voiture')
    await fillInput('[data-testid="envelope-target"]', '15000')
    findInBody('[data-testid="envelope-part-add"]')?.click()
    await vi.waitFor(() => {
      expect(selectByTestId(wrapper, 'envelope-part-account')).toBeDefined()
    })
    selectByTestId(wrapper, 'envelope-part-account')?.choose(ids.livret)
    await fillInput('[data-testid="envelope-part-amount"]', '6500')

    await vi.waitFor(() => {
      expect(
        findInBody('[data-testid="envelope-part-0"]')?.textContent,
      ).toContain(`Dépasse le disponible de ${euros(50_000)}`)
    })
    submit('[data-testid="envelope-form"]')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api.requests.some((request) => request.path === '/envelopes')).toBe(
      false,
    )
  })

  it('counts the own part of the edited envelope as available', async () => {
    await openForm({ envelope: envelopeLine(600_000).envelope })

    await vi.waitFor(() => {
      expect(
        findInBody('[data-testid="envelope-part-0"]')?.textContent,
      ).toContain(`Disponible : ${euros(1_200_000)}`)
    })
  })

  it('hides the parts of an archived envelope and keeps them out of the update', async () => {
    const { api } = await openForm({
      envelope: {
        ...envelopeLine(0).envelope,
        archivedAt: '2026-11-01T10:00:00.000Z',
      },
    })

    expect(findInBody('[data-testid="envelope-parts-fieldset"]')).toBeNull()
    await fillInput('[data-testid="envelope-label"]', 'Voiture neuve')
    submit('[data-testid="envelope-form"]')

    await vi.waitFor(() => {
      expect(
        api.requests.find(
          (request) => request.path === `/envelopes/${ids.envelope}`,
        )?.body,
      ).toEqual({
        label: 'Voiture neuve',
        targetCents: 1_500_000,
        targetDate: '2027-06-20',
        note: null,
      })
    })
  })
})

describe('dashboard envelopes card (ENL-09)', () => {
  it('lists the active envelopes with their progress and the reserved total', async () => {
    installFakeApi(fetchMock, referentialHandlers())
    const wrapper = await mountInApp(EnvelopesCard, {
      props: { envelopes: envelopeList([envelopeLine(600_000), tvLine()]) },
    })
    mounted.push(wrapper)

    expect(
      wrapper.get(`[data-testid="dashboard-envelope-${ids.envelope}"]`).text(),
    ).toContain('Voiture')
    expect(
      wrapper.get(`[data-testid="dashboard-envelope-${ids.envelope}"]`).text(),
    ).toContain(percents(40))
    expect(
      wrapper.get('[data-testid="envelopes-card-total"]').text(),
    ).toContain(euros(650_000))
  })
})

describe('envelope parts removed with their account (ENL-08)', () => {
  function accountsHandlers() {
    return {
      'GET /accounts/overview': () => overview([livret]),
      'GET /payment-methods': () => [],
      'GET /envelopes': () => envelopeList([envelopeLine(600_000)]),
      [`POST /accounts/${ids.livret}/archive`]: () => ({
        ...livret,
        archivedAt: '2026-11-11T10:00:00.000Z',
      }),
      [`GET /accounts/${ids.livret}/usage`]: () => ({
        operations: 0,
        schedules: 0,
        budgets: 0,
        rules: 0,
      }),
      'GET /auth/session': () => null,
    }
  }

  async function mountAccounts() {
    const api = installFakeApi(fetchMock, accountsHandlers())
    const wrapper = await mountInApp(AccountsPage, { route: '/accounts' })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(wrapper.findComponent({ name: 'AccountGroupCard' }).exists()).toBe(
        true,
      )
    })
    return { wrapper, api }
  }

  it('confirms the archive of an account carrying parts, naming them', async () => {
    const { wrapper, api } = await mountAccounts()

    wrapper
      .getComponent({ name: 'AccountGroupCard' })
      .vm.$emit('accountAction', { kind: 'archive', account: livret })

    await vi.waitFor(() => {
      expect(confirmButton()).not.toBeNull()
    })
    expect(document.body.textContent).toContain(
      `Ses parts d'enveloppe seront retirées : Voiture (${euros(600_000)}), soit ${euros(600_000)}.`,
    )
    expect(api.requests.map((request) => request.path)).not.toContain(
      `/accounts/${ids.livret}/archive`,
    )
    confirmButton()?.click()

    await vi.waitFor(() => {
      expect(api.requests.map((request) => request.path)).toContain(
        `/accounts/${ids.livret}/archive`,
      )
    })
  })

  it('names the parts removed in the deletion confirmation', async () => {
    const { wrapper } = await mountAccounts()

    wrapper
      .getComponent({ name: 'AccountGroupCard' })
      .vm.$emit('accountAction', { kind: 'delete', account: livret })

    await vi.waitFor(() => {
      expect(document.body.textContent).toContain(
        `Ses parts d'enveloppe seront retirées : Voiture (${euros(600_000)})`,
      )
    })
  })

  it('warns that switching the usage to current removes the parts', async () => {
    installFakeApi(fetchMock, referentialHandlers())
    const wrapper = await mountInApp(AccountFormModal, {
      props: {
        open: true,
        account: livret,
        envelopeImpacts: [
          {
            envelopeId: ids.envelope,
            label: 'Voiture',
            amountCents: 600_000,
          },
        ],
      },
    })
    mounted.push(wrapper)
    await vi.waitFor(() => {
      expect(selectByTestId(wrapper, 'account-usage')).toBeDefined()
    })
    expect(findInBody('[data-testid="account-usage-envelopes"]')).toBeNull()

    selectByTestId(wrapper, 'account-usage')?.choose('current')

    await vi.waitFor(() => {
      expect(
        findInBody('[data-testid="account-usage-envelopes"]')?.textContent,
      ).toContain(`Voiture (${euros(600_000)})`)
    })
  })
})
