import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  administratorEmail,
  administratorPassword,
  guardPage,
  login,
} from '../support.ts'

function euros(cents: number): string {
  return new Intl.NumberFormat('fr', {
    style: 'currency',
    currency: 'EUR',
  }).format(cents / 100)
}

async function choose(page: Page, testId: string, option: string) {
  await page.getByTestId(testId).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

async function createAccount(
  page: Page,
  account: {
    name: string
    nature?: string
    product?: string
    usage?: string
    balance: string
    icon?: { name: string; mimeType: string; buffer: Buffer }
  },
): Promise<void> {
  await page.getByTestId('accounts-add').click()
  const form = page.getByTestId('account-form')
  await expect(form).toBeVisible()
  await page.getByTestId('account-name-input').fill(account.name)
  if (account.icon !== undefined) {
    await page.getByTestId('account-icon-input').setInputFiles(account.icon)
    await expect(
      page.getByTestId('account-icon-choose').getByTestId('account-icon-image'),
    ).toBeVisible()
  }
  if (account.nature !== undefined) {
    await choose(page, 'account-nature', account.nature)
  }
  if (account.product !== undefined) {
    await choose(page, 'account-product', account.product)
  }
  if (account.usage !== undefined) {
    await choose(page, 'account-usage', account.usage)
  }
  await page.getByTestId('account-initial-balance').fill(account.balance)
  await page.getByTestId('account-submit').click()
  await expect(form).toBeHidden()
}

test('US-04, PAY-01, ADR 0045: create accounts, see where my money is on desktop and phone, attach a payment method', async ({
  page,
}) => {
  const guard = guardPage(page)
  await login(page, administratorEmail, administratorPassword)
  await expect(page).toHaveURL('/')

  await page.goto('/accounts')
  await expect(page.getByText('Aucun compte')).toBeVisible()

  await createAccount(page, { name: 'Compte courant', balance: '2000' })
  await createAccount(page, {
    name: 'LEP',
    nature: 'Livret réglementé',
    product: 'LEP',
    usage: 'Épargne de précaution',
    balance: '5 000',
    icon: {
      name: 'lep.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#1d4ed8"/></svg>',
      ),
    },
  })
  await createAccount(page, {
    name: 'Livret A',
    nature: 'Livret réglementé',
    product: 'Livret A',
    usage: 'Épargne',
    balance: '12000,00',
  })

  const subtotal = (usage: string) =>
    page.getByTestId(`usage-group-${usage}`).getByTestId('usage-subtotal')
  await expect(subtotal('current')).toHaveText(euros(200_000))
  await expect(subtotal('emergency')).toHaveText(euros(500_000))
  await expect(subtotal('savings')).toHaveText(euros(1_200_000))
  await expect(page.getByTestId('accounts-total')).toContainText(
    euros(1_900_000),
  )
  await expect(subtotal('current')).toHaveCSS(
    'font-variant-numeric',
    'tabular-nums',
  )
  const lepIcon = page
    .getByTestId('usage-group-emergency')
    .getByTestId('account-icon-image')
  await expect(lepIcon).toHaveAttribute('src', /^data:image\/webp;base64,/)
  await expect(lepIcon).toHaveJSProperty('naturalWidth', 64)
  await expect(
    page
      .getByTestId('usage-group-savings')
      .getByTestId('account-icon-initials'),
  ).toHaveText('LA')

  const currentGroup = page.getByTestId('usage-group-current')
  await currentGroup.getByTestId('account-toggle').click()
  await currentGroup.getByTestId('add-payment-method').click()
  const form = page.getByTestId('payment-method-form')
  await expect(form).toBeVisible()
  await page.getByTestId('payment-method-label').fill('Carte CA')
  await page.getByTestId('payment-method-submit').click()
  await expect(form).toBeHidden()
  await expect(currentGroup).toContainText('Carte CA')
  await expect(currentGroup).toContainText('Carte bancaire')
  await expect(currentGroup).toContainText('1 moyen de paiement')

  await expect(page.getByTestId('account-operations')).toHaveCount(0)
  await expect(
    currentGroup.getByTestId('account-online-access-slot'),
  ).toBeVisible()

  await page.setViewportSize({ width: 412, height: 915 })
  await expect(
    currentGroup.getByTestId('account-online-access-slot'),
  ).toBeHidden()
  for (const row of await page
    .locator('[data-testid^="usage-group-"] li[data-sortable-item="account"]')
    .all()) {
    const name = row.getByTestId('account-name')
    expect(
      await name.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
      await name.innerText(),
    ).toBe(true)
    const nameBox = await name.boundingBox()
    const balanceBox = await row.getByTestId('account-balance').boundingBox()
    const detailsBox = await row.getByTestId('account-details').boundingBox()
    if (nameBox === null || balanceBox === null || detailsBox === null) {
      throw new Error('The account row is not rendered')
    }
    expect(
      Math.abs(
        nameBox.y + nameBox.height / 2 - (balanceBox.y + balanceBox.height / 2),
      ),
    ).toBeLessThan(1)
    expect(balanceBox.x).toBeGreaterThan(nameBox.x + nameBox.width)
    expect(detailsBox.y).toBeGreaterThanOrEqual(nameBox.y + nameBox.height)
  }

  guard.assertClean()
})
