<script setup lang="ts">
import type { BudgetConsumptionProps } from '~~/types/planning'

const props = defineProps<BudgetConsumptionProps>()

const { t } = useI18n()
const { money, spokenMoney } = useAmountMask()

const allowance = computed(
  () => props.status.amountCents + props.status.carriedOverCents,
)
const tone = computed(() =>
  budgetTone(props.status.consumedCents, allowance.value),
)
const progress = computed(() =>
  budgetProgress(props.status.consumedCents, allowance.value),
)
const overrun = computed(() =>
  Math.max(0, props.status.consumedCents - allowance.value),
)
</script>

<template>
  <div class="flex min-w-32 flex-col gap-1">
    <UProgress
      :model-value="progress"
      :color="tone"
      size="md"
      :aria-label="
        t('budgets.progressLabel', {
          consumed: spokenMoney(status.consumedCents),
          amount: spokenMoney(allowance),
        })
      "
      :data-tone="tone"
      data-testid="budget-progress"
    />
    <div class="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
      <span class="tabular-nums text-default" data-testid="budget-consumed">
        <ConcealedText
          :text="
            t('budgets.consumedOfAmount', {
              consumed: money(status.consumedCents),
              amount: money(allowance),
            })
          "
          :spoken-text="
            t('budgets.consumedOfAmount', {
              consumed: spokenMoney(status.consumedCents),
              amount: spokenMoney(allowance),
            })
          "
        />
      </span>
      <span
        v-if="overrun > 0"
        class="tabular-nums text-error"
        data-testid="budget-overrun"
      >
        <ConcealedText
          :text="t('budgets.overrun', { amount: money(overrun) })"
          :spoken-text="t('budgets.overrun', { amount: spokenMoney(overrun) })"
        />
      </span>
    </div>
  </div>
</template>
