import { resourceIdParamsSchema } from '@mint/shared/schemas/admin'
import {
  applyRulesRequestSchema,
  applyRulesResponseSchema,
  createRuleRequestSchema,
  maxReappliedOperations,
  reapplyRulesPreviewRequestSchema,
  reapplyRulesPreviewSchema,
  reorderRulesRequestSchema,
  ruleListResponseSchema,
  ruleSchema,
  ruleSuggestionQuerySchema,
  ruleSuggestionSchema,
  updateRuleRequestSchema,
} from '@mint/shared/schemas/rules'
import { toIssues, validationFailed } from '../http/http-error.js'
import { ensureSameMembers } from '../http/ordering.js'
import { defineUserRoute } from '../http/route.js'
import { findUserOperation } from '../operations/operations.js'
import {
  applyReapplication,
  planReapplication,
  previewRuleReapplication,
  toReapplyPreview,
} from '../rules/reapply.js'
import {
  findUserRule,
  nextRulePriority,
  ruleColumns,
  ruleFieldsOf,
  suggestRule,
  toRule,
  validateRuleReferences,
} from '../rules/rules.js'
import { errorResponse, noBody, noParams } from '../schemas/http.js'
import { operationTagIds } from '../tags/tags.js'

const tag = 'rules'

const accessErrors = { 401: errorResponse('No valid session') }

const resourceErrors = {
  ...accessErrors,
  404: errorResponse('Unknown rule, account, category or tag'),
}

export const listRulesRoute = defineUserRoute({
  method: 'get',
  path: '/rules',
  summary: 'Categorization rules by priority (REG-01, REG-02)',
  tag,
  body: noBody,
  params: noParams,
  responses: {
    200: { description: 'Rules', schema: ruleListResponseSchema },
    ...accessErrors,
  },
  handle: async ({ app, user }) => {
    const rules = await app.models.CategorizationRule.findAll({
      where: { userId: user.id },
      order: [
        ['priority', 'ASC'],
        ['createdAt', 'ASC'],
      ],
    })
    return { status: 200, body: rules.map(toRule) }
  },
})

export const createRuleRoute = defineUserRoute({
  method: 'post',
  path: '/rules',
  summary:
    'Create a rule on the bank label, optionally the account, the sign and an amount range, classifying into a category or a transfer, placed last (REG-01)',
  tag,
  body: createRuleRequestSchema,
  params: noParams,
  responses: {
    201: { description: 'Rule created', schema: ruleSchema },
    400: errorResponse('Invalid body or regular expression'),
    ...resourceErrors,
    409: errorResponse('Archived account or category'),
  },
  handle: async ({ app, user, body }) => {
    await validateRuleReferences(app, user.id, body, null)
    const rule = await app.models.CategorizationRule.create({
      ...ruleColumns(body),
      userId: user.id,
      priority: await nextRulePriority(app, user.id),
    })
    return { status: 201, body: toRule(rule) }
  },
})

export const updateRuleRoute = defineUserRoute({
  method: 'patch',
  path: '/rules/:id',
  summary: 'Modify a rule',
  tag,
  body: updateRuleRequestSchema,
  params: resourceIdParamsSchema,
  responses: {
    200: { description: 'Rule modified', schema: ruleSchema },
    400: errorResponse('Invalid body or regular expression'),
    ...resourceErrors,
    409: errorResponse('Archived account or category newly referenced'),
  },
  handle: async ({ app, user, params, body }) => {
    const rule = await findUserRule(app, user.id, params.id)
    const previous = ruleFieldsOf(rule)
    const merged = createRuleRequestSchema.safeParse({ ...previous, ...body })
    if (!merged.success) {
      throw validationFailed(toIssues(merged.error))
    }
    await validateRuleReferences(app, user.id, merged.data, previous)
    await rule.update(ruleColumns(merged.data))
    return { status: 200, body: toRule(rule) }
  },
})

export const deleteRuleRoute = defineUserRoute({
  method: 'delete',
  path: '/rules/:id',
  summary: 'Delete a rule; the operations it classified keep their category',
  tag,
  body: noBody,
  params: resourceIdParamsSchema,
  responses: {
    204: { description: 'Rule deleted' },
    ...resourceErrors,
  },
  handle: async ({ app, user, params }) => {
    const rule = await findUserRule(app, user.id, params.id)
    await rule.destroy()
    return { status: 204 }
  },
})

