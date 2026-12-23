'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { init, use as registerCharts, type EChartsType } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import type { EChartsOption } from 'echarts'
import { SYSTEM_DARK_QUERY } from '@/app/state/keys'

registerCharts([SVGRenderer])

export const EChart = ({
    label,
    height,
    option,
}: {
    label: string
    height: number
    option: EChartsOption
}) => {
    const element = useRef<HTMLDivElement>(null)
    const chart = useRef<EChartsType | null>(null)

    useEffect(() => {
        const container = element.current
        if (!container) return
        const instance = init(container, undefined, { renderer: 'svg' })
        chart.current = instance
        const observer = new ResizeObserver(() => instance.resize())
        observer.observe(container)
        return () => {
            observer.disconnect()
            instance.dispose()
            chart.current = null
        }
    }, [])

    useEffect(() => {
        chart.current?.setOption(option, { notMerge: true })
    }, [option])

    return <div ref={element} role='img' aria-label={label} className='w-full' style={{ height }} />
}

const chartPalette = {
    light: {
        stock: '#925018',
        activity: '#267359',
        overlap: 'rgba(8,145,178,0.16)',
        text: '#55545b',
        line: '#dedce1',
        surface: '#ffffff',
    },
    dark: {
        stock: '#e9aa64',
        activity: '#67c9a3',
        overlap: 'rgba(125,211,252,0.16)',
        text: '#c1bec7',
        line: '#3b3942',
        surface: '#24232a',
    },
}

const subscribeToTheme = (notify: () => void) => {
    const preference = window.matchMedia(SYSTEM_DARK_QUERY)
    preference.addEventListener('change', notify)
    return () => preference.removeEventListener('change', notify)
}
const readSystemTheme = () => window.matchMedia(SYSTEM_DARK_QUERY).matches
export const useChartPalette = () =>
    chartPalette[
        useSyncExternalStore(subscribeToTheme, readSystemTheme, () => false) ? 'dark' : 'light'
    ]
