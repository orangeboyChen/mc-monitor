'use client'

import { memo } from 'react'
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

export const InventoryTrendChart = memo(({ points, label }: { points: Point[]; label: string }) => {
    const { locale } = useI18n()
    const colors = useChartPalette()
    const number = new Intl.NumberFormat(locale)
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
            renderMode: 'richText',
            confine: true,
            borderColor: colors.line,
            backgroundColor: colors.surface,
            textStyle: { color: colors.text },
            valueFormatter: (value) => (value == null ? '—' : number.format(Number(value))),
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
            scale: true,
            minInterval: 1,
            axisLabel: { color: colors.text, formatter: (value: number) => number.format(value) },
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
        series: [
            {
                name: label,
                type: 'line',
                step: 'end',
                connectNulls: false,
                showSymbol: true,
                symbol: 'circle',
                symbolSize: (_point, { dataIndex }) =>
                    points[dataIndex - 1]?.[1] == null && points[dataIndex + 1]?.[1] == null
                        ? 5
                        : 0,
                lineStyle: { color: colors.stock, width: 2 },
                itemStyle: { color: colors.stock },
                data: points,
            },
        ],
    }
    return <EChart label={label} height={258} option={option} />
})
InventoryTrendChart.displayName = 'InventoryTrendChart'
