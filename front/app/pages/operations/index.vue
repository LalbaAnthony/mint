<script setup lang="ts">
import { useDebounceFn, useMediaQuery } from '@vueuse/core'
import type { DropdownMenuItem, TableColumn } from '@nuxt/ui'
import {
  operationIdListResponseSchema,
  operationListResponseSchema,
} from '@mint/shared/schemas/operations'
import { maxReappliedOperations } from '@mint/shared/schemas/rules'
import type {
  Operation,
  OperationListResponse,
} from '@mint/shared/types/operations'
import type { OperationFilterState, OperationSorting } from '~~/types/planning'
import type { LoadMode } from '~~/types/skeleton'

const pageSize = 50

const { t, locale } = useI18n()
const toast = useToast()
const { errorMessage } = useFormValidation()
const { formatDate, formatCount } = useFormatters()
const referentials = useReferentialsStore()
const editor = useOperationEditorStore()
const isDesktop = useMediaQuery('(min-width: 1024px)')

const route = useRoute()
const connectivity = useConnectivityStore()
const filters = ref<OperationFilterState>({
  ...emptyOperationFilters(),
  accountIds: linkedOperationAccountIds(route.query),
  status: route.query.status === 'to_categorize' ? 'to_categorize' : undefined,
})
const sorting = ref<OperationSorting>({ sort: 'date', order: 'desc' })
const page = ref(1)
const result = ref<OperationListResponse | null>(null)
const filtersOpen = ref(false)
const busy = ref(false)
const selected = ref<Set<string>>(new Set())
const allSelectedFilters = ref<string | null>(null)
const selectingAll = ref(false)
const reapplyOpen = ref(false)

function notifyFailure(error: unknown): void {
  toast.add({ title: errorMessage(error), icon: icons.error, color: 'error' })
}

const loadState = useLoadState({ onError: notifyFailure })

async function loadOffline(): Promise<void> {
  const offlineResult = await offlineOperations()
  if (offlineResult === null) {
    throw new ApiError({ status: 0, code: 'offline_unavailable', issues: [] })
  }
  result.value = offlineResult
}

async function fetchOperations(): Promise<void> {
  if (connectivity.offline) {
    await loadOffline()
    return
  }
  try {
    const response = await apiGet(
      `/operations?${operationQuery(filters.value, sorting.value, page.value, pageSize, locale.value)}`,
      operationListResponseSchema,
    )
    const lastPage = lastPageOf(response.total, pageSize)
    if (page.value > lastPage) {
      page.value = lastPage
      return
    }
    result.value = response
  } catch (error) {
    if (error instanceof ApiError && error.code === 'offline_unavailable') {
      await loadOffline()
      return
    }
    throw error
  }
}

function load(mode: LoadMode = 'context'): Promise<void> {
  return loadState.run(fetchOperations, mode)
}

const reloadFromFirstPage = useDebounceFn(() => {
  if (page.value === 1) {
    return load()
  }
  page.value = 1
  return Promise.resolve()
}, 300)

watch([filters, sorting], () => void reloadFromFirstPage(), { deep: true })
watch(page, () => load())
watch(
  () => connectivity.offline,
  () => load(),
)
watch(
  () => editor.savedVersion,
  async () => {
    await Promise.all([referentials.load(), load('background')])
  },
)

onMounted(async () => {
  try {
    await referentials.load()
  } catch (error) {
    notifyFailure(error)
  }
  await load()
})

const sortValue = computed({
  get: () => `${sorting.value.sort}:${sorting.value.order}`,
  set: (value: string) => {
    sorting.value =
      value === 'amount:desc'
        ? { sort: 'amount', order: 'desc' }
        : value === 'amount:asc'
          ? { sort: 'amount', order: 'asc' }
          : value === 'date:asc'
            ? { sort: 'date', order: 'asc' }
            : { sort: 'date', order: 'desc' }
  },
})

const sortItems = computed(() => [
  { label: t('operations.sort.dateDesc'), value: 'date:desc' },
  { label: t('operations.sort.dateAsc'), value: 'date:asc' },
  { label: t('operations.sort.amountDesc'), value: 'amount:desc' },
  { label: t('operations.sort.amountAsc'), value: 'amount:asc' },
])

const filterCount = computed(() => activeFilterCount(filters.value))

const items = computed(() => result.value?.items ?? [])

const selectedIds = computed(() => [...selected.value])

const selectionTooLarge = computed(
  () => selected.value.size > maxReappliedOperations,
)

const pageSelection = computed<boolean | 'indeterminate'>(() => {
  const shown = items.value.filter((item) => selected.value.has(item.id))
  if (shown.length === 0) {
    return false
  }
  return shown.length === items.value.length ? true : 'indeterminate'
})

