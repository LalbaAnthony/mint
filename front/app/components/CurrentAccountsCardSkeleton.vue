<script setup lang="ts">
import type { SkeletonCountProps } from '~~/types/skeleton'

defineProps<SkeletonCountProps>()

const { t } = useI18n()
</script>

<template>
  <UCard
    :ui="{ body: 'p-0 sm:p-0' }"
    data-testid="dashboard-current-accounts-skeleton"
  >
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <h2
          class="flex min-w-0 items-center gap-2 text-base font-semibold text-default"
        >
          <DataDot tone="current" />
          <span class="truncate">{{ t('dashboard.currentAccounts') }}</span>
        </h2>
        <SkeletonAmount concealable class="text-base font-semibold" />
      </div>
    </template>
    <ul class="divide-y divide-default">
      <li v-for="index in skeletonIndexes(count)" :key="index">
        <ListRow as="div" :padding="3" inset>
          <SkeletonBlock shape="text" class="size-5 shrink-0" />
          <div class="min-w-0 flex-1">
            <SkeletonText :width="skeletonRowWidth(index)" class="text-sm" />
          </div>
          <SkeletonAmount concealable class="text-sm font-semibold" />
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
