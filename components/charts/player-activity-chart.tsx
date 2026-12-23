'use client'

import { memo, useCallback, useEffect, useRef } from 'react'
import { Button } from '@heroui/react'
import { CustomChart, LineChart, type CustomSeriesOption } from 'echarts/charts'
import {
    DataZoomComponent,
    GridComponent,
    MarkAreaComponent,
    TooltipComponent,
} from 'echarts/components'
import { graphic, use as registerCharts, type EChartsType } from 'echarts/core'
import type { EChartsOption } from 'echarts'
import type { PlayerActivity, PlayerInterval } from '@/app/actions/metrics'
import { useI18n } from '@/app/state/hooks'
import { chartPalette, EChart, useChartPalette } from '@/components/charts/echart'

registerCharts([
    CustomChart,
    LineChart,
    DataZoomComponent,
    GridComponent,
    MarkAreaComponent,
    TooltipComponent,
])

const MINUTE = 60_000
const INITIAL_WINDOW = 15 * MINUTE

const summarizeActivity = (intervals: PlayerInterval[], start: number, end: number) => {
    const changes = new Map<number, number>()
    for (const { start, end } of intervals) {
        changes.set(start, (changes.get(start) ?? 0) + 1)
        changes.set(end, (changes.get(end) ?? 0) - 1)
    }
    const windows: PlayerInterval[] = []
    // The navigator uses the actual timestamps of count changes, including idle gaps.
    const overview: [number, number | null][] = [[start, null]]
    let online = 0
    let overlapStart: number | null = null
    for (const [time, change] of [...changes].sort(([a], [b]) => a - b)) {
        if (change === 0) continue
        overview.push([time, online || null])
        online += change
        overview.push([time, online || null])
        if (online >= 2 && overlapStart === null) overlapStart = time
        if (online < 2 && overlapStart !== null) {
            windows.push({ start: overlapStart, end: time })
            overlapStart = null
        }
    }
    overview.push([end, null])
    return { windows, overview }
}

const playerPalette = {
    light: ['#267359', '#7151a6', '#9a541d', '#245e9a', '#a13a63', '#366971'],
    dark: ['#67c9a3', '#bea4ff', '#f2ac71', '#82b7ff', '#f38eb6', '#76cbd7'],
}

const getWindow = (instance: EChartsType) => {
    const [zoom] = instance.getOption().dataZoom as { start: number; end: number }[]
    return zoom
}

const moveWindow = (instance: EChartsType, start: number, span: number) => {
    const left = Math.min(100 - span, Math.max(0, start))
    instance.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, start: left, end: left + span })
}

