import { monthStart } from '@mint/shared/engines/dates'
import { resourceIdParamsSchema } from '@mint/shared/schemas/admin'
import {
  createBudgetRequestSchema,
  budgetMonthAmountRequestSchema,
  budgetMonthOverrideSchema,
  budgetMonthParamsSchema,
  budgetMonthQuerySchema,
  budgetMonthResponseSchema,
  budgetSchema,
  updateBudgetRequestSchema,
} from '@mint/shared/schemas/budgets'
import { parisDate } from '../clock.js'
import {
  budgetFieldsOf,
  budgetMonth,
  budgetView,
  findUserBudget,
  parseBudgetFields,
  removeBudgetMonthAmount,
  replaceBudgetCategories,
  setBudgetMonthAmount,
  validateBudgetReferences,
} from '../budgets/budgets.js'
import { defineUserRoute } from '../http/route.js'
import { loadBudgetCategoryIds } from '../planning/inputs.js'
import { errorResponse, noBody, noParams } from '../schemas/http.js'

const tag = 'budgets'

const accessErrors = { 401: errorResponse('No valid session') }

const resourceErrors = {
  ...accessErrors,
  404: errorResponse('Unknown budget, account, payment method or category'),
}

const referenceConflicts = errorResponse(
  'Archived account, payment method or category newly referenced, or category already in another budget',
)

export const budgetMonthRoute = defineUserRoute({
  method: 'get',
  path: '/budgets',
  summary:
    'Amount, carry-over, consumption and availability of each active budget for one month, the current one by default, with their totals (BUD-03 to BUD-08)',
  tag,
  body: noBody,
  params: noParams,
  query: budgetMonthQuerySchema,
  responses: {
    200: {
      description: 'Budgets of the month',
      schema: budgetMonthResponseSchema,
    },
    400: errorResponse('Invalid month'),
    ...accessErrors,
  },
  handle: async ({ app, user, query }) => {
    const today = parisDate(app.clock.now())
    return {
      status: 200,
      body: await budgetMonth(
        app,
        user.id,
        query.month ?? monthStart(today),
        today,
      ),
    }
  },
})

export const createBudgetRoute = defineUserRoute({
  method: 'post',
  path: '/budgets',
  summary:
    'Create a budget on expense categories, debited on a default account or payment method (BUD-01)',
  tag,
  body: createBudgetRequestSchema,
  params: noParams,
  responses: {
    201: { description: 'Budget created', schema: budgetSchema },
    400: errorResponse('Invalid body or category that is not an expense one'),
    ...resourceErrors,
    409: referenceConflicts,
  },
  handle: async ({ app, user, body }) => {
    const budget = await app.sequelize.transaction(async (transaction) => {
      await validateBudgetReferences(app, user.id, body, null, transaction)
      const created = await app.models.Budget.create(
        {
          userId: user.id,
          label: body.label,
          monthlyAmountCents: body.monthlyAmountCents,
          accountId: body.accountId,
          paymentMethodId: body.paymentMethodId,
          carryOver: body.carryOver,
          active: body.active,
          createdOn: parisDate(app.clock.now()),
        },
        { transaction },
      )
      await replaceBudgetCategories(
        app,
        user.id,
        created.id,
        body.categoryIds,
        transaction,
      )
      return budgetView(app, created, transaction)
    })
    return { status: 201, body: budget }
  },
})

export const updateBudgetRoute = defineUserRoute({
  method: 'patch',
  path: '/budgets/:id',
  summary: 'Modify a budget, its categories included',
  tag,
  body: updateBudgetRequestSchema,
  params: resourceIdParamsSchema,
  responses: {
    200: { description: 'Budget modified', schema: budgetSchema },
    400: errorResponse('Invalid body or category that is not an expense one'),
    ...resourceErrors,
    409: referenceConflicts,
  },
  handle: async ({ app, user, params, body }) => {
    const budget = await app.sequelize.transaction(async (transaction) => {
      const found = await findUserBudget(app, user.id, params.id, transaction)
      const currentIds =
        (await loadBudgetCategoryIds(app, [found.id], transaction)).get(
          found.id,
        ) ?? []
      const fields = parseBudgetFields({
        ...budgetFieldsOf(found, currentIds),
        ...body,
      })
      await validateBudgetReferences(
        app,
        user.id,
        fields,
        { budget: found, categoryIds: currentIds },
        transaction,
      )
      await found.update(
        {
          label: fields.label,
          monthlyAmountCents: fields.monthlyAmountCents,
          accountId: fields.accountId,
          paymentMethodId: fields.paymentMethodId,
          carryOver: fields.carryOver,
          active: fields.active,
        },
        { transaction },
      )
      await replaceBudgetCategories(
        app,
        user.id,
        found.id,
        fields.categoryIds,
        transaction,
      )
      return budgetView(app, found, transaction)
    })
    return { status: 200, body: budget }
  },
})

export const deleteBudgetRoute = defineUserRoute({
  method: 'delete',
  path: '/budgets/:id',
  summary: 'Delete a budget and its category memberships',
  tag,
  body: noBody,
  params: resourceIdParamsSchema,
  responses: {
    204: { description: 'Budget deleted' },
    ...resourceErrors,
  },
  handle: async ({ app, user, params }) => {
    const budget = await findUserBudget(app, user.id, params.id)
    await budget.destroy()
    return { status: 204 }
  },
})

export const setBudgetMonthAmountRoute = defineUserRoute({
  method: 'post',
  path: '/budgets/:id/months/:month',
  summary:
    'Set the amount of a budget for one month, possibly zero, without changing its monthly amount (BUD-07)',
  tag,
  body: budgetMonthAmountRequestSchema,
  params: budgetMonthParamsSchema,
  responses: {
    200: {
      description: 'Amount of the month set',
      schema: budgetMonthOverrideSchema,
    },
    400: errorResponse('Invalid amount'),
    ...accessErrors,
    404: errorResponse('Unknown budget, or month not the first day of one'),
  },
  handle: async ({ app, user, params, body }) => ({
    status: 200,
    body: await setBudgetMonthAmount(
      app,
      user.id,
      params.id,
      params.month,
      body.amountCents,
    ),
  }),
})

export const removeBudgetMonthAmountRoute = defineUserRoute({
  method: 'delete',
  path: '/budgets/:id/months/:month',
  summary:
    'Remove the amount of a budget for one month, which goes back to its monthly amount (BUD-07)',
  tag,
  body: noBody,
  params: budgetMonthParamsSchema,
  responses: {
    204: { description: 'Monthly amount restored' },
    ...accessErrors,
    404: errorResponse('Unknown budget, or month not the first day of one'),
  },
  handle: async ({ app, user, params }) => {
    await removeBudgetMonthAmount(app, user.id, params.id, params.month)
    return { status: 204 }
  },
})
