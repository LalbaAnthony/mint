import type { CommandPaletteGroup, CommandPaletteItem } from '@nuxt/ui'
import type { Account } from '@mint/shared/types/accounts'
import type { Operation } from '@mint/shared/types/operations'
import type { Schedule } from '@mint/shared/types/schedules'
import type { SearchBudget, SearchEnvelope } from '@mint/shared/types/search'
import type { AccountIconProps } from './components'
import type { MoneyVariant } from './referentials'

export type SearchSection =
  'accounts' | 'operations' | 'schedules' | 'budgets' | 'envelopes'

export type SearchTarget =
  | { kind: 'account'; account: Account }
  | { kind: 'operation'; operation: Operation }
  | { kind: 'schedule'; schedule: Schedule }
  | { kind: 'budget'; budget: SearchBudget }
  | { kind: 'envelope'; envelope: SearchEnvelope }

export interface SearchPreviewItem extends CommandPaletteItem {
  amount?: SearchPreviewAmount
  account?: AccountIconProps
}

export type SearchPreviewGroup = CommandPaletteGroup<SearchPreviewItem>

export interface GlobalSearchOptions {
  operationsLimit: number
  initialText?: string
}

export interface SearchPreviewAmount {
  cents: number
  variant: MoneyVariant
  threshold: number | null
  concealable: boolean
}

export interface AppSearchTriggerProps {
  collapsed: boolean
}

export interface SearchAccountRowProps {
  account: Account
}

export interface SearchOperationRowProps {
  operation: Operation
}

export interface SearchScheduleRowProps {
  schedule: Schedule
}

export interface SearchBudgetRowProps {
  result: SearchBudget
}

export interface SearchSectionCardProps {
  section: SearchSection
  total: number
}

export interface SearchEnvelopeRowProps {
  result: SearchEnvelope
}
