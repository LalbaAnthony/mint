import { Op } from 'sequelize'
import type { Transaction } from 'sequelize'
import {
  compareEnvelopes,
  envelopeStatus,
  envelopeTotals,
  exceedingEnvelopeParts,
} from '@mint/shared/engines/envelopes'
import {
  createEnvelopeRequestSchema,
  isEnvelopeAccountUsage,
} from '@mint/shared/schemas/envelopes'
import type {
  CreateEnvelopeRequest,
  Envelope,
  EnvelopeAccount,
  EnvelopeListResponse,
  EnvelopePartRequest,
} from '@mint/shared/types/envelopes'
import { currentBalanceCents } from '../accounts/accounts.js'
import { loadInvestmentSummaries } from '../accounts/investments.js'
import { notFound, toIssues, validationFailed } from '../http/http-error.js'
import { loadAccountBalances } from '../planning/usage.js'
import type {
  AccountModel,
  EnvelopeModel,
  EnvelopePartModel,
} from '../types/models.js'
import type { DataAccess } from '../types/planning.js'

export async function findUserEnvelope(
  data: DataAccess,
  userId: string,
  id: string,
  transaction?: Transaction,
): Promise<EnvelopeModel> {
  const envelope = await data.models.Envelope.findOne({
    where: { id, userId },
    transaction,
  })
  if (envelope === null) {
    throw notFound()
  }
  return envelope
}

export async function loadEnvelopeParts(
  data: DataAccess,
  userId: string,
  envelopeIds: readonly string[],
  transaction?: Transaction,
): Promise<Map<string, EnvelopePartModel[]>> {
  const parts =
    envelopeIds.length === 0
      ? []
      : await data.models.EnvelopePart.findAll({
          where: { userId, envelopeId: { [Op.in]: [...envelopeIds] } },
          transaction,
        })
  const accounts =
    parts.length === 0
      ? []
      : await data.models.Account.findAll({
          where: {
            userId,
            id: { [Op.in]: [...new Set(parts.map((part) => part.accountId))] },
          },
          order: [
            ['sortOrder', 'ASC'],
            ['createdAt', 'ASC'],
            ['id', 'ASC'],
          ],
          transaction,
        })
  const accountRank = new Map(
    accounts.map((account, index) => [account.id, index]),
  )
  const sortedParts = [...parts].sort(
    (left, right) =>
      (accountRank.get(left.accountId) ?? 0) -
      (accountRank.get(right.accountId) ?? 0),
  )
  const grouped = new Map<string, EnvelopePartModel[]>()
  for (const part of sortedParts) {
    grouped.set(part.envelopeId, [
      ...(grouped.get(part.envelopeId) ?? []),
      part,
    ])
  }
  return grouped
}

export function toEnvelope(
  envelope: EnvelopeModel,
  parts: readonly EnvelopePartModel[],
): Envelope {
  return {
    id: envelope.id,
    label: envelope.label,
    targetCents: envelope.targetCents,
    targetDate: envelope.targetDate,
    note: envelope.note,
    parts: parts.map((part) => ({
      accountId: part.accountId,
      amountCents: part.amountCents,
    })),
    archivedAt: envelope.archivedAt?.toISOString() ?? null,
    createdAt: envelope.createdAt.toISOString(),
  }
}

export async function envelopeView(
  data: DataAccess,
  envelope: EnvelopeModel,
  transaction?: Transaction,
): Promise<Envelope> {
  const parts = await loadEnvelopeParts(
    data,
    envelope.userId,
    [envelope.id],
    transaction,
  )
  return toEnvelope(envelope, parts.get(envelope.id) ?? [])
}

export function parseEnvelopeFields(fields: unknown): CreateEnvelopeRequest {
  const parsed = createEnvelopeRequestSchema.safeParse(fields)
  if (!parsed.success) {
    throw validationFailed(toIssues(parsed.error))
  }
  return parsed.data
}

export function envelopeFieldsOf(
  envelope: EnvelopeModel,
  parts: readonly EnvelopePartModel[],
): CreateEnvelopeRequest {
  return {
    label: envelope.label,
    targetCents: envelope.targetCents,
    targetDate: envelope.targetDate,
    note: envelope.note,
    parts: parts.map((part) => ({
      accountId: part.accountId,
      amountCents: part.amountCents,
    })),
  }
}

export async function loadCurrentBalances(
  data: DataAccess,
  userId: string,
  accounts: readonly AccountModel[],
  today: string,
  transaction?: Transaction,
): Promise<Map<string, number>> {
  const movements = await loadAccountBalances(data, userId, today, transaction)
  const investments = await loadInvestmentSummaries(
    data,
    userId,
    accounts,
    today,
    transaction,
  )
  return new Map(
    accounts.map((account) => [
      account.id,
      investments.get(account.id)?.referenceBalanceCents ??
        currentBalanceCents(account, movements),
    ]),
  )
}

