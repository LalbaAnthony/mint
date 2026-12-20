import type { FormError, FormInputEvents } from '@nuxt/ui'
import type {
  Account,
  AccountUsage,
  AccountUsageGroup,
} from '@mint/shared/types/accounts'
import type { Category } from '@mint/shared/types/categories'
import type { PaymentMethod } from '@mint/shared/types/payment-methods'
import type { Tag } from '@mint/shared/types/tags'
import type {
  AccountAction,
  CategoryAction,
  CategoryNode,
  DataTone,
  MoneyVariant,
  PaymentMethodAction,
} from './referentials'
import type { EnvelopeImpact } from './envelopes'
import type { AccountOption, AccountOptionVisual } from './forms'

export interface ViewPanelProps {
  title: string
}

export interface AppBrandProps {
  variant: 'sidebar' | 'login'
  collapsed?: boolean
}

export interface AppFormFieldProps {
  label: string
  name: string
  hint?: string
  help?: string
  error?: string
}

export interface AppFormProps<State extends object> {
  state: State
  validate?: (state: State) => FormError[]
  validateOn?: FormInputEvents[]
  pending?: boolean
}

export interface AppFormEmits {
  submit: []
}

export interface ListPaginationProps {
  total: number
  itemsPerPage: number
}

export interface PageJumpProps {
  lastPage: number
}

export interface PageJumpEmits {
  jump: [page: number]
}

export interface PageJumpState {
  page: string
}

export interface AmountInputProps {
  placeholder?: string
}

export interface EmptyStateProps {
  icon: string
  title: string
  description: string
}

export interface ConfirmModalProps {
  title: string
  description: string
  confirmLabel: string
  pending?: boolean
  blocked?: boolean
}

export type ConfirmModalEmits = {
  confirm: []
}

export interface MoneyAmountProps {
  cents: number
  variant?: MoneyVariant
  threshold?: number | null
  concealable?: boolean
}

export interface ConcealedTextProps {
  text: string
  spokenText: string
}

export interface DataDotProps {
  tone: DataTone
}

export interface AccountIconProps {
  name: string
  usage: AccountUsage
  icon: string | null
}

export interface AccountOptionIconProps {
  visual: AccountOptionVisual
}

export interface AccountSelectProps<Value extends string> {
  items: AccountOption<Value>[]
}

export interface AccountGroupCardProps {
  group: AccountUsageGroup
  paymentMethods: PaymentMethod[]
  reordering: boolean
  expandedIds: string[]
  highlightedId?: string | null
}

export type AccountGroupCardEmits = {
  reorder: [accountIds: string[]]
  toggle: [accountId: string]
  accountAction: [action: AccountAction]
  paymentMethodAction: [action: PaymentMethodAction]
}

export interface PaymentMethodListProps {
  account: Account
  paymentMethods: PaymentMethod[]
}

export type PaymentMethodListEmits = {
  accountAction: [action: AccountAction]
  paymentMethodAction: [action: PaymentMethodAction]
}

export interface ArchivedAccountsCardProps {
  accounts: Account[]
  highlightedId?: string | null
}

export type ArchivedAccountsCardEmits = {
  accountAction: [action: AccountAction]
}

export interface AccountFormModalProps {
  account: Account | null
  envelopeImpacts: EnvelopeImpact[]
}

export type AccountFormModalEmits = {
  saved: [account: Account]
}

export interface PaymentMethodFormModalProps {
  paymentMethod: PaymentMethod | null
  accountId: string | null
  accounts: Account[]
}

export type PaymentMethodFormModalEmits = {
  saved: [paymentMethod: PaymentMethod]
}

export interface CategoryListProps {
  nodes: CategoryNode[]
  reordering: boolean
  nested?: boolean
}

export type CategoryListEmits = {
  reorder: [categoryIds: string[]]
  action: [action: CategoryAction]
}

export interface CategoryFormModalProps {
  category: Category | null
  parent: Category | null
  parents: Category[]
}

export type CategoryFormModalEmits = {
  saved: [category: Category]
}

export interface TagBadgesProps {
  tagIds: string[]
}

export interface TagSelectProps {
  testId?: string
}

export interface TagFormModalProps {
  tag: Tag | null
}

export type TagFormModalEmits = {
  saved: [tag: Tag]
}

export interface CapExcessBadgeProps {
  excessCents: number
  concealable?: boolean
}

export interface InterestModalProps {
  account: Account | null
}

export type InterestModalEmits = {
  changed: []
}

export interface OfflineGuardProps {
  block?: boolean
  message?: string
}