export const reorderRulesRoute = defineUserRoute({
  method: 'post',
  path: '/rules/reorder',
  summary:
    'Set the priority of every rule, the first one applying first (REG-02)',
  tag,
  body: reorderRulesRequestSchema,
  params: noParams,
  responses: {
    204: { description: 'Order saved' },
    400: errorResponse('Invalid request body'),
    ...accessErrors,
    409: errorResponse('The list is not exactly the rules of the user'),
  },
  handle: async ({ app, user, body }) => {
    await app.sequelize.transaction(async (transaction) => {
      const rules = await app.models.CategorizationRule.findAll({
        where: { userId: user.id },
        transaction,
      })
      ensureSameMembers(
        rules.map((rule) => rule.id),
        body.ruleIds,
      )
      for (const [index, id] of body.ruleIds.entries()) {
        await app.models.CategorizationRule.update(
          { priority: index },
          { where: { id, userId: user.id }, transaction },
        )
      }
    })
    return { status: 204 }
  },
})

export const suggestRuleRoute = defineUserRoute({
  method: 'get',
  path: '/rules/suggestion',
  summary:
    'Rule prefilled from an operation: its bank label, or else its label, without digits nor dates, its sign, its category and its tags (REG-03)',
  tag,
  body: noBody,
  params: noParams,
  query: ruleSuggestionQuerySchema,
  responses: {
    200: { description: 'Suggested rule', schema: ruleSuggestionSchema },
    400: errorResponse('Invalid operation identifier'),
    ...accessErrors,
    404: errorResponse('Unknown operation'),
  },
  handle: async ({ app, user, query }) => {
    const operation = await findUserOperation(app, user.id, query.operationId)
    return {
      status: 200,
      body: suggestRule(operation, await operationTagIds(app, operation.id)),
    }
  },
})

export const previewRulesReapplicationRoute = defineUserRoute({
  method: 'post',
  path: '/rules/reapply/preview',
  summary: `Preview what the active rules would change on selected operations, or what one rule would change on every operation it governs (at most ${maxReappliedOperations} changes, the most recent, the others counted as omitted): category, conversion into a transfer or tags, and why the others stay unchanged (REG-05)`,
  tag,
  body: reapplyRulesPreviewRequestSchema,
  requestBody: { format: 'json', limit: '256kb' },
  params: noParams,
  responses: {
    200: {
      description: 'Changes, skipped operations and omitted changes',
      schema: reapplyRulesPreviewSchema,
    },
    400: errorResponse('Invalid request body'),
    ...accessErrors,
    404: errorResponse('Unknown operation or rule'),
  },
  handle: async ({ app, user, body }) => {
    if (body.ruleId !== undefined) {
      return {
        status: 200,
        body: await previewRuleReapplication(app, user.id, body.ruleId),
      }
    }
    if (body.operationIds === undefined) {
      throw validationFailed([{ path: ['operationIds'], message: 'required' }])
    }
    return {
      status: 200,
      body: toReapplyPreview(
        await planReapplication(app, user.id, body.operationIds),
      ),
    }
  },
})

export const applyRulesReapplicationRoute = defineUserRoute({
  method: 'post',
  path: '/rules/reapply',
  summary:
    'Apply the previewed changes kept by the user, all or nothing, refused when the rules or the operations changed since the preview (REG-05)',
  tag,
  body: applyRulesRequestSchema,
  requestBody: { format: 'json', limit: '6mb' },
  params: noParams,
  responses: {
    200: {
      description: 'Number of operations updated',
      schema: applyRulesResponseSchema,
    },
    400: errorResponse('Invalid request body'),
    ...accessErrors,
    404: errorResponse('Unknown operation'),
    409: errorResponse('The preview is outdated'),
  },
  handle: async ({ app, user, body }) => ({
    status: 200,
    body: {
      updated: await applyReapplication(app, user.id, body.changes),
    },
  }),
})
