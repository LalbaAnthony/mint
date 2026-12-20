<script setup lang="ts">
import type { AccountOnlineAccessButtonProps } from '~~/types/components'

defineProps<AccountOnlineAccessButtonProps>()

const { t } = useI18n()
</script>

<template>
  <div class="contents max-[359px]:hidden">
    <span
      v-if="account.onlineAccessUrl === null"
      class="size-8 min-w-8 max-lg:size-11"
      aria-hidden="true"
      data-testid="account-online-access-slot"
    />
    <OfflineGuard v-else v-slot="{ offline }">
      <UTooltip :text="t('accounts.openOnlineAccess')" :disabled="offline">
        <UButton
          :to="account.onlineAccessUrl"
          v-bind="externalLinkAttributes"
          external
          :disabled="offline"
          :icon="icons.onlineAccess"
          :aria-label="t('accounts.openOnlineAccessOf', { name: account.name })"
          :class="touchIconButtonClass"
          color="neutral"
          variant="ghost"
          square
          data-testid="account-online-access"
        />
      </UTooltip>
    </OfflineGuard>
  </div>
</template>
