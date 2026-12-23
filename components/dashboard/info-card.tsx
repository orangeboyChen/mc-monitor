'use client'

import React from 'react'
import { Card, Link, Separator } from '@heroui/react'
import { useI18n } from '@/app/state/hooks'
import type { MinecraftInfo } from '@/app/lib/modpack-release'

interface Props {
    info: MinecraftInfo | null
}

export const InfoCard = ({ info }: Props) => {
    const { t } = useI18n()

    if (!info) {
        return (
            <Card aria-labelledby='download-title' className='h-full'>
                <Card.Header>
                    <h2 id='download-title'>{t.info.sectionTitle}</h2>
                </Card.Header>
                <Card.Content>{t.info.releaseUnavailable}</Card.Content>
            </Card>
        )
    }

    return (
        <Card aria-labelledby='download-title' className='h-full'>
            <Card.Header className='flex flex-row flex-wrap items-center justify-between gap-3'>
                <div className='flex flex-col gap-1'>
                    <h2 id='download-title' className='text-sm text-default-500'>
                        {t.info.sectionTitle}
                    </h2>
                    <div className='flex items-baseline gap-2'>
                        <p className='text-lg font-semibold'>Minecraft</p>
                        <p className='text-sm text-default-500 font-mono'>{info.version}</p>
                    </div>
                </div>
                <Link
                    href={info.mod.repositoryUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                    aria-label={t.info.modpackRepository}
                    className='inline-flex min-h-10 items-center gap-2 rounded-medium border border-default-300 px-3 text-sm font-medium text-foreground no-underline hover:bg-default-100'
                >
                    <svg
                        aria-hidden='true'
                        focusable='false'
                        viewBox='0 0 24 24'
                        fill='currentColor'
                        className='size-4 shrink-0'
                    >
                        <path d='M12 .297a12 12 0 0 0-3.794 23.39c.6.113.82-.26.82-.577 0-.286-.01-1.04-.016-2.04-3.338.726-4.043-1.61-4.043-1.61-.546-1.388-1.333-1.757-1.333-1.757-1.09-.745.082-.73.082-.73 1.205.085 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.493.998.108-.776.418-1.305.762-1.605-2.665-.304-5.466-1.333-5.466-5.932 0-1.31.47-2.382 1.236-3.222-.124-.303-.536-1.524.117-3.176 0 0 1.008-.322 3.301 1.23a11.52 11.52 0 0 1 3.003-.404c1.019.004 2.045.137 3.004.404 2.291-1.552 3.297-1.23 3.297-1.23.654 1.652.242 2.873.118 3.176.77.84 1.235 1.912 1.235 3.222 0 4.61-2.804 5.624-5.475 5.92.43.372.823 1.102.823 2.222 0 1.605-.015 2.898-.015 3.293 0 .32.216.694.825.576A12 12 0 0 0 12 .297Z' />
                    </svg>
                    GitHub
                </Link>
            </Card.Header>
            <Separator />
            <Card.Content className='flex flex-col gap-3'>
                <div className='flex items-start justify-between gap-3 flex-wrap'>
                    <div className='flex flex-col min-w-0'>
                        <p className='text-sm font-medium'>{t.info.forge}</p>
                        <p className='text-xs text-default-500 font-mono break-all'>
                            {info.forge.version}
                        </p>
                    </div>
                    <Link
                        target='_blank'
                        rel='noopener noreferrer'
                        href={info.forge.downloadUrl}
                        className='text-sm max-w-full break-words'
                    >
                        {t.info.forgeDownload}
                        <Link.Icon />
                    </Link>
                </div>

                <div className='flex items-start justify-between gap-3 flex-wrap'>
                    <div className='flex flex-col min-w-0'>
                        <p className='text-sm font-medium'>{t.info.mod}</p>
                        <p className='text-xs text-default-500 font-mono break-all'>
                            {info.mod.version}
                        </p>
                        <p className='text-[10px] text-default-400'>
                            {t.info.modUpdatedAt(info.mod.updateTime)}
                        </p>
                    </div>
                    <Link
                        target='_blank'
                        rel='noopener noreferrer'
                        href={info.mod.downloadUrl}
                        className='text-sm max-w-full break-words'
                    >
                        {t.info.modDownload}
                        <Link.Icon />
                    </Link>
                </div>
            </Card.Content>
        </Card>
    )
}
