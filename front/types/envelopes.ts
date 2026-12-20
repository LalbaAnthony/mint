import type {
  Envelope,
  EnvelopeAccount,
  EnvelopeLine,
  EnvelopeListResponse,
  EnvelopePart,
  EnvelopeStatus,
} from '@mint/shared/types/envelopes'

export type EnvelopeTone = 'primary' | 'success'

export type EnvelopePartFormState = {
  key: number
  accountId: string | undefined
  amount: string
}

export type EnvelopeFormState = {
  label: string
  target: string
  targetDate: string
  note: string
  parts: EnvelopePartFormState[]
}

export type EnvelopeImpact = {
  envelopeId: string
  label: string
  amountCents: number
}

export type EnvelopeImpactMessage =
  'envelopePartsRemoved' | 'usageCurrentRemovesParts'

export interface EnvelopeFormModalProps {
  envelope: Envelope | null
  accounts: EnvelopeAccount[]
}

export type EnvelopeFormModalEmits = {
  saved: [envelope: Envelope]
}

export interface EnvelopeProgressProps {
  targetCents: number
  status: EnvelopeStatus
}

export interface EnvelopeBadgesProps {
  status: EnvelopeStatus
}

export interface EnvelopeEffortProps {
  status: EnvelopeStatus
}

export interface EnvelopeEffortHeaderProps {
  label: string
}

export interface EnvelopePartsProps {
  parts: EnvelopePart[]
}

export interface EnvelopeRowProps {
  line: EnvelopeLine
  highlighted?: boolean
}

export type EnvelopeRowEmits = {
  edit: [envelope: Envelope]
  archive: [envelope: Envelope]
  delete: [envelope: Envelope]
}

export type EnvelopeActionHandlers = {
  edit: () => void
  archive: () => void
  delete: () => void
}

export type ArchivedEnvelopeActionHandlers = {
  restore: () => void
  edit: () => void
  delete: () => void
}

export interface EnvelopesCardProps {
  envelopes: EnvelopeListResponse
}
