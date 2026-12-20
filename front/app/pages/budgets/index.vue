<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import type { DropdownMenuItem, TableColumn } from '@nuxt/ui'
import type { LoadMode } from '~~/types/skeleton'
import { addMonthsToMonth, monthStart } from '@mint/shared/engines/dates'
import { budgetMonthResponseSchema } from '@mint/shared/schemas/budgets'
import type {
  Budget,
  BudgetMonthLine,
  BudgetMonthResponse,
} from '@mint/shared/types/budgets'

const { t } = useI18n()
const toast = useToast()
const { errorMessage } = useFormValidation()
const { formatMonth } = useFormatters()
const { money, spokenMoney } = useAmountMask()
const referentials = useReferentialsStore()
const editor = useOperationEditorStore()
const labels = usePlanningLabels()
const budgetActions = useBudgetActions()
const isDesktop = useMediaQuery('(min-width: 1024px)')

const month = ref<string | null>(null)
const result = ref<BudgetMonthResponse | null>(null)
const inactiveOpen = ref(false)
const busy = ref(false)

function notifyFailure(error: unknown): void {
  toast.add({ title: errorMessage(error), icon: icons.error, color: 'error' })
}

const loadState = useLoadState({ onError: notifyFailure })

async function fetchBudgets(): Promise<void> {
  const query = month.value === null ? '' : `?month=${month.value}`
  const [view] = await Promise.all([
    apiGet(`/budgets${query}`, budgetMonthResponseSchema),
    referentials.load(),
  ])
  result.value = view
  month.value = view.month
}

function load(mode: LoadMode = 'background'): Promise<void> {
  return loadState.run(fetchBudgets, mode)
}

const route = useRoute()
const {
  highlightedId,
  take: takeLinkedBudget,
  reveal: revealLinkedBudget,
} = useLinkedHighlight('budget')

async function openFromLink(): Promise<void> {
  const budgetId = await takeLinkedBudget()
  if (budgetId === null) {
    return
  }
  if (
    result.value === null ||
    result.value.month !== result.value.currentMonth
  ) {
    month.value = null
    await load('context')
  }
  if (result.value?.inactive.some((budget) => budget.id === budgetId)) {
    inactiveOpen.value = true
  }
  await revealLinkedBudget()
}

function rowClass(line: BudgetMonthLine): string {
  return line.budget.id === highlightedId.value ? linkedRowHighlightClass : ''
}

onMounted(async () => {
  await load('context')
  await openFromLink()
})
watch(() => route.query, openFromLink)
watch(
  () => editor.savedVersion,
  () => load(),
)

function shift(offset: number): Promise<void> {
  if (month.value === null) {
    return Promise.resolve()
  }
  month.value = addMonthsToMonth(month.value, offset)
  return load('context')
}

const monthLabel = computed(() =>
  formatMonth(month.value ?? monthStart(parisDate(new Date()))),
)

const expectsRemainingDays = computed(
  () => month.value === null || month.value === result.value?.currentMonth,
)

const isCurrentMonth = computed(
  () =>
    result.value !== null && result.value.month === result.value.currentMonth,
)

const takenCategoryIds = computed(() =>
  [
    ...(result.value?.lines.map((line) => line.budget) ?? []),
    ...(result.value?.inactive ?? []),
  ].flatMap((budget) => budget.categoryIds),
)

function budgetColumns(withPerDay: boolean): TableColumn<BudgetMonthLine>[] {
  return [
    { id: 'label', header: t('budgets.fields.label') },
    { id: 'amount', header: t('budgets.amount') },
    { id: 'carriedOver', header: t('budgets.carriedOver') },
    { id: 'consumed', header: t('budgets.consumed') },
    { id: 'available', header: t('budgets.available') },
    ...(withPerDay
      ? [{ id: 'perDay', header: t('budgets.perRemainingDay') }]
      : []),
    { id: 'actions', header: '' },
  ]
}

const columns = computed(() => budgetColumns(isCurrentMonth.value))

const skeletonTableColumns = computed(() =>
  skeletonColumns(
    budgetColumns(expectsRemainingDays.value),
    {
      label: 'text-detail',
      amount: 'amount',
      carriedOver: 'amount',
      consumed: 'progress',
      available: 'amount',
      perDay: 'amount',
      actions: 'actions',
    },
    ['amount', 'carriedOver', 'available', 'perDay'],
  ),
)

const totalLabels = computed(() => [
  t('budgets.amount'),
  t('budgets.carriedOver'),
  t('budgets.consumed'),
  t('budgets.available'),
])

function actionsOf(line: BudgetMonthLine): DropdownMenuItem[][] {
  return budgetActions({
    monthAmount: () => openMonthAmount(line),
    edit: () => openForm(line.budget),
    delete: () => {
      budgetToDelete.value = line.budget
    },
  })
}

