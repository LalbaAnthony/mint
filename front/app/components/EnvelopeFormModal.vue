<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { envelopeSchema } from '@mint/shared/schemas/envelopes'
import type { Envelope } from '@mint/shared/types/envelopes'
import { envelopeFormSchema } from '~~/schemas/forms'
import type {
  EnvelopeFormModalEmits,
  EnvelopeFormModalProps,
  EnvelopeFormState,
  EnvelopePartFormState,
} from '~~/types/envelopes'
import type { AccountOption } from '~~/types/forms'

const props = defineProps<EnvelopeFormModalProps>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<EnvelopeFormModalEmits>()

const { t, locale } = useI18n()
const toast = useToast()
const { validator, errorMessage } = useFormValidation()
const { formatMoney } = useFormatters()
const referentials = useReferentialsStore()
const isDesktop = useMediaQuery('(min-width: 1024px)')

const saving = ref(false)
let nextPartKey = 0

function partState(accountId: string | undefined, amount: string) {
  nextPartKey += 1
  return { key: nextPartKey, accountId, amount }
}

function emptyState(): EnvelopeFormState {
  return { label: '', target: '', targetDate: '', note: '', parts: [] }
}

function stateFrom(envelope: Envelope): EnvelopeFormState {
  return {
    label: envelope.label,
    target: formatAmountInput(envelope.targetCents, locale.value),
    targetDate: envelope.targetDate ?? '',
    note: envelope.note ?? '',
    parts: envelope.parts.map((part) =>
      partState(
        part.accountId,
        formatAmountInput(part.amountCents, locale.value),
      ),
    ),
  }
}

const state = reactive<EnvelopeFormState>(emptyState())

watch(
  open,
  (isOpen) => {
    if (isOpen) {
      Object.assign(
        state,
        props.envelope === null ? emptyState() : stateFrom(props.envelope),
      )
    }
  },
  { immediate: true },
)

const archived = computed(
  () => props.envelope !== null && props.envelope.archivedAt !== null,
)

const eligibleAccounts = computed(() =>
  props.accounts.flatMap((eligible) => {
    const account = referentials.accounts.find(
      (candidate) => candidate.id === eligible.accountId,
    )
    return account === undefined ? [] : [{ eligible, account }]
  }),
)

function accountItems(part: EnvelopePartFormState): AccountOption[] {
  const taken = new Set(
    state.parts
      .filter((other) => other.key !== part.key)
      .map((other) => other.accountId),
  )
  return eligibleAccounts.value
    .filter(({ account }) => !taken.has(account.id))
    .map(({ account }) => accountOption(account))
}

const canAddPart = computed(
  () => state.parts.length < eligibleAccounts.value.length,
)

function addPart(): void {
  state.parts.push(partState(undefined, ''))
}

function removePart(key: number): void {
  state.parts = state.parts.filter((part) => part.key !== key)
}

function availableOf(part: EnvelopePartFormState): number | null {
  const found = eligibleAccounts.value.find(
    ({ account }) => account.id === part.accountId,
  )
  return found === undefined
    ? null
    : envelopeAvailableCents(found.eligible, props.envelope)
}

function availableHelp(part: EnvelopePartFormState): string | undefined {
  const available = availableOf(part)
  return available === null
    ? undefined
    : t('envelopes.fields.available', { amount: formatMoney(available) })
}

function excessOf(part: EnvelopePartFormState): number {
  const available = availableOf(part)
  const cents = parseAmountInput(part.amount, locale.value)
  if (available === null || cents === null) {
    return 0
  }
  return Math.max(0, cents - available)
}

function excessError(part: EnvelopePartFormState): string | undefined {
  const excess = excessOf(part)
  return excess > 0
    ? t('envelopes.fields.exceeds', { amount: formatMoney(excess) })
    : undefined
}

const schema = computed(() => envelopeFormSchema(locale.value))

