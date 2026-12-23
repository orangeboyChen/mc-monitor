'use client'

import { memo } from 'react'
import { CustomChart, type CustomSeriesOption } from 'echarts/charts'
import {
    DataZoomComponent,
    GridComponent,
    MarkAreaComponent,
    TooltipComponent,
} from 'echarts/components'
import { graphic, use as registerCharts } from 'echarts/core'
import type { EChartsOption } from 'echarts'
import type { PlayerActivity, PlayerInterval } from '@/app/actions/metrics'
import { useI18n } from '@/app/state/hooks'
import { EChart, useChartPalette } from '@/components/charts/echart'

registerCharts([CustomChart, DataZoomComponent, GridComponent, MarkAreaComponent, TooltipComponent])

const MINUTE = 60_000
const INITIAL_WINDOW = 15 * MINUTE

const findOverlap = (intervals: PlayerInterval[]): PlayerInterval[] => {
    const changes = new Map<number, number>()
    for (const { start, end } of intervals) {
        changes.set(start, (changes.get(start) ?? 0) + 1)
        changes.set(end, (changes.get(end) ?? 0) - 1)
    }
    const windows: PlayerInterval[] = []
    let online = 0
    let overlapStart: number | null = null
    for (const [time, change] of [...changes].sort(([a], [b]) => a - b)) {
        online += change
        if (online >= 2 && overlapStart === null) overlapStart = time
        if (online < 2 && overlapStart !== null) {
            windows.push({ start: overlapStart, end: time })
            overlapStart = null
        }
    }
    return windows
}

const PlayerActivityChart = memo(
    ({ activity }: { activity: Exclude<PlayerActivity, { error: string }> }) => {
        const { t, locale } = useI18n()
        const colors = useChartPalette()
        const players = [...activity.players].sort((a, b) => a.name.localeCompare(b.name, locale))
        const intervals = players.flatMap((player) => player.intervals)
        const overlap = findOverlap(intervals)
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
                style: { fill: colors.activity },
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
                    formatter: (time: number) => dateTime.format(time),
                },
                splitLine: { show: true, lineStyle: { color: colors.line } },
            },
            yAxis: {
                type: 'category',
                inverse: true,
                data: players.map((player) => player.name),
                axisLabel: { color: colors.text, width: 108, overflow: 'truncate' },
                axisTick: { show: false },
                axisLine: { show: false },
                splitLine: { show: true, lineStyle: { color: colors.line } },
            },
            dataZoom: [
                {
                    ...zoom,
                    type: 'inside',
                    zoomOnMouseWheel: true,
                    moveOnMouseMove: true,
                    moveOnMouseWheel: false,
                },
                {
                    ...zoom,
                    type: 'slider',
                    height: 20,
                    bottom: 8,
                    showDataShadow: false,
                    brushSelect: false,
                    labelFormatter: (value: number) => dateTime.format(value),
                },
            ],
            series: [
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
        return <EChart label={t.activity.title} height={players.length * 32 + 72} option={option} />
    },
)
PlayerActivityChart.displayName = 'PlayerActivityChart'

export default PlayerActivityChart
