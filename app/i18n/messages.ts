// Lightweight in-repo i18n. No external library, fully tree-shakeable.
// Supported locales: zh (default), en, ja.

export type Locale = 'zh' | 'en' | 'ja'

// User-facing language preference. `auto` means "follow the browser /
// Accept-Language" and is persisted by *removing* the locale cookie.
export type LocalePreference = Locale | 'auto'

export const SUPPORTED_LOCALES: readonly Locale[] = ['zh', 'en', 'ja'] as const

export const LOCALE_LABEL: Record<Locale, string> = {
    zh: '中文',
    en: 'English',
    ja: '日本語',
}

export type Messages = {
    nav: {
        title: string
        language: string
        languageAuto: string
    }
    server: {
        sectionTitle: string
        unavailable: string
        online: string
        nobodyOnline: string
        playersOnline: (n: number) => string
    }
    info: {
        sectionTitle: string
        version: string
        releaseUnavailable: string
        forge: string
        forgeDownload: string
        mod: string
        modDownload: string
        modUpdatedAt: (date: string) => string
        modpackRepository: string
    }
    metrics: {
        exporterTitle: string
        modTitle: string
        loading: string
        empty: string
        errorLoading: string
        stale: string
        retry: string
        gauge: string
        counter: string
        unknown: string
        topOf: (shown: number, total: number) => string
    }
    storage: {
        total: string
        overview: string
        changes: string
        intervals: string[]
        title: string
        searchPlaceholder: string
        topNTitle: (n: number) => string
        item: string
        amount: string
        network: string
        noData: string
        noMatches: string
        allNetworks: string
        allItems: string
        closeTrend: string
        prevPage: string
        nextPage: string
        legendPage: string
        netChange: string
        trendLabel: (item: string) => string
        totalItems: (n: number) => string
    }
    activity: {
        title: string
        zoomIn: string
        zoomOut: string
        sampling: string
        empty: string
    }
    history: {
        range1h: string
        range24h: string
        range7d: string
        notConfigured: string
        loadFailed: string
        noSeries: string
    }
    common: {
        refresh: string
        lastUpdated: (s: string) => string
        copy: string
        copied: string
    }
}

const zh: Messages = {
    nav: {
        title: 'Minecraft 监控',
        language: '语言',
        languageAuto: '自动',
    },
    server: {
        sectionTitle: '服务器状态',
        unavailable: '在线状态暂不可用',
        online: '在线玩家',
        nobodyOnline: '当前没有人在线',
        playersOnline: (n) => `共 ${n} 人在线`,
    },
    info: {
        sectionTitle: '版本信息',
        version: 'Minecraft 版本',
        releaseUnavailable: '整合包发布信息暂不可用',
        forge: 'NeoForge',
        forgeDownload: '下载 NeoForge',
        mod: 'Mod 整合包',
        modDownload: '下载整合包',
        modUpdatedAt: (date) => `更新于 ${date}`,
        modpackRepository: '在 GitHub 查看整合包仓库',
    },
    metrics: {
        exporterTitle: '服务器指标 (mc-exporter)',
        modTitle: 'Mod 指标',
        loading: '加载中…',
        empty: '没有可用指标',
        errorLoading: '加载指标失败',
        stale: '刷新失败，正在显示上次的库存和指标',
        retry: '重试',
        gauge: '瞬时值',
        counter: '累计值',
        unknown: '未知',
        topOf: (shown, total) => `前 ${shown} / 共 ${total}`,
    },
    storage: {
        total: '库存总量',
        overview: '总库存趋势',
        changes: '变化量',
        intervals: ['每分钟', '每 5 分钟', '每小时'],
        title: '物流网络库存',
        searchPlaceholder: '搜索物品名称或 ID…',
        topNTitle: (n) => `库存 Top ${n}`,
        item: '物品',
        amount: '数量',
        network: '网络',
        noData: '没有库存数据',
        noMatches: '没有找到匹配的物品',
        allNetworks: '全部网络',
        allItems: '物品清单',
        closeTrend: '返回总览',
        prevPage: '上一页',
        nextPage: '下一页',
        legendPage: '图例页码',
        netChange: '净变化',
        trendLabel: (item) => `${item} 库存趋势`,
        totalItems: (n) => `共 ${n} 个物品种类`,
    },
    activity: {
        title: '玩家在线时段',
        zoomIn: '放大时间轴',
        zoomOut: '缩小时间轴',
        sampling:
            '默认显示 15 分钟。拖动平移，滚轮缩放，点色条查看时间。浅蓝区域表示多人同时在线。',
        empty: '最近七天没有采样到玩家在线',
    },
    history: {
        range1h: '近 1 小时',
        range24h: '近 24 小时',
        range7d: '近 7 天',
        notConfigured: '未配置 Prometheus（设置 PROM_URL 后可用）',
        loadFailed: '加载历史数据失败',
        noSeries: '没有数据',
    },
    common: {
        refresh: '刷新',
        lastUpdated: (s) => `更新于 ${s}`,
        copy: '复制',
        copied: '已复制',
    },
}

