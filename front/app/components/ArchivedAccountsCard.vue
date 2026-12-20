<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { Account } from '@mint/shared/types/accounts'
import type {
  ArchivedAccountsCardEmits,
  ArchivedAccountsCardProps,
} from '~~/types/components'

const props = defineProps<ArchivedAccountsCardProps>()
const emit = defineEmits<ArchivedAccountsCardEmits>()

const { t } = useI18n()
const connectivity = useConnectivityStore()

const open = ref(false)

watch(
  () => props.highlightedId,
  (id) => {
    if (props.accounts.some((account) => account.id === id)) {
      open.value = true
    }
  },
  { immediate: true },
)

function actionItems(account: Account): DropdownMenuItem[][] {
  return [
    [
      {
        label: t('accounts.viewOperations'),
        icon: icons.operations,
        to: accountOperationsLink(account.id),
        disabled: connectivity.offline,
      },
      ...(account.onlineAccessUrl === null
        ? []
        : [
            {
              label: t('accounts.openOnlineAccess'),
              icon: icons.onlineAccess,
              to: account.onlineAccessUrl,
              ...externalLinkAttributes,
              external: true,
              disabled: connectivity.offline,
            },
          ]),
      {
        label: t('common.restore'),
        icon: icons.restore,
        disabled: connectivity.offline,
        onSelect: () => emit('accountAction', { kind: 'restore', account }),
      },
    ],
    [
      {
        label: t('common.delete'),
        icon: icons.delete,
        color: 'error',
        disabled: connectivity.offline,
        onSelect: () => emit('accountAction', { kind: 'delete', account }),
      },
    ],
  ]
}
</script>

<template>
  <UCard :ui="{ body: 'p-0 sm:p-0' }" data-testid="archived-accounts">
    <UCollapsible v-model:open="open">
      <UButton
        :label="t('accounts.archivedSection', { n: accounts.length })"
        :trailing-icon="open ? icons.collapse : icons.expand"
        color="neutral"
        variant="ghost"
        block
        class="justify-between px-4 py-3 text-base font-semibold sm:px-6"
        data-testid="archived-accounts-toggle"
      />
      <template #content>
        <ul class="divide-y divide-default border-t border-default">
          <ListRow
            v-for="account in accounts"
            :key="account.id"
            inset
            :class="account.id === highlightedId ? linkedHighlightClass : ''"
            :data-testid="`archived-account-${account.id}`"
            v-bind="linkedTargetAttributes(account.id === highlightedId)"
          >
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <AccountIcon
                :name="account.name"
                :usage="account.usage"
                :icon="account.icon"
              />
              <span class="truncate text-sm text-muted">{{
                account.name
              }}</span>
              <UBadge
                :label="t('common.archived')"
                color="neutral"
                variant="soft"
              />
            </div>
            <MoneyAmount
              :cents="account.currentBalanceCents"
              concealable
              class="text-sm font-semibold"
            />
            <AccountOperationsButton :account="account" />
            <AccountOnlineAccessButton :account="account" />
            <UDropdownMenu
              :items="actionItems(account)"
              :content="{ align: 'end' }"
            >
              <UButton
                :icon="icons.rowActions"
                :aria-label="t('common.actionsFor', { name: account.name })"
                :class="touchIconButtonClass"
                color="neutral"
                variant="ghost"
                square
                data-testid="archived-account-actions"
              />
            </UDropdownMenu>
          </ListRow>
        </ul>
      </template>
    </UCollapsible>
  </UCard>
</template>