const monthAmountOpen = ref(false)
const monthAmountLine = ref<BudgetMonthLine | null>(null)

function openMonthAmount(line: BudgetMonthLine): void {
  monthAmountLine.value = line
  monthAmountOpen.value = true
}

async function monthAmountSaved(label: string): Promise<void> {
  toast.add({
    title: t('budgets.monthAmountSaved', { label, month: monthLabel.value }),
    icon: icons.success,
    color: 'success',
  })
  await load()
}

const formOpen = ref(false)
const editedBudget = ref<Budget | null>(null)

function openForm(budget: Budget | null): void {
  editedBudget.value = budget
  formOpen.value = true
}

async function saved(budget: Budget): Promise<void> {
  toast.add({
    title: t('budgets.saved', { label: budget.label }),
    icon: icons.success,
    color: 'success',
  })
  await load()
}

const budgetToDelete = ref<Budget | null>(null)
const deleteOpen = computed({
  get: () => budgetToDelete.value !== null,
  set: (open) => {
    if (!open) {
      budgetToDelete.value = null
    }
  },
})

async function deleteBudget(): Promise<void> {
  const budget = budgetToDelete.value
  if (budget === null) {
    return
  }
  busy.value = true
  try {
    await apiCommand('DELETE', `/budgets/${budget.id}`)
    budgetToDelete.value = null
    await load()
  } catch (error) {
    notifyFailure(error)
  } finally {
    busy.value = false
  }
}

const connectivity = useConnectivityStore()
const createHint = useShortcut('create', () => openForm(null), {
  enabled: () => !connectivity.offline,
})

const skeletonRows = useRememberedCount(
  'budgets',
  loadState,
  () => result.value?.lines.length ?? 0,
)
</script>

