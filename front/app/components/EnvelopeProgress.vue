<script setup lang="ts">
import type { EnvelopeProgressProps } from '~~/types/envelopes'

const props = defineProps<EnvelopeProgressProps>()

const { t, locale } = useI18n()
const { money, spokenMoney } = useAmountMask()

const tone = computed(() => envelopeTone(props.status))
const progress = computed(() =>
  envelopeProgress(props.status.reservedCents, props.targetCents),
)
const percent = computed(() =>
  formatPercent(
    envelopePercent(props.status.reservedCents, props.targetCents),
    locale.value,
  ),
)
</script>

<template>
  <div class="flex min-w-32 flex-col gap-1">
    <UProgress
      :model-value="progress"
      :color="tone"
      size="md"
      :aria-label="
        t('envelopes.progressLabel', {
          reserved: spokenMoney(status.reservedCents),
          target: spokenMoney(targetCents),
        })
      "
      :data-tone="tone"
      data-testid="envelope-progress"
    />
    <div class="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
      <span class="tabular-nums text-default" data-testid="envelope-reserved">
        <ConcealedText
          :text="
            t('envelopes.reservedOfTarget', {
              reserved: money(status.reservedCents),
              target: money(targetCents),
            })
          "
          :spoken-text="
            t('envelopes.reservedOfTarget', {
              reserved: spokenMoney(status.reservedCents),
              target: spokenMoney(targetCents),
            })
          "
        />
      </span>
      <span class="tabular-nums text-muted" data-testid="envelope-percent">
        {{ percent }}
      </span>
    </div>
    <span
      v-if="status.excessCents > 0"
      class="text-sm tabular-nums text-success"
      data-testid="envelope-excess"
    >
      <ConcealedText
        :text="t('envelopes.excess', { amount: money(status.excessCents) })"
        :spoken-text="
          t('envelopes.excess', { amount: spokenMoney(status.excessCents) })
        "
      />
    </span>
  </div>
</template>
