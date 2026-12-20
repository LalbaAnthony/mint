<script setup lang="ts">
import type { EnvelopeEffortProps } from '~~/types/envelopes'

defineProps<EnvelopeEffortProps>()

const { t } = useI18n()
const { money, spokenMoney } = useAmountMask()
</script>

<template>
  <div
    v-if="status.monthlyEffortCents !== null && status.months !== null"
    class="flex flex-col"
    data-testid="envelope-effort"
  >
    <span class="text-sm font-semibold tabular-nums text-default">
      <ConcealedText
        v-if="status.months > 0"
        :text="
          t('envelopes.perMonth', { amount: money(status.monthlyEffortCents) })
        "
        :spoken-text="
          t('envelopes.perMonth', {
            amount: spokenMoney(status.monthlyEffortCents),
          })
        "
      />
      <ConcealedText
        v-else
        :text="money(status.monthlyEffortCents)"
        :spoken-text="spokenMoney(status.monthlyEffortCents)"
      />
    </span>
    <span class="text-xs text-muted" data-testid="envelope-effort-months">
      {{
        status.months > 0
          ? t('envelopes.overMonths', { n: status.months }, status.months)
          : t('envelopes.dueNow')
      }}
    </span>
  </div>
</template>
