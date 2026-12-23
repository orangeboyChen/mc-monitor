'use client'

import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import dynamic from 'next/dynamic'
import { Button, Card, Input, Separator } from '@heroui/react'
import {
    fetchInventoryHistory,
    type InventoryHistory,
    type InventoryRange,
} from '@/app/actions/metrics'
import { readStockSamples, summarizeInventory, type InventoryItem } from '@/app/lib/inventory'
import type { UseMetricsResult } from '@/app/lib/use-metrics'
import { useI18n } from '@/app/state/hooks'

const InventoryRankChart = dynamic(
    () => import('@/components/charts/inventory-charts').then((mod) => mod.InventoryRankChart),
    { ssr: false },
)
const InventoryTrendChart = dynamic(
    () => import('@/components/charts/inventory-charts').then((mod) => mod.InventoryTrendChart),
    { ssr: false },
)

const LEGEND_PAGE_SIZE = 20
const TOP_N = 10
const RANGES = ['1h', '24h', '7d'] as const
type SortOrder = 'high' | 'low' | 'name'

const InventoryTrend = ({
    items,
    item,
    network,
    hasProm,
    onClose,
    refresh,
}: {
    items: InventoryItem[]
    item: InventoryItem | null
    network: string
    hasProm: boolean
    onClose: () => void
    refresh: number
}) => {
    const { t, locale } = useI18n()
    const [range, setRange] = useState<InventoryRange>('24h')
    const [changes, setChanges] = useState(false)
    const [enabled, setEnabled] = useState<Set<string>>()
    const section = useRef<HTMLElement>(null)
    const [response, setResponse] = useState<{ key: string; result: InventoryHistory }>()
    const ranked = useMemo(() => {
        const names = new Set<string>()
        const duplicates = new Set<string>()
        for (const entry of items) {
            if (names.has(entry.name)) duplicates.add(entry.name)
            names.add(entry.name)
        }
        return [...items]
            .sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id))
            .map((entry, index) => ({
                ...entry,
                label: duplicates.has(entry.name) ? entry.id : entry.name,
                color: `hsl(${Math.round(index * 137.508) % 360}, 68%, ${index % 2 ? 53 : 42}%)`,
                active: enabled?.has(entry.id) ?? index < 20,
            }))
    }, [items, enabled])
    const [page, setPage] = useState(1)
    const pages = Math.max(1, Math.ceil(ranked.length / LEGEND_PAGE_SIZE))
    const currentPage = Math.min(page, pages)
    const offset = (currentPage - 1) * LEGEND_PAGE_SIZE
    const currentAmount = item && items.find((entry) => entry.id === item.id)?.amount
    const visible = item
        ? [{ id: item.id, label: item.name, color: 'hsl(210, 72%, 50%)' }]
        : ranked.filter((entry) => entry.active)
    const idsKey = JSON.stringify(visible.map((entry) => entry.id).sort())
    const key = JSON.stringify([idsKey, network, range])
    const result = response?.key === key ? response.result : null
    const history = result && !('error' in result) ? result : null
    const number = new Intl.NumberFormat(locale)
    const signed = new Intl.NumberFormat(locale, { signDisplay: 'exceptZero' })
    const labels = [t.history.range1h, t.history.range24h, t.history.range7d]
    useEffect(() => {
        if (item) section.current?.focus()
    }, [item])
    useEffect(() => {
        if (!hasProm || idsKey === '[]') return
        let cancelled = false
        const load = async () => {
            const ids = JSON.parse(idsKey) as string[]
            const lines: Extract<InventoryHistory, { lines: unknown }>['lines'] = []

            let batchEnd: number | undefined
            for (let i = 0; i < ids.length; i += 40) {
                const batch = await fetchInventoryHistory(
                    ids.slice(i, i + 40),
                    network,
                    range,
                    batchEnd,
                )
                if (cancelled) return
                if ('error' in batch) {
                    setResponse({ key, result: batch })
                    return
                }
                batchEnd = batch.lines[0].points.at(-1)![0] / 1000
                lines.push(...batch.lines)
            }
            setResponse({ key, result: { lines } })
        }
        const run = () =>
            void load().catch(() => {
                if (!cancelled) setResponse({ key, result: { error: 'Request failed' } })
            })
        run()
        const timer = setInterval(run, 60000)
        return () => {
            cancelled = true
            clearInterval(timer)
        }
    }, [key, idsKey, network, range, hasProm, refresh])
    // Live quantity updates should not reset the chart zoom.
    const legendKey = JSON.stringify(visible.map(({ id, label, color }) => ({ id, label, color })))
    const lines = useMemo(() => {
        const samples = new Map(history?.lines.map((line) => [line.id, line.points]))
        const legend = JSON.parse(legendKey) as { id: string; label: string; color: string }[]
        return legend.flatMap((entry) => {
            const points = samples.get(entry.id)
            if (!points) return []
            return [
                {
                    name: entry.label,
                    color: entry.color,
                    points: points.slice(1).map(([time, value], i): [number, number | null] => {
                        const previous = points[i][1]
                        return [
                            time,
                            !changes
                                ? value
                                : value == null || previous == null
                                  ? null
                                  : value - previous,
                        ]
                    }),
                },
            ]
        })
    }, [history, legendKey, changes])
    // Point zero is the extra baseline for the first delta, outside the selected range.
    const stock = history?.lines[0]?.points
    const start = stock?.[1]?.[1]
    const end = stock?.at(-1)?.[1]
    const title = item ? t.storage.trendLabel(item.name) : t.storage.overview
    return (
        <section
            ref={section}
            tabIndex={-1}
            aria-labelledby='inventory-trend-title'
            className='min-w-0 rounded-medium border border-default-300 p-3 sm:p-5'
        >
            <div className='flex flex-wrap items-center justify-between gap-3'>
                <div>
                    <h3 id='inventory-trend-title' className='font-semibold break-all'>
                        {title}
                    </h3>
                    {item && <p className='text-xs text-default-500 break-all'>{item.id}</p>}
                </div>
                {item && (
                    <Button size='sm' variant='ghost' onPress={onClose}>
                        {t.storage.closeTrend}
                    </Button>
                )}
            </div>
            {item && (
                <dl className='mt-3 flex gap-6'>
                    <div>
                        <dt className='text-xs text-default-500'>{t.storage.amount}</dt>
                        <dd className='text-xl font-semibold tabular-nums'>
                            {currentAmount != null ? number.format(currentAmount) : '—'}
                        </dd>
                    </div>
                    {hasProm && (
                        <div>
                            <dt className='text-xs text-default-500'>
                                {labels[RANGES.indexOf(range)]} {t.storage.netChange}
                            </dt>
                            <dd className='text-xl font-semibold tabular-nums'>
                                {start == null || end == null ? '—' : signed.format(end - start)}
                            </dd>
                        </div>
                    )}
                </dl>
            )}
            {hasProm && (
                <div className='my-3 flex flex-wrap items-center justify-between gap-3'>
                    <label
                        title={t.storage.intervals[RANGES.indexOf(range)]}
                        className='flex cursor-pointer items-center gap-2 text-sm'
                    >
                        <input
                            type='checkbox'
                            role='switch'
                            className='peer sr-only'
                            checked={changes}
                            onChange={(event) => setChanges(event.target.checked)}
                        />
                        <span className='relative h-5 w-9 rounded-full bg-default-300 peer-checked:bg-blue-600 peer-focus-visible:ring-2'>
                            <span
                                className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform ${changes ? 'translate-x-4' : ''}`}
                            />
                        </span>
                        {t.storage.changes}
                    </label>
                    <div className='flex gap-1'>
                        {RANGES.map((option, i) => (
                            <Button
                                key={option}
                                size='sm'
                                variant={range === option ? 'primary' : 'ghost'}
                                aria-pressed={range === option}
                                onPress={() => setRange(option)}
                            >
                                {labels[i]}
                            </Button>
                        ))}
                    </div>
                </div>
            )}
            {!hasProm || !lines.some((line) => line.points.some(([, value]) => value != null)) ? (
                <p role='status' className='grid h-64 place-items-center text-sm text-default-500'>
                    {!hasProm
                        ? t.history.notConfigured
                        : !visible.length
                          ? t.history.noSeries
                          : !result
                            ? t.metrics.loading
                            : 'error' in result
                              ? t.history.loadFailed
                              : t.history.noSeries}
                </p>
            ) : (
                <InventoryTrendChart lines={lines} label={title} changes={changes} />
            )}
            {!item && hasProm && (
                <div className='mt-4'>
                    <div className='flex flex-wrap justify-center gap-x-4 gap-y-2'>
                        {ranked.slice(offset, offset + LEGEND_PAGE_SIZE).map((entry) => (
                            <button
                                type='button'
                                key={entry.id}
                                title={entry.id}
                                aria-pressed={entry.active}
                                className='flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors hover:bg-default-200 hover:underline focus-visible:ring-2 aria-[pressed=false]:text-gray-400'
                                onClick={(event) => {
                                    if (event.shiftKey) {
                                        setEnabled(
                                            entry.active && visible.length === 1
                                                ? undefined
                                                : new Set([entry.id]),
                                        )
                                        return
                                    }
                                    const next = new Set(visible.map((row) => row.id))
                                    if (entry.active) next.delete(entry.id)
                                    else next.add(entry.id)
                                    setEnabled(next)
                                }}
                            >
                                <span
                                    className='size-2.5 shrink-0 rounded-full'
                                    style={{ backgroundColor: entry.active ? entry.color : '#aaa' }}
                                />
                                <span className='break-all'>{entry.label}</span>
                            </button>
                        ))}
                    </div>
                    {pages > 1 && (
                        <div className='mt-3 flex items-center justify-center gap-1 text-[11px] tabular-nums'>
                            <Button
                                size='sm'
                                className='h-6 min-h-6 min-w-0 px-1.5 text-xs'
                                variant='ghost'
                                isDisabled={currentPage === 1}
                                onPress={() => setPage(currentPage - 1)}
                            >
                                {t.storage.prevPage}
                            </Button>
                            <select
                                aria-label={t.storage.legendPage}
                                className='h-6 cursor-pointer rounded-md border border-default-300 bg-content1 px-1'
                                value={currentPage}
                                onChange={(event) => setPage(Number(event.target.value))}
                            >
                                {Array.from({ length: pages }, (_, i) => (
                                    <option key={i} value={i + 1}>
                                        {i + 1} / {pages}
                                    </option>
                                ))}
                            </select>
                            <Button
                                size='sm'
                                className='h-6 min-h-6 min-w-0 px-1.5 text-xs'
                                variant='ghost'
                                isDisabled={currentPage === pages}
                                onPress={() => setPage(currentPage + 1)}
                            >
                                {t.storage.nextPage}
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </section>
    )
}

export const StoragePanel = ({
    metrics,
    hasProm,
}: {
    metrics: UseMetricsResult
    hasProm: boolean
}) => {
    const { t, locale } = useI18n()
    const { families, error, loading, fetchedAt, reload } = metrics
    const [refresh, setRefresh] = useState(0)
    const [search, setSearch] = useState('')
    const [network, setNetwork] = useState('')
    const [sort, setSort] = useState<SortOrder>('high')
    const [selected, setSelected] = useState<InventoryItem | null>(null)
    const selectedTrigger = useRef<HTMLButtonElement>(null)

    const samples = useMemo(() => readStockSamples(families), [families])
    const networks = useMemo(() => {
        const ids = new Set(samples.map((sample) => sample.network).filter(Boolean))
        if (network) ids.add(network)
        return [...ids].sort()
    }, [network, samples])
    const items = useMemo(() => summarizeInventory(samples, network), [network, samples])
    const filteredByAmount = useMemo(() => {
        const query = search.trim().toLocaleLowerCase(locale)
        return items
            .filter((item) =>
                [item.id, item.name].some((value) =>
                    value.toLocaleLowerCase(locale).includes(query),
                ),
            )
            .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, locale))
    }, [items, locale, search])
    const ranked = useMemo(() => filteredByAmount.slice(0, TOP_N), [filteredByAmount])
    const rows = useMemo(() => {
        if (sort === 'name')
            return [...filteredByAmount].sort((a, b) => a.name.localeCompare(b.name, locale))
        if (sort === 'low') return [...filteredByAmount].sort((a, b) => a.amount - b.amount)
        return filteredByAmount
    }, [filteredByAmount, locale, sort])
    const number = new Intl.NumberFormat(locale)

    const selectItem = (event: MouseEvent<HTMLButtonElement>, item: InventoryItem) => {
        selectedTrigger.current = event.currentTarget
        setSelected(selected?.id === item.id ? null : item)
    }
    const closeTrend = () => {
        setSelected(null)
        selectedTrigger.current?.focus()
    }

    return (
        <Card aria-labelledby='storage-title'>
            <Card.Header className='flex flex-row flex-wrap items-center justify-between gap-3'>
                <div>
                    <h2 id='storage-title' className='text-lg font-semibold'>
                        {t.storage.title}
                    </h2>
                    {fetchedAt !== null && (
                        <p className='mt-1 text-xs text-default-500'>
                            {t.storage.totalItems(items.length)} · {t.storage.total}{' '}
                            {number.format(items.reduce((sum, item) => sum + item.amount, 0))} ·{' '}
                            {t.common.lastUpdated(new Date(fetchedAt).toLocaleTimeString(locale))}
                        </p>
                    )}
                </div>
                <Button
                    size='sm'
                    variant='secondary'
                    onPress={() => {
                        reload()
                        setRefresh((n) => n + 1)
                    }}
                    isDisabled={loading}
                >
                    {loading ? t.metrics.loading : t.common.refresh}
                </Button>
            </Card.Header>
            <Separator />
            <Card.Content className='flex flex-col gap-4 min-w-0'>
                <div className='grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]'>
                    <Input
                        aria-label={t.storage.searchPlaceholder}
                        placeholder={t.storage.searchPlaceholder}
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                    <select
                        aria-label={t.storage.network}
                        value={network}
                        onChange={(event) => {
                            setNetwork(event.target.value)
                            setSelected(null)
                        }}
                        className='min-w-0 rounded-medium border border-default-300 bg-content1 px-3 py-2 text-sm text-foreground'
                    >
                        <option value=''>{t.storage.allNetworks}</option>
                        {networks.map((id) => (
                            <option key={id} value={id}>
                                {t.storage.network} {id.slice(0, 8)}
                            </option>
                        ))}
                    </select>
                </div>
                {error && (
                    <p role='status' className='text-sm text-danger'>
                        {families ? t.metrics.stale : t.metrics.errorLoading} ({error})
                    </p>
                )}
                {rows.length === 0 ? (
                    <p className='py-6 text-sm text-default-500'>
                        {loading && !families
                            ? t.metrics.loading
                            : families && items.length > 0
                              ? t.storage.noMatches
                              : !error && t.storage.noData}
                    </p>
                ) : (
                    <div className='grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'>
                        <div className='min-w-0'>
                            <h3 className='mb-3 text-sm font-semibold'>
                                {t.storage.topNTitle(ranked.length)}
                            </h3>
                            <div style={{ minHeight: ranked.length * 30 + 32 }}>
                                <InventoryRankChart
                                    items={ranked}
                                    label={t.storage.topNTitle(ranked.length)}
                                />
                            </div>
                        </div>
                        <div className='min-w-0'>
                            <h3 className='mb-3 text-sm font-semibold'>{t.storage.allItems}</h3>
                            <div className='max-h-[332px] overflow-auto rounded-medium border border-default-300'>
                                <table className='w-full table-fixed text-sm'>
                                    <thead className='sticky top-0 z-10 bg-content1 text-xs text-default-500'>
                                        <tr className='border-b border-default-300'>
                                            <th
                                                scope='col'
                                                aria-sort={sort === 'name' ? 'ascending' : 'none'}
                                                className='text-left'
                                            >
                                                <button
                                                    type='button'
                                                    className='w-full px-3 py-2 text-left'
                                                    onClick={() => setSort('name')}
                                                >
                                                    {t.storage.item} {sort === 'name' && '↑'}
                                                </button>
                                            </th>
                                            <th
                                                scope='col'
                                                aria-sort={
                                                    sort === 'name'
                                                        ? 'none'
                                                        : sort === 'high'
                                                          ? 'descending'
                                                          : 'ascending'
                                                }
                                                className='w-28 text-right'
                                            >
                                                <button
                                                    type='button'
                                                    className='w-full px-3 py-2 text-right'
                                                    onClick={() =>
                                                        setSort(sort === 'high' ? 'low' : 'high')
                                                    }
                                                >
                                                    {t.storage.amount}{' '}
                                                    {sort === 'high' ? '↓' : sort === 'low' && '↑'}
                                                </button>
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.map((item) => (
                                            <tr
                                                key={item.id}
                                                className='border-b border-default-300 last:border-b-0 hover:bg-default-100'
                                            >
                                                <td>
                                                    <button
                                                        type='button'
                                                        aria-expanded={selected?.id === item.id}
                                                        className='block w-full px-3 py-2 text-left hover:underline'
                                                        onClick={(event) => selectItem(event, item)}
                                                    >
                                                        <span
                                                            className='block truncate font-medium'
                                                            title={item.name}
                                                        >
                                                            {item.name}
                                                        </span>
                                                        <span
                                                            className='block truncate text-xs text-default-500'
                                                            title={item.id}
                                                        >
                                                            {item.id}
                                                        </span>
                                                    </button>
                                                </td>
                                                <td className='px-3 py-2 text-right tabular-nums'>
                                                    {number.format(item.amount)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
                {(hasProm || selected) && (
                    <InventoryTrend
                        item={selected}
                        key={network}
                        items={items}
                        refresh={refresh}
                        network={network}
                        hasProm={hasProm}
                        onClose={closeTrend}
                    />
                )}
            </Card.Content>
        </Card>
    )
}
