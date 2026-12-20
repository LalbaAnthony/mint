<script setup lang="ts">
import type { EnvelopeEffortHeaderProps } from '~~/types/envelopes'

defineProps<EnvelopeEffortHeaderProps>()

const { t } = useI18n()
</script>

<template>
  <span class="inline-flex items-center gap-1">
    <span>{{ label }}</span>
    <UTooltip :text="t('envelopes.effortRule')" :content="{ side: 'top' }">
      <UButton
        :icon="icons.info"
        :aria-label="t('envelopes.effortInfo')"
        color="neutral"
        variant="ghost"
        size="xs"
        data-testid="envelope-effort-info"
      />
    </UTooltip>
  </span>
</template>
