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
        repositoryUrl: string
        packages?: Record<'client' | 'server', PackagedMod[]>
    }
}

interface PackagedMod {
    id: string
    name: string
    version: string | null
    fileName: string
}

interface GitHubRelease {
    tag_name?: unknown
    published_at?: unknown
    assets?: Array<{ name?: string }>
}

interface PackSpec {
    minecraftVersion?: unknown
    loaderName?: unknown
}

interface ReleaseManifest {
    schemaVersion?: unknown
    packVersion?: unknown
    minecraftVersion?: unknown
    neoforgeVersion?: unknown
    client?: { asset?: unknown; mods?: unknown }
    server?: { asset?: unknown; mods?: unknown }
}

const DEFAULT_REPOSITORY = 'orangeboyChen/homelab-minecraft-modpack'
const CLIENT_ARCHIVE = 'mc-mod-client.zip'
const RELEASE_MANIFEST = 'modpack-manifest.json'
const CACHE_MS = 5 * 60 * 1000
const RETRY_MS = 30 * 1000

let cached: { info: MinecraftInfo | null; expiresAt: number } | undefined
let pending: Promise<MinecraftInfo | null> | undefined

const packagedMods = (value: unknown): PackagedMod[] => {
    if (
        !Array.isArray(value) ||
        !value.every(
            (mod) =>
                mod != null &&
                typeof mod.id === 'string' &&
                typeof mod.name === 'string' &&
                (typeof mod.version === 'string' || mod.version === null) &&
                typeof mod.fileName === 'string',
        )
    ) {
        throw new Error('The modpack manifest contains an invalid mod list')
    }
    return value
}

const getTaggedVersions = async (repository: string, tag: string, options: RequestInit) => {
    const response = await fetch(
        `https://raw.githubusercontent.com/${repository}/refs/tags/${tag}/packspec.json`,
        options,
    )
    if (!response.ok) throw new Error(`Tagged packspec request returned ${response.status}`)

    const spec = (await response.json()) as PackSpec
    const loader = Array.isArray(spec.loaderName)
        ? spec.loaderName.find(
              (entry): entry is string =>
                  typeof entry === 'string' && entry.startsWith('neoforge:'),
          )
        : undefined
    return {
        minecraftVersion: spec.minecraftVersion,
        neoforgeVersion: loader?.slice('neoforge:'.length),
    }
}

let retryApiAt = 0

const getRelease = async (repository: string, options: RequestInit) => {
    if (Date.now() < retryApiAt) return null
    const releaseResponse = await fetch(
        `https://api.github.com/repos/${repository}/releases/latest`,
        {
            ...options,
            headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'mc-monitor' },
        },
    )
    if (
        (releaseResponse.status === 403 &&
            releaseResponse.headers.get('x-ratelimit-remaining') === '0') ||
        releaseResponse.status === 429
    ) {
        const reset = Number(releaseResponse.headers.get('x-ratelimit-reset')) * 1000
        retryApiAt = Number.isFinite(reset) && reset > Date.now() ? reset : Date.now() + CACHE_MS
        return null
    }
    if (!releaseResponse.ok) {
        throw new Error(`GitHub release request returned ${releaseResponse.status}`)
    }
    return (await releaseResponse.json()) as GitHubRelease
}

// GitHub's public download redirect pins the manifest to a specific release tag.
const getManifestRelease = async (repository: string, options: RequestInit) => {
    const base = `https://github.com/${repository}/releases`
    const response = await fetch(`${base}/latest/download/${RELEASE_MANIFEST}`, {
        ...options,
        redirect: 'manual',
    })
    const location = response.headers.get('location') ?? ''
    const prefix = `${base}/download/`
    const tag = location.slice(prefix.length).split('/')
    if (
        !location.startsWith(prefix) ||
        tag.length !== 2 ||
        tag[1] !== RELEASE_MANIFEST ||
        !tag[0]
    ) {
        throw new Error('GitHub API rate limited and no latest manifest redirect available')
    }
    return {
        tag_name: decodeURIComponent(tag[0]),
        published_at: null,
        assets: [{ name: RELEASE_MANIFEST }],
    }
}

