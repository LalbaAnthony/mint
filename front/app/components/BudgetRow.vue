<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { BudgetRowEmits, BudgetRowProps } from '~~/types/planning'

const props = defineProps<BudgetRowProps>()
const emit = defineEmits<BudgetRowEmits>()

const { t } = useI18n()
const labels = usePlanningLabels()
const budgetActions = useBudgetActions()

const actions = computed<DropdownMenuItem[][]>(() =>
  budgetActions({
    monthAmount: () => emit('monthAmount', props.line),
    edit: () => emit('edit', props.line.budget),
    delete: () => emit('delete', props.line.budget),
  }),
)
</script>

<template>
  <ListRow
    direction="column"
    :padding="3"
    :class="highlighted ? `px-2 ${linkedHighlightClass}` : ''"
    :data-testid="`budget-${line.budget.id}`"
    v-bind="linkedTargetAttributes(highlighted)"
  >
    <div class="flex items-start gap-2">
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-semibold text-highlighted">
          {{ line.budget.label }}
        </p>
        <p class="truncate text-xs text-muted">
          {{ labels.budgetSourceLabel(line.budget) }}
        </p>
      </div>
      <UDropdownMenu :items="actions">
        <UButton
          :icon="icons.rowActions"
          :aria-label="t('common.actionsFor', { name: line.budget.label })"
          color="neutral"
          variant="ghost"
          class="size-11 justify-center"
        />
      </UDropdownMenu>
    </div>
    <BudgetConsumption :status="line.status" />
    <dl class="grid grid-cols-2 gap-2 text-sm">
      <div>
        <dt class="text-xs font-medium text-muted">
          {{ t('budgets.amount') }}
        </dt>
        <dd>
          <BudgetAmount :line="line" />
        </dd>
      </div>
      <div v-if="line.status.carriedOverCents !== 0">
        <dt class="text-xs font-medium text-muted">
          {{ t('budgets.carriedOver') }}
        </dt>
        <dd>
          <MoneyAmount
            :cents="line.status.carriedOverCents"
            variant="flow"
            concealable
          />
        </dd>
      </div>
      <div>
        <dt class="text-xs font-medium text-muted">
          {{ t('budgets.available') }}
        </dt>
        <dd>
          <MoneyAmount
            :cents="line.status.availableCents"
            concealable
            data-testid="budget-available"
          />
        </dd>
      </div>
      <div v-if="currentMonth && line.status.availablePerDayCents !== null">
        <dt class="text-xs font-medium text-muted">
          {{ t('budgets.perRemainingDay') }}
        </dt>
        <dd>
          <MoneyAmount
            :cents="line.status.availablePerDayCents"
            concealable
            data-testid="budget-per-day"
          />
        </dd>
      </div>
    </dl>
  </ListRow>
</template>
