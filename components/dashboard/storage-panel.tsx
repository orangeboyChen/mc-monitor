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

const TOP_N = 10
const RANGES = ['1h', '24h', '7d'] as const
type SortOrder = 'high' | 'low' | 'name'

const InventoryTrend = ({
    item,
    amount,
    network,
    hasProm,
    onClose,
}: {
    item: InventoryItem
    amount: number | undefined
    network: string
    hasProm: boolean
    onClose: () => void
}) => {
    const { t, locale } = useI18n()
    const [range, setRange] = useState<InventoryRange>('24h')
    const [response, setResponse] = useState<{ key: string; result: InventoryHistory }>()
    const key = JSON.stringify([item.id, network, range])
    const section = useRef<HTMLElement>(null)
    const number = new Intl.NumberFormat(locale)
    const signedNumber = new Intl.NumberFormat(locale, { signDisplay: 'exceptZero' })
    const result = response?.key === key ? response.result : null
    const history = result && !('error' in result) ? result : null
    const hasPoints = history?.points.some(([, value]) => value !== null)
    const rangeLabels = {
        '1h': t.history.range1h,
        '24h': t.history.range24h,
        '7d': t.history.range7d,
    }

    useEffect(() => {
        section.current?.focus()
    }, [item.id])

    useEffect(() => {
        if (!hasProm) return
        let cancelled = false
        void fetchInventoryHistory(item.id, network, range).then(
            (result) => {
                if (!cancelled) setResponse({ key, result })
            },
            () => {
                if (!cancelled) setResponse({ key, result: { error: 'Request failed' } })
            },
        )
        return () => {
            cancelled = true
        }
    }, [hasProm, item.id, key, network, range])

    return (
        <section
            ref={section}
            tabIndex={-1}
            aria-labelledby='inventory-trend-title'
            className='rounded-medium border border-default-300 p-3 sm:p-5'
        >
            <div className='flex flex-wrap items-start justify-between gap-3'>
                <div className='min-w-0'>
                    <h3 id='inventory-trend-title' className='font-semibold break-all'>
                        {item.name}
                    </h3>
                    <p className='text-xs text-default-500 break-all'>{item.id}</p>
                </div>
                <Button size='sm' variant='ghost' onPress={onClose}>
                    {t.storage.closeTrend}
                </Button>
            </div>
            <div className='mt-4 flex flex-wrap items-end justify-between gap-4'>
                <dl className='flex gap-6'>
                    <div>
                        <dt className='text-xs text-default-500'>{t.storage.amount}</dt>
                        <dd className='text-xl font-semibold tabular-nums'>
                            {amount === undefined ? '—' : number.format(amount)}
                        </dd>
                    </div>
                    {hasProm && (
                        <div>
                            <dt className='text-xs text-default-500'>{t.storage.change24h}</dt>
                            <dd className='text-xl font-semibold tabular-nums'>
                                {history?.change24h == null
                                    ? '—'
                                    : signedNumber.format(history.change24h)}
                            </dd>
                        </div>
                    )}
                </dl>
                {hasProm && (
                    <div className='flex flex-wrap gap-1'>
                        {RANGES.map((option) => (
                            <Button
                                key={option}
                                size='sm'
                                variant={range === option ? 'primary' : 'ghost'}
                                aria-pressed={range === option}
                                onPress={() => setRange(option)}
                            >
                                {rangeLabels[option]}
                            </Button>
                        ))}
                    </div>
                )}
            </div>

            {!hasProm || !hasPoints || !history ? (
                <p aria-live='polite' className='py-6 text-sm text-default-500'>
                    {!hasProm
                        ? t.history.notConfigured
                        : !result
                          ? t.metrics.loading
                          : 'error' in result
                            ? t.history.loadFailed
                            : t.history.noSeries}
                </p>
            ) : (
                <div className='mt-3 min-w-0'>
                    <InventoryTrendChart
                        points={history.points}
                        label={t.storage.trendLabel(item.name)}
                    />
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
                            {t.storage.totalItems(items.length)} ·{' '}
                            {t.common.lastUpdated(new Date(fetchedAt).toLocaleTimeString(locale))}
                        </p>
                    )}
                </div>
                <Button size='sm' variant='secondary' onPress={reload} isDisabled={loading}>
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
                        onChange={(event) => setNetwork(event.target.value)}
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
                {selected && (
                    <InventoryTrend
                        item={selected}
                        amount={items.find((item) => item.id === selected.id)?.amount}
                        network={network}
                        hasProm={hasProm}
                        onClose={closeTrend}
                    />
                )}
            </Card.Content>
        </Card>
    )
}