const en: Messages = {
    nav: {
        title: 'Minecraft Monitor',
        language: 'Language',
        languageAuto: 'Auto',
    },
    server: {
        sectionTitle: 'Server status',
        unavailable: 'Player status unavailable',
        online: 'Players online',
        nobodyOnline: 'Nobody is online right now',
        playersOnline: (n) => `${n} player${n === 1 ? '' : 's'} online`,
    },
    info: {
        sectionTitle: 'Build info',
        version: 'Minecraft version',
        releaseUnavailable: 'Modpack release information is unavailable',
        forge: 'NeoForge',
        forgeDownload: 'Download NeoForge',
        mod: 'Modpack',
        modDownload: 'Download modpack',
        modUpdatedAt: (date) => `Updated on ${date}`,
        modpackRepository: 'View the modpack repository on GitHub',
    },
    metrics: {
        exporterTitle: 'Server metrics (mc-exporter)',
        modTitle: 'Mod metrics',
        loading: 'Loading…',
        empty: 'No metrics available',
        errorLoading: 'Failed to load metrics',
        stale: 'Refresh failed. Showing the last available data.',
        retry: 'Retry',
        gauge: 'gauge',
        counter: 'counter',
        unknown: 'unknown',
        topOf: (shown, total) => `top ${shown} of ${total}`,
    },
    storage: {
        total: 'Total stock',
        overview: 'Inventory trends',
        changes: 'Show changes',
        intervals: ['1 min', '5 min', '1 hour'],
        title: 'Logistics network storage',
        searchPlaceholder: 'Search by item name or ID…',
        topNTitle: (n) => `Top ${n} stored items`,
        item: 'Item',
        amount: 'Amount',
        network: 'Network',
        noData: 'No storage data',
        noMatches: 'No matching items',
        allNetworks: 'All networks',
        allItems: 'Item list',
        closeTrend: 'Back to overview',
        prevPage: 'Previous',
        nextPage: 'Next',
        legendPage: 'Legend page',
        netChange: 'net change',
        trendLabel: (item) => `${item} stock history`,
        totalItems: (n) => `${n} distinct item${n === 1 ? '' : 's'}`,
    },
    activity: {
        title: 'Player activity',
        zoomIn: 'Zoom in on timeline',
        zoomOut: 'Zoom out on timeline',
        sampling:
            'Starts at 15 minutes. Drag to pan, scroll to zoom, and select a bar for its time. Blue marks overlapping sessions.',
        empty: 'No player activity was observed in the last seven days.',
    },
    history: {
        range1h: 'Last 1 h',
        range24h: 'Last 24 h',
        range7d: 'Last 7 d',
        notConfigured: 'Prometheus not configured (set PROM_URL to enable)',
        loadFailed: 'Failed to load historical data',
        noSeries: 'No data',
    },
    common: {
        refresh: 'Refresh',
        lastUpdated: (s) => `Updated ${s}`,
        copy: 'Copy',
        copied: 'Copied',
    },
}

