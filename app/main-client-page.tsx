'use client'

import React, { startTransition, useEffect, useState } from 'react'
import getMinecraftInfo, { MinecraftInfoResponse } from '@/app/action'
import { fetchExporterMetrics, fetchModMetrics } from '@/app/actions/metrics'
import { STORAGE_METRIC } from '@/app/lib/inventory'
import { useMetrics } from '@/app/lib/use-metrics'
import { useI18n } from '@/app/state/hooks'
import { ServerStatusCard } from '@/components/dashboard/server-status-card'
import { InfoCard } from '@/components/dashboard/info-card'
import { MetricsPanel } from '@/components/dashboard/metrics-panel'
import { StoragePanel } from '@/components/dashboard/storage-panel'
import { PlayerActivityPanel } from '@/components/dashboard/player-activity-panel'

export interface DashboardFlags {
    hasExporter: boolean
    hasMod: boolean
    hasProm: boolean
}

interface Props {
    initMinecraftInfo: MinecraftInfoResponse
    flags: DashboardFlags
}

export const revalidate = 10

const MainClientPage = ({ initMinecraftInfo, flags }: Props) => {
    const { t } = useI18n()
    const [data, setData] = useState(initMinecraftInfo)
    const exporterMetrics = useMetrics(flags.hasExporter ? fetchExporterMetrics : null)
    const modMetrics = useMetrics(flags.hasMod ? fetchModMetrics : null, 15_000)

    useEffect(() => {
        const timer = setInterval(async () => {
            try {
                const next = await getMinecraftInfo()
                startTransition(() => {
                    setData(next)
                })
            } catch {
                // ignore — UI keeps showing the previous snapshot.
            }
        }, 10_000)
        return () => clearInterval(timer)
    }, [])

    const showExporterMetrics = flags.hasExporter
    const showModMetrics = modMetrics.families?.some(
        (family) => family.name !== STORAGE_METRIC && family.samples.length > 0,
    )
    const row2Count = (showExporterMetrics ? 1 : 0) + (showModMetrics ? 1 : 0)
    const row2Cols =
        row2Count >= 2 ? 'xl:grid-cols-2' : 'xl:grid-cols-1'

    return (
        <div className='flex flex-col gap-4 pb-10'>
            {flags.hasMod && <StoragePanel metrics={modMetrics} hasProm={flags.hasProm} />}

            <div className={`grid grid-cols-1 items-start gap-4 ${flags.hasMod ? 'md:grid-cols-2' : ''}`}>
                {flags.hasMod && <ServerStatusCard data={data} />}
                <InfoCard info={data.info} />
            </div>

            {flags.hasProm && <PlayerActivityPanel />}

            {row2Count > 0 && (
                <div className={`grid grid-cols-1 ${row2Cols} gap-4`}>
                    {showExporterMetrics && (
                        <MetricsPanel
                            title={t.metrics.exporterTitle}
                            metrics={exporterMetrics}
                        />
                    )}
                    {showModMetrics && (
                        <MetricsPanel
                            title={t.metrics.modTitle}
                            metrics={modMetrics}
                        />
                    )}
                </div>
            )}
        </div>
    )
}

export default MainClientPage
