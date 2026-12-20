<script setup lang="ts">
import type { FormError } from '@nuxt/ui'
import type {
  PageJumpEmits,
  PageJumpProps,
  PageJumpState,
} from '~~/types/components'

const props = defineProps<PageJumpProps>()
const emit = defineEmits<PageJumpEmits>()

const { t } = useI18n()

const open = ref(false)
const form = reactive<PageJumpState>({ page: '' })
const content = computed(() => ({
  align: 'center' as const,
  'aria-label': t('pagination.goToPage'),
}))

watch(open, (isOpen) => {
  if (isOpen) {
    form.page = ''
  }
})

function validate(state: PageJumpState): FormError[] {
  return parsePageNumber(state.page, props.lastPage) === null
    ? [
        {
          name: 'page',
          message: t('pagination.outOfRange', { max: props.lastPage }),
        },
      ]
    : []
}

function jump(): void {
  const page = parsePageNumber(form.page, props.lastPage)
  if (page === null) {
    return
  }
  open.value = false
  emit('jump', page)
}
</script>

<template>
  <UPopover v-model:open="open" :content="content">
    <UButton
      :icon="icons.more"
      :aria-label="t('pagination.goToPage')"
      :class="touchIconButtonClass"
      color="neutral"
      variant="outline"
      square
      data-testid="page-jump"
    />
    <template #content>
      <AppForm
        :state="form"
        :validate="validate"
        :validate-on="[]"
        class="p-4"
        data-testid="page-jump-form"
        @submit="jump"
      >
        <AppFormField :label="t('pagination.goToPage')" name="page">
          <div class="flex gap-2">
            <UInput
              v-model="form.page"
              inputmode="numeric"
              autocomplete="off"
              class="w-24"
              data-testid="page-jump-input"
            />
            <ShortcutTooltip shortcut="submit">
              <UButton
                type="submit"
                :label="t('pagination.confirm')"
                color="primary"
                variant="solid"
                data-testid="page-jump-submit"
              />
            </ShortcutTooltip>
          </div>
        </AppFormField>
      </AppForm>
    </template>
  </UPopover>
</template>
