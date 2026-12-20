<script setup lang="ts">
import type { EnvelopesCardProps } from '~~/types/envelopes'

defineProps<EnvelopesCardProps>()

const { t, locale } = useI18n()
const { money, spokenMoney } = useAmountMask()

function percent(reservedCents: number, targetCents: number): string {
  return formatPercent(
    envelopePercent(reservedCents, targetCents),
    locale.value,
  )
}
</script>

<template>
  <UCard :ui="{ body: 'p-0 sm:p-0' }" data-testid="dashboard-envelopes">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <h2 class="truncate text-base font-semibold text-default">
          {{ t('dashboard.envelopes') }}
        </h2>
        <span
          class="text-base font-semibold tabular-nums text-default"
          data-testid="envelopes-card-total"
        >
          <ConcealedText
            :text="
              t('envelopes.reservedOfTarget', {
                reserved: money(envelopes.totals.reservedCents),
                target: money(envelopes.totals.targetCents),
              })
            "
            :spoken-text="
              t('envelopes.reservedOfTarget', {
                reserved: spokenMoney(envelopes.totals.reservedCents),
                target: spokenMoney(envelopes.totals.targetCents),
              })
            "
          />
        </span>
      </div>
    </template>
    <ul class="divide-y divide-default">
      <li v-for="line in envelopes.lines" :key="line.envelope.id">
        <NuxtLink
          :to="{ path: '/envelopes', query: { envelope: line.envelope.id } }"
          class="block hover:bg-muted"
          :data-testid="`dashboard-envelope-${line.envelope.id}`"
        >
          <ListRow as="div" :padding="3" inset>
            <div class="flex min-w-0 flex-1 flex-col gap-1">
              <div class="flex items-baseline justify-between gap-3">
                <span
                  class="min-w-0 truncate text-sm font-medium text-highlighted"
                >
                  {{ line.envelope.label }}
                </span>
                <span class="text-sm font-semibold tabular-nums text-default">
                  {{
                    percent(
                      line.status.reservedCents,
                      line.envelope.targetCents,
                    )
                  }}
                </span>
              </div>
              <UProgress
                :model-value="
                  envelopeProgress(
                    line.status.reservedCents,
                    line.envelope.targetCents,
                  )
                "
                :color="envelopeTone(line.status)"
                size="md"
                :aria-label="
                  t('envelopes.progressLabel', {
                    reserved: spokenMoney(line.status.reservedCents),
                    target: spokenMoney(line.envelope.targetCents),
                  })
                "
                :data-tone="envelopeTone(line.status)"
              />
              <span class="text-xs tabular-nums text-muted">
                <ConcealedText
                  :text="
                    t('envelopes.reservedOfTarget', {
                      reserved: money(line.status.reservedCents),
                      target: money(line.envelope.targetCents),
                    })
                  "
                  :spoken-text="
                    t('envelopes.reservedOfTarget', {
                      reserved: spokenMoney(line.status.reservedCents),
                      target: spokenMoney(line.envelope.targetCents),
                    })
                  "
                />
              </span>
            </div>
            <UIcon
              :name="icons.next"
              class="size-4 shrink-0 text-muted"
              aria-hidden="true"
            />
          </ListRow>
        </NuxtLink>
      </li>
    </ul>
  </UCard>
</template>
