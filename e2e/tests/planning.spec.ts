import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import {
  administratorEmail,
  administratorPassword,
  guardPage,
  login,
} from '../support.ts'

function euros(cents: number, signDisplay: 'auto' | 'exceptZero' = 'auto') {
  return new Intl.NumberFormat('fr', {
    style: 'currency',
    currency: 'EUR',
    signDisplay,
  }).format(cents / 100)
}

async function choose(page: Page, testId: string, option: string) {
  await page.getByTestId(testId).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

async function createAccount(page: Page, name: string): Promise<void> {
  await page.goto('/accounts')
  await page.getByTestId('accounts-add').click()
  const form = page.getByTestId('account-form')
  await expect(form).toBeVisible()
  await page.getByTestId('account-name-input').fill(name)
  await page.getByTestId('account-initial-balance').fill('2000')
  await page.getByTestId('account-submit').click()
  await expect(form).toBeHidden()
}

async function bounds(locator: Locator) {
  const box = await locator.boundingBox()
  if (box === null) {
    throw new Error(`${locator.toString()} is not rendered`)
  }
  return box
}

async function expectIconBeforeValue(page: Page, testId: string) {
  const select = page.getByTestId(testId)
  const icon = await bounds(select.locator('[data-slot="leading"] > *'))
  const value = await bounds(select.locator('[data-slot="value"]'))
  expect(icon.x + icon.width).toBeLessThanOrEqual(value.x)
}

async function recordExpense(
  page: Page,
  account: string,
  amount: string,
  label: string,
  category?: string,
): Promise<void> {
  await page.getByTestId('sidebar-quick-add').click()
  await page.getByRole('menuitem', { name: 'Dépense' }).click()
  const form = page.getByTestId('operation-form')
  await expect(form).toBeVisible()
  await choose(page, 'operation-source', account)
  await expectIconBeforeValue(page, 'operation-source')
  await page.getByTestId('operation-amount').fill(amount)
  await page.getByTestId('operation-label').fill(label)
  if (category !== undefined) {
    await choose(page, 'operation-category', category)
  }
  await page.getByTestId('operation-submit').click()
  await expect(form).toBeHidden()
}

function isoDateOfTooltip(text: string, today: string): string {
  const shown = text.split('\n')[0]?.trim()
  const format = new Intl.DateTimeFormat('fr', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  })
  const dayMs = 86_400_000
  const start = Date.parse(`${today}T00:00:00Z`) - 40 * dayMs
  for (let offset = 0; offset < 450; offset += 1) {
    const date = new Date(start + offset * dayMs)
    if (format.format(date) === shown) {
      return date.toISOString().slice(0, 10)
    }
  }
  throw new Error(`No date matches the tooltip "${text}"`)
}

const curvePointerCursor = `[...document.querySelectorAll(
  '[data-testid="balance-curve-chart"], [data-testid="balance-curve-chart"] *',
)].some((node) => node.style?.cursor === 'pointer')`

test.beforeEach(async ({ page }) => {
  await login(page, administratorEmail, administratorPassword)
  await expect(page).toHaveURL('/')
})

test('ECH-01, ECH-10: create a monthly schedule and see its next occurrence', async ({
  page,
}) => {
  const guard = guardPage(page)
  const account = `Courant échéances ${Date.now()}`
  await createAccount(page, account)

  await page.goto('/schedules')
  await page.getByTestId('schedules-add').click()
  const form = page.getByTestId('schedule-form')
  await expect(form).toBeVisible()
  await page.getByTestId('schedule-label').fill('Loyer e2e')
  await page.getByTestId('schedule-amount').fill('600')
  await choose(page, 'schedule-source', account)
  await choose(page, 'schedule-category', 'Logement')
  await page.getByTestId('schedule-submit').click()
  await expect(form).toBeHidden()

  const row = page.getByRole('row', { name: /Loyer e2e/ })
  await expect(row).toContainText('Tous les mois')
  await expect(row).toContainText(euros(-60_000, 'exceptZero'))
  await expect(row).toContainText(euros(60_000))
  await expect(page.getByTestId('total-expenses')).not.toHaveText(euros(0))

  await row.click()
  await expect(page.getByTestId('schedule-occurrences')).toBeVisible()
  guard.assertClean()
})

