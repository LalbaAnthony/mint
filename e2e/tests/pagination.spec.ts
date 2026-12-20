import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  administratorEmail,
  administratorPassword,
  guardPage,
  login,
} from '../support.ts'

const pageSize = 50
const total = 1_987

async function serveManyOperations(page: Page): Promise<void> {
  await page.route('**/api/v1/operations?*', async (route) => {
    const number = Number(
      new URL(route.request().url()).searchParams.get('page'),
    )
    await route.fulfill({
      json: {
        items: [
          {
            id: '00000000-0000-4000-8000-0000000000d1',
            accountId: '00000000-0000-4000-8000-0000000000a1',
            paymentMethodId: null,
            date: '2026-11-05',
            amountCents: -4_500,
            label: `Opération de la page ${String(number)}`,
            note: null,
            categoryId: null,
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
          },
        ],
        total,
        page: number,
        pageSize,
      },
    })
  })
}

async function expectPages(page: Page, pages: string[]): Promise<void> {
  const pagination = page.getByTestId('list-pagination')
  await expect(
    pagination.getByRole('button', { name: /^Page \d+$/ }),
  ).toHaveText(pages)
}

async function expectSingleRow(page: Page): Promise<void> {
  const list = await page.getByTestId('operations-list').boundingBox()
  const boxes = await Promise.all(
    (await page.getByTestId('list-pagination').getByRole('button').all()).map(
      (button) => button.boundingBox(),
    ),
  )
  const centers = boxes.map((box) => (box?.y ?? 0) + (box?.height ?? 0) / 2)
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(1)
  for (const box of boxes) {
    expect(box?.x ?? 0).toBeGreaterThanOrEqual(list?.x ?? 0)
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(
      (list?.x ?? 0) + (list?.width ?? 0),
    )
  }
}

test('OPE-05, CHG-109, ADR 0047: reach the first, the last and any page of a long list on desktop and phone', async ({
  page,
}) => {
  const guard = guardPage(page)
  await serveManyOperations(page)
  await login(page, administratorEmail, administratorPassword)
  await expect(page).toHaveURL('/')
  await page.goto('/operations')
  await expectPages(page, ['1', '2', '3', '4', '5', '40'])
  await expectSingleRow(page)

  await page.getByRole('button', { name: 'Page 40', exact: true }).click()
  await expect(page.getByText('Opération de la page 40')).toBeVisible()
  await expectPages(page, ['1', '36', '37', '38', '39', '40'])

  await page.getByTestId('page-jump').click()
  const jump = page.getByRole('dialog', { name: 'Aller à la page' })
  await jump.getByTestId('page-jump-input').fill('99')
  await jump.getByTestId('page-jump-submit').click()
  await expect(jump).toContainText('Entre 1 et 40')
  await jump.getByTestId('page-jump-input').fill('12')
  await jump.getByTestId('page-jump-input').press('Enter')
  await expect(jump).toBeHidden()
  await expect(page.getByText('Opération de la page 12')).toBeVisible()
  await expectPages(page, ['1', '11', '12', '13', '40'])
  await expectSingleRow(page)

  await page.setViewportSize({ width: 375, height: 812 })
  await expectPages(page, ['1', '12', '40'])
  await expectSingleRow(page)
  for (const testId of [
    'pagination-previous',
    'page-jump',
    'pagination-next',
  ]) {
    const target = await page.getByTestId(testId).first().boundingBox()
    expect(target?.width, testId).toBeGreaterThanOrEqual(44)
    expect(target?.height, testId).toBeGreaterThanOrEqual(44)
  }
  await page.getByRole('button', { name: 'Page 1', exact: true }).click()
  await expect(
    page.getByText('Opération de la page 1', { exact: true }),
  ).toBeVisible()
  await expectPages(page, ['1', '2', '3', '40'])
  guard.assertClean()
})
