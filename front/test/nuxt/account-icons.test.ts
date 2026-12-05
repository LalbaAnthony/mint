import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { USelect } from '#components'
import AccountIcon from '~/components/AccountIcon.vue'
import AccountMultiSelect from '~/components/AccountMultiSelect.vue'
import AccountSelect from '~/components/AccountSelect.vue'
import { account, ids, livret } from '../planning-fixtures'

function dataUrl(format: 'png' | 'webp', bytes: Uint8Array): string {
  return `data:image/${format};base64,${btoa(String.fromCharCode(...bytes))}`
}

function pngIcon(size: number): string {
  const bytes = new Uint8Array(64)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const view = new DataView(bytes.buffer)
  view.setUint32(8, 13)
  bytes.set([0x49, 0x48, 0x44, 0x52], 12)
  view.setUint32(16, size)
  view.setUint32(20, size)
  return dataUrl('png', bytes)
}

function webpIcon(size: number): string {
  const bytes = new Uint8Array(64)
  const view = new DataView(bytes.buffer)
  bytes.set([0x52, 0x49, 0x46, 0x46], 0)
  bytes.set([0x57, 0x45, 0x42, 0x50], 8)
  bytes.set([0x56, 0x50, 0x38, 0x20], 12)
  bytes.set([0x9d, 0x01, 0x2a], 23)
  view.setUint16(26, size, true)
  view.setUint16(28, size, true)
  return dataUrl('webp', bytes)
}

function imageFile(name: string, type: string, size = 10): File {
  return new File([new Uint8Array(size)], name, { type })
}

