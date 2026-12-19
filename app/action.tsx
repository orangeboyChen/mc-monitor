'use server'

import { readFileSync, statSync } from 'fs'
import { isAbsolute, resolve } from 'path'

export interface MinecraftInfoResponse {
    online: Array<string>
    state: 'available' | 'unavailable'
    info: MinecraftInfo
}

export interface MinecraftInfo {
    version: string
    forge: {
        version: string
        downloadUrl: string
    }
    mod: {
        version: string
        updateTime: string
        downloadUrl: string
        downloadTip?: string
    }
}

interface RealtimeStatus {
    online: Array<string>
    state: 'available' | 'unavailable'
}

const REFRESH_INTERVAL_MS = 10 * 1000

let lastRequestTimestamp = 0
let cacheResponse: MinecraftInfoResponse | undefined

const DEFAULT_INFO_FILE = '/config/mc-info.json'

let cachedInfo: MinecraftInfo | undefined
let cachedInfoMtimeMs = 0
let cachedInfoPath: string | undefined

/**
 * Read the static Minecraft info (version / forge / mod) from a JSON file.
 *
 * Path is taken from `MC_INFO_FILE`, defaulting to `/config/mc-info.json`
 * (the standard mount point inside the container).
 *
 * Re-reads on file mtime change, so editing the mounted JSON takes effect
 * without restarting the container.
 */
const FALLBACK_INFO: MinecraftInfo = {
    version: 'unknown',
    forge: { version: 'unknown', downloadUrl: '' },
    mod: { version: 'unknown', updateTime: '', downloadUrl: '' },
}

const resolveInfoPath = (raw: string): string =>
    isAbsolute(raw) ? raw : resolve(process.cwd(), raw)

const getStaticInfo = (): MinecraftInfo => {
    const rawPath = process.env.MC_INFO_FILE ?? DEFAULT_INFO_FILE
    const path = resolveInfoPath(rawPath)

    let mtimeMs: number
    try {
        mtimeMs = statSync(path).mtimeMs
    } catch (e) {
        // eslint-disable-next-line no-console
        console.warn(
            `[mc-monitor] Cannot stat MC_INFO_FILE at '${path}': ${(e as Error).message}. ` +
            'Falling back to placeholder info. Mount the JSON config or set MC_INFO_FILE.'
        )
        return FALLBACK_INFO
    }

    if (cachedInfo && cachedInfoPath === path && cachedInfoMtimeMs === mtimeMs) {
        return cachedInfo
    }

    let raw: string
    try {
        raw = readFileSync(path, 'utf8')
    } catch (e) {
        // eslint-disable-next-line no-console
        console.warn(
            `[mc-monitor] Cannot read MC_INFO_FILE at '${path}': ${(e as Error).message}`
        )
        return FALLBACK_INFO
    }

    try {
        const parsed = JSON.parse(raw) as MinecraftInfo
        cachedInfo = parsed
        cachedInfoPath = path
        cachedInfoMtimeMs = mtimeMs
        return parsed
    } catch (e) {
        // eslint-disable-next-line no-console
        console.warn(
            `[mc-monitor] MC_INFO_FILE at '${path}' is not valid JSON: ${(e as Error).message}`
        )
        return FALLBACK_INFO
    }
}

const fetchRealtimeStatus = async (): Promise<RealtimeStatus> => {
    const metricsUrl = process.env.MOD_METRICS_URL
    const unavailable: RealtimeStatus = { online: [], state: 'unavailable' }
    if (!metricsUrl) return unavailable

    try {
        const url = new URL('players', metricsUrl)
        const response = await fetch(url, {
            cache: 'no-store',
            signal: AbortSignal.timeout(2000),
        })
        if (!response.ok) return unavailable

        const payload = (await response.json()) as { count?: unknown; players?: unknown } | null
        const players = payload?.players
        if (
            !Array.isArray(players) ||
            !players.every((name): name is string => typeof name === 'string' && name.length > 0) ||
            payload?.count !== players.length
        ) {
            return unavailable
        }
        return { online: players, state: 'available' }
    } catch {
        return unavailable
    }
}

const getMinecraftInfo = async (): Promise<MinecraftInfoResponse> => {
    const now = Date.now()
    if (now - lastRequestTimestamp <= REFRESH_INTERVAL_MS && cacheResponse != null) {
        return cacheResponse
    }

    const [status, info] = await Promise.all([
        fetchRealtimeStatus(),
        Promise.resolve().then(getStaticInfo),
    ])

    const merged: MinecraftInfoResponse = {
        online: status.online,
        state: status.state,
        info,
    }
    cacheResponse = merged
    lastRequestTimestamp = now
    return merged
}

export default getMinecraftInfo
