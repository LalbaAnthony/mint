import { Op } from 'sequelize'
import type { Transaction } from 'sequelize'
import { createBudgetRequestSchema } from '@mint/shared/schemas/budgets'
import { daysBetween, monthEnd, monthStart } from '@mint/shared/engines/dates'
import {
  budgetCategoryIndex,
  budgetMonthOverride,
  budgetMonthStatus,
} from '@mint/shared/engines/budgets'
import type {
  CreateBudgetRequest,
  Budget,
  BudgetMonthLine,
  BudgetMonthOverrideView,
  BudgetMonthResponse,
  BudgetMonthTotals,
} from '@mint/shared/types/budgets'
import { findUserAccount } from '../accounts/accounts.js'
import { findUserCategory } from '../categories/categories.js'
import {
  conflict,
  notFound,
  toIssues,
  validationFailed,
} from '../http/http-error.js'
import { findUserPaymentMethod } from '../payment-methods/payment-methods.js'
import {
  loadCategoryInputs,
  loadBudgetCategoryIds,
  loadBudgetMonthOverrides,
  loadPaymentMethodsById,
  toBudgetInput,
  toOperationInput,
} from '../planning/inputs.js'
import type { BudgetSnapshot } from '../types/budgets.js'
import type { BudgetModel, BudgetMonthOverrideModel } from '../types/models.js'
import type { DataAccess } from '../types/planning.js'

export async function findUserBudget(
  data: DataAccess,
  userId: string,
  id: string,
  transaction?: Transaction,
): Promise<BudgetModel> {
  const budget = await data.models.Budget.findOne({
    where: { id, userId },
    transaction,
  })
  if (budget === null) {
    throw notFound()
  }
  return budget
}

export function toBudget(
  budget: BudgetModel,
  categoryIds: readonly string[],
): Budget {
  return {
    id: budget.id,
    label: budget.label,
    monthlyAmountCents: budget.monthlyAmountCents,
    accountId: budget.accountId,
    paymentMethodId: budget.paymentMethodId,
    carryOver: budget.carryOver,
    active: budget.active,
    categoryIds: [...categoryIds],
    createdAt: budget.createdAt.toISOString(),
  }
}

export async function budgetView(
  data: DataAccess,
  budget: BudgetModel,
  transaction?: Transaction,
): Promise<Budget> {
  const categoryIds = await loadBudgetCategoryIds(
    data,
    [budget.id],
    transaction,
  )
  return toBudget(budget, categoryIds.get(budget.id) ?? [])
}

export function parseBudgetFields(fields: unknown): CreateBudgetRequest {
  const parsed = createBudgetRequestSchema.safeParse(fields)
  if (!parsed.success) {
    throw validationFailed(toIssues(parsed.error))
  }
  return parsed.data
}

export function budgetFieldsOf(
  budget: BudgetModel,
  categoryIds: readonly string[],
): CreateBudgetRequest {
  return {
    label: budget.label,
    monthlyAmountCents: budget.monthlyAmountCents,
    accountId: budget.accountId,
    paymentMethodId: budget.paymentMethodId,
    carryOver: budget.carryOver,
    active: budget.active,
    categoryIds: [...categoryIds],
  }
}

async function ensureAccountUsable(
  data: DataAccess,
  userId: string,
  accountId: string,
  isNewReference: boolean,
  transaction?: Transaction,
): Promise<void> {
  const account = await findUserAccount(data, userId, accountId, transaction)
  if (isNewReference && account.archivedAt !== null) {
    throw conflict('account_archived')
  }
}

export async function validateBudgetReferences(
  data: DataAccess,
  userId: string,
  fields: CreateBudgetRequest,
  previous: BudgetSnapshot | null,
  transaction?: Transaction,
): Promise<void> {
  if (fields.accountId !== null) {
    await ensureAccountUsable(
      data,
      userId,
      fields.accountId,
      previous?.budget.accountId !== fields.accountId,
      transaction,
    )
  }
  if (fields.paymentMethodId !== null) {
    const paymentMethod = await findUserPaymentMethod(
      data,
      userId,
      fields.paymentMethodId,
      transaction,
    )
    const isNewReference = previous?.budget.paymentMethodId !== paymentMethod.id
    if (isNewReference && paymentMethod.archivedAt !== null) {
      throw conflict('payment_method_archived')
    }
    await ensureAccountUsable(
      data,
      userId,
      paymentMethod.accountId,
      isNewReference,
      transaction,
    )
  }
  for (const [index, categoryId] of fields.categoryIds.entries()) {
    const category = await findUserCategory(
      data,
      userId,
      categoryId,
      transaction,
    )
    if (category.kind !== 'expense') {
      throw validationFailed([
        { path: ['categoryIds', index], message: 'category_kind_mismatch' },
      ])
    }
    const isNewMembership = !(
      previous?.categoryIds.includes(categoryId) ?? false
    )
    if (isNewMembership && category.archivedAt !== null) {
      throw conflict('category_archived')
    }
  }
  const elsewhere = await data.models.BudgetCategory.count({
    where: {
      userId,
      categoryId: { [Op.in]: fields.categoryIds },
      ...(previous === null
        ? {}
        : { budgetId: { [Op.ne]: previous.budget.id } }),
    },
    transaction,
  })
  if (elsewhere > 0) {
    throw conflict('category_in_budget')
  }
}

