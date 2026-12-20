import type {
  Envelope,
  EnvelopeAccount,
  EnvelopeListResponse,
  EnvelopeStatus,
} from '@mint/shared/types/envelopes'
import type { EnvelopeImpact, EnvelopeTone } from '~~/types/envelopes'

export function envelopeTone(status: EnvelopeStatus): EnvelopeTone {
  return status.reached ? 'success' : 'primary'
}

export function envelopeProgress(
  reservedCents: number,
  targetCents: number,
): number {
  if (targetCents <= 0) {
    return 0
  }
  return Math.min(100, Math.max(0, (reservedCents / targetCents) * 100))
}

export function envelopePercent(
  reservedCents: number,
  targetCents: number,
): number {
  if (targetCents <= 0) {
    return 0
  }
  return Math.floor((reservedCents * 100) / targetCents)
}

export function envelopeAvailableCents(
  account: EnvelopeAccount,
  envelope: Envelope | null,
): number {
  const ownPart =
    envelope === null || envelope.archivedAt !== null
      ? 0
      : (envelope.parts.find((part) => part.accountId === account.accountId)
          ?.amountCents ?? 0)
  return account.currentBalanceCents - account.reservedCents + ownPart
}

export function accountEnvelopeImpacts(
  envelopes: EnvelopeListResponse | null,
  accountId: string,
): EnvelopeImpact[] {
  return (envelopes?.lines ?? []).flatMap(({ envelope }) =>
    envelope.parts
      .filter((part) => part.accountId === accountId)
      .map((part) => ({
        envelopeId: envelope.id,
        label: envelope.label,
        amountCents: part.amountCents,
      })),
  )
}
