import { z } from 'zod'

export const onlineAccessUrlMaxLength = 2048

const maxPort = 65_535

const onlineAccessUrlPattern =
  /^https?:\/\/(?:[^/?#@\\]+@)?(?:\[[0-9a-f:.]+\]|[^/?#@:[\]\\]+)(?::(\d{1,5}))?(?:[/?#].*)?$/i

function hasSpaceOrControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code <= 0x20 || code === 0x7f) {
      return true
    }
  }
  return false
}

export function isValidOnlineAccessUrl(value: string): boolean {
  if (
    value.length > onlineAccessUrlMaxLength ||
    hasSpaceOrControlCharacter(value)
  ) {
    return false
  }
  const match = onlineAccessUrlPattern.exec(value)
  if (match === null) {
    return false
  }
  const port = match[1]
  return port === undefined || Number(port) <= maxPort
}

export const onlineAccessUrlSchema = z
  .string({ error: 'invalid_url' })
  .trim()
  .refine(isValidOnlineAccessUrl, { error: 'invalid_url' })
  .meta({
    id: 'OnlineAccessUrl',
    description:
      'http or https address of the online access to the account, at most 2048 characters (CPT-10)',
  })
