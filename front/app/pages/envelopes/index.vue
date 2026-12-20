<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import type { DropdownMenuItem, TableColumn } from '@nuxt/ui'
import type { LoadMode } from '~~/types/skeleton'
import {
  envelopeListResponseSchema,
  envelopeSchema,
} from '@mint/shared/schemas/envelopes'
import type {
  Envelope,
  EnvelopeLine,
  EnvelopeListResponse,
} from '@mint/shared/types/envelopes'

const { t } = useI18n()
const toast = useToast()
const { errorMessage } = useFormValidation()
const { formatDate, formatMoney } = useFormatters()
const referentials = useReferentialsStore()
const envelopeActions = useEnvelopeActions()
const isDesktop = useMediaQuery('(min-width: 1024px)')

const result = ref<EnvelopeListResponse | null>(null)
const archivedOpen = ref(false)
const busy = ref(false)

function notify(title: string): void {
  toast.add({ title, icon: icons.success, color: 'success' })
}

function notifyFailure(error: unknown): void {
  toast.add({ title: errorMessage(error), icon: icons.error, color: 'error' })
}

const loadState = useLoadState({ onError: notifyFailure })

async function fetchEnvelopes(): Promise<void> {
  const [view] = await Promise.all([
    apiGet('/envelopes', envelopeListResponseSchema),
    referentials.load(),
  ])
  result.value = view
}

function load(mode: LoadMode = 'background'): Promise<void> {
  return loadState.run(fetchEnvelopes, mode)
}

const route = useRoute()
const {
  highlightedId,
  take: takeLinkedEnvelope,
  reveal: revealLinkedEnvelope,
} = useLinkedHighlight('envelope')

async function openFromLink(): Promise<void> {
  const envelopeId = await takeLinkedEnvelope()
  if (envelopeId === null) {
    return
  }
  if (result.value?.archived.some((envelope) => envelope.id === envelopeId)) {
    archivedOpen.value = true
  }
  await revealLinkedEnvelope()
}

function rowClass(line: EnvelopeLine): string {
  return line.envelope.id === highlightedId.value ? linkedRowHighlightClass : ''
}

onMounted(async () => {
  await load('context')
  await openFromLink()
})
watch(() => route.query, openFromLink)

function envelopeColumns(): TableColumn<EnvelopeLine>[] {
  return [
    { id: 'label', header: t('envelopes.envelope') },
    { id: 'target', header: t('envelopes.target') },
    { id: 'reserved', header: t('envelopes.reserved') },
    { id: 'remaining', header: t('envelopes.remaining') },
    { id: 'targetDate', header: t('envelopes.targetDate') },
    { id: 'effort', header: t('envelopes.monthlyEffort') },
    { id: 'actions', header: '' },
  ]
}

const columns = computed(() => envelopeColumns())

const skeletonTableColumns = computed(() =>
  skeletonColumns(
    envelopeColumns(),
    {
      label: 'text-detail',
      target: 'amount',
      reserved: 'progress',
      remaining: 'amount',
      targetDate: 'date',
      effort: 'amount',
      actions: 'actions',
    },
    ['target', 'remaining', 'effort'],
  ),
)

const totalLabels = computed(() => [
  t('envelopes.target'),
  t('envelopes.reserved'),
  t('envelopes.remaining'),
  t('envelopes.monthlyEffort'),
])

function actionsOf(envelope: Envelope): DropdownMenuItem[][] {
  return envelopeActions.active({
    edit: () => openForm(envelope),
    archive: () => askArchive(envelope),
    delete: () => {
      envelopeToDelete.value = envelope
    },
  })
}

function archivedActionsOf(envelope: Envelope): DropdownMenuItem[][] {
  return envelopeActions.archived({
    restore: () => restore(envelope),
    edit: () => openForm(envelope),
    delete: () => {
      envelopeToDelete.value = envelope
    },
  })
}

const formOpen = ref(false)
const editedEnvelope = ref<Envelope | null>(null)

function openForm(envelope: Envelope | null): void {
  editedEnvelope.value = envelope
  formOpen.value = true
}

async function saved(envelope: Envelope): Promise<void> {
  notify(t('envelopes.saved', { label: envelope.label }))
  await load()
}

