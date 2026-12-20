<script setup lang="ts">
import { formErrorsInjectionKey } from '@nuxt/ui/composables/useFormField'
import type { AppFormFieldProps } from '~~/types/components'

const props = defineProps<AppFormFieldProps>()

const field = useTemplateRef('field')
const formErrors = inject(formErrorsInjectionKey, null)

const hasError = computed(
  () =>
    (props.error !== undefined && props.error !== '') ||
    (formErrors?.value.some((error) => error.name === props.name) ?? false),
)

useAutofocusField({
  name: () => props.name,
  element: () => {
    const element: unknown = field.value?.$el
    return element instanceof HTMLElement ? element : null
  },
})
</script>

<template>
  <UFormField
    ref="field"
    :label="label"
    :name="name"
    :hint="hint"
    :help="help"
    :error="error"
    :ui="{ hint: 'text-xs font-medium', error: 'empty:hidden' }"
  >
    <slot />
    <template v-if="help === undefined || hasError" #error="{ error }">
      <span
        v-if="typeof error === 'string'"
        class="flex items-center gap-1 text-error"
      >
        <UIcon :name="icons.error" class="size-4 shrink-0" />
        {{ error }}
      </span>
    </template>
  </UFormField>
</template>