async function submit(): Promise<void> {
  const parsed = schema.value.safeParse(state)
  if (!parsed.success || state.parts.some((part) => excessOf(part) > 0)) {
    return
  }
  const fields = {
    label: parsed.data.label,
    targetCents: parsed.data.target,
    targetDate: parsed.data.targetDate,
    note: parsed.data.note === '' ? null : parsed.data.note,
  }
  const parts = parsed.data.parts.map((part) => ({
    accountId: part.accountId,
    amountCents: part.amount,
  }))
  saving.value = true
  try {
    const saved =
      props.envelope === null
        ? await apiCall('POST', '/envelopes', envelopeSchema, {
            ...fields,
            parts,
          })
        : await apiCall(
            'PATCH',
            `/envelopes/${props.envelope.id}`,
            envelopeSchema,
            archived.value ? fields : { ...fields, parts },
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
    :title="
      envelope === null ? t('envelopes.createTitle') : t('envelopes.editTitle')
    "
    :fullscreen="!isDesktop"
  >
    <template #body>
      <AppForm
        :state="state"
        :validate="validator(schema)"
        :validate-on="['blur']"
        class="flex flex-col gap-4"
        data-testid="envelope-form"
        @submit="submit"
      >
        <AppFormField :label="t('envelopes.fields.label')" name="label">
          <UInput
            v-model="state.label"
            class="w-full"
            data-testid="envelope-label"
          />
        </AppFormField>
        <AppFormField :label="t('envelopes.fields.target')" name="target">
          <AmountInput v-model="state.target" data-testid="envelope-target" />
        </AppFormField>
        <AppFormField
          :label="t('envelopes.fields.targetDate')"
          :hint="t('common.optional')"
          :help="t('envelopes.fields.targetDateHelp')"
          name="targetDate"
        >
          <UInput
            v-model="state.targetDate"
            type="date"
            class="w-full"
            data-testid="envelope-target-date"
          />
        </AppFormField>
        <AppFormField
          :label="t('envelopes.fields.note')"
          :hint="t('common.optional')"
          name="note"
        >
          <UTextarea
            v-model="state.note"
            :rows="2"
            class="w-full"
            data-testid="envelope-note"
          />
        </AppFormField>
        <fieldset
          v-if="!archived"
          class="flex flex-col gap-3"
          data-testid="envelope-parts-fieldset"
        >
          <legend class="mb-2 text-sm font-medium text-default">
            {{ t('envelopes.fields.parts') }}
          </legend>
          <p
            v-if="eligibleAccounts.length === 0"
            class="text-sm text-muted"
            data-testid="envelope-no-eligible-account"
          >
            {{ t('envelopes.fields.noEligibleAccount') }}
          </p>
          <div
            v-for="(part, index) in state.parts"
            :key="part.key"
            class="flex items-start gap-2"
            :data-testid="`envelope-part-${index}`"
          >
            <div class="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
              <AppFormField
                :label="t('envelopes.fields.account')"
                :name="`parts.${index}.accountId`"
              >
                <AccountSelect
                  v-model="part.accountId"
                  :items="accountItems(part)"
                  class="w-full"
                  data-testid="envelope-part-account"
                />
              </AppFormField>
              <AppFormField
                :label="t('envelopes.fields.amount')"
                :name="`parts.${index}.amount`"
                :help="availableHelp(part)"
                :error="excessError(part)"
              >
                <AmountInput
                  v-model="part.amount"
                  data-testid="envelope-part-amount"
                />
              </AppFormField>
            </div>
            <UTooltip :text="t('envelopes.fields.removePart')">
              <UButton
                :icon="icons.removePart"
                :aria-label="t('envelopes.fields.removePart')"
                color="neutral"
                variant="ghost"
                class="mt-6 size-11 justify-center lg:size-auto"
                data-testid="envelope-part-remove"
                @click="removePart(part.key)"
              />
            </UTooltip>
          </div>
          <div v-if="canAddPart">
            <UButton
              :icon="icons.add"
              :label="t('envelopes.fields.addPart')"
              color="neutral"
              variant="outline"
              data-testid="envelope-part-add"
              @click="addPart"
            />
          </div>
        </fieldset>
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
              data-testid="envelope-submit"
            />
          </ShortcutTooltip>
        </OfflineGuard>
      </AppForm>
    </template>
  </UModal>
</template>
