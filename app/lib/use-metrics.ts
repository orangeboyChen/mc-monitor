'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { MetricFamily } from '@/app/lib/prom-parser'
import type { MetricsResult } from '@/app/actions/metrics'

export interface UseMetricsResult {
    families: MetricFamily[] | null
    error: string | null
    loading: boolean
    fetchedAt: number | null
    reload: () => void
}

export const useMetrics = (
    action: (() => Promise<MetricsResult>) | null,
    intervalMs = 30_000,
): UseMetricsResult => {
    const [snapshot, setSnapshot] = useState<Exclude<MetricsResult, { error: string }> | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(Boolean(action))
    const tokenRef = useRef(0)

    const load = useCallback(async (): Promise<void> => {
        if (!action) return
        const token = ++tokenRef.current
        setLoading(true)
        try {
            const result = await action()
            if (token !== tokenRef.current) return
            if ('error' in result) {
                setError(result.error)
            } else {
                setSnapshot(result)
                setError(null)
            }
        } catch (error) {
            if (token === tokenRef.current) setError((error as Error).message)
        } finally {
            if (token === tokenRef.current) setLoading(false)
        }
    }, [action])

    useEffect(() => {
        if (!action) return
        void load()
        const timer = setInterval(() => void load(), intervalMs)
        return () => {
            clearInterval(timer)
            tokenRef.current += 1
        }
    }, [action, intervalMs, load])

    return {
        families: snapshot?.families ?? null,
        error,
        loading,
        fetchedAt: snapshot?.fetchedAt ?? null,
        reload: () => void load(),
    }
}
