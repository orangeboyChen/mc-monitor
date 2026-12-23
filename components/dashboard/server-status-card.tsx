'use client'

import React from 'react'
import { Card, Chip, Separator } from '@heroui/react'
import { useI18n } from '@/app/state/hooks'
import type { MinecraftInfoResponse } from '@/app/action'

interface Props {
    data: MinecraftInfoResponse
}

export const ServerStatusCard = ({ data }: Props) => {
    const { t } = useI18n()
    const unavailable = data.state === 'unavailable'
    const count = data.online.length

    return (
        <Card aria-labelledby='online-players-title' className='h-full'>
            <Card.Header className='flex flex-row items-center justify-between gap-3'>
                <div className='flex flex-col'>
                    <p className='text-sm text-default-500'>{t.server.sectionTitle}</p>
                    <h2 id='online-players-title' className='text-lg font-semibold'>
                        {unavailable ? t.server.unavailable : t.server.online}
                    </h2>
                </div>
                <Chip
                    size='sm'
                    color={unavailable ? 'danger' : count > 0 ? 'success' : 'warning'}
                    variant='soft'
                >
                    {unavailable ? '●' : t.server.playersOnline(count)}
                </Chip>
            </Card.Header>
            <Separator />
            <Card.Content className='flex flex-col gap-2'>
                {unavailable ? (
                    <p className='text-sm text-default-500'>—</p>
                ) : count === 0 ? (
                    <p className='text-sm text-default-500'>{t.server.nobodyOnline}</p>
                ) : (
                    <ul
                        role='list'
                        aria-label={t.server.online}
                        tabIndex={count > 4 ? 0 : undefined}
                        className='max-h-28 overflow-y-auto rounded-sm focus-visible:outline-2 focus-visible:outline-primary'
                    >
                        {data.online.map((nick, index) => (
                            <li key={`${nick}-${index}`} className='flex min-h-7 items-center'>
                                <Chip size='sm' variant='soft' className='font-mono'>
                                    {nick}
                                </Chip>
                            </li>
                        ))}
                    </ul>
                )}
            </Card.Content>
        </Card>
    )
}