async function run(action: () => Promise<void>): Promise<void> {
  busy.value = true
  try {
    await action()
  } catch (error) {
    notifyFailure(error)
  } finally {
    busy.value = false
    await load()
  }
}

function archive(envelope: Envelope): Promise<void> {
  return run(async () => {
    await apiCall('POST', `/envelopes/${envelope.id}/archive`, envelopeSchema)
    envelopeToArchive.value = null
    notify(t('envelopes.archivedNotice', { label: envelope.label }))
  })
}

function restore(envelope: Envelope): Promise<void> {
  return run(async () => {
    await apiCall('POST', `/envelopes/${envelope.id}/restore`, envelopeSchema)
    notify(t('envelopes.restoredNotice', { label: envelope.label }))
  })
}

const envelopeToArchive = ref<Envelope | null>(null)
const archiveOpen = computed({
  get: () => envelopeToArchive.value !== null,
  set: (open) => {
    if (!open) {
      envelopeToArchive.value = null
    }
  },
})

function askArchive(envelope: Envelope): Promise<void> {
  if (envelope.parts.length === 0) {
    return archive(envelope)
  }
  envelopeToArchive.value = envelope
  return Promise.resolve()
}

const archiveDescription = computed(() => {
  const envelope = envelopeToArchive.value
  if (envelope === null) {
    return ''
  }
  return t('envelopes.archiveEffect', {
    label: envelope.label,
    amount: formatMoney(
      envelope.parts.reduce((total, part) => total + part.amountCents, 0),
    ),
  })
})

function confirmArchive(): Promise<void> {
  const envelope = envelopeToArchive.value
  return envelope === null ? Promise.resolve() : archive(envelope)
}

const envelopeToDelete = ref<Envelope | null>(null)
const deleteOpen = computed({
  get: () => envelopeToDelete.value !== null,
  set: (open) => {
    if (!open) {
      envelopeToDelete.value = null
    }
  },
})

function deleteEnvelope(): Promise<void> {
  const envelope = envelopeToDelete.value
  if (envelope === null) {
    return Promise.resolve()
  }
  return run(async () => {
    await apiCommand('DELETE', `/envelopes/${envelope.id}`)
    envelopeToDelete.value = null
    notify(t('envelopes.deletedNotice', { label: envelope.label }))
  })
}

const connectivity = useConnectivityStore()
const createHint = useShortcut('create', () => openForm(null), {
  enabled: () => !connectivity.offline,
})

const skeletonRows = useRememberedCount(
  'envelopes',
  loadState,
  () => result.value?.lines.length ?? 0,
)
</script>

