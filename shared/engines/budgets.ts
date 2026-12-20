import type { CategoryInput } from '../types/categories.js'
import type {
  BudgetInput,
  BudgetMonthOverride,
  BudgetMonthStatus,
  BudgetShare,
  BudgetSharesInput,
} from '../types/budgets.js'
import type { CategorizedMovement } from '../types/transactions.js'
import { spreadEvenly } from './amounts.js'
import {
  enumerateDays,
  enumerateMonths,
  isWithin,
  monthEnd,
  monthStart,
} from './dates.js'

export function budgetCategoryIndex(
  budgets: readonly BudgetInput[],
  categories: readonly CategoryInput[],
): Map<string, string> {
  const index = new Map<string, string>()
  for (const budget of budgets) {
    if (!budget.active) {
      continue
    }
    for (const categoryId of budget.categoryIds) {
      index.set(categoryId, budget.id)
    }
  }
  for (const category of categories) {
    if (category.parentId === null || index.has(category.id)) {
      continue
    }
    const parentBudgetId = index.get(category.parentId)
    if (parentBudgetId !== undefined) {
      index.set(category.id, parentBudgetId)
    }
  }
  return index
}

export function budgetMonthOverride(
  budget: BudgetInput,
  month: string,
): BudgetMonthOverride | null {
  return (
    budget.monthOverrides.find((candidate) => candidate.month === month) ?? null
  )
}

export function budgetMonthAmountCents(
  budget: BudgetInput,
  month: string,
): number {
  return (
    budgetMonthOverride(budget, month)?.amountCents ?? budget.monthlyAmountCents
  )
}

export function spentCents(
  budgetId: string,
  from: string,
  to: string,
  movements: readonly CategorizedMovement[],
  categoryIndex: ReadonlyMap<string, string>,
): number {
  return movements.reduce((spent, movement) => {
    if (
      movement.categoryId === null ||
      categoryIndex.get(movement.categoryId) !== budgetId ||
      !isWithin(movement.date, from, to)
    ) {
      return spent
    }
    return spent - movement.amountCents
  }, 0)
}

export function budgetMonthStatus(
  budget: BudgetInput,
  month: string,
  operations: readonly CategorizedMovement[],
  categoryIndex: ReadonlyMap<string, string>,
): BudgetMonthStatus {
  const firstMonth = monthStart(budget.createdOn)
  const chain =
    budget.carryOver && month > firstMonth
      ? enumerateMonths(firstMonth, month)
      : [month]
  let carriedOverCents = 0
  let status: BudgetMonthStatus | null = null
  for (const chainMonth of chain) {
    const amountCents = budgetMonthAmountCents(budget, chainMonth)
    const consumedCents = spentCents(
      budget.id,
      chainMonth,
      monthEnd(chainMonth),
      operations,
      categoryIndex,
    )
    status = {
      budgetId: budget.id,
      month: chainMonth,
      amountCents,
      carriedOverCents,
      consumedCents,
      availableCents: amountCents + carriedOverCents - consumedCents,
    }
    carriedOverCents = status.availableCents
  }
  if (status === null) {
    throw new RangeError(`No budget status for ${month}`)
  }
  return status
}

function sharesOverDays(
  budget: BudgetInput,
  remainingCents: number,
  firstDay: string,
  lastDay: string,
): BudgetShare[] {
  const days = enumerateDays(firstDay, lastDay)
  const amounts = spreadEvenly(Math.max(0, remainingCents), days.length)
  return days.map((date, index) => ({
    budgetId: budget.id,
    label: budget.label,
    accountId: budget.accountId,
    date,
    amountCents: amounts[index] ?? 0,
  }))
}

export function budgetDailyShares(input: BudgetSharesInput): BudgetShare[] {
  const currentMonth = monthStart(input.today)
  const months = enumerateMonths(currentMonth, monthStart(input.endDate))
  return input.budgets
    .filter((budget) => budget.active)
    .flatMap((budget) =>
      months.flatMap((month) => {
        const lastDay = monthEnd(month)
        const committedCents = spentCents(
          budget.id,
          month,
          lastDay,
          input.commitments,
          input.categoryIndex,
        )
        if (month === currentMonth) {
          const status = budgetMonthStatus(
            budget,
            month,
            input.operations,
            input.categoryIndex,
          )
          return sharesOverDays(
            budget,
            status.availableCents - committedCents,
            input.today,
            lastDay,
          )
        }
        const consumedCents = spentCents(
          budget.id,
          month,
          lastDay,
          input.operations,
          input.categoryIndex,
        )
        return sharesOverDays(
          budget,
          budgetMonthAmountCents(budget, month) -
            consumedCents -
            committedCents,
          month,
          lastDay,
        )
      }),
    )
    .filter((share) => share.date <= input.endDate)
}