test('OPE-01, CPT-04: record an expense from the quick add and see the account balance move', async ({
  page,
}) => {
  const guard = guardPage(page)
  const account = `Courant opérations ${Date.now()}`
  await createAccount(page, account)

  await recordExpense(page, account, '45,50', 'Boulangerie e2e')

  await page.goto('/operations')
  await expect(page.getByTestId('operations-table')).toContainText(
    'Boulangerie e2e',
  )
  await expect(page.getByTestId('operations-table')).toContainText(
    euros(-4_550, 'exceptZero'),
  )
  await page.goto('/accounts')
  await expect(page.getByTestId('usage-group-current')).toContainText(account)
  await expect(page.getByTestId('usage-group-current')).toContainText(
    euros(195_450),
  )
  guard.assertClean()
})

test('OPE-05, CHG-106: the account filter keeps its height with the icons of the chosen accounts', async ({
  page,
}) => {
  const guard = guardPage(page)
  await createAccount(page, `Courant filtre ${Date.now()}`)
  await page.goto('/operations')
  await page.getByTestId('operations-filters-toggle').click()
  const filter = page.getByTestId('filter-accounts')
  const empty = await bounds(filter)

  await filter.click()
  await page.getByRole('option').first().click()
  await page.keyboard.press('Escape')

  const value = page.getByTestId('account-multi-select-value')
  await expect(value.locator('[data-testid^="account-icon-"]')).toBeVisible()
  expect((await bounds(filter)).height).toBe(empty.height)
  guard.assertClean()
})

test('BUD-01, BUD-06, BUD-08: create a budget and see its consumption and the totals of the month', async ({
  page,
}) => {
  const guard = guardPage(page)
  const account = `Courant budgets ${Date.now()}`
  await createAccount(page, account)

  await page.goto('/budgets')
  await page.getByTestId('budgets-add').click()
  const form = page.getByTestId('budget-form')
  await expect(form).toBeVisible()
  await page.getByTestId('budget-label').fill('Courses e2e')
  await page.getByTestId('budget-amount').fill('300')
  await choose(page, 'budget-source', account)
  await page.getByTestId('budget-categories').click()
  await page.getByRole('option', { name: 'Courses', exact: true }).click()
  await page.keyboard.press('Escape')
  await page.getByTestId('budget-submit').click()
  await expect(form).toBeHidden()

  await recordExpense(page, account, '120', 'Supermarché e2e', 'Courses')

  const row = page
    .getByTestId('budgets-list')
    .getByRole('row')
    .filter({ hasText: 'Courses e2e' })
  await expect(row.getByTestId('budget-consumed')).toHaveText(
    `${euros(12_000)} sur ${euros(30_000)}`,
  )
  await expect(row.getByTestId('budget-available')).toHaveText(euros(18_000))
  await expect(page.getByTestId('budgets-total-available')).toHaveText(
    euros(18_000),
  )
  guard.assertClean()
})

test('ENL-01, ENL-03, ENL-06, ENL-09: reserve money on a savings account for a project and see it on the dashboard', async ({
  page,
}) => {
  const guard = guardPage(page)
  const account = `Livret enveloppes ${Date.now()}`
  const label = `Voiture e2e ${Date.now()}`
  await page.goto('/accounts')
  await page.getByTestId('accounts-add').click()
  const accountForm = page.getByTestId('account-form')
  await expect(accountForm).toBeVisible()
  await page.getByTestId('account-name-input').fill(account)
  await choose(page, 'account-usage', 'Épargne')
  await page.getByTestId('account-initial-balance').fill('2000')
  await page.getByTestId('account-submit').click()
  await expect(accountForm).toBeHidden()

  await page.goto('/envelopes')
  await page.getByTestId('envelopes-add').click()
  const form = page.getByTestId('envelope-form')
  await expect(form).toBeVisible()
  await page.getByTestId('envelope-label').fill(label)
  await page.getByTestId('envelope-target').fill('1500')
  await page.getByTestId('envelope-part-add').click()
  await choose(page, 'envelope-part-account', account)
  await expect(form.getByText(`Disponible : ${euros(200_000)}`)).toBeVisible()
  await page.getByTestId('envelope-part-amount').fill('2500')
  await expect(
    form.getByText(`Dépasse le disponible de ${euros(50_000)}`),
  ).toBeVisible()
  await page.getByTestId('envelope-part-amount').fill('600')
  await page.getByTestId('envelope-submit').click()
  await expect(form).toBeHidden()

  const row = page
    .getByTestId('envelopes-list')
    .getByRole('row')
    .filter({ hasText: label })
  await expect(row.getByTestId('envelope-reserved')).toHaveText(
    `${euros(60_000)} sur ${euros(150_000)}`,
  )
  await expect(row.getByTestId('envelope-remaining')).toHaveText(euros(90_000))

  await page.goto('/')
  await expect(
    page.getByTestId('dashboard-envelopes').getByText(label),
  ).toBeVisible()
  guard.assertClean()
})

