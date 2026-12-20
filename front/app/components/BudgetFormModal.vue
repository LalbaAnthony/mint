<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { budgetSchema } from '@mint/shared/schemas/budgets'
import type { Budget } from '@mint/shared/types/budgets'
import { budgetFormSchema } from '~~/schemas/forms'
import type { SelectItem } from '~~/types/forms'
import type {
  BudgetFormModalEmits,
  BudgetFormModalProps,
  BudgetFormState,
} from '~~/types/planning'

const props = defineProps<BudgetFormModalProps>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<BudgetFormModalEmits>()

const { t, locale } = useI18n()
const toast = useToast()
const { validator, errorMessage } = useFormValidation()
const referentials = useReferentialsStore()
const isDesktop = useMediaQuery('(min-width: 1024px)')

const saving = ref(false)

function emptyState(): BudgetFormState {
  return {
    label: '',
    amount: '',
    source: undefined,
    carryOver: false,
    active: true,
    categoryIds: [],
  }
}

function stateFrom(budget: Budget): BudgetFormState {
  return {
    label: budget.label,
    amount: formatAmountInput(budget.monthlyAmountCents, locale.value),
    source: paymentSourceValue(budget.accountId, budget.paymentMethodId),
    carryOver: budget.carryOver,
    active: budget.active,
    categoryIds: [...budget.categoryIds],
  }
}

const state = reactive<BudgetFormState>(emptyState())

watch(
  open,
  (isOpen) => {
    if (isOpen) {
      Object.assign(
        state,
        props.budget === null ? emptyState() : stateFrom(props.budget),
      )
      if (props.budget === null) {
        state.source = paymentSourceValue(referentials.prefilledAccountId, null)
      }
    }
  },
  { immediate: true },
)

const sourceItems = computed(() =>
  paymentSourceItems(
    referentials.accounts,
    referentials.paymentMethods,
    state.source,
  ),
)

const categoryItems = computed<SelectItem<string>[]>(() => {
  const own = new Set(props.budget?.categoryIds ?? [])
  return categoryOptionGroups(
    referentials.categories,
    ['expense'],
    undefined,
    (kind) => t(`categories.kinds.${kind}`),
  )
    .flatMap((group) => group.options)
    .filter(
      (option) =>
        own.has(option.value) || !props.takenCategoryIds.includes(option.value),
    )
})

const schema = computed(() => budgetFormSchema(locale.value))

async function submit(): Promise<void> {
  const parsed = schema.value.safeParse(state)
  if (!parsed.success || state.source === undefined) {
    return
  }
  const body = {
    label: parsed.data.label,
    monthlyAmountCents: parsed.data.amount,
    ...toPaymentSource(state.source),
    carryOver: state.carryOver,
    active: state.active,
    categoryIds: parsed.data.categoryIds,
  }
  saving.value = true
  try {
    const saved =
      props.budget === null
        ? await apiCall('POST', '/budgets', budgetSchema, body)
        : await apiCall(
            'PATCH',
            `/budgets/${props.budget.id}`,
            budgetSchema,
            body,
          )
    emit('saved', saved)
    open.value = false
  } catch (error) {
    toast.add({ title: errorMessage(error), icon: icons.error, color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="budget === null ? t('budgets.createTitle') : t('budgets.editTitle')"
    :fullscreen="!isDesktop"
  >
    <template #body>
      <AppForm
        :state="state"
        :validate="validator(schema)"
        :validate-on="['blur']"
        class="flex flex-col gap-4"
        data-testid="budget-form"
        @submit="submit"
      >
        <AppFormField :label="t('budgets.fields.label')" name="label">
          <UInput
            v-model="state.label"
            class="w-full"
            data-testid="budget-label"
          />
        </AppFormField>
        <AppFormField :label="t('budgets.fields.amount')" name="amount">
          <AmountInput v-model="state.amount" data-testid="budget-amount" />
        </AppFormField>
        <AppFormField :label="t('budgets.fields.source')" name="source">
          <AccountSelect
            v-model="state.source"
            :items="sourceItems"
            class="w-full"
            data-testid="budget-source"
          />
        </AppFormField>
        <AppFormField
          :label="t('budgets.fields.categories')"
          name="categoryIds"
        >
          <USelectMenu
            v-model="state.categoryIds"
            :items="categoryItems"
            value-key="value"
            multiple
            class="w-full"
            data-testid="budget-categories"
          />
        </AppFormField>
        <USwitch
          v-model="state.carryOver"
          :label="t('budgets.fields.carryOver')"
          :description="t('budgets.fields.carryOverHelp')"
        />
        <USwitch v-model="state.active" :label="t('budgets.fields.active')" />
        <OfflineGuard block v-slot="{ offline }">
          <ShortcutTooltip shortcut="submit">
            <UButton
              :disabled="offline"
              type="submit"
              :label="t('common.save')"
              :loading="saving"
              color="primary"
              variant="solid"
              block
              data-testid="budget-submit"
            />
          </ShortcutTooltip>
        </OfflineGuard>
      </AppForm>
    </template>
  </UModal>
</template>
