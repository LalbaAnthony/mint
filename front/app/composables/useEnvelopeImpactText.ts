import type { EnvelopeImpact, EnvelopeImpactMessage } from '~~/types/envelopes'

export function useEnvelopeImpactText() {
  const { t } = useI18n()
  const { formatMoney } = useFormatters()

  return (
    message: EnvelopeImpactMessage,
    impacts: EnvelopeImpact[],
  ): string => {
    if (impacts.length === 0) {
      return ''
    }
    const list = impacts
      .map((impact) =>
        t('accounts.envelopePart', {
          label: impact.label,
          amount: formatMoney(impact.amountCents),
        }),
      )
      .join(', ')
    const total = formatMoney(
      impacts.reduce((sum, impact) => sum + impact.amountCents, 0),
    )
    return t(`accounts.${message}`, { list, total })
  }
}
