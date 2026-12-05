import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AccountFormModal from '~/components/AccountFormModal.vue'
import AccountGroupCard from '~/components/AccountGroupCard.vue'
import CurrentAccountsCard from '~/components/CurrentAccountsCard.vue'
import { installFakeApi } from '../fake-api'
import {
  account,
  fillInput,
  findInBody,
  focusedTestId,
  livret,
  referentialHandlers,
  submit,
} from '../planning-fixtures'
import { mountInApp } from '../app'

const { fetchMock, encodeMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  encodeMock: vi.fn(),
}))

mockNuxtImport('$fetch', () => fetchMock)
mockNuxtImport('encodeAccountIcon', () => encodeMock)

const icon = 'data:image/webp;base64,UklGRgAAAABXRUJQ'
const mounted: { unmount: () => void }[] = []

function chooseFile(file: File): void {
  const input = findInBody('[data-testid="account-icon-input"]')
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('No icon input')
  }
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

async function openForm(edited: ReturnType<typeof account> | null) {
  const wrapper = await mountInApp(AccountFormModal, {
    props: { open: true, account: edited },
    attachTo: document.body,
  })
  mounted.push(wrapper)
  await vi.waitFor(() => {
    expect(findInBody('[data-testid="account-form"]')).not.toBeNull()
  })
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
  encodeMock.mockReset()
  document.body.innerHTML = ''
})

describe('account icon in the account form (CPT-09, CHG-106)', () => {
  it('previews the initials, then the chosen image, and sends it on save', async () => {
    encodeMock.mockResolvedValue({ dataUrl: icon, error: null })
    const api = installFakeApi(fetchMock, {
      'POST /accounts': () => account({ icon }),
    })
    await openForm(null)

    await fillInput('[data-testid="account-name-input"]', 'Compte joint')
    await vi.waitFor(() => {
      expect(
        findInBody(
          '[data-testid="account-icon-choose"] [data-testid="account-icon-initials"]',
        )?.textContent,
      ).toBe('CJ')
    })
    expect(findInBody('[data-testid="account-icon-remove"]')).toBeNull()
    const file = new File(['x'], 'logo.png', { type: 'image/png' })
    chooseFile(file)
    await vi.waitFor(() => {
      expect(
        findInBody(
          '[data-testid="account-icon-choose"] [data-testid="account-icon-image"]',
        )?.getAttribute('src'),
      ).toBe(icon)
    })
    expect(encodeMock).toHaveBeenCalledWith(file)
    expect(findInBody('[data-testid="account-icon-remove"]')).not.toBeNull()
    await fillInput('[data-testid="account-initial-balance"]', '0')
    submit('[data-testid="account-form"]')

    await vi.waitFor(() => {
      expect(
        api.requests.find((request) => request.method === 'POST')?.body,
      ).toEqual(expect.objectContaining({ name: 'Compte joint', icon }))
    })
  })

  it('removes the image, gives the focus back to the icon button and sends null', async () => {
    const edited = account({ icon })
    const api = installFakeApi(fetchMock, {
      [`PATCH /accounts/${edited.id}`]: () => account(),
    })
    await openForm(edited)

    findInBody('[data-testid="account-icon-remove"]')?.click()

    await vi.waitFor(() => {
      expect(findInBody('[data-testid="account-icon-remove"]')).toBeNull()
    })
    expect(
      findInBody(
        '[data-testid="account-icon-choose"] [data-testid="account-icon-initials"]',
      )?.textContent,
    ).toBe('CC')
    expect(focusedTestId()).toBe('account-icon-choose')
    submit('[data-testid="account-form"]')
    await vi.waitFor(() => {
      expect(
        api.requests.find((request) => request.method === 'PATCH')?.body,
      ).toEqual(expect.objectContaining({ icon: null }))
    })
  })

  it('shows the file error under the name and keeps the previous icon', async () => {
    encodeMock.mockResolvedValue({ dataUrl: null, error: 'unsupported' })
    installFakeApi(fetchMock, {})
    await openForm(account({ icon }))

    chooseFile(new File(['x'], 'logo.gif', { type: 'image/gif' }))

    await vi.waitFor(() => {
      expect(
        findInBody('[data-testid="account-icon-error"]')?.textContent?.trim(),
      ).toBe('Format non pris en charge : PNG, JPEG, WebP ou SVG.')
    })
    expect(
      findInBody(
        '[data-testid="account-icon-choose"] [data-testid="account-icon-image"]',
      )?.getAttribute('src'),
    ).toBe(icon)
  })

  it('names the icon buttons for screen readers', async () => {
    installFakeApi(fetchMock, {})
    await openForm(account({ icon }))

    expect(
      findInBody('[data-testid="account-icon-choose"]')?.getAttribute(
        'aria-label',
      ),
    ).toBe('Choisir une icône')
    expect(
      findInBody('[data-testid="account-icon-remove"]')?.getAttribute(
        'aria-label',
      ),
    ).toBe("Retirer l'icône")
  })

  it('still gives the initial focus to the empty name field (CHG-69)', async () => {
    installFakeApi(fetchMock, {})
    await openForm(null)

    await vi.waitFor(() => {
      expect(focusedTestId()).toBe('account-name-input')
    })
  })
})

describe('account icon in the lists (CPT-09, CHG-106)', () => {
  it('shows the image or the initials before the name in the accounts view', async () => {
    installFakeApi(fetchMock, referentialHandlers())
    const wrapper = await mountInApp(AccountGroupCard, {
      props: {
        group: {
          usage: 'current',
          subtotalCents: 0,
          accounts: [
            account({ icon }),
            account({ id: livret.id, name: 'Joint' }),
          ],
        },
        paymentMethods: [],
        reordering: false,
        expandedIds: [],
      },
    })
    mounted.push(wrapper)

    expect(
      wrapper.get('[data-testid="account-icon-image"]').attributes('src'),
    ).toBe(icon)
    expect(wrapper.get('[data-testid="account-icon-initials"]').text()).toBe(
      'J',
    )
  })

  it('shows the icon of each current account on the dashboard card', async () => {
    installFakeApi(fetchMock, referentialHandlers())
    const wrapper = await mountInApp(CurrentAccountsCard, {
      props: {
        group: {
          usage: 'current',
          subtotalCents: 0,
          accounts: [account({ icon })],
        },
      },
    })
    mounted.push(wrapper)

    expect(
      wrapper.get('[data-testid="account-icon-image"]').attributes('src'),
    ).toBe(icon)
  })
})
