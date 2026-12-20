<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import type { ListPaginationProps } from '~~/types/components'

const props = defineProps<ListPaginationProps>()
const page = defineModel<number>('page', { required: true })

const showsSiblings = useMediaQuery('(min-width: 640px)')
const lastPage = computed(() => lastPageOf(props.total, props.itemsPerPage))
</script>

<template>
  <UPagination
    v-model:page="page"
    :total="total"
    :items-per-page="itemsPerPage"
    :sibling-count="showsSiblings ? 1 : 0"
    show-edges
    :show-controls="false"
    :ui="{
      list: 'flex-wrap justify-center max-sm:gap-0.5',
      item: 'max-lg:h-11',
      ellipsis: 'pointer-events-auto',
    }"
    data-testid="list-pagination"
  >
    <template #prev>
      <UButton
        :icon="icons.previous"
        :class="touchIconButtonClass"
        color="neutral"
        variant="outline"
        square
        data-testid="pagination-previous"
      />
    </template>
    <template #ellipsis>
      <span>
        <PageJump :last-page="lastPage" @jump="page = $event" />
      </span>
    </template>
    <template #next>
      <UButton
        :icon="icons.next"
        :class="touchIconButtonClass"
        color="neutral"
        variant="outline"
        square
        data-testid="pagination-next"
      />
    </template>
  </UPagination>
</template>
