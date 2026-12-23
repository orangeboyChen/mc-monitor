'use client'

import { Link } from '@heroui/react'
import type { MinecraftInfoResponse } from '@/app/action'
import { useI18n } from '@/app/state/hooks'

interface Props {
    data: MinecraftInfoResponse
    showOnlinePlayers: boolean
}

export const ServerOverview = ({ data, showOnlinePlayers }: Props) => {
    const { t } = useI18n()
    const { info, online, state } = data
    const available = state === 'available'

    return (
        <div className='flex flex-col gap-4 border-b border-default-300 px-1 pb-4 md:flex-row md:items-center md:justify-between'>
            {showOnlinePlayers && (
                <section aria-labelledby='online-players-title' className='min-w-0'>
                    <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
                        <h2 id='online-players-title' className='text-sm font-semibold'>
                            {t.server.online}
                        </h2>
                        {available && online.length > 0 && (
                            <span className='inline-flex items-center gap-1.5 text-xs text-default-500'>
                                <span
                                    aria-hidden='true'
                                    className='size-1.5 rounded-full bg-success'
                                />
                                {t.server.playersOnline(online.length)}
                            </span>
                        )}
                    </div>
                    {!available || online.length === 0 ? (
                        <p className='mt-1.5 text-sm text-default-500'>
                            {available ? t.server.nobodyOnline : t.server.unavailable}
                        </p>
                    ) : (
                        <ul
                            role='list'
                            className='mt-1.5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-sm'
                        >
                            {online.map((nick, index) => (
                                <li key={`${nick}-${index}`} className='wrap-anywhere'>
                                    {nick}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            )}

            <section
                aria-labelledby='download-title'
                className='flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 md:shrink-0'
            >
                <h2 id='download-title' className='sr-only'>
                    {t.info.sectionTitle}
                </h2>
                {info ? (
                    <>
                        <div className='flex flex-wrap items-baseline gap-x-2 gap-y-0.5 md:flex-col md:items-start'>
                            <p className='text-sm font-semibold'>Minecraft {info.version}</p>
                            <p className='wrap-anywhere font-mono text-xs text-default-500'>
                                {info.mod.version}
                            </p>
                        </div>
                        <div className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2'>
                            <Link
                                href={info.mod.downloadUrl}
                                target='_blank'
                                rel='noopener noreferrer'
                                className='inline-flex min-h-11 items-center gap-1.5 rounded-medium bg-primary px-3 text-sm font-medium text-accent-foreground no-underline hover:brightness-95'
                            >
                                {t.info.modDownload}
                                <Link.Icon />
                            </Link>
                            <Link
                                href={info.forge.downloadUrl}
                                target='_blank'
                                rel='noopener noreferrer'
                                aria-label={`${t.info.forgeDownload} ${info.forge.version}`}
                                className='inline-flex min-h-11 items-center gap-1 text-sm text-default-500 hover:text-foreground'
                            >
                                NeoForge {info.forge.version}
                                <Link.Icon />
                            </Link>
                        </div>
                    </>
                ) : (
                    <p className='text-sm text-default-500'>{t.info.releaseUnavailable}</p>
                )}
            </section>
        </div>
    )
}
