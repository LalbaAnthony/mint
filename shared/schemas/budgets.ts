import { z } from 'zod'
import { isoDateSchema, labelSchema, maxAmountCents } from './common.js'
import { positiveAmountCentsSchema } from './operations.js'

export const maxBudgetCategories = 50

const optionalIdSchema = z.uuid({ error: 'invalid' }).nullable()

export const budgetFieldsSchema = z.object({
  label: labelSchema,
  monthlyAmountCents: positiveAmountCentsSchema,
  accountId: optionalIdSchema,
  paymentMethodId: optionalIdSchema,
  carryOver: z.boolean({ error: 'invalid' }),
  active: z.boolean({ error: 'invalid' }),
  categoryIds: z
    .array(z.uuid({ error: 'invalid' }), { error: 'required' })
    .min(1, { error: 'required' })
    .max(maxBudgetCategories, { error: 'too_long' })
    .refine((ids) => new Set(ids).size === ids.length, {
      error: 'duplicate',
    }),
})

export function defaultAccountIssue(budget: {
  accountId: string | null
  paymentMethodId: string | null
}): boolean {
  return (budget.accountId === null) === (budget.paymentMethodId === null)
}

export const createBudgetRequestSchema = budgetFieldsSchema
  .refine((budget) => !defaultAccountIssue(budget), {
    error: 'payment_or_account_required',
    path: ['accountId'],
  })
  .meta({ id: 'CreateBudgetRequest' })

export const updateBudgetRequestSchema = budgetFieldsSchema
  .partial()
  .meta({ id: 'UpdateBudgetRequest' })

export const budgetSchema = z
  .object({
    id: z.uuid(),
    label: z.string(),
    monthlyAmountCents: z.number().int(),
    accountId: z.uuid().nullable(),
    paymentMethodId: z.uuid().nullable(),
    carryOver: z.boolean(),
    active: z.boolean(),
    categoryIds: z.array(z.uuid()),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Budget' })

export const monthSchema = isoDateSchema.refine(
  (date) => date.endsWith('-01'),
  { error: 'invalid_month' },
)

export const budgetMonthQuerySchema = z
  .object({ month: monthSchema.optional() })
  .meta({ id: 'BudgetMonthQuery' })

export const budgetMonthParamsSchema = z.object({
  id: z.uuid(),
  month: monthSchema,
})

export const budgetMonthAmountRequestSchema = z
  .object({
    amountCents: z
      .number({ error: 'invalid_amount' })
      .int({ error: 'invalid_amount' })
      .min(0, { error: 'amount_out_of_range' })
      .max(maxAmountCents, { error: 'amount_out_of_range' }),
  })
  .meta({ id: 'BudgetMonthAmountRequest' })

export const budgetMonthOverrideSchema = z
  .object({
    budgetId: z.uuid(),
    month: z.iso.date(),
    amountCents: z.number().int(),
  })
  .meta({ id: 'BudgetMonthOverride' })

export const budgetMonthStatusSchema = z
  .object({
    amountCents: z.number().int(),
    overridden: z.boolean(),
    carriedOverCents: z.number().int(),
    consumedCents: z.number().int(),
    availableCents: z.number().int(),
    availablePerDayCents: z.number().int().nullable(),
  })
  .meta({ id: 'BudgetMonthStatus' })

export const budgetMonthLineSchema = z
  .object({
    budget: budgetSchema,
    status: budgetMonthStatusSchema,
  })
  .meta({ id: 'BudgetMonthLine' })

export const budgetMonthTotalsSchema = z
  .object({
    amountCents: z.number().int(),
    carriedOverCents: z.number().int(),
    consumedCents: z.number().int(),
    availableCents: z.number().int(),
  })
  .meta({ id: 'BudgetMonthTotals' })

export const budgetMonthResponseSchema = z
  .object({
    month: z.iso.date(),
    currentMonth: z.iso.date(),
    remainingDays: z.number().int().nullable(),
    lines: z.array(budgetMonthLineSchema),
    totals: budgetMonthTotalsSchema,
    inactive: z.array(budgetSchema),
  })
  .meta({ id: 'BudgetMonthResponse' })