function isEligibleAccount(account: AccountModel): boolean {
  return account.archivedAt === null && isEnvelopeAccountUsage(account.usage)
}

export async function validateEnvelopeParts(
  data: DataAccess,
  userId: string,
  envelopeId: string | null,
  parts: readonly EnvelopePartRequest[],
  today: string,
  transaction: Transaction,
): Promise<void> {
  if (parts.length === 0) {
    return
  }
  const accountIds = [...new Set(parts.map((part) => part.accountId))]
  const accounts = await data.models.Account.findAll({
    where: { userId, id: { [Op.in]: accountIds } },
    order: [['id', 'ASC']],
    lock: true,
    transaction,
  })
  const byId = new Map(accounts.map((account) => [account.id, account]))
  if (accountIds.some((id) => !byId.has(id))) {
    throw notFound()
  }
  const ineligible = parts.flatMap((part, index) => {
    const account = byId.get(part.accountId)
    return account === undefined || isEligibleAccount(account)
      ? []
      : [
          {
            path: ['parts', index, 'accountId'],
            message: 'account_not_eligible',
          },
        ]
  })
  if (ineligible.length > 0) {
    throw validationFailed(ineligible)
  }
  const otherParts = await data.models.EnvelopePart.findAll({
    where: {
      userId,
      accountId: { [Op.in]: accountIds },
      ...(envelopeId === null ? {} : { envelopeId: { [Op.ne]: envelopeId } }),
    },
    transaction,
  })
  const balances = await loadCurrentBalances(
    data,
    userId,
    accounts,
    today,
    transaction,
  )
  const exceeding = exceedingEnvelopeParts(parts, balances, otherParts)
  if (exceeding.length > 0) {
    throw validationFailed(
      exceeding.map((issue) => ({
        path: ['parts', issue.index, 'amountCents'],
        message: 'exceeds_available',
      })),
    )
  }
}

export async function replaceEnvelopeParts(
  data: DataAccess,
  userId: string,
  envelopeId: string,
  parts: readonly EnvelopePartRequest[],
  transaction: Transaction,
): Promise<void> {
  await data.models.EnvelopePart.destroy({
    where: { userId, envelopeId },
    transaction,
  })
  if (parts.length > 0) {
    await data.models.EnvelopePart.bulkCreate(
      parts.map((part) => ({
        userId,
        envelopeId,
        accountId: part.accountId,
        amountCents: part.amountCents,
      })),
      { transaction },
    )
  }
}

export async function removeAccountEnvelopeParts(
  data: DataAccess,
  userId: string,
  accountId: string,
  transaction: Transaction,
): Promise<void> {
  await data.models.EnvelopePart.destroy({
    where: { userId, accountId },
    transaction,
  })
}

async function envelopeAccounts(
  data: DataAccess,
  userId: string,
  today: string,
): Promise<EnvelopeAccount[]> {
  const accounts = (
    await data.models.Account.findAll({
      where: { userId, archivedAt: null },
      order: [
        ['sortOrder', 'ASC'],
        ['createdAt', 'ASC'],
      ],
    })
  ).filter(isEligibleAccount)
  if (accounts.length === 0) {
    return []
  }
  const balances = await loadCurrentBalances(data, userId, accounts, today)
  const parts = await data.models.EnvelopePart.findAll({
    where: {
      userId,
      accountId: { [Op.in]: accounts.map((account) => account.id) },
    },
  })
  return accounts.map((account) => ({
    accountId: account.id,
    usage: account.usage,
    currentBalanceCents: balances.get(account.id) ?? 0,
    reservedCents: parts
      .filter((part) => part.accountId === account.id)
      .reduce((total, part) => total + part.amountCents, 0),
  }))
}

export async function envelopeList(
  data: DataAccess,
  userId: string,
  today: string,
): Promise<EnvelopeListResponse> {
  const envelopes = await data.models.Envelope.findAll({ where: { userId } })
  const parts = await loadEnvelopeParts(
    data,
    userId,
    envelopes.map((envelope) => envelope.id),
  )
  const views = envelopes.map((envelope) =>
    toEnvelope(envelope, parts.get(envelope.id) ?? []),
  )
  const lines = views
    .filter((envelope) => envelope.archivedAt === null)
    .sort(compareEnvelopes)
    .map((envelope) => ({
      envelope,
      status: envelopeStatus(envelope, today),
    }))
  const archived = views
    .filter((envelope) => envelope.archivedAt !== null)
    .sort(
      (first, second) =>
        (second.archivedAt ?? '').localeCompare(first.archivedAt ?? '') ||
        compareEnvelopes(first, second),
    )
  return {
    today,
    lines,
    totals: envelopeTotals(
      lines.map((line) => ({
        targetCents: line.envelope.targetCents,
        status: line.status,
      })),
    ),
    archived,
    accounts: await envelopeAccounts(data, userId, today),
  }
}
