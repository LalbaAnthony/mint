import type { z } from 'zod'
import type {
  createEnvelopeRequestSchema,
  envelopeAccountSchema,
  envelopeLineSchema,
  envelopeListResponseSchema,
  envelopePartRequestSchema,
  envelopePartSchema,
  envelopeSchema,
  envelopeStatusSchema,
  envelopeTotalsSchema,
  updateEnvelopeRequestSchema,
} from '../schemas/envelopes.js'

export type EnvelopePartInput = {
  accountId: string
  amountCents: number
}

export type EnvelopeInput = {
  id: string
  label: string
  targetCents: number
  targetDate: string | null
  parts: readonly EnvelopePartInput[]
}

export type EnvelopePartIssue = {
  index: number
  availableCents: number
}

export type CreateEnvelopeRequest = z.infer<typeof createEnvelopeRequestSchema>

export type UpdateEnvelopeRequest = z.infer<typeof updateEnvelopeRequestSchema>

export type EnvelopePartRequest = z.infer<typeof envelopePartRequestSchema>

export type EnvelopePart = z.infer<typeof envelopePartSchema>

export type Envelope = z.infer<typeof envelopeSchema>

export type EnvelopeStatus = z.infer<typeof envelopeStatusSchema>

export type EnvelopeLine = z.infer<typeof envelopeLineSchema>

export type EnvelopeTotals = z.infer<typeof envelopeTotalsSchema>

export type EnvelopeAccount = z.infer<typeof envelopeAccountSchema>

export type EnvelopeListResponse = z.infer<typeof envelopeListResponseSchema>
