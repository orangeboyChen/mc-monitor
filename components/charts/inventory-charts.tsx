'use client'

import type { EChartsType } from 'echarts/core'
import { memo, useRef } from 'react'
import { BarChart, LineChart } from 'echarts/charts'
import { DataZoomComponent, GridComponent, TooltipComponent } from 'echarts/components'
import { use as registerCharts } from 'echarts/core'
import type { EChartsOption } from 'echarts'
import type { InventoryItem } from '@/app/lib/inventory'
import { useI18n } from '@/app/state/hooks'
import { EChart, useChartPalette } from '@/components/charts/echart'

registerCharts([BarChart, LineChart, DataZoomComponent, GridComponent, TooltipComponent])

type Point = [time: number, amount: number | null]

export const InventoryRankChart = ({ items, label }: { items: InventoryItem[]; label: string }) => {
    const { locale } = useI18n()
    const colors = useChartPalette()
    const exact = new Intl.NumberFormat(locale)
    const compact = new Intl.NumberFormat(locale, { notation: 'compact' })
    const option: EChartsOption = {
        animation: false,
        textStyle: { fontFamily: 'system-ui, sans-serif', color: colors.text },
        grid: { top: 0, bottom: 22, left: 0, right: 22, outerBoundsMode: 'same' },
        tooltip: {
            trigger: 'item',
            renderMode: 'richText',
            confine: true,
            borderColor: colors.line,
            backgroundColor: colors.surface,
            textStyle: { color: colors.text },
            valueFormatter: (value) => exact.format(Number(value)),
        },
        xAxis: {
            type: 'value',
            minInterval: 1,
            splitLine: { lineStyle: { color: colors.line } },
            axisLabel: { color: colors.text, formatter: (value: number) => compact.format(value) },
        },
        yAxis: {
            type: 'category',
            inverse: true,
            data: items.map((item) => item.name),
            axisLabel: { color: colors.text, width: 112, overflow: 'truncate' },
            axisLine: { show: false },
            axisTick: { show: false },
        },
        series: [
            {
                type: 'bar',
                name: label,
                data: items.map((item) => item.amount),
                barMaxWidth: 16,
                itemStyle: { color: colors.stock, borderRadius: [0, 3, 3, 0] },
            },
        ],
    }
    return <EChart label={label} height={items.length * 30 + 32} option={option} />
}

export const InventoryTrendChart = memo(
    ({
        lines,
        label,
        changes,
    }: {
        lines: { name: string; color: string; points: Point[] }[]
        label: string
        changes: boolean
    }) => {
        const chart = useRef<EChartsType | null>(null)
        const points = lines[0].points
        const { locale } = useI18n()
        const colors = useChartPalette()
        const number = new Intl.NumberFormat(locale, {
            signDisplay: changes ? 'exceptZero' : 'auto',
        })
        const date = new Intl.DateTimeFormat(locale, {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
        })
        const option: EChartsOption = {
            animation: false,
            textStyle: { fontFamily: 'system-ui, sans-serif', color: colors.text },
            grid: { top: 12, left: 0, right: 24, bottom: 54, outerBoundsMode: 'same' },
            tooltip: {
                trigger: 'axis',
                renderMode: 'html',
                enterable: true,
                formatter: (params) => {
                    const entries = (Array.isArray(params) ? params : [params])
                        .map((param) => ({
                            index: param.seriesIndex!,
                            point: param.value as Point,
                        }))
                        .sort((a, b) => (b.point[1] ?? -Infinity) - (a.point[1] ?? -Infinity))
                    const list = document.createElement('div')
                    list.style.cssText = 'display:flex;flex-direction:column;gap:4px'
                    const heading = document.createElement('div')
                    heading.textContent = new Date(entries[0].point[0]).toLocaleString(locale)
                    heading.style.order = '-2'
                    list.append(heading)
                    for (const { index, point } of entries) {
                        const line = lines[index]
                        const value = point[1]
                        const row = document.createElement('div')
                        row.style.cssText = 'display:flex;align-items:center;gap:8px'
                        if (value != null) row.dataset.amount = String(value)
                        const dot = document.createElement('span')
                        dot.style.cssText = 'width:10px;height:10px;border-radius:50%'
                        dot.style.backgroundColor = line.color
                        const amount = document.createElement('span')
                        amount.style.cssText =
                            'margin-left:auto;padding-left:12px;font-variant-numeric:tabular-nums'
                        amount.textContent = value == null ? '—' : number.format(value)
                        row.append(dot, line.name, amount)
                        list.append(row)
                    }
                    return list
                },
                // ECharts reuses tooltip content while moving vertically at one timestamp.
                position: ([x, y], _params, dom, _rect, size) => {
                    const cursor = chart.current?.convertFromPixel({ yAxisIndex: 0 }, y)
                    if (dom instanceof HTMLElement && typeof cursor === 'number') {
                        const rows = dom.querySelectorAll<HTMLElement>('[data-amount]')
                        let closest: HTMLElement | undefined
                        let distance = Infinity
                        for (const row of rows) {
                            const gap = Math.abs(Number(row.dataset.amount) - cursor)
                            if (gap < distance) {
                                closest = row
                                distance = gap
                            }
                        }
                        if (closest && closest.style.order !== '-1') {
                            for (const row of rows) {
                                row.style.order = row === closest ? '-1' : ''
                                row.style.fontWeight = row === closest ? '700' : ''
                            }
                            dom.scrollTop = 0
                        }
                    }
                    const [width, height] = size.contentSize
                    return [
                        x + width + 16 < size.viewSize[0] ? x + 16 : x - width - 16,
                        y - height / 2,
                    ]
                },
                extraCssText: 'max-height: min(320px,45vh); overflow-y:auto; max-width: 85vw;',

                confine: true,
                borderColor: colors.line,
                backgroundColor: colors.surface,
                textStyle: { color: colors.text },
            },
            xAxis: {
                type: 'time',
                min: points[0]?.[0],
                max: points.at(-1)?.[0],
                axisLabel: {
                    color: colors.text,
                    hideOverlap: true,
                    formatter: (time: number) => date.format(time),
                },
                axisLine: { lineStyle: { color: colors.line } },
            },
            yAxis: {
                type: 'value',
                scale: !changes,
                minInterval: 1,
                axisLabel: {
                    color: colors.text,
                    formatter: (value: number) => number.format(value),
                },
                splitLine: { lineStyle: { color: colors.line } },
            },
            dataZoom: [
                { type: 'inside', minSpan: 2, zoomOnMouseWheel: 'ctrl', moveOnMouseWheel: false },
                {
                    type: 'slider',
                    minSpan: 2,
                    height: 18,
                    bottom: 4,
                    showDetail: false,
                    brushSelect: false,
                },
            ],
            series: lines.map(({ name, color, points }) => ({
                name,
                type: 'line',
                step: 'end',
                connectNulls: false,
                showSymbol: true,
                symbol: 'circle',
                symbolSize: (_point, { dataIndex }) =>
                    points[dataIndex - 1]?.[1] == null && points[dataIndex + 1]?.[1] == null
                        ? 5
                        : 0,
                lineStyle: { color, width: 2 },
                itemStyle: { color },
                data: points,
            })),
        }
        return (
            <EChart preserveZoom instanceRef={chart} label={label} height={340} option={option} />
        )
    },
)
InventoryTrendChart.displayName = 'InventoryTrendChart'
