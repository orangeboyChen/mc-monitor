'use server'

import { getModpackInfo, type MinecraftInfo } from '@/app/lib/modpack-release'

export interface MinecraftInfoResponse {
    online: Array<string>
    state: 'available' | 'unavailable'
    info: MinecraftInfo | null
}

interface RealtimeStatus {
    online: Array<string>
    state: 'available' | 'unavailable'
}

const REFRESH_INTERVAL_MS = 10 * 1000

let lastRequestTimestamp = 0
let cacheResponse: MinecraftInfoResponse | undefined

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
        getModpackInfo(),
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
