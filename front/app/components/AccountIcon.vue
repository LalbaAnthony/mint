<script setup lang="ts">
import type { AccountUsage } from '@mint/shared/types/accounts'
import type { AccountIconProps } from '~~/types/components'

const props = defineProps<AccountIconProps>()

const { locale } = useI18n()

const tintClasses = {
  current: 'bg-data-current/15',
  emergency: 'bg-data-emergency/15',
  savings: 'bg-data-savings/15',
  investment: 'bg-data-investment/15',
} as const satisfies Record<AccountUsage, string>

const initials = computed(() => accountInitials(props.name, locale.value))
</script>

<template>
  <img
    v-if="icon !== null"
    :src="icon"
    alt=""
    aria-hidden="true"
    class="inline-block size-5 shrink-0 rounded-sm object-cover"
    data-testid="account-icon-image"
  />
  <span
    v-else
    class="inline-flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-sm text-xs/none font-semibold tracking-tight text-highlighted"
    :class="tintClasses[usage]"
    aria-hidden="true"
    data-testid="account-icon-initials"
    >{{ initials }}</span
  >
</template>
