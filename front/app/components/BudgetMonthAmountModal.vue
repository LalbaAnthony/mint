<script setup lang="ts">
import { budgetMonthOverrideSchema } from '@mint/shared/schemas/budgets'
import { budgetMonthAmountFormSchema } from '~~/schemas/forms'
import type {
  BudgetMonthAmountFormState,
  BudgetMonthAmountModalEmits,
  BudgetMonthAmountModalProps,
} from '~~/types/planning'

const props = defineProps<BudgetMonthAmountModalProps>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<BudgetMonthAmountModalEmits>()

const { t, locale } = useI18n()
const toast = useToast()
const { validator, errorMessage } = useFormValidation()
const { formatMoney, formatMonth } = useFormatters()

const saving = ref(false)
const restoring = ref(false)
const state = reactive<BudgetMonthAmountFormState>({ amount: '' })

watch(
  open,
  (isOpen) => {
    if (isOpen && props.line !== null) {
      state.amount = formatAmountInput(
        props.line.status.amountCents,
        locale.value,
      )
    }
  },
  { immediate: true },
)

const monthPath = computed(() =>
  props.line === null
    ? ''
    : `/budgets/${props.line.budget.id}/months/${props.month}`,
)

function notifyFailure(error: unknown): void {
  toast.add({ title: errorMessage(error), icon: icons.error, color: 'error' })
}

const schema = computed(() => budgetMonthAmountFormSchema(locale.value))

async function submit(): Promise<void> {
  const parsed = schema.value.safeParse(state)
  const line = props.line
  if (!parsed.success || line === null) {
    return
  }
  saving.value = true
  try {
    await apiCall('POST', monthPath.value, budgetMonthOverrideSchema, {
      amountCents: parsed.data.amount,
    })
    emit('saved', line.budget.label)
    open.value = false
  } catch (error) {
    notifyFailure(error)
  } finally {
    saving.value = false
  }
}

async function restore(): Promise<void> {
  const line = props.line
  if (line === null) {
    return
  }
  restoring.value = true
  try {
    await apiCommand('DELETE', monthPath.value)
    emit('saved', line.budget.label)
    open.value = false
  } catch (error) {
    notifyFailure(error)
  } finally {
    restoring.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('budgets.monthAmountTitle', { month: formatMonth(month) })"
    :description="
      line === null
        ? undefined
        : t('budgets.monthAmountHelp', {
            label: line.budget.label,
            amount: formatMoney(line.budget.monthlyAmountCents),
          })
    "
  >
    <template #body>
      <AppForm
        :state="state"
        :validate="validator(schema)"
        :validate-on="['blur']"
        class="flex flex-col gap-4"
        data-testid="budget-month-form"
        @submit="submit"
      >
        <AppFormField :label="t('budgets.fields.monthAmount')" name="amount">
          <AmountInput
            v-model="state.amount"
            data-testid="budget-month-amount"
          />
        </AppFormField>
        <div class="flex flex-col gap-2 sm:flex-row-reverse">
          <OfflineGuard v-slot="{ offline }">
            <ShortcutTooltip shortcut="submit">
              <UButton
                :disabled="offline"
                type="submit"
                :label="t('common.save')"
                :loading="saving"
                color="primary"
                variant="solid"
                class="justify-center"
                data-testid="budget-month-submit"
              />
            </ShortcutTooltip>
          </OfflineGuard>
          <OfflineGuard v-if="line?.status.overridden" v-slot="{ offline }">
            <UButton
              :disabled="offline"
              :label="t('budgets.restoreMonthlyAmount')"
              :loading="restoring"
              color="neutral"
              variant="outline"
              class="justify-center"
              data-testid="budget-month-restore"
              @click="restore"
            />
          </OfflineGuard>
        </div>
      </AppForm>
    </template>
  </UModal>
</template>
