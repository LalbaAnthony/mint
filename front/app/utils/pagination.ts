const pageNumberPattern = /^\d+$/

export function lastPageOf(total: number, itemsPerPage: number): number {
  return Math.max(1, Math.ceil(total / itemsPerPage))
}

export function parsePageNumber(
  input: string,
  lastPage: number,
): number | null {
  const text = input.trim()
  if (!pageNumberPattern.test(text)) {
    return null
  }
  const page = Number(text)
  return page >= 1 && page <= lastPage ? page : null
}
