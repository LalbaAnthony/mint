<script setup lang="ts">
import type { SkeletonCountProps } from '~~/types/skeleton'

defineProps<SkeletonCountProps>()
</script>

<template>
  <UCard :ui="{ body: 'p-0 sm:p-0' }" data-testid="account-group-skeleton">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-2 text-base font-semibold">
          <SkeletonCircle :size="10" />
          <SkeletonText width="md" />
        </div>
        <SkeletonAmount concealable class="text-base font-semibold" />
      </div>
    </template>
    <ul class="divide-y divide-default">
      <li
        v-for="index in skeletonIndexes(count)"
        :key="index"
        class="px-2 sm:px-4"
      >
        <ListRow as="div">
          <SkeletonControl kind="touch-icon-button" />
          <SkeletonBlock shape="text" class="size-5 shrink-0" />
          <div
            class="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 sm:contents"
          >
            <div class="min-w-0 flex-1 max-sm:contents">
              <SkeletonText
                :width="skeletonRowWidth(index)"
                class="text-sm max-sm:order-1 max-sm:min-w-0 max-sm:flex-1"
              />
              <SkeletonText
                width="sm"
                class="text-xs max-sm:order-4 max-sm:min-w-0 max-sm:flex-1"
              />
            </div>
            <SkeletonAmount
              concealable
              class="text-sm font-semibold max-sm:order-2"
            />
            <span
              class="basis-full max-sm:order-3 sm:hidden"
              aria-hidden="true"
            />
          </div>
          <SkeletonControl kind="touch-icon-button" class="max-sm:hidden" />
          <SkeletonControl kind="touch-icon-button" />
        </ListRow>
      </li>
    </ul>
  </UCard>
</template>
