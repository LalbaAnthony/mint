import { fileURLToPath } from 'node:url'
import { defineNuxtConfig } from 'nuxt/config'
import { darkSchemeMedia, themeColors } from './app/utils/theme'
import { appleSplashScreenLinks } from './pwa/splash-screens'

const isVitest = process.env.VITEST !== undefined

const developmentApiOrigin =
  process.env.MINT_DEV_API_ORIGIN ?? 'http://127.0.0.1:3000'

function workspaceDirectory(relativePath: string): string {
  const url = new URL(relativePath, import.meta.url)
  return url.protocol === 'file:' ? fileURLToPath(url) : url.pathname
}

const sharedAlias = { '@mint/shared': workspaceDirectory('../shared') }

export default defineNuxtConfig({
  compatibilityDate: '2026-11-12',
  ssr: false,
  experimental: {
    entryImportMap: false,
  },
  alias: sharedAlias,
  devServer: {
    port: 8080,
  },
  nitro: {
    devProxy: {
      '/api': { target: `${developmentApiOrigin}/api`, changeOrigin: false },
    },
  },
  modules: ['@nuxt/ui', '@nuxtjs/i18n', '@pinia/nuxt', '@vite-pwa/nuxt'],
  css: ['~/assets/css/main.css'],
  ui: {
    colorMode: true,
  },
  icon: {
    provider: 'none',
    clientBundle: {
      scan: true,
      icons: [
        'lucide:layout-dashboard',
        'lucide:wallet',
        'lucide:calendar-days',
        'lucide:receipt',
        'lucide:ellipsis',
        'lucide:calendar-clock',
        'lucide:repeat',
        'lucide:chart-pie',
        'lucide:target',
        'lucide:file-up',
        'lucide:wand-sparkles',
        'lucide:bell',
        'lucide:circle-user',
        'lucide:shield',
        'lucide:plus',
        'lucide:arrow-up-right',
        'lucide:arrow-down-left',
        'lucide:arrow-left-right',
        'lucide:hand',
        'lucide:triangle-alert',
        'lucide:circle-alert',
        'lucide:circle-dashed',
        'lucide:link',
        'lucide:tag',
        'lucide:pencil',
        'lucide:scale',
        'lucide:wifi-off',
        'lucide:refresh-cw',
        'lucide:key-round',
        'lucide:download',
        'lucide:table',
        'lucide:log-out',
        'lucide:house',
        'lucide:sparkles',
        'lucide:piggy-bank',
        'lucide:credit-card',
        'lucide:shield-check',
        'lucide:trending-up',
        'lucide:user-plus',
        'lucide:send',
        'lucide:ban',
        'lucide:user-x',
        'lucide:user-check',
        'lucide:lock-keyhole',
        'lucide:arrow-down',
        'lucide:arrow-left',
        'lucide:arrow-right',
        'lucide:arrow-up',
        'lucide:check',
        'lucide:chevrons-left',
        'lucide:chevrons-right',
        'lucide:chevron-down',
        'lucide:chevron-left',
        'lucide:chevron-right',
        'lucide:chevron-up',
        'lucide:x',
        'lucide:copy',
        'lucide:copy-check',
        'lucide:moon',
        'lucide:grip-vertical',
        'lucide:circle-x',
        'lucide:eye',
        'lucide:eye-off',
        'lucide:file',
        'lucide:folder',
        'lucide:folder-open',
        'lucide:hash',
        'lucide:info',
        'lucide:sun',
        'lucide:loader-circle',
        'lucide:menu',
        'lucide:minus',
        'lucide:panel-left-close',
        'lucide:panel-left-open',
        'lucide:rotate-ccw',
        'lucide:search',
        'lucide:keyboard',
        'lucide:square',
        'lucide:star',
        'lucide:circle-check',
        'lucide:monitor',
        'lucide:lightbulb',
        'lucide:upload',
        'lucide:archive',
        'lucide:archive-restore',
        'lucide:trash-2',
        'lucide:arrow-up-down',
        'lucide:ellipsis-vertical',
        'lucide:tags',
        'lucide:lock',
        'lucide:filter',
        'lucide:skip-forward',
        'lucide:pause',
        'lucide:play',
        'lucide:calendar-cog',
        'lucide:globe',
      ],
    },
  },
  fonts: {
    defaults: {
      weights: [400, 500, 600, 700, 800],
      styles: ['normal'],
      subsets: ['latin'],
    },
  },
  i18n: {
    strategy: 'no_prefix',
    defaultLocale: 'fr',
    detectBrowserLanguage: false,
    locales: [
      { code: 'fr', language: 'fr-FR', file: 'fr.json' },
      { code: 'en', language: 'en-US', file: 'en.json' },
    ],
  },
  app: {
    head: {
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      meta: [
        {
          key: 'theme-color-dark',
          name: 'theme-color',
          media: darkSchemeMedia,
          content: themeColors.dark,
        },
        { key: 'theme-color', name: 'theme-color', content: themeColors.light },
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', href: '/logo.svg', sizes: 'any', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon-180x180.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        ...appleSplashScreenLinks('light'),
        ...appleSplashScreenLinks('dark'),
      ],
    },
  },
  pwa: {
    disable: isVitest,
    client: { registerPlugin: !isVitest, periodicSyncForUpdates: 3600 },
    registerType: 'prompt',
    manifest: {
      name: 'Mint',
      short_name: 'Mint',
      lang: 'fr',
      display: 'standalone',
      theme_color: undefined,
      background_color: '#FBFBF9',
      icons: [
        { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
        { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        {
          src: 'maskable-icon-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    strategies: 'buildSW',
    buildSW: {
      swSrc: workspaceDirectory('./service-worker/sw.ts'),
      plugins: () => [
        {
          name: 'mint-service-worker-shared-alias',
          options: (inputOptions) => ({
            ...inputOptions,
            resolve: { ...inputOptions.resolve, alias: sharedAlias },
          }),
        },
      ],
      globPatterns: ['**/*.{js,css,html,svg,ico,woff2}'],
      globIgnores: ['**/apple-splash-*'],
    },
  },
  typescript: {
    strict: true,
    tsConfig: {
      compilerOptions: {
        noUncheckedIndexedAccess: true,
        noImplicitOverride: true,
        verbatimModuleSyntax: true,
      },
      include: ['../types/**/*'],
    },
  },
})