const filterKey = computed(() =>
  operationIdQuery(
    filters.value,
    { sort: 'date', order: 'desc' },
    locale.value,
  ),
)

const offersAllSelection = computed(
  () =>
    pageSelection.value === true &&
    result.value !== null &&
    result.value.total > items.value.length &&
    allSelectedFilters.value !== filterKey.value,
)

function updateSelection(next: Set<string>): void {
  if (next.size < selected.value.size) {
    allSelectedFilters.value = null
  }
  selected.value = next
}

function toggleOperation(operation: Operation): void {
  const next = new Set(selected.value)
  if (!next.delete(operation.id)) {
    next.add(operation.id)
  }
  updateSelection(next)
}

function togglePage(): void {
  const next = new Set(selected.value)
  for (const item of items.value) {
    if (pageSelection.value === true) {
      next.delete(item.id)
    } else {
      next.add(item.id)
    }
  }
  updateSelection(next)
}

async function selectAll(): Promise<void> {
  const key = filterKey.value
  selectingAll.value = true
  try {
    const matching = await apiGet(
      `/operations/ids?${operationIdQuery(filters.value, sorting.value, locale.value)}`,
      operationIdListResponseSchema,
    )
    if (matching.total > maxReappliedOperations) {
      await load('background')
      return
    }
    selected.value = new Set([...selected.value, ...matching.ids])
    allSelectedFilters.value = key
  } catch (error) {
    notifyFailure(error)
  } finally {
    selectingAll.value = false
  }
}

function clearSelection(): void {
  updateSelection(new Set())
}

async function reapplied(): Promise<void> {
  clearSelection()
  await load('background')
}

const columns = computed<TableColumn<Operation>[]>(() => [
  { id: 'select', header: '' },
  { accessorKey: 'date', header: t('operations.fields.date') },
  { accessorKey: 'label', header: t('operations.fields.label') },
  { accessorKey: 'accountId', header: t('operations.fields.account') },
  { accessorKey: 'amountCents', header: t('operations.fields.amount') },
  { id: 'actions', header: '' },
])

const skeletonTableColumns = computed(() =>
  skeletonColumns(columns.value, {
    select: 'checkbox',
    date: 'date',
    label: 'text-detail',
    accountId: 'text',
    amountCents: 'amount',
    actions: 'actions',
  }),
)

function detailOf(operation: Operation): string {
  if (operation.transferGroupId !== null) {
    return t('operations.transferWith', {
      account: referentials.accountName(operation.counterpartAccountId),
    })
  }
  return referentials.categoryName(operation.categoryId)
}

function actionsOf(operation: Operation): DropdownMenuItem[][] {
  return [
    [
      {
        label: t('common.edit'),
        icon: icons.edit,
        disabled: connectivity.offline,
        onSelect: () => editor.edit(operation),
      },
    ],
    [
      {
        label: t('common.delete'),
        icon: icons.delete,
        color: 'error',
        disabled: connectivity.offline,
        onSelect: () => {
          operationToDelete.value = operation
        },
      },
    ],
  ]
}

const operationToDelete = ref<Operation | null>(null)
const deleteOpen = computed({
  get: () => operationToDelete.value !== null,
  set: (open) => {
    if (!open) {
      operationToDelete.value = null
    }
  },
})

const deleteDescription = computed(() => {
  const operation = operationToDelete.value
  if (operation === null) {
    return ''
  }
  if (operation.transferGroupId !== null) {
    return t('operations.deleteTransferEffect', { label: operation.label })
  }
  return operation.origin === 'schedule'
    ? t('operations.deleteGeneratedEffect', { label: operation.label })
    : t('operations.deleteEffect', { label: operation.label })
})

async function deleteOperation(): Promise<void> {
  const operation = operationToDelete.value
  if (operation === null) {
    return
  }
  busy.value = true
  try {
    await apiCommand('DELETE', `/operations/${operation.id}`)
    operationToDelete.value = null
    toast.add({
      title: t('operations.deleted', { label: operation.label }),
      icon: icons.success,
      color: 'success',
    })
    await load('background')
  } catch (error) {
    notifyFailure(error)
  } finally {
    busy.value = false
  }
}

const skeletonRows = useRememberedCount(
  'operations',
  loadState,
  () => items.value.length,
)
</script>

