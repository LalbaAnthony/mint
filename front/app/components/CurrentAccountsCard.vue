<script setup lang="ts">
import type { CurrentAccountsCardProps } from '~~/types/dashboard'

defineProps<CurrentAccountsCardProps>()

const { t } = useI18n()
</script>

<template>
  <UCard :ui="{ body: 'p-0 sm:p-0' }" data-testid="dashboard-current-accounts">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <h2
          class="flex min-w-0 items-center gap-2 text-base font-semibold text-default"
        >
          <DataDot tone="current" />
          <span class="truncate">{{ t('dashboard.currentAccounts') }}</span>
        </h2>
        <MoneyAmount
          :cents="group.subtotalCents"
          concealable
          class="text-base font-semibold"
          data-testid="current-accounts-total"
        />
      </div>
    </template>
    <ul class="divide-y divide-default">
      <li v-for="account in group.accounts" :key="account.id">
        <NuxtLink
          :to="{ path: '/accounts', query: { account: account.id } }"
          class="block hover:bg-muted"
          :data-testid="`current-account-${account.id}`"
        >
          <ListRow as="div" :padding="3" inset>
            <AccountIcon
              :name="account.name"
              :usage="account.usage"
              :icon="account.icon"
            />
            <span
              class="min-w-0 flex-1 truncate text-sm font-medium text-highlighted"
            >
              {{ account.name }}
            </span>
            <MoneyAmount
              :cents="account.currentBalanceCents"
              :threshold="account.lowBalanceThresholdCents"
              concealable
              class="text-sm font-semibold"
              data-testid="current-account-balance"
            />
            <UIcon
              :name="icons.next"
              class="size-4 shrink-0 text-muted"
              aria-hidden="true"
            />
          </ListRow>
        </NuxtLink>
      </li>
    </ul>
  </UCard>
</template>
