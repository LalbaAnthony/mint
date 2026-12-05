<script setup lang="ts" generic="Value extends string">
import type { AccountSelectProps } from '~~/types/components'
import type { AccountOption } from '~~/types/forms'

const props = defineProps<AccountSelectProps<Value>>()
const model = defineModel<Value>()

const options = computed<AccountOption[]>(() => props.items)

const selected = computed(() =>
  props.items.find((item) => item.value === model.value),
)

// USelect sizes its leading padding from its slots, which are not reactive: a
// leading icon, rendered by the slot instead, keeps that padding in step.
const leadingIcon = computed(() =>
  selected.value === undefined ? undefined : icons.accounts,
)

function choose(value: string): void {
  const item = props.items.find((candidate) => candidate.value === value)
  if (item !== undefined) {
    model.value = item.value
  }
}
</script>

<template>
  <USelect
    :model-value="model"
    :items="options"
    :leading-icon="leadingIcon"
    @update:model-value="choose"
  >
    <template v-if="selected !== undefined" #leading>
      <AccountOptionIcon :visual="selected.visual" />
    </template>
    <template #item-leading="{ item }">
      <AccountOptionIcon :visual="item.visual" />
    </template>
  </USelect>
</template>
