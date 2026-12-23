'use client'

import { Provider, createStore } from 'jotai'
import { useHydrateAtoms } from 'jotai/utils'
import { useState, type ReactNode } from 'react'
import { localeAtom, localePreferenceAtom } from '@/app/state/atoms'
import type { Locale, LocalePreference } from '@/app/i18n/messages'

interface HydrateProps {
    locale: Locale
    localePreference: LocalePreference
    children: ReactNode
}

const HydrateAtoms = ({ locale, localePreference, children }: HydrateProps) => {
    useHydrateAtoms([
        [localeAtom, locale],
        [localePreferenceAtom, localePreference],
    ])
    return <>{children}</>
}

interface JotaiAppProviderProps {
    locale: Locale
    localePreference: LocalePreference
    children: ReactNode
}

export const JotaiAppProvider = ({ locale, localePreference, children }: JotaiAppProviderProps) => {
    // One store per browser tab. `useState` ensures the same store survives
    // re-renders without being recreated.
    const [store] = useState(() => createStore())
    return (
        <Provider store={store}>
            <HydrateAtoms locale={locale} localePreference={localePreference}>
                {children}
            </HydrateAtoms>
        </Provider>
    )
}
