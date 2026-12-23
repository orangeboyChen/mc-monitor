'use client'

import * as React from 'react'
import { JotaiAppProvider } from '@/app/state/provider'
import type { Locale, LocalePreference } from '@/app/i18n/messages'

export interface ProvidersProps {
    children: React.ReactNode
    initialLocale: Locale
    initialLocalePreference: LocalePreference
}

// HeroUI v3 does not require a provider. We only keep the Jotai app provider
// here to seed the locale atoms resolved on the server.
export const Providers = ({ children, initialLocale, initialLocalePreference }: ProvidersProps) => {
    return (
        <JotaiAppProvider locale={initialLocale} localePreference={initialLocalePreference}>
            {children}
        </JotaiAppProvider>
    )
}