const fetchModpackInfo = async (): Promise<MinecraftInfo> => {
    const repository = process.env.MC_MODPACK_REPOSITORY?.trim() || DEFAULT_REPOSITORY
    if (!/^[\w-]+\/[\w.-]+$/.test(repository)) {
        throw new Error('MC_MODPACK_REPOSITORY must be a GitHub owner/repository')
    }

    const options = { cache: 'no-store', signal: AbortSignal.timeout(4000) } as const
    const release =
        (await getRelease(repository, options)) ?? (await getManifestRelease(repository, options))
    let publishedAt = release.published_at
    if (
        typeof release.tag_name !== 'string' ||
        (publishedAt !== null &&
            (typeof publishedAt !== 'string' ||
                !release.assets?.some((asset) => asset.name === CLIENT_ARCHIVE)))
    ) {
        throw new Error(
            'The GitHub release is missing its tag, publication date, or client archive',
        )
    }

    const tag = encodeURIComponent(release.tag_name)
    const downloadBase = `https://github.com/${repository}/releases/download/${tag}`
    let versions: { minecraftVersion?: unknown; neoforgeVersion?: unknown }
    let packages: MinecraftInfo['mod']['packages']
    if (release.assets?.some((asset) => asset.name === RELEASE_MANIFEST)) {
        const response = await fetch(`${downloadBase}/${RELEASE_MANIFEST}`, options)
        if (!response.ok) throw new Error(`Modpack manifest request returned ${response.status}`)

        const manifest = (await response.json()) as ReleaseManifest
        if (
            manifest.schemaVersion !== 1 ||
            manifest.packVersion !== release.tag_name.replace(/^v/, '') ||
            manifest.client?.asset !== CLIENT_ARCHIVE ||
            manifest.server?.asset !== 'mc-mod-server.zip'
        ) {
            throw new Error('The modpack manifest does not match its GitHub release')
        }
        if (publishedAt === null) {
            const modified = response.headers.get('last-modified')
            if (modified) publishedAt = new Date(modified).toISOString()
        }
        versions = manifest
        packages = {
            client: packagedMods(manifest.client.mods),
            server: packagedMods(manifest.server.mods),
        }
    } else {
        versions = await getTaggedVersions(repository, tag, options)
    }

    const { minecraftVersion, neoforgeVersion } = versions
    if (
        typeof publishedAt !== 'string' ||
        typeof minecraftVersion !== 'string' ||
        !minecraftVersion ||
        typeof neoforgeVersion !== 'string' ||
        !/^\d+(\.\d+){2,3}(-beta)?$/.test(neoforgeVersion)
    ) {
        throw new Error('The modpack release is missing a Minecraft or NeoForge version')
    }

    return {
        version: minecraftVersion,
        forge: {
            version: neoforgeVersion,
            downloadUrl: `https://maven.neoforged.net/releases/net/neoforged/neoforge/${neoforgeVersion}/neoforge-${neoforgeVersion}-installer.jar`,
        },
        mod: {
            version: release.tag_name,
            updateTime: publishedAt.slice(0, 10),
            downloadUrl: `${downloadBase}/${CLIENT_ARCHIVE}`,
            repositoryUrl: `https://github.com/${repository}`,
            packages,
        },
    }
}

export const getModpackInfo = (): Promise<MinecraftInfo | null> => {
    if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.info)

    pending ??= fetchModpackInfo()
        .then((info) => {
            cached = { info, expiresAt: Date.now() + CACHE_MS }
            return info
        })
        .catch((error) => {
            console.warn('[mc-monitor] Could not load the modpack release:', error)
            const info = cached?.info ?? null
            cached = { info, expiresAt: Date.now() + RETRY_MS }
            return info
        })
        .finally(() => {
            pending = undefined
        })
    return pending
}