<template>
  <ViewPanel :title="t('navigation.budgets')">
    <template #actions>
      <OfflineGuard v-slot="{ offline }">
        <ShortcutTooltip :hint="createHint" :text="t('budgets.add')">
          <UButton
            :disabled="offline"
            :icon="icons.add"
            :aria-label="t('budgets.add')"
            color="primary"
            variant="soft"
            data-testid="budgets-add"
            @click="openForm(null)"
          >
            <span class="max-sm:sr-only">{{ t('budgets.add') }}</span>
          </UButton>
        </ShortcutTooltip>
      </OfflineGuard>
    </template>

    <div class="flex flex-col gap-4">
      <UCard>
        <div class="flex items-center justify-between gap-2">
          <UButton
            :icon="icons.previous"
            :aria-label="t('budgets.previousMonth')"
            :disabled="month === null"
            color="neutral"
            variant="ghost"
            data-testid="budgets-previous"
            @click="shift(-1)"
          />
          <p
            class="text-base font-semibold text-highlighted first-letter:uppercase"
            data-testid="budgets-month"
          >
            {{ monthLabel }}
          </p>
          <UButton
            :icon="icons.next"
            :aria-label="t('budgets.nextMonth')"
            :disabled="month === null"
            color="neutral"
            variant="ghost"
            data-testid="budgets-next"
            @click="shift(1)"
          />
        </div>
        <LoadZone :state="loadState" :error-state="false">
          <template #skeleton>
            <SkeletonText
              v-if="expectsRemainingDays"
              width="md"
              align="center"
              class="text-xs"
            />
          </template>
          <p
            v-if="
              result !== null && isCurrentMonth && result.remainingDays !== null
            "
            class="text-center text-xs text-muted"
          >
            {{
              t(
                'budgets.remainingDays',
                { n: result.remainingDays },
                result.remainingDays,
              )
            }}
          </p>
        </LoadZone>
      </UCard>

      <LoadZone :state="loadState">
        <template #skeleton>
          <UCard data-testid="budgets-list-skeleton">
            <SkeletonTable
              v-if="isDesktop"
              :columns="skeletonTableColumns"
              :count="skeletonRows"
              :ui="{ th: 'whitespace-nowrap', td: 'align-top' }"
            >
              <template #body-bottom>
                <tr class="border-t border-default text-sm">
                  <th
                    scope="row"
                    class="p-4 text-left font-semibold text-highlighted"
                  >
                    {{ t('budgets.total') }}
                  </th>
                  <td class="p-4 text-right">
                    <SkeletonAmount concealable />
                  </td>
                  <td class="p-4 text-right">
                    <SkeletonAmount concealable />
                  </td>
                  <td class="p-4">
                    <SkeletonAmount concealable />
                  </td>
                  <td class="p-4 text-right">
                    <SkeletonAmount concealable />
                  </td>
                  <td v-if="expectsRemainingDays" />
                  <td />
                </tr>
              </template>
            </SkeletonTable>
            <template v-else>
              <ul class="flex flex-col divide-y divide-default">
                <BudgetRowSkeleton
                  v-for="index in skeletonIndexes(skeletonRows)"
                  :key="index"
                  :index="index"
                />
              </ul>
              <div
                class="mt-2 flex flex-col gap-2 border-t border-default pt-3 text-sm"
              >
                <p class="font-semibold text-highlighted">
                  {{ t('budgets.total') }}
                </p>
                <dl class="grid grid-cols-2 gap-2">
                  <div v-for="label in totalLabels" :key="label">
                    <dt class="text-xs font-medium text-muted">{{ label }}</dt>
                    <dd><SkeletonAmount concealable /></dd>
                  </div>
                </dl>
              </div>
            </template>
          </UCard>
        </template>
        <template #error="{ retry }">
          <UCard>
            <LoadError @retry="retry" />
          </UCard>
        </template>
        <template v-if="result !== null">
          <UCard v-if="result.lines.length === 0">
            <EmptyState
              :icon="icons.budgets"
              :title="t('budgets.emptyTitle')"
              :description="t('budgets.emptyText')"
            >
              <OfflineGuard v-slot="{ offline }">
                <UButton
                  :disabled="offline"
                  :label="t('budgets.add')"
                  :icon="icons.add"
                  color="primary"
                  variant="soft"
                  @click="openForm(null)"
                />
              </OfflineGuard>
            </EmptyState>
          </UCard>
          <UCard v-else data-testid="budgets-list">
            <UTable
              v-if="isDesktop"
              :data="result.lines"
              :columns="columns"
              :ui="{ th: 'whitespace-nowrap', td: 'align-top' }"
              :meta="{ class: { tr: (row) => rowClass(row.original) } }"
              data-testid="budgets-table"
            >
              <template #label-cell="{ row }">
                <div
                  class="flex min-w-0 flex-col"
                  :data-testid="`budget-${row.original.budget.id}`"
                  v-bind="
                    linkedTargetAttributes(
                      row.original.budget.id === highlightedId,
                    )
                  "
                >
                  <span class="font-medium text-highlighted">
                    {{ row.original.budget.label }}
                  </span>
                  <span class="text-xs text-muted">
                    {{ labels.budgetSourceLabel(row.original.budget) }}
                  </span>
                </div>
              </template>
              <template #amount-cell="{ row }">
                <div class="text-right">
                  <BudgetAmount :line="row.original" />
                </div>
              </template>
              <template #carriedOver-cell="{ row }">
                <div class="text-right">
                  <MoneyAmount
                    :cents="row.original.status.carriedOverCents"
                    variant="flow"
                    concealable
                  />
                </div>
              </template>
              <template #consumed-cell="{ row }">
                <BudgetConsumption :status="row.original.status" />
              </template>
              <template #available-cell="{ row }">
                <div class="text-right">
                  <MoneyAmount
                    :cents="row.original.status.availableCents"
                    concealable
                    data-testid="budget-available"
                  />
                </div>
              </template>
              <template #perDay-cell="{ row }">
                <div class="text-right">
                  <MoneyAmount
                    v-if="row.original.status.availablePerDayCents !== null"
                    :cents="row.original.status.availablePerDayCents"
                    concealable
                    data-testid="budget-per-day"
                  />
                </div>
              </template>
              <template #actions-cell="{ row }">
                <div class="flex justify-end">
                  <UDropdownMenu :items="actionsOf(row.original)">
                    <UButton
                      :icon="icons.rowActions"
                      :aria-label="
                        t('common.actionsFor', {
                          name: row.original.budget.label,
                        })
                      "
                      color="neutral"
                      variant="ghost"
                    />
                  </UDropdownMenu>
                </div>
              </template>
              <template #actions-header>
                <span class="sr-only">{{ t('common.actions') }}</span>
              </template>
              <template #body-bottom>
                <tr
                  class="border-t border-default text-sm"
                  data-testid="budgets-totals-row"
                >
                  <th
                    scope="row"
                    class="p-4 text-left font-semibold text-highlighted"
                  >
                    {{ t('budgets.total') }}
                  </th>
                  <td class="p-4 text-right">
                    <MoneyAmount
                      :cents="result.totals.amountCents"
                      concealable
                      data-testid="budgets-total-amount"
                    />
                  </td>
                  <td class="p-4 text-right">
                    <MoneyAmount
                      :cents="result.totals.carriedOverCents"
                      concealable
                      variant="flow"
                      data-testid="budgets-total-carried-over"
                    />
                  </td>
                  <td
                    class="p-4 tabular-nums text-default"
                    data-testid="budgets-total-consumed"
                  >
                    <ConcealedText
                      :text="money(result.totals.consumedCents)"
                      :spoken-text="spokenMoney(result.totals.consumedCents)"
                    />
                  </td>
                  <td class="p-4 text-right">
                    <MoneyAmount
                      :cents="result.totals.availableCents"
                      concealable
                      data-testid="budgets-total-available"
                    />
                  </td>
                  <td v-if="isCurrentMonth" />
                  <td />
                </tr>
              </template>
            </UTable>
            <template v-else>
              <ul class="flex flex-col divide-y divide-default">
                <BudgetRow
                  v-for="line in result.lines"
                  :key="line.budget.id"
                  :line="line"
                  :current-month="isCurrentMonth"
                  :highlighted="line.budget.id === highlightedId"
                  @month-amount="openMonthAmount"
                  @edit="openForm"
                  @delete="budgetToDelete = $event"
                />
              </ul>
              <div
                class="mt-2 flex flex-col gap-2 border-t border-default pt-3 text-sm"
                data-testid="budgets-totals"
              >
                <p class="font-semibold text-highlighted">
                  {{ t('budgets.total') }}
                </p>
                <dl class="grid grid-cols-2 gap-2">
                  <div>
                    <dt class="text-xs font-medium text-muted">
                      {{ t('budgets.amount') }}
                    </dt>
                    <dd>
                      <MoneyAmount
                        :cents="result.totals.amountCents"
                        concealable
                        data-testid="budgets-total-amount"
                      />
                    </dd>
                  </div>
                  <div>
                    <dt class="text-xs font-medium text-muted">
                      {{ t('budgets.carriedOver') }}
                    </dt>
                    <dd>
                      <MoneyAmount
                        :cents="result.totals.carriedOverCents"
                        concealable
                        variant="flow"
                        data-testid="budgets-total-carried-over"
                      />
                    </dd>
                  </div>
                  <div>
                    <dt class="text-xs font-medium text-muted">
                      {{ t('budgets.consumed') }}
                    </dt>
                    <dd
                      class="tabular-nums text-default"
                      data-testid="budgets-total-consumed"
                    >
                      <ConcealedText
                        :text="money(result.totals.consumedCents)"
                        :spoken-text="spokenMoney(result.totals.consumedCents)"
                      />
                    </dd>
                  </div>
                  <div>
                    <dt class="text-xs font-medium text-muted">
                      {{ t('budgets.available') }}
                    </dt>
                    <dd>
                      <MoneyAmount
                        :cents="result.totals.availableCents"
                        concealable
                        data-testid="budgets-total-available"
                      />
                    </dd>
                  </div>
                </dl>
              </div>
            </template>
          </UCard>

          <UCard v-if="result.inactive.length > 0">
            <UCollapsible v-model:open="inactiveOpen">
              <UButton
                :label="
                  t('budgets.inactiveSection', { n: result.inactive.length })
                "
                :icon="inactiveOpen ? icons.collapse : icons.expand"
                color="neutral"
                variant="ghost"
                block
                class="justify-start"
              />
              <template #content>
                <ul class="flex flex-col divide-y divide-default pt-2">
                  <ListRow
                    v-for="budget in result.inactive"
                    :key="budget.id"
                    :class="
                      budget.id === highlightedId
                        ? `px-2 ${linkedHighlightClass}`
                        : ''
                    "
                    :data-testid="`inactive-budget-${budget.id}`"
                    v-bind="linkedTargetAttributes(budget.id === highlightedId)"
                  >
                    <span class="min-w-0 flex-1 truncate text-sm text-muted">
                      {{ budget.label }}
                    </span>
                    <OfflineGuard v-slot="{ offline }">
                      <UButton
                        :disabled="offline"
                        :label="t('common.edit')"
                        color="neutral"
                        variant="ghost"
                        @click="openForm(budget)"
                      />
                    </OfflineGuard>
                  </ListRow>
                </ul>
              </template>
            </UCollapsible>
          </UCard>
        </template>
      </LoadZone>
    </div>

    <BudgetMonthAmountModal
      v-if="month !== null"
      v-model:open="monthAmountOpen"
      :line="monthAmountLine"
      :month="month"
      @saved="monthAmountSaved"
    />

    <BudgetFormModal
      v-model:open="formOpen"
      :budget="editedBudget"
      :taken-category-ids="takenCategoryIds"
      @saved="saved"
    />

    <ConfirmModal
      v-model:open="deleteOpen"
      :title="t('budgets.deleteTitle')"
      :description="
        t('budgets.deleteEffect', { label: budgetToDelete?.label ?? '' })
      "
      :confirm-label="t('common.delete')"
      :pending="busy"
      @confirm="deleteBudget"
    />
  </ViewPanel>
</template>
