'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { Button, Card, Separator } from '@heroui/react'
import { fetchPlayerActivity, type PlayerActivity } from '@/app/actions/metrics'
import { useI18n } from '@/app/state/hooks'

const PlayerActivityChart = dynamic(() => import('@/components/charts/player-activity-chart'), {
    ssr: false,
})

export const PlayerActivityPanel = () => {
    const { t } = useI18n()
    const [request, setRequest] = useState(0)
    const [response, setResponse] = useState<{ request: number; data: PlayerActivity }>()
    const data = response?.data
    const loading = response?.request !== request

    useEffect(() => {
        let cancelled = false
        void fetchPlayerActivity().then(
            (data) => {
                if (!cancelled) setResponse({ request, data })
            },
            () => {
                if (!cancelled) setResponse({ request, data: { error: 'Request failed' } })
            },
        )
        return () => {
            cancelled = true
        }
    }, [request])

    return (
        <Card aria-labelledby='player-activity-title' className='min-w-0'>
            <Card.Header className='flex flex-row flex-wrap items-center justify-between gap-3'>
                <div className='min-w-0'>
                    <h2 id='player-activity-title' className='text-base font-semibold'>
                        {t.activity.title}
                    </h2>
                    <p className='text-xs text-default-500'>{t.history.range7d}</p>
                </div>
                <Button
                    size='sm'
                    variant='secondary'
                    onPress={() => setRequest(request + 1)}
                    isDisabled={loading}
                >
                    {loading ? t.metrics.loading : t.common.refresh}
                </Button>
            </Card.Header>
            <Separator />
            <Card.Content>
                {!data ? (
                    <p role='status' className='text-sm text-default-500'>
                        {t.metrics.loading}
                    </p>
                ) : 'error' in data ? (
                    <p role='status' className='text-sm text-danger'>
                        {t.history.loadFailed} ({data.error})
                    </p>
                ) : data.players.length === 0 ? (
                    <p className='text-sm text-default-500'>{t.activity.empty}</p>
                ) : (
                    <div className='min-w-0'>
                        <p className='mb-2 text-xs text-default-500'>{t.activity.sampling}</p>
                        <PlayerActivityChart activity={data} />
                    </div>
                )}
            </Card.Content>
        </Card>
    )
}
