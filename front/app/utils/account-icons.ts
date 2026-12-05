import {
  accountIconSize,
  isValidAccountIcon,
} from '@mint/shared/schemas/account-icons'
import type { Account } from '@mint/shared/types/accounts'
import type {
  AccountIconEncoding,
  AccountIconFileError,
  AccountOption,
  AccountOptionVisual,
  IconDrawStep,
  SquareSource,
} from '~~/types/forms'

export const accountIconInputTypes = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
] as const

export const accountIconMaxFileBytes = 5 * 1024 * 1024

const extensionTypes: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
}

export function accountInitials(name: string, locale: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toLocaleUpperCase(locale)
}

export function accountVisual(
  account: Pick<Account, 'name' | 'usage' | 'icon'>,
): AccountOptionVisual {
  return {
    kind: 'account',
    name: account.name,
    usage: account.usage,
    icon: account.icon,
  }
}

export function accountOption(account: Account): AccountOption {
  return {
    label: account.name,
    value: account.id,
    visual: accountVisual(account),
  }
}

export function symbolOption<Value extends string>(
  label: string,
  value: Value,
  icon: string,
): AccountOption<Value> {
  return { label, value, visual: { kind: 'symbol', icon } }
}

function fileType(file: File): string {
  if (file.type !== '') {
    return file.type
  }
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  return extensionTypes[extension] ?? ''
}

export function accountIconFileError(file: File): AccountIconFileError | null {
  const type = fileType(file)
  if (!accountIconInputTypes.some((accepted) => accepted === type)) {
    return 'unsupported'
  }
  return file.size > accountIconMaxFileBytes ? 'too_large' : null
}

export function centeredSquare(width: number, height: number): SquareSource {
  const size = Math.min(width, height)
  return { x: (width - size) / 2, y: (height - size) / 2, size }
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('Unexpected file reader result'))
      }
    })
    reader.addEventListener('error', () => {
      reject(reader.error ?? new Error('File could not be read'))
    })
    reader.readAsDataURL(file)
  })
}

async function loadImage(source: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = source
  await image.decode()
  return image
}

function drawingContext(
  canvas: HTMLCanvasElement,
  size: number,
): CanvasRenderingContext2D {
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (context === null) {
    throw new Error('Canvas 2D context unavailable')
  }
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  return context
}

export function downscaleSteps(width: number, height: number): IconDrawStep[] {
  if (width <= 0 || height <= 0) {
    return [{ source: null, size: accountIconSize }]
  }
  const steps: IconDrawStep[] = []
  let source = centeredSquare(width, height)
  let size = source.size
  while (size / 2 >= accountIconSize) {
    size = Math.floor(size / 2)
    steps.push({ source, size })
    source = { x: 0, y: 0, size }
  }
  steps.push({ source, size: accountIconSize })
  return steps
}

function downscaledSquare(image: HTMLImageElement): HTMLCanvasElement {
  let source: CanvasImageSource = image
  let output: HTMLCanvasElement | null = null
  for (const step of downscaleSteps(image.naturalWidth, image.naturalHeight)) {
    const target = document.createElement('canvas')
    const context = drawingContext(target, step.size)
    if (step.source === null) {
      context.drawImage(source, 0, 0, step.size, step.size)
    } else {
      context.drawImage(
        source,
        step.source.x,
        step.source.y,
        step.source.size,
        step.source.size,
        0,
        0,
        step.size,
        step.size,
      )
    }
    source = target
    output = target
  }
  if (output === null) {
    throw new Error('No drawing step')
  }
  return output
}

export function iconDataUrl(canvas: HTMLCanvasElement): string {
  const webp = canvas.toDataURL('image/webp', 0.9)
  return webp.startsWith('data:image/webp;')
    ? webp
    : canvas.toDataURL('image/png')
}

export async function encodeAccountIcon(
  file: File,
): Promise<AccountIconEncoding> {
  const fileError = accountIconFileError(file)
  if (fileError !== null) {
    return { dataUrl: null, error: fileError }
  }
  let dataUrl: string
  try {
    const image = await loadImage(await readAsDataUrl(file))
    dataUrl = iconDataUrl(downscaledSquare(image))
  } catch {
    return { dataUrl: null, error: 'unreadable' }
  }
  return isValidAccountIcon(dataUrl)
    ? { dataUrl, error: null }
    : { dataUrl: null, error: 'unreadable' }
}
