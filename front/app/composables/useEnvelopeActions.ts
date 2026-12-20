import type { DropdownMenuItem } from '@nuxt/ui'
import type {
  ArchivedEnvelopeActionHandlers,
  EnvelopeActionHandlers,
} from '~~/types/envelopes'

export function useEnvelopeActions() {
  const { t } = useI18n()
  const connectivity = useConnectivityStore()

  function deleteItem(onSelect: () => void): DropdownMenuItem {
    return {
      label: t('common.delete'),
      icon: icons.delete,
      color: 'error',
      disabled: connectivity.offline,
      onSelect,
    }
  }

  function editItem(onSelect: () => void): DropdownMenuItem {
    return {
      label: t('common.edit'),
      icon: icons.edit,
      disabled: connectivity.offline,
      onSelect,
    }
  }

  function active(handlers: EnvelopeActionHandlers): DropdownMenuItem[][] {
    return [
      [
        editItem(handlers.edit),
        {
          label: t('common.archive'),
          icon: icons.archive,
          disabled: connectivity.offline,
          onSelect: handlers.archive,
        },
      ],
      [deleteItem(handlers.delete)],
    ]
  }

  function archived(
    handlers: ArchivedEnvelopeActionHandlers,
  ): DropdownMenuItem[][] {
    return [
      [
        {
          label: t('common.restore'),
          icon: icons.restore,
          disabled: connectivity.offline,
          onSelect: handlers.restore,
        },
        editItem(handlers.edit),
      ],
      [deleteItem(handlers.delete)],
    ]
  }

  return { active, archived }
}
