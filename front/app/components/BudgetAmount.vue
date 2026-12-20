<script setup lang="ts">
import type { BudgetAmountProps } from '~~/types/planning'

defineProps<BudgetAmountProps>()

const { t } = useI18n()
const { money, spokenMoney } = useAmountMask()
</script>

<template>
  <span class="inline-flex flex-wrap items-center justify-end gap-2">
    <UTooltip
      v-if="line.status.overridden"
      :text="
        t('budgets.monthlyReference', {
          amount: money(line.budget.monthlyAmountCents),
        })
      "
    >
      <UBadge
        color="neutral"
        variant="soft"
        size="sm"
        data-testid="budget-overridden"
      >
        {{ t('budgets.overridden') }}
        <span class="sr-only">
          {{
            t('budgets.monthlyReference', {
              amount: spokenMoney(line.budget.monthlyAmountCents),
            })
          }}
        </span>
      </UBadge>
    </UTooltip>
    <MoneyAmount
      :cents="line.status.amountCents"
      concealable
      data-testid="budget-row-amount"
    />
  </span>
</template>