<template>
  <ViewPanel :title="t('navigation.envelopes')">
    <template #actions>
      <OfflineGuard v-slot="{ offline }">
        <ShortcutTooltip :hint="createHint" :text="t('envelopes.add')">
          <UButton
            :disabled="offline"
            :icon="icons.add"
            :aria-label="t('envelopes.add')"
            color="primary"
            variant="soft"
            data-testid="envelopes-add"
            @click="openForm(null)"
          >
            <span class="max-sm:sr-only">{{ t('envelopes.add') }}</span>
          </UButton>
        </ShortcutTooltip>
      </OfflineGuard>
    </template>

    <div class="flex flex-col gap-4">
      <LoadZone :state="loadState">
        <template #skeleton>
          <UCard data-testid="envelopes-list-skeleton">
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
                    {{ t('envelopes.total') }}
                  </th>
                  <td class="p-4 text-right">
                    <SkeletonAmount concealable />
                  </td>
                  <td class="p-4">
                    <SkeletonAmount concealable />
                  </td>
                  <td class="p-4 text-right">
                    <SkeletonAmount concealable />
                  </td>
                  <td />
                  <td class="p-4">
                    <SkeletonAmount concealable />
                  </td>
                  <td />
                </tr>
              </template>
            </SkeletonTable>
            <template v-else>
              <ul class="flex flex-col divide-y divide-default">
                <EnvelopeRowSkeleton
                  v-for="index in skeletonIndexes(skeletonRows)"
                  :key="index"
                  :index="index"
                />
              </ul>
              <div
                class="mt-2 flex flex-col gap-2 border-t border-default pt-3 text-sm"
              >
                <p class="font-semibold text-highlighted">
                  {{ t('envelopes.total') }}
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
              :icon="icons.envelopes"
              :title="t('envelopes.emptyTitle')"
              :description="t('envelopes.emptyText')"
            >
              <OfflineGuard v-slot="{ offline }">
                <UButton
                  :disabled="offline"
                  :label="t('envelopes.add')"
                  :icon="icons.add"
                  color="primary"
                  variant="soft"
                  @click="openForm(null)"
                />
              </OfflineGuard>
            </EmptyState>
          </UCard>
          <UCard v-else data-testid="envelopes-list">
            <UTable
              v-if="isDesktop"
              :data="result.lines"
              :columns="columns"
              :ui="{ th: 'whitespace-nowrap', td: 'align-top' }"
              :meta="{ class: { tr: (row) => rowClass(row.original) } }"
              data-testid="envelopes-table"
            >
              <template #label-cell="{ row }">
                <div
                  class="flex min-w-0 flex-col gap-1"
                  :data-testid="`envelope-${row.original.envelope.id}`"
                  v-bind="
                    linkedTargetAttributes(
                      row.original.envelope.id === highlightedId,
                    )
                  "
                >
                  <span class="flex flex-wrap items-center gap-2">
                    <span class="font-medium text-highlighted">
                      {{ row.original.envelope.label }}
                    </span>
                    <EnvelopeBadges :status="row.original.status" />
                  </span>
                  <EnvelopeParts :parts="row.original.envelope.parts" />
                </div>
              </template>
              <template #target-cell="{ row }">
                <div class="text-right">
                  <MoneyAmount
                    :cents="row.original.envelope.targetCents"
                    concealable
                  />
                </div>
              </template>
              <template #reserved-cell="{ row }">
                <EnvelopeProgress
                  :target-cents="row.original.envelope.targetCents"
                  :status="row.original.status"
                />
              </template>
              <template #remaining-cell="{ row }">
                <div class="text-right">
                  <MoneyAmount
                    :cents="row.original.status.remainingCents"
                    concealable
                    data-testid="envelope-remaining"
                  />
                </div>
              </template>
              <template #targetDate-cell="{ row }">
                <span
                  v-if="row.original.envelope.targetDate !== null"
                  class="tabular-nums text-default"
                >
                  {{ formatDate(row.original.envelope.targetDate) }}
                </span>
              </template>
              <template #effort-header>
                <EnvelopeEffortHeader :label="t('envelopes.monthlyEffort')" />
              </template>
              <template #effort-cell="{ row }">
                <EnvelopeEffort :status="row.original.status" />
              </template>
              <template #actions-cell="{ row }">
                <div class="flex justify-end">
                  <UDropdownMenu :items="actionsOf(row.original.envelope)">
                    <UButton
                      :icon="icons.rowActions"
                      :aria-label="
                        t('common.actionsFor', {
                          name: row.original.envelope.label,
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
                  data-testid="envelopes-totals-row"
                >
                  <th
                    scope="row"
                    class="p-4 text-left font-semibold text-highlighted"
                  >
                    {{ t('envelopes.total') }}
                  </th>
                  <td class="p-4 text-right">
                    <MoneyAmount
                      :cents="result.totals.targetCents"
                      concealable
                      data-testid="envelopes-total-target"
                    />
                  </td>
                  <td class="p-4">
                    <MoneyAmount
                      :cents="result.totals.reservedCents"
                      concealable
                      data-testid="envelopes-total-reserved"
                    />
                  </td>
                  <td class="p-4 text-right">
                    <MoneyAmount
                      :cents="result.totals.remainingCents"
                      concealable
                      data-testid="envelopes-total-remaining"
                    />
                  </td>
                  <td />
                  <td class="p-4">
                    <MoneyAmount
                      :cents="result.totals.monthlyEffortCents"
                      concealable
                      data-testid="envelopes-total-effort"
                    />
                  </td>
                  <td />
                </tr>
              </template>
            </UTable>
            <template v-else>
              <ul class="flex flex-col divide-y divide-default">
                <EnvelopeRow
                  v-for="line in result.lines"
                  :key="line.envelope.id"
                  :line="line"
                  :highlighted="line.envelope.id === highlightedId"
                  @edit="openForm"
                  @archive="askArchive"
                  @delete="envelopeToDelete = $event"
                />
              </ul>
              <div
                class="mt-2 flex flex-col gap-2 border-t border-default pt-3 text-sm"
                data-testid="envelopes-totals"
              >
                <p class="font-semibold text-highlighted">
                  {{ t('envelopes.total') }}
                </p>
                <dl class="grid grid-cols-2 gap-2">
                  <div>
                    <dt class="text-xs font-medium text-muted">
                      {{ t('envelopes.target') }}
                    </dt>
                    <dd>
                      <MoneyAmount
                        :cents="result.totals.targetCents"
                        concealable
                        data-testid="envelopes-total-target"
                      />
                    </dd>
                  </div>
                  <div>
                    <dt class="text-xs font-medium text-muted">
                      {{ t('envelopes.reserved') }}
                    </dt>
                    <dd>
                      <MoneyAmount
                        :cents="result.totals.reservedCents"
                        concealable
                        data-testid="envelopes-total-reserved"
                      />
                    </dd>
                  </div>
                  <div>
                    <dt class="text-xs font-medium text-muted">
                      {{ t('envelopes.remaining') }}
                    </dt>
                    <dd>
                      <MoneyAmount
                        :cents="result.totals.remainingCents"
                        concealable
                        data-testid="envelopes-total-remaining"
                      />
                    </dd>
                  </div>
                  <div>
                    <dt class="text-xs font-medium text-muted">
                      {{ t('envelopes.monthlyEffort') }}
                    </dt>
                    <dd>
                      <MoneyAmount
                        :cents="result.totals.monthlyEffortCents"
                        concealable
                        data-testid="envelopes-total-effort"
                      />
                    </dd>
                  </div>
                </dl>
              </div>
            </template>
          </UCard>

          <UCard v-if="result.archived.length > 0">
            <UCollapsible v-model:open="archivedOpen">
              <UButton
                :label="
                  t('envelopes.archivedSection', {
                    n: result.archived.length,
                  })
                "
                :icon="archivedOpen ? icons.collapse : icons.expand"
                color="neutral"
                variant="ghost"
                block
                class="justify-start"
                data-testid="envelopes-archived-toggle"
              />
              <template #content>
                <ul class="flex flex-col divide-y divide-default pt-2">
                  <ListRow
                    v-for="envelope in result.archived"
                    :key="envelope.id"
                    :class="
                      envelope.id === highlightedId
                        ? `px-2 ${linkedHighlightClass}`
                        : ''
                    "
                    :data-testid="`archived-envelope-${envelope.id}`"
                    v-bind="
                      linkedTargetAttributes(envelope.id === highlightedId)
                    "
                  >
                    <div class="flex min-w-0 flex-1 flex-col">
                      <span class="truncate text-sm text-muted">
                        {{ envelope.label }}
                      </span>
                      <span
                        v-if="envelope.targetDate !== null"
                        class="text-xs tabular-nums text-muted"
                      >
                        {{ formatDate(envelope.targetDate) }}
                      </span>
                    </div>
                    <MoneyAmount
                      :cents="envelope.targetCents"
                      concealable
                      class="text-sm"
                    />
                    <UDropdownMenu :items="archivedActionsOf(envelope)">
                      <UButton
                        :icon="icons.rowActions"
                        :aria-label="
                          t('common.actionsFor', { name: envelope.label })
                        "
                        color="neutral"
                        variant="ghost"
                        class="max-lg:size-11 max-lg:justify-center"
                      />
                    </UDropdownMenu>
                  </ListRow>
                </ul>
              </template>
            </UCollapsible>
          </UCard>
        </template>
      </LoadZone>
    </div>

    <EnvelopeFormModal
      v-model:open="formOpen"
      :envelope="editedEnvelope"
      :accounts="result?.accounts ?? []"
      @saved="saved"
    />

    <ConfirmModal
      v-model:open="archiveOpen"
      :title="t('envelopes.archiveTitle')"
      :description="archiveDescription"
      :confirm-label="t('common.archive')"
      :pending="busy"
      @confirm="confirmArchive"
    />

    <ConfirmModal
      v-model:open="deleteOpen"
      :title="t('envelopes.deleteTitle')"
      :description="
        t('envelopes.deleteEffect', { label: envelopeToDelete?.label ?? '' })
      "
      :confirm-label="t('common.delete')"
      :pending="busy"
      @confirm="deleteEnvelope"
    />
  </ViewPanel>
</template>
