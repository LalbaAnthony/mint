import type { z } from 'zod'
import type {
  createBudgetRequestSchema,
  budgetMonthAmountRequestSchema,
  budgetMonthLineSchema,
  budgetMonthOverrideSchema,
  budgetMonthParamsSchema,
  budgetMonthQuerySchema,
  budgetMonthResponseSchema,
  budgetMonthStatusSchema,
  budgetMonthTotalsSchema,
  budgetSchema,
  updateBudgetRequestSchema,
} from '../schemas/budgets.js'
import type { CategorizedMovement } from './transactions.js'

export type BudgetMonthOverride = {
  month: string
  amountCents: number
}

export type BudgetInput = {
  id: string
  label: string
  accountId: string
  monthlyAmountCents: number
  carryOver: boolean
  active: boolean
  createdOn: string
  categoryIds: string[]
  monthOverrides: BudgetMonthOverride[]
}

export type BudgetMonthStatus = {
  budgetId: string
  month: string
  amountCents: number
  carriedOverCents: number
  consumedCents: number
  availableCents: number
}

export type BudgetShare = {
  budgetId: string
  label: string
  accountId: string
  date: string
  amountCents: number
}

export type BudgetSharesInput = {
  today: string
  endDate: string
  budgets: BudgetInput[]
  categoryIndex: ReadonlyMap<string, string>
  operations: readonly CategorizedMovement[]
  commitments: readonly CategorizedMovement[]
}

export type CreateBudgetRequest = z.infer<typeof createBudgetRequestSchema>

export type UpdateBudgetRequest = z.infer<typeof updateBudgetRequestSchema>

export type Budget = z.infer<typeof budgetSchema>

export type BudgetMonthQuery = z.infer<typeof budgetMonthQuerySchema>

export type BudgetMonthStatusView = z.infer<typeof budgetMonthStatusSchema>

export type BudgetMonthLine = z.infer<typeof budgetMonthLineSchema>

export type BudgetMonthResponse = z.infer<typeof budgetMonthResponseSchema>

export type BudgetMonthParams = z.infer<typeof budgetMonthParamsSchema>

export type BudgetMonthAmountRequest = z.infer<
  typeof budgetMonthAmountRequestSchema
>

export type BudgetMonthOverrideView = z.infer<typeof budgetMonthOverrideSchema>

export type BudgetMonthTotals = z.infer<typeof budgetMonthTotalsSchema>
