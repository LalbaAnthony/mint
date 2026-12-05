<script setup lang="ts" generic="Value extends string">
import type { AccountSelectProps } from '~~/types/components'
import type { AccountOption } from '~~/types/forms'

const props = defineProps<AccountSelectProps<Value>>()
const model = defineModel<Value>()

const options = computed<AccountOption[]>(() => props.items)

const selected = computed(() =>
  props.items.find((item) => item.value === model.value),
)

function choose(value: string): void {
  const item = props.items.find((candidate) => candidate.value === value)
  if (item !== undefined) {
    model.value = item.value
  }
}
</script>

<template>
  <USelect :model-value="model" :items="options" @update:model-value="choose">
    <template v-if="selected !== undefined" #leading>
      <AccountOptionIcon :visual="selected.visual" />
    </template>
    <template #item-leading="{ item }">
      <AccountOptionIcon :visual="item.visual" />
    </template>
  </USelect>
</template>
