<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { EnvelopeRowEmits, EnvelopeRowProps } from '~~/types/envelopes'

const props = defineProps<EnvelopeRowProps>()
const emit = defineEmits<EnvelopeRowEmits>()

const { t } = useI18n()
const { formatDate } = useFormatters()
const envelopeActions = useEnvelopeActions()

const actions = computed<DropdownMenuItem[][]>(() =>
  envelopeActions.active({
    edit: () => emit('edit', props.line.envelope),
    archive: () => emit('archive', props.line.envelope),
    delete: () => emit('delete', props.line.envelope),
  }),
)
</script>

<template>
  <ListRow
    direction="column"
    :padding="3"
    :class="highlighted ? `px-2 ${linkedHighlightClass}` : ''"
    :data-testid="`envelope-${line.envelope.id}`"
    v-bind="linkedTargetAttributes(highlighted)"
  >
    <div class="flex items-start gap-2">
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <p class="flex min-w-0 flex-wrap items-center gap-2">
          <span class="truncate text-sm font-semibold text-highlighted">
            {{ line.envelope.label }}
          </span>
          <EnvelopeBadges :status="line.status" />
        </p>
        <EnvelopeParts :parts="line.envelope.parts" />
      </div>
      <UDropdownMenu :items="actions">
        <UButton
          :icon="icons.rowActions"
          :aria-label="t('common.actionsFor', { name: line.envelope.label })"
          color="neutral"
          variant="ghost"
          class="size-11 justify-center"
        />
      </UDropdownMenu>
    </div>
    <EnvelopeProgress
      :target-cents="line.envelope.targetCents"
      :status="line.status"
    />
    <dl class="grid grid-cols-2 gap-2 text-sm">
      <div>
        <dt class="text-xs font-medium text-muted">
          {{ t('envelopes.target') }}
        </dt>
        <dd>
          <MoneyAmount :cents="line.envelope.targetCents" concealable />
        </dd>
      </div>
      <div>
        <dt class="text-xs font-medium text-muted">
          {{ t('envelopes.remaining') }}
        </dt>
        <dd>
          <MoneyAmount
            :cents="line.status.remainingCents"
            concealable
            data-testid="envelope-remaining"
          />
        </dd>
      </div>
      <div v-if="line.envelope.targetDate !== null">
        <dt class="text-xs font-medium text-muted">
          {{ t('envelopes.targetDate') }}
        </dt>
        <dd class="tabular-nums text-default">
          {{ formatDate(line.envelope.targetDate) }}
        </dd>
      </div>
      <div v-if="line.status.monthlyEffortCents !== null">
        <dt class="text-xs font-medium text-muted">
          <EnvelopeEffortHeader :label="t('envelopes.monthlyEffort')" />
        </dt>
        <dd>
          <EnvelopeEffort :status="line.status" />
        </dd>
      </div>
    </dl>
  </ListRow>
</template>