export async function replaceBudgetCategories(
  data: DataAccess,
  userId: string,
  budgetId: string,
  categoryIds: readonly string[],
  transaction: Transaction,
): Promise<void> {
  await data.models.BudgetCategory.destroy({
    where: { budgetId, categoryId: { [Op.notIn]: [...categoryIds] } },
    transaction,
  })
  const existing = await data.models.BudgetCategory.findAll({
    where: { budgetId },
    transaction,
  })
  const kept = new Set(existing.map((row) => row.categoryId))
  for (const categoryId of categoryIds) {
    if (!kept.has(categoryId)) {
      await data.models.BudgetCategory.create(
        { userId, budgetId, categoryId },
        { transaction },
      )
    }
  }
}

export async function budgetMonth(
  data: DataAccess,
  userId: string,
  month: string,
  today: string,
): Promise<BudgetMonthResponse> {
  const currentMonth = monthStart(today)
  const budgets = await data.models.Budget.findAll({
    where: { userId },
    order: [
      ['createdAt', 'ASC'],
      ['id', 'ASC'],
    ],
  })
  const budgetIds = budgets.map((budget) => budget.id)
  const categoryIds = await loadBudgetCategoryIds(data, budgetIds)
  const monthOverrides = await loadBudgetMonthOverrides(data, budgetIds)
  const paymentMethods = await loadPaymentMethodsById(data, userId)
  const inputs = budgets.map((budget) =>
    toBudgetInput(
      budget,
      categoryIds.get(budget.id) ?? [],
      paymentMethods,
      monthOverrides.get(budget.id) ?? [],
    ),
  )
  const index = budgetCategoryIndex(
    inputs,
    await loadCategoryInputs(data, userId),
  )
  const earliest = inputs.reduce(
    (first, input) =>
      input.carryOver && monthStart(input.createdOn) < first
        ? monthStart(input.createdOn)
        : first,
    month,
  )
  const operations =
    index.size === 0
      ? []
      : (
          await data.models.Transaction.findAll({
            where: {
              userId,
              categoryId: { [Op.in]: [...index.keys()] },
              date: { [Op.between]: [earliest, monthEnd(month)] },
            },
          })
        ).map(toOperationInput)
  const remainingDays =
    month === currentMonth ? daysBetween(today, monthEnd(today)) + 1 : null
  const lines = budgets.flatMap((budget, position): BudgetMonthLine[] => {
    const input = inputs[position]
    if (input === undefined || !budget.active) {
      return []
    }
    const status = budgetMonthStatus(
      month > currentMonth ? { ...input, carryOver: false } : input,
      month,
      operations,
      index,
    )
    return [
      {
        budget: toBudget(budget, categoryIds.get(budget.id) ?? []),
        status: {
          amountCents: status.amountCents,
          overridden: budgetMonthOverride(input, month) !== null,
          carriedOverCents: status.carriedOverCents,
          consumedCents: status.consumedCents,
          availableCents: status.availableCents,
          availablePerDayCents:
            remainingDays === null
              ? null
              : Math.max(0, Math.floor(status.availableCents / remainingDays)),
        },
      },
    ]
  })
  return {
    month,
    currentMonth,
    remainingDays,
    lines,
    totals: budgetMonthTotals(lines),
    inactive: budgets
      .filter((budget) => !budget.active)
      .map((budget) => toBudget(budget, categoryIds.get(budget.id) ?? [])),
  }
}

export function budgetMonthTotals(
  lines: readonly BudgetMonthLine[],
): BudgetMonthTotals {
  return lines.reduce<BudgetMonthTotals>(
    (totals, { status }) => ({
      amountCents: totals.amountCents + status.amountCents,
      carriedOverCents: totals.carriedOverCents + status.carriedOverCents,
      consumedCents: totals.consumedCents + status.consumedCents,
      availableCents: totals.availableCents + status.availableCents,
    }),
    {
      amountCents: 0,
      carriedOverCents: 0,
      consumedCents: 0,
      availableCents: 0,
    },
  )
}

export function toBudgetMonthOverride(
  override: BudgetMonthOverrideModel,
): BudgetMonthOverrideView {
  return {
    budgetId: override.budgetId,
    month: override.month,
    amountCents: override.amountCents,
  }
}

export async function setBudgetMonthAmount(
  data: DataAccess,
  userId: string,
  budgetId: string,
  month: string,
  amountCents: number,
): Promise<BudgetMonthOverrideView> {
  return data.sequelize.transaction(async (transaction) => {
    const budget = await findUserBudget(data, userId, budgetId, transaction)
    const existing = await data.models.BudgetMonthOverride.findOne({
      where: { budgetId: budget.id, month },
      transaction,
    })
    if (existing !== null) {
      await existing.update({ amountCents }, { transaction })
      return toBudgetMonthOverride(existing)
    }
    const created = await data.models.BudgetMonthOverride.create(
      { budgetId: budget.id, month, amountCents },
      { transaction },
    )
    return toBudgetMonthOverride(created)
  })
}

export async function removeBudgetMonthAmount(
  data: DataAccess,
  userId: string,
  budgetId: string,
  month: string,
): Promise<void> {
  const budget = await findUserBudget(data, userId, budgetId)
  await data.models.BudgetMonthOverride.destroy({
    where: { budgetId: budget.id, month },
  })
}