test('CAL-01 to CAL-03, DSH-01, ADR 0042: read the day in the calendar and the balance curve, then open a curve day in the calendar', async ({
  page,
}) => {
  const guard = guardPage(page)
  const account = `Courant calendrier ${Date.now()}`
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
  }).format(new Date())
  await createAccount(page, account)
  await recordExpense(page, account, '50', 'Marché e2e')

  await page.goto('/calendar')
  await choose(page, 'forecast-account', account)
  const cell = page.getByTestId(`calendar-day-${today}`)
  await expect(cell).toContainText('1 opération')
  await expect(cell.getByTestId('calendar-balance')).toHaveText(euros(195_000))
  await expect(page.getByTestId('calendar-day-detail')).toContainText(
    'Marché e2e',
  )

  await page.goto('/')
  await choose(page, 'forecast-account', account)
  await expect(
    page.getByTestId('balance-curve-chart').locator('svg'),
  ).toBeVisible()
  await page.getByTestId('balance-curve-show-data').click()
  await expect(page.getByTestId('balance-curve-table')).toContainText(
    euros(195_000),
  )

  const chart = page.getByTestId('balance-curve-chart')
  await chart.scrollIntoViewIfNeeded()
  const box = await bounds(chart)
  const inPlot = { x: box.width / 2, y: box.height / 3 }
  await chart.hover({ position: inPlot })
  const tooltip = chart
    .locator('div')
    .filter({ hasText: /(Prévu|Réel) :/ })
    .last()
  await expect(tooltip).toBeVisible()
  const hovered = isoDateOfTooltip(await tooltip.innerText(), today)
  await expect.poll(() => page.evaluate(curvePointerCursor)).toBe(true)
  await chart.click({ position: inPlot })
  await expect(page).toHaveURL('/calendar')
  await expect(page.getByTestId(`calendar-select-${hovered}`)).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByTestId('forecast-account')).toContainText(account)

  await page.goto('/')
  await choose(page, 'forecast-account', 'Tous les comptes')
  await page.getByTestId('balance-curve-show-data').click()
  const lastDay = page.getByTestId('balance-curve-day-link').last()
  const href = (await lastDay.getAttribute('href')) ?? ''
  const linkedDay = new URLSearchParams(href.split('?')[1]).get('day')
  expect(linkedDay).not.toBeNull()
  await lastDay.click()
  await expect(page).toHaveURL('/calendar')
  await expect(
    page.getByTestId(`calendar-select-${linkedDay ?? ''}`),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('forecast-account')).toContainText(
    'Tous les comptes',
  )
  guard.assertClean()
})

test('IMP-01 to IMP-07, RAP-04: import a CSV line and confirm its reconciliation proposal', async ({
  page,
}) => {
  const guard = guardPage(page)
  const account = `Courant import ${Date.now()}`
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
  }).format(new Date())
  const inThreeDays = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
  }).format(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000))
  const [year, month, day] = today.split('-')
  await createAccount(page, account)

  await page.goto('/schedules')
  await page.getByTestId('schedules-add').click()
  const form = page.getByTestId('schedule-form')
  await expect(form).toBeVisible()
  await page.getByTestId('schedule-label').fill('Loyer import e2e')
  await page.getByTestId('schedule-amount').fill('600')
  await choose(page, 'schedule-source', account)
  await choose(page, 'schedule-category', 'Logement')
  await page.getByTestId('schedule-start-date').fill(inThreeDays)
  await page.getByTestId('schedule-submit').click()
  await expect(form).toBeHidden()

  await page.goto('/import')
  await choose(page, 'import-account', account)
  await page.getByTestId('import-file').setInputFiles({
    name: 'releve.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      `Date;Libellé;Montant\n${day}/${month}/${year};PRLV LOYER;-600,00\n`,
    ),
  })
  await page.getByTestId('import-upload').click()
  await choose(page, 'import-amount-mode', 'Une colonne signée')
  await page.getByTestId('import-preview').click()
  await expect(page.getByTestId('import-review')).toContainText('PRLV LOYER')
  await expect(page.getByTestId('import-reconcile-1')).toContainText(
    'Loyer import e2e',
  )
  await page.getByTestId('import-validate').click()
  await expect(page.getByTestId('import-history')).toContainText('Validé')

  await page.goto('/operations')
  await expect(page.getByTestId('operations-table')).toContainText(
    'Loyer import e2e',
  )
  await expect(
    page.getByTestId('operations-table').getByTestId('badge-reconciled'),
  ).toBeVisible()
  guard.assertClean()
})
