import { resourceIdParamsSchema } from '@mint/shared/schemas/admin'
import {
  createEnvelopeRequestSchema,
  envelopeListResponseSchema,
  envelopeSchema,
  updateEnvelopeRequestSchema,
} from '@mint/shared/schemas/envelopes'
import { parisDate } from '../clock.js'
import {
  envelopeFieldsOf,
  envelopeList,
  envelopeView,
  findUserEnvelope,
  loadEnvelopeParts,
  parseEnvelopeFields,
  replaceEnvelopeParts,
  validateEnvelopeParts,
} from '../envelopes/envelopes.js'
import { conflict } from '../http/http-error.js'
import { defineUserRoute } from '../http/route.js'
import { errorResponse, noBody, noParams } from '../schemas/http.js'

const tag = 'envelopes'

const accessErrors = { 401: errorResponse('No valid session') }

const resourceErrors = {
  ...accessErrors,
  404: errorResponse('Unknown envelope or account'),
}

const invalidParts = errorResponse(
  'Invalid body, account not eligible, or part above the available amount of its account',
)

export const listEnvelopesRoute = defineUserRoute({
  method: 'get',
  path: '/envelopes',
  summary:
    'Active envelopes with their reserved amount, remaining amount and monthly effort, their totals, the archived envelopes and the eligible accounts (ENL-02 to ENL-06)',
  tag,
  body: noBody,
  params: noParams,
  responses: {
    200: { description: 'Envelopes', schema: envelopeListResponseSchema },
    ...accessErrors,
  },
  handle: async ({ app, user }) => ({
    status: 200,
    body: await envelopeList(app, user.id, parisDate(app.clock.now())),
  }),
})

export const createEnvelopeRoute = defineUserRoute({
  method: 'post',
  path: '/envelopes',
  summary:
    'Create an envelope; each part must fit in the available amount of its account (ENL-01 to ENL-03)',
  tag,
  body: createEnvelopeRequestSchema,
  params: noParams,
  responses: {
    201: { description: 'Envelope created', schema: envelopeSchema },
    400: invalidParts,
    ...resourceErrors,
  },
  handle: async ({ app, user, body }) => {
    const today = parisDate(app.clock.now())
    const envelope = await app.sequelize.transaction(async (transaction) => {
      await validateEnvelopeParts(
        app,
        user.id,
        null,
        body.parts,
        today,
        transaction,
      )
      const created = await app.models.Envelope.create(
        {
          userId: user.id,
          label: body.label,
          targetCents: body.targetCents,
          targetDate: body.targetDate,
          note: body.note,
        },
        { transaction },
      )
      await replaceEnvelopeParts(
        app,
        user.id,
        created.id,
        body.parts,
        transaction,
      )
      return envelopeView(app, created, transaction)
    })
    return { status: 201, body: envelope }
  },
})

export const updateEnvelopeRoute = defineUserRoute({
  method: 'patch',
  path: '/envelopes/:id',
  summary:
    'Modify an envelope; parts, when given, replace all of them and are all checked again (ENL-03); an archived envelope takes no part',
  tag,
  body: updateEnvelopeRequestSchema,
  params: resourceIdParamsSchema,
  responses: {
    200: { description: 'Envelope modified', schema: envelopeSchema },
    400: invalidParts,
    ...resourceErrors,
    409: errorResponse('Parts given to an archived envelope'),
  },
  handle: async ({ app, user, params, body }) => {
    const today = parisDate(app.clock.now())
    const envelope = await app.sequelize.transaction(async (transaction) => {
      const found = await findUserEnvelope(app, user.id, params.id, transaction)
      const currentParts =
        (await loadEnvelopeParts(app, user.id, [found.id], transaction)).get(
          found.id,
        ) ?? []
      const fields = parseEnvelopeFields({
        ...envelopeFieldsOf(found, currentParts),
        ...body,
      })
      if (found.archivedAt !== null && fields.parts.length > 0) {
        throw conflict('archived')
      }
      await validateEnvelopeParts(
        app,
        user.id,
        found.id,
        fields.parts,
        today,
        transaction,
      )
      await found.update(
        {
          label: fields.label,
          targetCents: fields.targetCents,
          targetDate: fields.targetDate,
          note: fields.note,
        },
        { transaction },
      )
      await replaceEnvelopeParts(
        app,
        user.id,
        found.id,
        fields.parts,
        transaction,
      )
      return envelopeView(app, found, transaction)
    })
    return { status: 200, body: envelope }
  },
})

export const archiveEnvelopeRoute = defineUserRoute({
  method: 'post',
  path: '/envelopes/:id/archive',
  summary:
    'Archive an envelope and remove its parts; label, target, target date and note are kept (ENL-07)',
  tag,
  body: noBody,
  params: resourceIdParamsSchema,
  responses: {
    200: { description: 'Envelope archived', schema: envelopeSchema },
    ...resourceErrors,
    409: errorResponse('Envelope already archived'),
  },
  handle: async ({ app, user, params }) => {
    const envelope = await app.sequelize.transaction(async (transaction) => {
      const found = await findUserEnvelope(app, user.id, params.id, transaction)
      if (found.archivedAt !== null) {
        throw conflict('archived')
      }
      await replaceEnvelopeParts(app, user.id, found.id, [], transaction)
      await found.update({ archivedAt: app.clock.now() }, { transaction })
      return envelopeView(app, found, transaction)
    })
    return { status: 200, body: envelope }
  },
})

export const restoreEnvelopeRoute = defineUserRoute({
  method: 'post',
  path: '/envelopes/:id/restore',
  summary: 'Restore an archived envelope, active again without part (ENL-07)',
  tag,
  body: noBody,
  params: resourceIdParamsSchema,
  responses: {
    200: { description: 'Envelope restored', schema: envelopeSchema },
    ...resourceErrors,
    409: errorResponse('Envelope not archived'),
  },
  handle: async ({ app, user, params }) => {
    const envelope = await app.sequelize.transaction(async (transaction) => {
      const found = await findUserEnvelope(app, user.id, params.id, transaction)
      if (found.archivedAt === null) {
        throw conflict('not_archived')
      }
      await found.update({ archivedAt: null }, { transaction })
      return envelopeView(app, found, transaction)
    })
    return { status: 200, body: envelope }
  },
})

export const deleteEnvelopeRoute = defineUserRoute({
  method: 'delete',
  path: '/envelopes/:id',
  summary: 'Delete an envelope and its parts (ENL-07)',
  tag,
  body: noBody,
  params: resourceIdParamsSchema,
  responses: {
    204: { description: 'Envelope deleted' },
    ...resourceErrors,
  },
  handle: async ({ app, user, params }) => {
    const envelope = await findUserEnvelope(app, user.id, params.id)
    await envelope.destroy()
    return { status: 204 }
  },
})
