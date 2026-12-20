import type { z } from 'zod'
import type {
  searchBudgetSchema,
  searchEnvelopeSchema,
  searchOperationsSchema,
  searchQuerySchema,
  searchResponseSchema,
} from '../schemas/search.js'

export type SearchQuery = z.infer<typeof searchQuerySchema>

export type SearchBudget = z.infer<typeof searchBudgetSchema>

export type SearchEnvelope = z.infer<typeof searchEnvelopeSchema>

export type SearchOperations = z.infer<typeof searchOperationsSchema>

export type SearchResponse = z.infer<typeof searchResponseSchema>
