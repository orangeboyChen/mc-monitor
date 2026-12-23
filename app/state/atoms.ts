import { atom } from 'jotai'
import { MESSAGES, type Locale, type LocalePreference, type Messages } from '@/app/i18n/messages'

// The *effective* locale actually used to render translations.
export const localeAtom = atom<Locale>('zh')

// The user's *preference*: a concrete locale, or `auto` (follow the browser).
// Kept separate from `localeAtom` so the language menu can highlight "Auto"
// while the UI still renders a concrete language.
export const localePreferenceAtom = atom<LocalePreference>('auto')

export const messagesAtom = atom<Messages>((get) => MESSAGES[get(localeAtom)])
