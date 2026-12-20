import type {
  EnvelopeInput,
  EnvelopePartInput,
  EnvelopePartIssue,
  EnvelopeStatus,
  EnvelopeTotals,
} from '../types/envelopes.js'
import { divideRoundUp } from './amounts.js'
import { monthsBetween, parseIsoDate } from './dates.js'

export const lastDayCountingCurrentMonth = 14
export const firstDayCountingTargetMonth = 15

export function envelopeReservedCents(
  parts: readonly EnvelopePartInput[],
): number {
  return parts.reduce((total, part) => total + part.amountCents, 0)
}

export function envelopeMonths(today: string, targetDate: string): number {
  const fullMonthsBetween = monthsBetween(today, targetDate) - 1
  const countsCurrentMonth =
    parseIsoDate(today).day <= lastDayCountingCurrentMonth ? 1 : 0
  const countsTargetMonth =
    parseIsoDate(targetDate).day >= firstDayCountingTargetMonth ? 1 : 0
  return fullMonthsBetween + countsCurrentMonth + countsTargetMonth
}

export function envelopeStatus(
  envelope: EnvelopeInput,
  today: string,
): EnvelopeStatus {
  const reservedCents = envelopeReservedCents(envelope.parts)
  const remainingCents = Math.max(0, envelope.targetCents - reservedCents)
  const excessCents = Math.max(0, reservedCents - envelope.targetCents)
  const reached = reservedCents >= envelope.targetCents
  const overdue =
    !reached && envelope.targetDate !== null && envelope.targetDate < today
  const plansEffort = !reached && !overdue && envelope.targetDate !== null
  const months =
    plansEffort && envelope.targetDate !== null
      ? envelopeMonths(today, envelope.targetDate)
      : null
  const monthlyEffortCents =
    months === null
      ? null
      : months === 0
        ? remainingCents
        : divideRoundUp(remainingCents, months)
  return {
    reservedCents,
    remainingCents,
    excessCents,
    reached,
    overdue,
    months,
    monthlyEffortCents,
  }
}

export function envelopeTotals(
  envelopes: readonly { targetCents: number; status: EnvelopeStatus }[],
): EnvelopeTotals {
  return envelopes.reduce<EnvelopeTotals>(
    (totals, envelope) => ({
      targetCents: totals.targetCents + envelope.targetCents,
      reservedCents: totals.reservedCents + envelope.status.reservedCents,
      remainingCents: totals.remainingCents + envelope.status.remainingCents,
      monthlyEffortCents:
        totals.monthlyEffortCents + (envelope.status.monthlyEffortCents ?? 0),
    }),
    {
      targetCents: 0,
      reservedCents: 0,
      remainingCents: 0,
      monthlyEffortCents: 0,
    },
  )
}

export function compareEnvelopes(
  first: Pick<EnvelopeInput, 'id' | 'label' | 'targetDate'>,
  second: Pick<EnvelopeInput, 'id' | 'label' | 'targetDate'>,
): number {
  if (first.targetDate !== second.targetDate) {
    if (first.targetDate === null) {
      return 1
    }
    if (second.targetDate === null) {
      return -1
    }
    return first.targetDate < second.targetDate ? -1 : 1
  }
  const byLabel = first.label.localeCompare(second.label, 'fr', {
    sensitivity: 'base',
  })
  if (byLabel !== 0) {
    return byLabel
  }
  return first.id < second.id ? -1 : first.id > second.id ? 1 : 0
}

export function envelopeAvailableCents(
  accountId: string,
  currentBalances: ReadonlyMap<string, number>,
  otherParts: readonly EnvelopePartInput[],
): number {
  const reservedElsewhere = envelopeReservedCents(
    otherParts.filter((part) => part.accountId === accountId),
  )
  return (currentBalances.get(accountId) ?? 0) - reservedElsewhere
}

export function exceedingEnvelopeParts(
  parts: readonly EnvelopePartInput[],
  currentBalances: ReadonlyMap<string, number>,
  otherParts: readonly EnvelopePartInput[],
): EnvelopePartIssue[] {
  return parts.flatMap((part, index) => {
    const availableCents = envelopeAvailableCents(
      part.accountId,
      currentBalances,
      otherParts,
    )
    return part.amountCents > availableCents ? [{ index, availableCents }] : []
  })
}
