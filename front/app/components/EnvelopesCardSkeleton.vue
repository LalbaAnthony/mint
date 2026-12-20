<script setup lang="ts">
import type { SkeletonCountProps } from '~~/types/skeleton'

defineProps<SkeletonCountProps>()

const { t } = useI18n()
</script>

<template>
  <UCard
    :ui="{ body: 'p-0 sm:p-0' }"
    data-testid="dashboard-envelopes-skeleton"
  >
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <h2 class="truncate text-base font-semibold text-default">
          {{ t('dashboard.envelopes') }}
        </h2>
        <SkeletonAmount concealable class="text-base font-semibold" />
      </div>
    </template>
    <ul class="divide-y divide-default">
      <li v-for="index in skeletonIndexes(count)" :key="index">
        <ListRow as="div" :padding="3" inset>
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <div class="flex items-baseline justify-between gap-3">
              <SkeletonText :width="skeletonRowWidth(index)" class="text-sm" />
              <SkeletonText width="xs" class="text-sm" />
            </div>
            <SkeletonProgress />
            <SkeletonText width="md" class="text-xs" />
          </div>
          <UIcon
            :name="icons.next"
            class="size-4 shrink-0 text-muted"
            aria-hidden="true"
          />
        </ListRow>
      </li>
    </ul>
  </UCard>
</template>
