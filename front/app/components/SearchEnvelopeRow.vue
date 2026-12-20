<script setup lang="ts">
import type { SearchEnvelopeRowProps } from '~~/types/search'

const props = defineProps<SearchEnvelopeRowProps>()

const { t } = useI18n()
const results = useSearchResults()
</script>

<template>
  <li>
    <ListRow
      as="button"
      :gap="3"
      inset
      align="start"
      class="hover:bg-muted"
      :data-testid="`search-envelope-${result.envelope.id}`"
      @click="results.open({ kind: 'envelope', envelope: props.result })"
    >
      <UIcon
        :name="icons.envelopes"
        class="mt-0.5 size-4 shrink-0 text-muted"
      />
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <div class="flex items-start gap-3">
          <p
            class="flex min-w-0 flex-1 items-center gap-2 text-sm text-default"
          >
            <span class="truncate">{{ result.envelope.label }}</span>
            <UBadge
              v-if="result.status === null"
              :label="t('envelopes.archived')"
              color="neutral"
              variant="soft"
              size="sm"
            />
            <EnvelopeBadges v-else :status="result.status" />
          </p>
          <div v-if="result.status === null" class="flex flex-col items-end">
            <MoneyAmount
              :cents="result.envelope.targetCents"
              concealable
              class="text-sm font-semibold"
            />
            <span class="text-xs text-muted">
              {{ t('envelopes.target') }}
            </span>
          </div>
        </div>
        <EnvelopeProgress
          v-if="result.status !== null"
          :target-cents="result.envelope.targetCents"
          :status="result.status"
        />
      </div>
    </ListRow>
  </li>
</template>
