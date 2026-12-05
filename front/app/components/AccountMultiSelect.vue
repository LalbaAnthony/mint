<script setup lang="ts" generic="Value extends string">
import type { AccountSelectProps } from '~~/types/components'
import type { AccountOption } from '~~/types/forms'

const props = defineProps<AccountSelectProps<Value>>()
const model = defineModel<Value[]>({ required: true })

const options = computed<AccountOption[]>(() => props.items)

function itemsOf(values: readonly string[]) {
  return values.flatMap((value) =>
    props.items.filter((item) => item.value === value),
  )
}

const selectedItems = computed(() => itemsOf(model.value))

function choose(values: string[]): void {
  model.value = itemsOf(values).map((item) => item.value)
}
</script>

<template>
  <USelectMenu
    :model-value="model"
    :items="options"
    value-key="value"
    multiple
    @update:model-value="choose"
  >
    <template #default="{ ui }">
      <span v-if="selectedItems.length === 0" :class="ui.placeholder()"
        >&nbsp;</span
      >
      <span v-else :class="ui.value()" data-testid="account-multi-select-value">
        <template v-for="(item, index) in selectedItems" :key="item.value">
          <template v-if="index > 0">, </template>
          <AccountOptionIcon
            :visual="item.visual"
            class="me-1 align-middle"
          />{{ item.label }}
        </template>
      </span>
    </template>
    <template #item-leading="{ item }">
      <AccountOptionIcon :visual="item.visual" />
    </template>
  </USelectMenu>
</template>
