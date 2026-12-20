import type { VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import type { Ref } from 'vue'
import ListPagination from '~/components/ListPagination.vue'
import {
  fillInput,
  findInBody,
  focusedTestId,
  setViewportWidth,
  submit,
} from '../planning-fixtures'
import { mountInApp } from '../app'

const itemsPerPage = 50
const initialWidth = window.innerWidth
const mounted: { unmount: () => void }[] = []

afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount()
  }
  setViewportWidth(initialWidth)
  document.body.innerHTML = ''
})

async function mountPagination(page: Ref<number>, pages: number) {
  const wrapper = await mountInApp(
    defineComponent({
      setup: () => () =>
        h(ListPagination, {
          page: page.value,
          'onUpdate:page': (value: number) => {
            page.value = value
          },
          total: pages * itemsPerPage,
          itemsPerPage,
        }),
    }),
  )
  mounted.push(wrapper)
  return wrapper
}

function shown(wrapper: VueWrapper): string {
  return wrapper
    .get('[data-testid="list-pagination"]')
    .findAll('button')
    .map((button) => {
      switch (button.attributes('data-testid')) {
        case 'pagination-previous':
          return '<'
        case 'pagination-next':
          return '>'
        case 'page-jump':
          return '...'
        default:
          return button.attributes('aria-current') === 'page'
            ? `[${button.text()}]`
            : button.text()
      }
    })
    .join(' ')
}

describe('list pagination (OPE-05, CHG-109, ADR 0047)', () => {
  it.each([
    [1, 40, '< [1] 2 3 4 5 ... 40 >'],
    [12, 40, '< 1 ... 11 [12] 13 ... 40 >'],
    [40, 40, '< 1 ... 36 37 38 39 [40] >'],
    [2, 4, '< 1 [2] 3 4 >'],
    [4, 7, '< 1 2 3 [4] 5 6 7 >'],
  ])(
    'always shows the first and the last page: page %i of %i',
    async (page, pages, expected) => {
      setViewportWidth(1280)

      expect(shown(await mountPagination(ref(page), pages))).toBe(expected)
    },
  )

  it.each([
    [1, 40, '< [1] 2 3 ... 40 >'],
    [12, 40, '< 1 ... [12] ... 40 >'],
    [40, 40, '< 1 ... 38 39 [40] >'],
    [2, 4, '< 1 [2] 3 4 >'],
  ])(
    'leaves out the neighbours under 640 px: page %i of %i',
    async (page, pages, expected) => {
      setViewportWidth(639)

      expect(shown(await mountPagination(ref(page), pages))).toBe(expected)
    },
  )

  it('opens the page of a number and of the arrows', async () => {
    setViewportWidth(1280)
    const page = ref(12)
    const wrapper = await mountPagination(page, 40)

    await wrapper.get('[aria-label="Page 40"]').trigger('click')
    expect(page.value).toBe(40)
    await wrapper.get('[data-testid="pagination-previous"]').trigger('click')
    expect(page.value).toBe(39)
    await wrapper.get('[aria-label="Page 1"]').trigger('click')
    expect(page.value).toBe(1)
    await wrapper.get('[data-testid="pagination-next"]').trigger('click')
    expect(page.value).toBe(2)
  })

  it('names the arrows and disables them at both ends', async () => {
    const page = ref(1)
    const wrapper = await mountPagination(page, 40)
    const previous = wrapper.get('[data-testid="pagination-previous"]')
    const next = wrapper.get('[data-testid="pagination-next"]')

    expect(previous.attributes('aria-label')).toBe('Page précédente')
    expect(next.attributes('aria-label')).toBe('Page suivante')
    expect(previous.attributes('disabled')).toBeDefined()
    expect(next.attributes('disabled')).toBeUndefined()

    page.value = 40
    await vi.waitFor(() => {
      expect(next.attributes('disabled')).toBeDefined()
    })
    expect(previous.attributes('disabled')).toBeUndefined()
  })

  it('gives the arrows and the ellipses a 44 px target and the numbers the same height under 1024 px (CHG-41)', async () => {
    const wrapper = await mountPagination(ref(12), 40)

    for (const testId of [
      'pagination-previous',
      'page-jump',
      'pagination-next',
    ]) {
      expect(
        wrapper.get(`[data-testid="${testId}"]`).classes(),
        testId,
      ).toContain('max-lg:size-11')
    }
    expect(wrapper.get('[aria-label="Page 12"]').classes()).toContain(
      'max-lg:h-11',
    )
  })
})

describe('jump to a page (CHG-109, ADR 0047)', () => {
  async function openJump(wrapper: VueWrapper, index: number) {
    const trigger = wrapper.findAll('[data-testid="page-jump"]')[index]
    expect(trigger?.attributes('aria-label')).toBe('Aller à la page')
    await trigger?.trigger('click')
    await vi.waitFor(() => {
      expect(focusedTestId()).toBe('page-jump-input')
    })
  }

  it.each([0, 1])(
    'opens the typed page from ellipsis %i, then closes',
    async (index) => {
      setViewportWidth(1280)
      const page = ref(12)
      const wrapper = await mountPagination(page, 40)

      await openJump(wrapper, index)
      expect(findInBody('[role="dialog"]')?.getAttribute('aria-label')).toBe(
        'Aller à la page',
      )
      await fillInput('[data-testid="page-jump-input"]', '27')
      submit('[data-testid="page-jump-form"]')

      await vi.waitFor(() => {
        expect(page.value).toBe(27)
      })
      await vi.waitFor(() => {
        expect(findInBody('[data-testid="page-jump-form"]')).toBeNull()
      })
      expect(shown(wrapper)).toBe('< 1 ... 26 [27] 28 ... 40 >')
    },
  )

  it.each(['', '0', '41', '99', '-3', '2,5', 'abc'])(
    'keeps the page and gives the bounds for "%s"',
    async (value) => {
      setViewportWidth(1280)
      const page = ref(12)
      const wrapper = await mountPagination(page, 40)

      await openJump(wrapper, 0)
      await fillInput('[data-testid="page-jump-input"]', value)
      submit('[data-testid="page-jump-form"]')

      await vi.waitFor(() => {
        expect(
          findInBody('[data-testid="page-jump-form"]')?.textContent,
        ).toContain('Entre 1 et 40')
      })
      expect(page.value).toBe(12)
    },
  )
})

describe('page numbers', () => {
  it.each([
    [0, 1],
    [50, 1],
    [51, 2],
    [2_000, 40],
  ])('counts the pages of %i items', (total, expected) => {
    expect(lastPageOf(total, itemsPerPage)).toBe(expected)
  })

  it('reads a page number surrounded by spaces', () => {
    expect(parsePageNumber(' 40 ', 40)).toBe(40)
  })
})
