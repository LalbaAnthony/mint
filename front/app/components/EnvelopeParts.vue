<script setup lang="ts">
import type { EnvelopePartsProps } from '~~/types/envelopes'

const props = defineProps<EnvelopePartsProps>()

const referentials = useReferentialsStore()

const items = computed(() =>
  props.parts.map((part) => ({
    part,
    account:
      referentials.accounts.find((account) => account.id === part.accountId) ??
      null,
  })),
)
</script>

<template>
  <ul
    v-if="items.length > 0"
    class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted"
    data-testid="envelope-parts"
  >
    <li
      v-for="({ part, account }, index) in items"
      :key="part.accountId"
      class="flex min-w-0 items-center gap-1.5"
    >
      <span v-if="index > 0" aria-hidden="true">·</span>
      <AccountIcon
        v-if="account !== null"
        :name="account.name"
        :usage="account.usage"
        :icon="account.icon"
      />
      <span class="truncate">
        {{ referentials.accountName(part.accountId) }}
      </span>
      <MoneyAmount :cents="part.amountCents" concealable class="text-xs" />
    </li>
  </ul>
</template>