const ja: Messages = {
    nav: {
        title: 'Minecraft モニター',
        language: '言語',
        languageAuto: '自動',
    },
    server: {
        sectionTitle: 'サーバー状態',
        unavailable: 'プレイヤーの状態を取得できません',
        online: 'オンラインのプレイヤー',
        nobodyOnline: '現在オンラインのプレイヤーはいません',
        playersOnline: (n) => `${n} 人がオンライン`,
    },
    info: {
        sectionTitle: 'バージョン情報',
        version: 'Minecraft バージョン',
        releaseUnavailable: 'Modpack のリリース情報を取得できません',
        forge: 'NeoForge',
        forgeDownload: 'NeoForge をダウンロード',
        mod: 'Mod パック',
        modDownload: 'Mod パックをダウンロード',
        modUpdatedAt: (date) => `更新日: ${date}`,
        modpackRepository: 'GitHub で Mod パックのリポジトリを表示',
    },
    metrics: {
        exporterTitle: 'サーバーメトリクス (mc-exporter)',
        modTitle: 'Mod メトリクス',
        loading: '読み込み中…',
        empty: '利用可能なメトリクスがありません',
        errorLoading: 'メトリクスの読み込みに失敗しました',
        stale: '更新に失敗しました。最後に取得したデータを表示しています。',
        retry: '再試行',
        gauge: 'ゲージ',
        counter: 'カウンター',
        unknown: '不明',
        topOf: (shown, total) => `上位 ${shown} / 全 ${total}`,
    },
    storage: {
        total: '在庫総数',
        overview: '在庫全体の推移',
        changes: '変化量を表示',
        intervals: ['1 分ごと', '5 分ごと', '1 時間ごと'],
        title: '物流ネットワーク在庫',
        searchPlaceholder: 'アイテム名または ID で検索…',
        topNTitle: (n) => `在庫トップ ${n}`,
        item: 'アイテム',
        amount: '数量',
        network: 'ネットワーク',
        noData: '在庫データがありません',
        noMatches: '該当するアイテムはありません',
        allNetworks: 'すべてのネットワーク',
        allItems: 'アイテム一覧',
        closeTrend: '一覧に戻る',
        prevPage: '前へ',
        nextPage: '次へ',
        legendPage: '凡例のページ',
        netChange: 'の増減',
        trendLabel: (item) => `${item} の在庫推移`,
        totalItems: (n) => `${n} 種類のアイテム`,
    },
    activity: {
        title: 'プレイヤーのオンライン時間',
        zoomIn: '時間軸を拡大',
        zoomOut: '時間軸を縮小',
        sampling:
            '初期表示は 15 分間です。ドラッグで移動、スクロールで拡大・縮小し、バーを選ぶと時刻を確認できます。青は同時にオンラインだった区間です。',
        empty: '直近 7 日間にオンラインのプレイヤーは観測されませんでした。',
    },
    history: {
        range1h: '直近 1 時間',
        range24h: '直近 24 時間',
        range7d: '直近 7 日',
        notConfigured: 'Prometheus が未設定です（PROM_URL を設定してください）',
        loadFailed: '履歴データの取得に失敗しました',
        noSeries: 'データがありません',
    },
    common: {
        refresh: '更新',
        lastUpdated: (s) => `${s} に更新`,
        copy: 'コピー',
        copied: 'コピーしました',
    },
}

export const MESSAGES: Record<Locale, Messages> = { zh, en, ja }

export const detectLocale = (input: string | null | undefined): Locale => {
    if (!input) return 'zh'
    const lower = input.toLowerCase()
    if (lower.startsWith('en')) return 'en'
    if (lower.startsWith('ja') || lower.startsWith('jp')) return 'ja'
    if (lower.startsWith('zh')) return 'zh'
    return 'zh'
}
