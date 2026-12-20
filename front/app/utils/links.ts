import type { LocationQuery, RouteLocationRaw } from 'vue-router'
import { resourceIdParamsSchema } from '@mint/shared/schemas/admin'
import { isoDateSchema } from '@mint/shared/schemas/common'
import type { CalendarDeepLink } from '~~/types/notifications'

export function readHashToken(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, '')).get('token')
}

export function accountOperationsLink(accountId: string): RouteLocationRaw {
  return { path: '/operations', query: { account: accountId } }
}

const urlSchemePattern = /^[a-z][a-z0-9+.-]*:\/\//i

export function withDefaultUrlScheme(address: string): string {
  return urlSchemePattern.test(address) ? address : `https://${address}`
}

export const externalLinkAttributes = {
  target: '_blank',
  rel: 'noopener noreferrer',
} as const

export function linkedOperationAccountIds(query: LocationQuery): string[] {
  const parsed = resourceIdParamsSchema.safeParse({ id: query.account })
  return parsed.success ? [parsed.data.id] : []
}

export function calendarDayLink(
  accountId: string | null,
  day: string,
): RouteLocationRaw {
  return {
    path: '/calendar',
    query: accountId === null ? { day } : { account: accountId, day },
  }
}

export function calendarDeepLink(
  query: LocationQuery,
): CalendarDeepLink | null {
  const { account, day } = query
  if (typeof day !== 'string' || !isoDateSchema.safeParse(day).success) {
    return null
  }
  return { accountId: typeof account === 'string' ? account : null, day }
}

export const linkedTargetAttribute = 'data-linked-target'

export const linkedHighlightClass = 'rounded-md ring-2 ring-inset ring-primary'

export const linkedRowHighlightClass =
  'outline-2 -outline-offset-2 outline-primary'

export function linkedTargetAttributes(
  isTarget: boolean,
): Record<string, string> {
  return isTarget ? { [linkedTargetAttribute]: '' } : {}
}

export function safeRedirect(target: unknown): string {
  return typeof target === 'string' &&
    target.startsWith('/') &&
    !target.startsWith('//')
    ? target
    : '/'
}