function canvasEncoding(webp: string, png: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  vi.spyOn(canvas, 'toDataURL').mockImplementation((type) =>
    type === 'image/webp' ? webp : png,
  )
  return canvas
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('account initials (CPT-09, CHG-106)', () => {
  it('takes the first character of the first two words, in capitals', () => {
    expect(accountInitials('Livret A', 'fr')).toBe('LA')
    expect(accountInitials('N26', 'fr')).toBe('N')
    expect(accountInitials('La Banque Postale', 'fr')).toBe('LB')
    expect(accountInitials('  compte   joint ', 'fr')).toBe('CJ')
    expect(accountInitials('épargne', 'fr')).toBe('É')
    expect(accountInitials('', 'fr')).toBe('')
  })
})

describe('account icon file (CPT-09)', () => {
  it('accepts PNG, JPEG, WebP and SVG up to 5 MB', () => {
    expect(accountIconFileError(imageFile('a.png', 'image/png'))).toBeNull()
    expect(accountIconFileError(imageFile('a.jpg', 'image/jpeg'))).toBeNull()
    expect(accountIconFileError(imageFile('a.webp', 'image/webp'))).toBeNull()
    expect(accountIconFileError(imageFile('a.svg', 'image/svg+xml'))).toBeNull()
    expect(accountIconFileError(imageFile('logo.svg', ''))).toBeNull()
    expect(
      accountIconFileError(
        imageFile('a.png', 'image/png', accountIconMaxFileBytes),
      ),
    ).toBeNull()
  })

  it('refuses other formats and heavier files', () => {
    expect(accountIconFileError(imageFile('a.gif', 'image/gif'))).toBe(
      'unsupported',
    )
    expect(accountIconFileError(imageFile('a.heic', 'image/heic'))).toBe(
      'unsupported',
    )
    expect(accountIconFileError(imageFile('notes.txt', ''))).toBe('unsupported')
    expect(
      accountIconFileError(
        imageFile('a.png', 'image/png', accountIconMaxFileBytes + 1),
      ),
    ).toBe('too_large')
  })

  it('crops the centered square of the image', () => {
    expect(centeredSquare(400, 300)).toEqual({ x: 50, y: 0, size: 300 })
    expect(centeredSquare(300, 400)).toEqual({ x: 0, y: 50, size: 300 })
    expect(centeredSquare(64, 64)).toEqual({ x: 0, y: 0, size: 64 })
  })
})

describe('account icon encoding (CPT-09)', () => {
  it('reports the file errors without reading the file', async () => {
    expect(await encodeAccountIcon(imageFile('a.gif', 'image/gif'))).toEqual({
      dataUrl: null,
      error: 'unsupported',
    })
    expect(
      await encodeAccountIcon(
        imageFile('a.png', 'image/png', accountIconMaxFileBytes + 1),
      ),
    ).toEqual({ dataUrl: null, error: 'too_large' })
  })

  it('crops the centered square and halves it while it stays twice 64 px or more', () => {
    expect(downscaleSteps(400, 300)).toEqual([
      { source: { x: 50, y: 0, size: 300 }, size: 150 },
      { source: { x: 0, y: 0, size: 150 }, size: 75 },
      { source: { x: 0, y: 0, size: 75 }, size: 64 },
    ])
    expect(downscaleSteps(100, 100)).toEqual([
      { source: { x: 0, y: 0, size: 100 }, size: 64 },
    ])
    expect(downscaleSteps(16, 16)).toEqual([
      { source: { x: 0, y: 0, size: 16 }, size: 64 },
    ])
  })

  it('draws the whole image of a SVG without intrinsic size', () => {
    expect(downscaleSteps(0, 0)).toEqual([{ source: null, size: 64 }])
  })

  it('encodes in WebP, or in PNG when the browser cannot (Safari)', () => {
    expect(iconDataUrl(canvasEncoding(webpIcon(64), pngIcon(64)))).toBe(
      webpIcon(64),
    )
    expect(iconDataUrl(canvasEncoding(pngIcon(64), pngIcon(64)))).toBe(
      pngIcon(64),
    )
  })

  it('reports an image that cannot be decoded as unreadable', async () => {
    vi.spyOn(HTMLImageElement.prototype, 'decode').mockRejectedValue(
      new Error('EncodingError'),
    )

    expect(await encodeAccountIcon(imageFile('a.png', 'image/png'))).toEqual({
      dataUrl: null,
      error: 'unreadable',
    })
  })
})

describe('AccountIcon (CHG-106)', () => {
  it('shows the image in a rounded 20 px square, hidden from screen readers', async () => {
    const icon = pngIcon(64)
    const wrapper = await mountSuspended(AccountIcon, {
      props: { name: 'Livret A', usage: 'savings', icon },
    })

    const image = wrapper.get('[data-testid="account-icon-image"]')
    expect(image.attributes('src')).toBe(icon)
    expect(image.attributes('alt')).toBe('')
    expect(image.attributes('aria-hidden')).toBe('true')
    expect(image.classes()).toEqual(
      expect.arrayContaining(['size-5', 'rounded-sm']),
    )
  })

  it('shows the initials on the tint of the usage without an image', async () => {
    const wrapper = await mountSuspended(AccountIcon, {
      props: { name: 'Livret A', usage: 'savings', icon: null },
    })

    const initials = wrapper.get('[data-testid="account-icon-initials"]')
    expect(initials.text()).toBe('LA')
    expect(initials.attributes('aria-hidden')).toBe('true')
    expect(initials.classes()).toEqual(
      expect.arrayContaining([
        'size-5',
        'rounded-sm',
        'bg-data-savings/15',
        'text-highlighted',
        'text-xs/none',
        'font-semibold',
      ]),
    )
  })
})

describe('account selects (CHG-106)', () => {
  const items = [
    symbolOption('Tous les comptes', 'all', icons.allAccounts),
    accountOption(account({ icon: pngIcon(64) })),
    accountOption(livret),
  ]

  it('shows the icon of the chosen account in the trigger', async () => {
    const wrapper = await mountSuspended(AccountSelect, {
      props: { items, modelValue: ids.livret },
    })

    expect(
      wrapper
        .get('[data-slot="leading"] [data-testid="account-icon-initials"]')
        .text(),
    ).toBe('LA')
  })

  it('shows the symbol of a choice that is not an account', async () => {
    const wrapper = await mountSuspended(AccountSelect, {
      props: { items, modelValue: 'all' },
    })

    expect(
      wrapper
        .find('[data-slot="leading"] [data-testid="account-option-symbol"]')
        .exists(),
    ).toBe(true)
  })

  it('makes room for the icon of a value set after mounting, then gives it back', async () => {
    const chosen = await mountSuspended(AccountSelect, {
      props: { items, modelValue: ids.livret },
    })
    const empty = await mountSuspended(AccountSelect, {
      props: { items, modelValue: undefined },
    })
    const base = (wrapper: typeof chosen) =>
      wrapper.get('[data-slot="base"]').classes()
    const emptyClasses = base(empty)

    await empty.setProps({ modelValue: ids.livret })
    expect(base(empty)).toEqual(base(chosen))
    expect(base(empty)).not.toEqual(emptyClasses)

    await empty.setProps({ modelValue: undefined })
    expect(base(empty)).toEqual(emptyClasses)
  })

  it('shows no icon without a choice and emits the chosen value', async () => {
    const wrapper = await mountSuspended(AccountSelect, {
      props: { items, modelValue: undefined },
    })

    expect(wrapper.find('[data-slot="leading"]').exists()).toBe(false)
    wrapper.getComponent(USelect).vm.$emit('update:modelValue', ids.current)
    expect(wrapper.emitted('update:modelValue')).toEqual([[ids.current]])
  })

  it('shows the icon and the name of each chosen account in a multiple select', async () => {
    const wrapper = await mountSuspended(AccountMultiSelect, {
      props: { items, modelValue: [ids.current, ids.livret] },
    })

    const value = wrapper.get('[data-testid="account-multi-select-value"]')
    expect(value.text()).toBe('Compte courant, LALivret A')
    expect(value.find('[data-testid="account-icon-image"]').exists()).toBe(true)
    expect(value.findAll('[data-testid="account-icon-initials"]')).toHaveLength(
      1,
    )
  })
})
