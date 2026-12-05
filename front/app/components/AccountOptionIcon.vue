<script setup lang="ts">
import type { AccountOptionIconProps } from '~~/types/components'

defineProps<AccountOptionIconProps>()
</script>

<template>
  <AccountIcon
    v-if="visual.kind === 'account'"
    :name="visual.name"
    :usage="visual.usage"
    :icon="visual.icon"
  />
  <UIcon
    v-else
    :name="visual.icon"
    class="size-5 shrink-0 text-muted"
    aria-hidden="true"
    data-testid="account-option-symbol"
  />
</template>
