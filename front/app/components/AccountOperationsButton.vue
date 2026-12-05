<script setup lang="ts">
import type { AccountOperationsButtonProps } from '~~/types/components'

defineProps<AccountOperationsButtonProps>()

const { t } = useI18n()
</script>

<template>
  <OfflineGuard v-slot="{ offline }">
    <UTooltip :text="t('accounts.viewOperations')" :disabled="offline">
      <UButton
        :to="accountOperationsLink(account.id)"
        :disabled="offline"
        :icon="icons.operations"
        :aria-label="t('accounts.viewOperationsOf', { name: account.name })"
        :class="touchIconButtonClass"
        color="neutral"
        variant="ghost"
        square
        data-testid="account-operations"
      />
    </UTooltip>
  </OfflineGuard>
</template>