<template>
  <ViewPanel :title="t('navigation.operations')">
    <template #actions>
      <OfflineGuard v-slot="{ offline }">
        <UButton
          :disabled="offline"
          :icon="icons.add"
          :aria-label="t('operations.add')"
          color="primary"
          variant="soft"
          data-testid="operations-add"
          @click="editor.create('expense')"
        >
          <span class="max-sm:sr-only">{{ t('operations.add') }}</span>
        </UButton>
      </OfflineGuard>
    </template>

    <div class="flex flex-col gap-4">
      <UCard>
        <div class="flex flex-col gap-4">
          <div class="flex flex-wrap items-end gap-2">
            <UInput
              v-model="filters.q"
              :icon="icons.search"
              :placeholder="t('operations.filters.search')"
              :aria-label="t('operations.filters.search')"
              :disabled="connectivity.offline"
              class="min-w-48 flex-1"
              data-testid="operations-search"
            />
            <USelect
              v-model="sortValue"
              :items="sortItems"
              :aria-label="t('operations.sort.label')"
              :disabled="connectivity.offline"
              class="w-48"
              data-testid="operations-sort"
            />
            <UButton
              :icon="icons.filter"
              :label="
                filterCount === 0
                  ? t('operations.filters.title')
                  : t('operations.filters.titleWithCount', { n: filterCount })
              "
              :aria-expanded="filtersOpen"
              :disabled="connectivity.offline"
              color="neutral"
              variant="outline"
              data-testid="operations-filters-toggle"
              @click="filtersOpen = !filtersOpen"
            />
          </div>
          <p
            v-if="connectivity.offline"
            class="text-sm text-muted"
            data-testid="operations-offline"
          >
            {{ t('offline.operations', { n: offlineOperationDays }) }}
          </p>
          <OperationFilters
            v-if="filtersOpen && !connectivity.offline"
            v-model="filters"
            :accounts="referentials.accounts"
            :categories="referentials.categories"
            :tags="referentials.tags"
          />
        </div>
      </UCard>

      <LoadZone :state="loadState">
        <template #skeleton>
          <UCard data-testid="operations-list-skeleton">
            <div class="flex min-h-11 items-center gap-2 pb-3">
              <template v-if="!isDesktop">
                <SkeletonControl kind="checkbox" />
                <SkeletonText width="md" class="text-sm" />
              </template>
            </div>
            <SkeletonTable
              v-if="isDesktop"
              :columns="skeletonTableColumns"
              :count="skeletonRows"
            />
            <SkeletonList
              :count="skeletonRows"
              v-else
              :row="{ gap: 3 }"
              class="flex flex-col divide-y divide-default"
            >
              <template #default="{ index }">
                <SkeletonControl kind="checkbox" />
                <div class="flex min-w-0 flex-1 items-center gap-3">
                  <div class="min-w-0 flex-1">
                    <SkeletonText
                      :width="skeletonRowWidth(index)"
                      class="text-sm"
                    />
                    <SkeletonText width="md" class="text-xs" />
                  </div>
                  <SkeletonAmount class="text-sm font-medium" />
                </div>
                <SkeletonControl kind="touch-icon-button" />
              </template>
            </SkeletonList>
          </UCard>
        </template>
        <template #error="{ retry }">
          <UCard>
            <LoadError @retry="retry" />
          </UCard>
        </template>
        <UCard v-if="result !== null" data-testid="operations-list">
          <EmptyState
            v-if="items.length === 0"
            :icon="icons.operations"
            :title="t('operations.emptyTitle')"
            :description="t('operations.emptyText')"
          >
            <OfflineGuard v-slot="{ offline }">
              <UButton
                :disabled="offline"
                :label="t('operations.add')"
                :icon="icons.add"
                color="primary"
                variant="soft"
                @click="editor.create('expense')"
              />
            </OfflineGuard>
          </EmptyState>
          <div
            v-if="
              (items.length > 0 || selected.size > 0) && !connectivity.offline
            "
            class="flex min-h-11 flex-wrap items-center gap-2 pb-3"
            data-testid="operations-selection"
          >
            <UCheckbox
              v-if="!isDesktop && items.length > 0"
              :model-value="pageSelection"
              :label="t('rules.reapply.selectPage')"
              data-testid="operations-select-page"
              @update:model-value="togglePage"
            />
            <span
              class="text-sm text-muted"
              role="status"
              data-testid="operations-selected-count"
            >
              {{
                selected.size === 0
                  ? ''
                  : t(
                      'rules.reapply.selected',
                      { n: formatCount(selected.size) },
                      selected.size,
                    )
              }}
            </span>
            <template v-if="offersAllSelection && result !== null">
              <UButton
                v-if="result.total <= maxReappliedOperations"
                :label="
                  t('rules.reapply.selectAll', {
                    n: formatCount(result.total),
                  })
                "
                :loading="selectingAll"
                color="primary"
                variant="link"
                class="underline"
                data-testid="operations-select-all"
                @click="selectAll"
              />
              <span
                v-else
                class="text-sm text-muted"
                data-testid="operations-select-all-too-many"
              >
                {{
                  t('rules.reapply.selectAllTooMany', {
                    max: formatCount(maxReappliedOperations),
                  })
                }}
              </span>
            </template>
            <template v-if="selected.size > 0">
              <UButton
                :icon="icons.rules"
                :label="t('rules.reapply.action')"
                :disabled="selectionTooLarge"
                color="primary"
                variant="soft"
                data-testid="operations-reapply"
                @click="reapplyOpen = true"
              />
              <UButton
                :label="t('rules.reapply.clearSelection')"
                color="neutral"
                variant="ghost"
                @click="clearSelection"
              />
              <span
                v-if="selectionTooLarge"
                class="text-sm text-muted"
                data-testid="operations-selection-too-large"
              >
                {{
                  t('rules.reapply.selectionTooLarge', {
                    max: formatCount(maxReappliedOperations),
                  })
                }}
              </span>
            </template>
          </div>
          <UTable
            v-if="items.length > 0 && isDesktop"
            :data="items"
            :columns="columns"
            data-testid="operations-table"
          >
            <template #select-header>
              <UCheckbox
                :model-value="pageSelection"
                :disabled="connectivity.offline"
                :aria-label="t('rules.reapply.selectPage')"
                data-testid="operations-select-page"
                @update:model-value="togglePage"
              />
            </template>
            <template #select-cell="{ row }">
              <UCheckbox
                :model-value="selected.has(row.original.id)"
                :disabled="connectivity.offline"
                :aria-label="
                  t('rules.reapply.selectOperation', {
                    label: row.original.label,
                  })
                "
                data-testid="operation-select"
                @update:model-value="toggleOperation(row.original)"
              />
            </template>
            <template #actions-header>
              <span class="sr-only">{{ t('common.actions') }}</span>
            </template>
            <template #date-cell="{ row }">
              <span class="tabular-nums">{{
                formatDate(row.original.date)
              }}</span>
            </template>
            <template #label-cell="{ row }">
              <div class="flex min-w-0 flex-col">
                <span class="flex items-center gap-1 text-default">
                  <UIcon
                    :name="originIcon(row.original)"
                    class="size-4 shrink-0 text-muted"
                    :aria-label="t(`operations.origins.${row.original.origin}`)"
                  />
                  {{ row.original.label }}
                  <OperationBadges :operation="row.original" />
                </span>
                <span class="text-xs text-muted">{{
                  detailOf(row.original)
                }}</span>
                <TagBadges :tag-ids="row.original.tagIds" class="mt-1" />
              </div>
            </template>
            <template #accountId-cell="{ row }">
              {{ referentials.accountName(row.original.accountId) }}
            </template>
            <template #amountCents-cell="{ row }">
              <div class="text-right">
                <MoneyAmount :cents="row.original.amountCents" variant="flow" />
              </div>
            </template>
            <template #actions-cell="{ row }">
              <div class="flex justify-end">
                <UDropdownMenu :items="actionsOf(row.original)">
                  <UButton
                    :icon="icons.rowActions"
                    :aria-label="
                      t('common.actionsFor', { name: row.original.label })
                    "
                    color="neutral"
                    variant="ghost"
                  />
                </UDropdownMenu>
              </div>
            </template>
          </UTable>
          <ul
            v-else-if="items.length > 0"
            class="flex flex-col divide-y divide-default"
          >
            <OperationRow
              v-for="operation in items"
              :key="operation.id"
              :operation="operation"
              :selected="selected.has(operation.id)"
              @edit="editor.edit"
              @delete="operationToDelete = $event"
              @toggle="toggleOperation"
            />
          </ul>
          <div
            v-if="!connectivity.offline && result.total > pageSize"
            class="flex justify-center pt-4"
          >
            <ListPagination
              v-model:page="page"
              :total="result.total"
              :items-per-page="pageSize"
            />
          </div>
        </UCard>
      </LoadZone>
    </div>

    <ReapplyRulesModal
      v-if="selectedIds.length > 0 && !selectionTooLarge"
      v-model:open="reapplyOpen"
      :operation-ids="selectedIds"
      @applied="reapplied"
    />

    <ConfirmModal
      v-model:open="deleteOpen"
      :title="t('operations.deleteTitle')"
      :description="deleteDescription"
      :confirm-label="t('common.delete')"
      :pending="busy"
      @confirm="deleteOperation"
    />
  </ViewPanel>
</template>
