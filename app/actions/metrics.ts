'use server'

import { STORAGE_METRIC } from '@/app/lib/inventory'
import { parsePrometheusText, type MetricFamily } from '@/app/lib/prom-parser'

interface MetricsSnapshot {
    fetchedAt: number
    families: MetricFamily[]
}

interface MetricsError {
    error: string
}

export type MetricsResult = MetricsSnapshot | MetricsError

const SNAPSHOT_TTL_MS = 10_000
const METRICS_TIMEOUT_MS = 2_000
const HISTORY_TIMEOUT_MS = 8_000
const snapshots = new Map<string, MetricsSnapshot>()
const pendingSnapshots = new Map<string, Promise<MetricsResult>>()

const readMetrics = async (url: string, source: string): Promise<MetricsResult> => {
    try {
        const res = await fetch(url, {
            cache: 'no-store',
            signal: AbortSignal.timeout(METRICS_TIMEOUT_MS),
        })
        if (!res.ok) return { error: `${source} responded ${res.status}` }
        const families = parsePrometheusText(await res.text())
        const snapshot = { fetchedAt: Date.now(), families }
        snapshots.set(url, snapshot)
        return snapshot
    } catch {
        return { error: `${source} unavailable` }
    }
}

const fetchMetrics = async (url: string | undefined, source: string): Promise<MetricsResult> => {
    if (!url) return { error: `${source} is not configured` }
    const cached = snapshots.get(url)
    if (cached && Date.now() - cached.fetchedAt < SNAPSHOT_TTL_MS) return cached

    const pending = pendingSnapshots.get(url)
    if (pending) return pending

    const request = readMetrics(url, source).finally(() => pendingSnapshots.delete(url))
    pendingSnapshots.set(url, request)
    return request
}

export const fetchExporterMetrics = async (): Promise<MetricsResult> =>
    fetchMetrics(process.env.MC_EXPORTER_URL, 'Exporter')

export const fetchModMetrics = async (): Promise<MetricsResult> =>
    fetchMetrics(process.env.MOD_METRICS_URL, 'Mod metrics')

export type InventoryRange = '1h' | '24h' | '7d'

type Point = [time: number, amount: number | null]

export type InventoryHistory =
    | {
          points: Point[]
          change24h: number | null
      }
    | MetricsError

export interface PlayerInterval {
    start: number
    end: number
}

export type PlayerActivity =
    | {
          start: number
          end: number
          players: { name: string; intervals: PlayerInterval[] }[]
      }
    | MetricsError

interface RangePreset {
    seconds: number
    step: number
}

const DAY = 86_400
const WEEK = 7 * DAY
const INVENTORY_RANGES: Record<InventoryRange, RangePreset> = {
    '1h': { seconds: 3600, step: 30 },
    '24h': { seconds: DAY, step: 300 },
    '7d': { seconds: WEEK, step: 1800 },
}

interface PromRangeResponse {
    status: string
    data?: {
        resultType: string
        result: PromSeries[]
    }
}

interface PromSeries {
    metric: Record<string, string>
    values: Array<[number, string]>
}

const queryRange = async (
    query: string,
    preset: RangePreset,
    end: number,
): Promise<{ start: number; series: PromSeries[] } | MetricsError> => {
    const promUrl = process.env.PROM_URL
    if (!promUrl) return { error: 'Prometheus is not configured' }

    const start = end - preset.seconds
    try {
        const target = new URL('/api/v1/query_range', promUrl)
        target.search = new URLSearchParams({
            query,
            start: String(start),
            end: String(end),
            step: String(preset.step),
        }).toString()
        const res = await fetch(target, {
            cache: 'no-store',
            signal: AbortSignal.timeout(HISTORY_TIMEOUT_MS),
        })
        if (!res.ok) return { error: `Prometheus responded ${res.status}` }
        const json = (await res.json()) as PromRangeResponse
        if (json.status !== 'success' || json.data?.resultType !== 'matrix') {
            return { error: 'Prometheus query failed' }
        }
        return { start, series: json.data.result }
    } catch {
        return { error: 'Prometheus unavailable' }
    }
}

const itemIdPattern = /^[a-z0-9_.-]+:[a-z0-9_./-]+$/
const networkPattern = /^[a-zA-Z0-9_-]{1,128}$/

export const fetchInventoryHistory = async (
    itemId: string,
    network: string,
    range: InventoryRange,
): Promise<InventoryHistory> => {
    if (typeof itemId !== 'string' || itemId.length > 256 || !itemIdPattern.test(itemId)) {
        return { error: 'Invalid item' }
    }
    if (typeof network !== 'string' || (network !== '' && !networkPattern.test(network))) {
        return { error: 'Invalid network' }
    }
    if (typeof range !== 'string' || !Object.hasOwn(INVENTORY_RANGES, range)) {
        return { error: 'Invalid date range' }
    }

    const preset = INVENTORY_RANGES[range]
    const end = Math.floor(Date.now() / 1000)
    const networkMatcher = network ? `,network=${JSON.stringify(network)}` : ''
    // The Mod is scraped every 30s. A missing item sample should expire sooner
    // than the five-minute lookback used by a plain instant vector selector.
    const query = `sum(last_over_time(${STORAGE_METRIC}{item_id=${JSON.stringify(itemId)}${networkMatcher}}[45s]))`
    const history = queryRange(query, preset, end)
    const [result, baseline] = await Promise.all([
        history,
        range === '24h' ? history : queryRange(query, { seconds: DAY, step: DAY }, end),
    ])
    if ('error' in result) return result

    const samples = new Map(result.series[0]?.values.map(([t, v]) => [t, Number(v)]))
    const points: Point[] = []
    for (let t = result.start; t <= end; t += preset.step) {
        const value = samples.get(t)
        points.push([t * 1000, value !== undefined && Number.isFinite(value) ? value : null])
    }

    const endpoints = new Map(
        'series' in baseline ? baseline.series[0]?.values.map(([t, v]) => [t, Number(v)]) : [],
    )
    const first = endpoints.get(end - DAY)
    const last = endpoints.get(end)
    const change24h =
        first !== undefined && last !== undefined && Number.isFinite(first) && Number.isFinite(last)
            ? last - first
            : null
    return { points, change24h }
}

const PLAYER_BUCKET_SECONDS = 60

export const fetchPlayerActivity = async (): Promise<PlayerActivity> => {
    const end = Math.floor(Date.now() / 1000 / PLAYER_BUCKET_SECONDS) * PLAYER_BUCKET_SECONDS
    // Each timestamp represents a complete minute ending at that timestamp.
    const result = await queryRange(
        'max by (player) (max_over_time(minecraft_player_online{player!=""}[1m])) > 0',
        { seconds: WEEK - PLAYER_BUCKET_SECONDS, step: PLAYER_BUCKET_SECONDS },
        end,
    )
    if ('error' in result) return result

    const players = result.series
        .filter(({ metric, values }) => metric.player && values.length > 0)
        .map(({ metric, values }) => {
            const intervals: PlayerInterval[] = []
            for (const [time] of values) {
                const bucketStart = (time - PLAYER_BUCKET_SECONDS) * 1000
                const bucketEnd = time * 1000
                const previous = intervals.at(-1)
                if (previous && previous.end === bucketStart) {
                    previous.end = bucketEnd
                } else {
                    intervals.push({ start: bucketStart, end: bucketEnd })
                }
            }
            return { name: metric.player, intervals }
        })
    return {
        start: (end - WEEK) * 1000,
        end: end * 1000,
        players,
    }
}
