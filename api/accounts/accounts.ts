import type { Transaction } from 'sequelize'
import {
  accountUsages,
  createAccountRequestSchema,
} from '@mint/shared/schemas/accounts'
import type {
  Account,
  AccountOverview,
  AccountUsage,
  CreateAccountRequest,
} from '@mint/shared/types/accounts'
import { parisDate } from '../clock.js'
import { notFound, toIssues, validationFailed } from '../http/http-error.js'
import type { AppDependencies } from '../types/app.js'
import type { DataAccess } from '../types/planning.js'
import type { AccountModel } from '../types/models.js'
import type { InvestmentSummary } from '@mint/shared/types/valuations'
import { loadAccountBalances } from '../planning/usage.js'
import { loadInvestmentSummaries } from './investments.js'
import { loadSavingsSummaries } from './savings.js'
import type { SavingsSummary } from '../types/savings.js'
import { loadStatementGaps } from './statements.js'

export function currentBalanceCents(
  account: AccountModel,
  balances: ReadonlyMap<string, number>,
): number {
  return account.initialBalanceCents + (balances.get(account.id) ?? 0)
}

export async function accountWithBalance(
  app: AppDependencies,
  account: AccountModel,
  transaction?: Transaction,
): Promise<Account> {
  const today = parisDate(app.clock.now())
  const balances = await loadAccountBalances(
    app,
    account.userId,
    today,
    transaction,
  )
  return toAccount(
    account,
    balances,
    await loadStatementGaps(app, account.userId, transaction),
    await loadInvestmentSummaries(
      app,
      account.userId,
      [account],
      today,
      transaction,
    ),
    await loadSavingsSummaries(
      app,
      account.userId,
      [account],
      today,
      transaction,
    ),
  )
}

export function toAccount(
  account: AccountModel,
  balances: ReadonlyMap<string, number>,
  gaps: ReadonlyMap<string, number> = new Map(),
  investments: ReadonlyMap<string, InvestmentSummary> = new Map(),
  savings: ReadonlyMap<string, SavingsSummary> = new Map(),
): Account {
  const investment = investments.get(account.id) ?? null
  const saving = savings.get(account.id)
  return {
    id: account.id,
    name: account.name,
    nature: account.nature,
    regulatedProduct: account.regulatedProduct,
    usage: account.usage,
    institution: account.institution,
    initialBalanceCents: account.initialBalanceCents,
    initialBalanceDate: account.initialBalanceDate,
    lowBalanceThresholdCents: account.lowBalanceThresholdCents,
    depositCapCents: account.depositCapCents,
    capitalizedInterestCents: account.capitalizedInterestCents,
    interestMethod: account.interestMethod,
    capitalization: account.capitalization,
    anniversaryDate: account.anniversaryDate,
    icon: account.icon,
    onlineAccessUrl: account.onlineAccessUrl,
    sortOrder: account.sortOrder,
    archivedAt: account.archivedAt?.toISOString() ?? null,
    currentBalanceCents:
      investment?.referenceBalanceCents ??
      currentBalanceCents(account, balances),
    reconciliationGapCents: gaps.get(account.id) ?? null,
    investment,
    interest: saving?.interest ?? null,
    depositCapExcessCents: saving?.depositCapExcessCents ?? null,
  }
}

function sumBalances(accounts: Account[]): number {
  return accounts.reduce(
    (total, account) => total + account.currentBalanceCents,
    0,
  )
}

export function buildAccountOverview(accounts: Account[]): AccountOverview {
  const active = accounts.filter((account) => account.archivedAt === null)
  const groups = accountUsages.flatMap((usage) => {
    const members = active.filter((account) => account.usage === usage)
    return members.length === 0
      ? []
      : [{ usage, subtotalCents: sumBalances(members), accounts: members }]
  })
  return {
    totalCents: groups.reduce((total, group) => total + group.subtotalCents, 0),
    groups,
    archived: accounts.filter((account) => account.archivedAt !== null),
  }
}

export async function findUserAccount(
  app: DataAccess,
  userId: string,
  id: string,
  transaction?: Transaction,
): Promise<AccountModel> {
  const account = await app.models.Account.findOne({
    where: { id, userId },
    transaction,
  })
  if (account === null) {
    throw notFound()
  }
  return account
}

export async function nextAccountSortOrder(
  app: AppDependencies,
  userId: string,
  usage: AccountUsage,
  transaction?: Transaction,
): Promise<number> {
  const last = await app.models.Account.findOne({
    where: { userId, usage, archivedAt: null },
    order: [['sortOrder', 'DESC']],
    transaction,
  })
  return last === null ? 0 : last.sortOrder + 1
}

export function validateAccountFields(
  app: AppDependencies,
  fields: unknown,
): CreateAccountRequest {
  const result = createAccountRequestSchema.safeParse(fields)
  if (!result.success) {
    throw validationFailed(toIssues(result.error))
  }
  if (result.data.initialBalanceDate > parisDate(app.clock.now())) {
    throw validationFailed([
      { path: ['initialBalanceDate'], message: 'date_in_future' },
    ])
  }
  return result.data
}

export function accountFields(account: AccountModel): CreateAccountRequest {
  return {
    name: account.name,
    nature: account.nature,
    regulatedProduct: account.regulatedProduct,
    usage: account.usage,
    institution: account.institution,
    initialBalanceCents: account.initialBalanceCents,
    initialBalanceDate: account.initialBalanceDate,
    lowBalanceThresholdCents: account.lowBalanceThresholdCents,
    depositCapCents: account.depositCapCents,
    capitalizedInterestCents: account.capitalizedInterestCents,
    interestMethod: account.interestMethod,
    capitalization: account.capitalization,
    anniversaryDate: account.anniversaryDate,
    icon: account.icon,
    onlineAccessUrl: account.onlineAccessUrl,
  }
}
