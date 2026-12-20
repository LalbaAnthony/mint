<script setup lang="ts">
import type { EnvelopeBadgesProps } from '~~/types/envelopes'

defineProps<EnvelopeBadgesProps>()

const { t } = useI18n()
</script>

<template>
  <UBadge
    v-if="status.reached"
    :icon="icons.goalReached"
    :label="t('envelopes.reached')"
    color="success"
    variant="soft"
    size="sm"
    class="shrink-0"
    data-testid="envelope-reached"
  />
  <UBadge
    v-else-if="status.overdue"
    :icon="icons.targetOverdue"
    :label="t('envelopes.overdue')"
    color="warning"
    variant="soft"
    size="sm"
    class="shrink-0"
    data-testid="envelope-overdue"
  />
</template>
