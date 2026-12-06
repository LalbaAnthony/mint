<script setup lang="ts">
import { chartInitOptions } from '~/charts/locale'
import type { TableColumn } from '@nuxt/ui'
import { LineChart } from 'echarts/charts'
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  TooltipComponent,
  VisualMapPiecewiseComponent,
} from 'echarts/components'
import { use } from 'echarts/core'
import type { ElementEvent } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import VChart from 'vue-echarts'
import {
  balanceCurveOption,
  curveDateAt,
  isPlotDrag,
  resolveCurveTap,
} from '~/charts/balance-curve'
import type { BalanceCurvePoint } from '@mint/shared/types/forecast'
import type {
  BalanceCurveChartProps,
  CurveTap,
  PlotPixel,
} from '~~/types/forecast'

use([
  SVGRenderer,
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  VisualMapPiecewiseComponent,
  AriaComponent,
])

const props = defineProps<BalanceCurveChartProps>()

const { t, locale } = useI18n()
const { formatDate } = useFormatters()
const { theme, animate } = useChartTheme()
const { chartMoney, chartDescription } = useAmountMask()
const chartHeight = useChartHeight(chartHeights.balanceCurve)
const showData = ref(false)

const roundedMoney = (cents: number) =>
  new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(cents / 100)

const axisDate = (date: string) =>
  new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`))

const option = computed(() =>
  balanceCurveOption({
    curve: props.curve,
    theme: theme.value,
    animate: animate.value,
    labels: {
      real: t('forecast.real'),
      forecast: t('forecast.planned'),
      today: t('forecast.today'),
      threshold: t('forecast.threshold'),
      minimum: t('forecast.minimum'),
    },
    formatters: {
      money: chartMoney(roundedMoney),
      axisDate,
      longDate: formatDate,
    },
    ariaDescription: chartDescription.value,
  }),
)

const rows = computed(() =>
  props.curve.points.filter((point) => point.balanceCents !== null),
)

const columns = computed<TableColumn<BalanceCurvePoint>[]>(() => [
  { accessorKey: 'date', header: t('forecast.date') },
  { accessorKey: 'balanceCents', header: t('forecast.balance') },
  { accessorKey: 'forecast', header: t('forecast.nature') },
])

const initOptions = computed(() => chartInitOptions(locale.value))

const chart = useTemplateRef<InstanceType<typeof VChart>>('chart')
const armedTap = ref<CurveTap | null>(null)
let pressedAt: PlotPixel | null = null

watch(
  () => props.curve,
  () => {
    armedTap.value = null
  },
)

function dayLink(date: string) {
  return calendarDayLink(props.curve.accountId, date)
}

function tapAt(event: ElementEvent): CurveTap | null {
  const instance = chart.value
  const pixel = [event.offsetX, event.offsetY]
  if (!instance || !instance.containPixel({ gridIndex: 0 }, pixel)) {
    return null
  }
  const [ordinal] = instance.convertFromPixel({ gridIndex: 0 }, pixel)
  const date =
    ordinal === undefined ? null : curveDateAt(props.curve.points, ordinal)
  return date === null ? null : { date, x: event.offsetX }
}

function isTouch(event: Event): boolean {
  if (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent) {
    return true
  }
  return (
    typeof PointerEvent !== 'undefined' &&
    event instanceof PointerEvent &&
    event.pointerType === 'touch'
  )
}

function onPlotHover(event: ElementEvent): void {
  chart.value
    ?.getZr()
    .setCursorStyle(tapAt(event) === null ? 'default' : 'pointer')
}

function onPlotPress(event: ElementEvent): void {
  pressedAt = { x: event.offsetX, y: event.offsetY }
}

async function onPlotClick(event: ElementEvent): Promise<void> {
  const release = { x: event.offsetX, y: event.offsetY }
  const dragged = isPlotDrag(pressedAt, release)
  pressedAt = null
  if (dragged) {
    return
  }
  const tap = tapAt(event)
  if (!isTouch(event.event)) {
    armedTap.value = null
    if (tap !== null) {
      await navigateTo(dayLink(tap.date))
    }
    return
  }
  const outcome = resolveCurveTap(armedTap.value, tap)
  armedTap.value = outcome.armed
  if (outcome.open !== null) {
    await navigateTo(dayLink(outcome.open))
  }
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <VChart
      ref="chart"
      :option="option"
      :init-options="initOptions"
      autoresize
      :style="{ height: chartHeight }"
      class="w-full"
      data-testid="balance-curve-chart"
      @zr:mousemove="onPlotHover"
      @zr:mousedown="onPlotPress"
      @zr:click="onPlotClick"
    />
    <div class="flex justify-end">
      <UButton
        :icon="icons.showData"
        :label="showData ? t('forecast.hideData') : t('forecast.showData')"
        color="neutral"
        variant="ghost"
        :aria-expanded="showData"
        data-testid="balance-curve-show-data"
        @click="showData = !showData"
      />
    </div>
    <div
      v-if="showData"
      class="max-h-96 overflow-y-auto"
      data-testid="balance-curve-table"
    >
      <UTable :data="rows" :columns="columns">
        <template #date-cell="{ row }">
          <NuxtLink
            :to="dayLink(row.original.date)"
            class="text-primary underline tabular-nums"
            data-testid="balance-curve-day-link"
          >
            {{ formatDate(row.original.date) }}
          </NuxtLink>
        </template>
        <template #balanceCents-cell="{ row }">
          <MoneyAmount
            v-if="row.original.balanceCents !== null"
            :cents="row.original.balanceCents"
            :threshold="curve.thresholdCents"
            concealable
          />
        </template>
        <template #forecast-cell="{ row }">
          {{
            row.original.forecast ? t('forecast.planned') : t('forecast.real')
          }}
        </template>
      </UTable>
    </div>
  </div>
</template>