const PlayerActivityChart = memo(
    ({ activity }: { activity: Exclude<PlayerActivity, { error: string }> }) => {
        const { t, locale } = useI18n()
        const colors = useChartPalette()
        const chart = useRef<EChartsType | null>(null)
        const fullRange = activity.end - activity.start
        const zoomAt = useCallback(
            (factor: number, pivot?: number) => {
                const instance = chart.current
                if (!instance) return
                const { start, end } = getWindow(instance)
                const span = end - start
                const anchor = Math.min(end, Math.max(start, pivot ?? (start + end) / 2))
                const target = Math.min(100, Math.max((MINUTE / fullRange) * 100, span * factor))
                moveWindow(instance, anchor - ((anchor - start) * target) / span, target)
            },
            [fullRange],
        )

        useEffect(() => {
            const instance = chart.current
            if (!instance) return
            const element = instance.getDom()
            const onWheel = (event: WheelEvent) => {
                const bounds = element.getBoundingClientRect()
                const x = event.clientX - bounds.left
                const y = event.clientY - bounds.top
                if (!instance.containPixel({ gridIndex: 0 }, [x, y])) return
                event.preventDefault()
                if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
                    const { start, end } = getWindow(instance)
                    const span = end - start
                    moveWindow(instance, start + (event.deltaX / bounds.width) * span, span)
                    return
                }
                const time = instance.convertFromPixel({ xAxisIndex: 0 }, x)
                const pivot =
                    typeof time === 'number'
                        ? ((time - activity.start) / fullRange) * 100
                        : undefined
                const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
                zoomAt(Math.exp(Math.max(-1, Math.min(1, delta * 0.003))), pivot)
            }
            // Capture before the chart renderer consumes wheel events on its SVG.
            element.addEventListener('wheel', onWheel, { capture: true, passive: false })
            return () => element.removeEventListener('wheel', onWheel, true)
        }, [activity.start, fullRange, zoomAt])

        const palette = colors === chartPalette.dark ? playerPalette.dark : playerPalette.light
        const players = [...activity.players].sort((a, b) => a.name.localeCompare(b.name, locale))
        const intervals = players.flatMap((player) => player.intervals)
        const { windows: overlap, overview } = summarizeActivity(
            intervals,
            activity.start,
            activity.end,
        )
        const playerColors = new Map(
            players.map((player, index) => [player.name, palette[index % palette.length]]),
        )
        const latestSession = intervals.reduce(
            (end, interval) => Math.max(end, interval.end),
            activity.start,
        )
        const focusEnd = overlap.at(-1)?.end ?? latestSession
        const windowEnd = Math.min(
            activity.end,
            Math.max(activity.start + INITIAL_WINDOW, focusEnd),
        )
        const windowStart = windowEnd - INITIAL_WINDOW
        const dateTime = new Intl.DateTimeFormat(locale, {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
        })
        const day = new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric' })
        const clock = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' })
        const renderItem: NonNullable<CustomSeriesOption['renderItem']> = (params, api) => {
            const player = api.value(0)
            const [start, mid] = api.coord([api.value(1), player])
            const [end] = api.coord([api.value(2), player])
            const frame = params.coordSys as typeof params.coordSys & {
                x: number
                y: number
                width: number
                height: number
            }
            const shape = graphic.clipRectByRect(
                { x: start, y: mid - 8, width: Math.max(end - start, 2), height: 16 },
                frame,
            )
            if (!shape) return null
            return {
                type: 'rect',
                shape: { ...shape, r: 3 },
                style: { fill: playerColors.get(players[Number(player)].name) },
                emphasis: { style: { opacity: 0.75 } },
            }
        }
        const zoom = {
            xAxisIndex: 0,
            filterMode: 'weakFilter',
            startValue: windowStart,
            endValue: windowEnd,
            minValueSpan: MINUTE,
        } as const
        const option: EChartsOption = {
            animation: false,
            textStyle: { fontFamily: 'system-ui, sans-serif', color: colors.text },
            grid: { top: 10, bottom: 58, left: 0, right: 16, outerBoundsMode: 'same' },
            tooltip: {
                trigger: 'item',
                triggerOn: 'click',
                renderMode: 'richText',
                confine: true,
                borderColor: colors.line,
                backgroundColor: colors.surface,
                textStyle: { color: colors.text },
                formatter: (params) => {
                    if (Array.isArray(params) || !Array.isArray(params.value)) return ''
                    const [player, start, end] = params.value.map(Number)
                    return `${players[player].name}\n${dateTime.formatRange(start, end)}`
                },
            },
            xAxis: {
                type: 'time',
                min: activity.start,
                max: activity.end,
                splitNumber: 5,
                axisLabel: {
                    color: colors.text,
                    hideOverlap: true,
                    showMaxLabel: false,
                    formatter: (time: number, index: number) => {
                        const date = new Date(time)
                        if (date.getHours() === 0 && date.getMinutes() === 0)
                            return day.format(date)
                        return index === 0
                            ? `${day.format(date)} ${clock.format(date)}`
                            : clock.format(date)
                    },
                },
                splitLine: { show: true, lineStyle: { color: colors.line } },
            },
            yAxis: [
                {
                    type: 'category',
                    inverse: true,
                    data: players.map((player) => player.name),
                    axisLabel: {
                        color: (name) => playerColors.get(String(name)) ?? colors.text,
                        width: 104,
                        overflow: 'truncate',
                    },
                    axisTick: { show: false },
                    axisLine: { show: false },
                    splitLine: { show: true, lineStyle: { color: colors.line } },
                },
                { type: 'value', show: false },
            ],
            dataZoom: [
                {
                    ...zoom,
                    type: 'inside',
                    zoomOnMouseWheel: false,
                    moveOnMouseMove: true,
                    moveOnMouseWheel: false,
                },
                {
                    ...zoom,
                    type: 'slider',
                    height: 28,
                    bottom: 6,
                    borderColor: 'transparent',
                    borderRadius: 5,
                    backgroundColor: colors.surface,
                    fillerColor: colors.overlap,
                    handleSize: 12,
                    handleStyle: { color: colors.activity, borderColor: colors.surface },
                    moveHandleStyle: { color: colors.activity },
                    dataBackground: {
                        areaStyle: { color: colors.activity, opacity: 0.42 },
                        lineStyle: { color: colors.activity, opacity: 0.7 },
                    },
                    selectedDataBackground: {
                        areaStyle: { color: colors.activity, opacity: 0.75 },
                        lineStyle: { color: colors.activity },
                    },
                    brushSelect: false,
                    labelFormatter: (value: number) => dateTime.format(value),
                },
            ],
            series: [
                {
                    type: 'line',
                    yAxisIndex: 1,
                    silent: true,
                    showSymbol: false,
                    tooltip: { show: false },
                    lineStyle: { opacity: 0 },
                    data: overview,
                },
                {
                    type: 'custom',
                    coordinateSystem: 'cartesian2d',
                    renderItem,
                    clip: true,
                    encode: { x: [1, 2], y: 0, tooltip: [1, 2] },
                    data: players.flatMap((player, index) =>
                        player.intervals.map(({ start, end }) => [index, start, end]),
                    ),
                    markArea: {
                        silent: true,
                        itemStyle: { color: colors.overlap },
                        data: overlap.map(({ start, end }) => [{ xAxis: start }, { xAxis: end }]),
                    },
                },
            ],
        }
        return (
            <div className='min-w-0 touch-pan-y'>
                <div className='mb-1 flex justify-end gap-1 sm:hidden'>
                    <Button
                        variant='secondary'
                        size='sm'
                        isIconOnly
                        aria-label={t.activity.zoomOut}
                        onPress={() => zoomAt(2)}
                    >
                        −
                    </Button>
                    <Button
                        variant='secondary'
                        size='sm'
                        isIconOnly
                        aria-label={t.activity.zoomIn}
                        onPress={() => zoomAt(0.5)}
                    >
                        +
                    </Button>
                </div>
                <EChart
                    label={t.activity.title}
                    description={t.activity.sampling}
                    height={players.length * 32 + 77}
                    option={option}
                    instanceRef={chart}
                />
            </div>
        )
    },
)
PlayerActivityChart.displayName = 'PlayerActivityChart'

export default PlayerActivityChart
