import '@/styles/globals.css'
import type { Metadata, Viewport } from 'next'
import { Providers } from '@/app/providers'
import { Navbar } from '@/components/navbar'
import clsx from 'clsx'
import { fontMono, fontSans } from '@/config/fonts'
import { resolveLocale, resolveLocalePreference } from '@/app/state/server'
import { SYSTEM_DARK_QUERY } from '@/app/state/keys'

export const metadata: Metadata = {
    title: 'Minecraft Monitor',
    description: 'Minecraft Monitor',
}

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 1,
    minimumScale: 1,
    userScalable: false,
    viewportFit: 'cover',
}

// Apply HeroUI's dark class before the browser paints the dashboard.
const themeScript = `(() => {
  const preference = matchMedia(${JSON.stringify(SYSTEM_DARK_QUERY)})
  const apply = () => document.documentElement.classList.toggle('dark', preference.matches)
  apply()
  preference.addEventListener('change', apply)
})()`

const RootLayout = async ({ children }: { children: React.ReactNode }) => {
    const locale = await resolveLocale()
    const localePreference = await resolveLocalePreference()
    return (
        <html lang={locale} suppressHydrationWarning>
            <head>
                <meta name='color-scheme' content='light dark' />
                <script dangerouslySetInnerHTML={{ __html: themeScript }} />
            </head>
            <body
                className={clsx(
                    'min-h-screen bg-background font-sans antialiased',
                    fontSans.variable,
                    fontMono.variable,
                )}
            >
                <Providers initialLocale={locale} initialLocalePreference={localePreference}>
                    <div className='relative flex flex-col min-h-screen'>
                        <Navbar />
                        <main className='container mx-auto max-w-7xl pt-6 px-3 sm:px-6 flex-grow'>
                            {children}
                        </main>
                    </div>
                </Providers>
            </body>
        </html>
    )
}

export default RootLayout
