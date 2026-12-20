import { z } from 'zod'
import { accountUsageSchema } from './accounts.js'
import { isoDateSchema, labelSchema } from './common.js'
import { noteSchema, positiveAmountCentsSchema } from './operations.js'
import type { AccountUsage } from '../types/accounts.js'

export const maxEnvelopeParts = 50

export const envelopeAccountUsages = [
  'emergency',
  'savings',
  'investment',
] as const

export function isEnvelopeAccountUsage(usage: AccountUsage): boolean {
  return envelopeAccountUsages.some((candidate) => candidate === usage)
}

export const envelopePartRequestSchema = z.object({
  accountId: z.uuid({ error: 'required' }),
  amountCents: positiveAmountCentsSchema,
})

export const envelopePartsRequestSchema = z
  .array(envelopePartRequestSchema, { error: 'invalid' })
  .max(maxEnvelopeParts, { error: 'too_long' })
  .superRefine((parts, context) => {
    const seen = new Set<string>()
    for (const [index, part] of parts.entries()) {
      if (seen.has(part.accountId)) {
        context.addIssue({
          code: 'custom',
          message: 'duplicate',
          path: [index, 'accountId'],
        })
      }
      seen.add(part.accountId)
    }
  })

const envelopeFieldsShape = {
  label: labelSchema,
  targetCents: positiveAmountCentsSchema,
  targetDate: isoDateSchema.nullable(),
  note: noteSchema,
  parts: envelopePartsRequestSchema,
}

export const createEnvelopeRequestSchema = z
  .object(envelopeFieldsShape)
  .meta({ id: 'CreateEnvelopeRequest' })

export const updateEnvelopeRequestSchema = z
  .object(envelopeFieldsShape)
  .partial()
  .meta({ id: 'UpdateEnvelopeRequest' })

export const envelopePartSchema = z
  .object({
    accountId: z.uuid(),
    amountCents: z.number().int(),
  })
  .meta({ id: 'EnvelopePart' })

export const envelopeSchema = z
  .object({
    id: z.uuid(),
    label: z.string(),
    targetCents: z.number().int(),
    targetDate: z.iso.date().nullable(),
    note: z.string().nullable(),
    parts: z.array(envelopePartSchema),
    archivedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Envelope' })

export const envelopeStatusSchema = z
  .object({
    reservedCents: z.number().int(),
    remainingCents: z.number().int(),
    excessCents: z.number().int(),
    reached: z.boolean(),
    overdue: z.boolean(),
    months: z.number().int().nullable(),
    monthlyEffortCents: z.number().int().nullable(),
  })
  .meta({ id: 'EnvelopeStatus' })

export const envelopeLineSchema = z
  .object({
    envelope: envelopeSchema,
    status: envelopeStatusSchema,
  })
  .meta({ id: 'EnvelopeLine' })

export const envelopeTotalsSchema = z
  .object({
    targetCents: z.number().int(),
    reservedCents: z.number().int(),
    remainingCents: z.number().int(),
    monthlyEffortCents: z.number().int(),
  })
  .meta({ id: 'EnvelopeTotals' })

export const envelopeAccountSchema = z
  .object({
    accountId: z.uuid(),
    usage: accountUsageSchema,
    currentBalanceCents: z.number().int(),
    reservedCents: z.number().int(),
  })
  .meta({ id: 'EnvelopeAccount' })

export const envelopeListResponseSchema = z
  .object({
    today: z.iso.date(),
    lines: z.array(envelopeLineSchema),
    totals: envelopeTotalsSchema,
    archived: z.array(envelopeSchema),
    accounts: z.array(envelopeAccountSchema),
  })
  .meta({ id: 'EnvelopeListResponse' })
