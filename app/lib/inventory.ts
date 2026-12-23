import type { MetricFamily } from '@/app/lib/prom-parser'

export const STORAGE_METRIC = 'minecraft_create_storage_item_count'

export interface InventoryItem {
    id: string
    name: string
    amount: number
}

interface StockSample extends InventoryItem {
    network: string
}

export const readStockSamples = (families: MetricFamily[] | null): StockSample[] => {
    const samples = families?.find((family) => family.name === STORAGE_METRIC)?.samples ?? []
    return samples.flatMap(({ labels, value }) =>
        labels.item_id && Number.isFinite(value) && value >= 0
            ? [
                  {
                      id: labels.item_id,
                      name: labels.item_name || labels.item_id,
                      network: labels.network ?? '',
                      amount: value,
                  },
              ]
            : [],
    )
}

export const summarizeInventory = (samples: StockSample[], network: string): InventoryItem[] => {
    const items = new Map<string, InventoryItem>()
    for (const sample of samples) {
        if (network && sample.network !== network) continue
        const item = items.get(sample.id)
        if (item) {
            item.amount += sample.amount
            if (item.name === item.id) item.name = sample.name
        } else {
            items.set(sample.id, { id: sample.id, name: sample.name, amount: sample.amount })
        }
    }
    return [...items.values()]
}
