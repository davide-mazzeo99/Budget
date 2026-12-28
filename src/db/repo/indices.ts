import { db } from '@/db/db'
import { makeId } from '@/lib/id'
import type { MarketIndex } from '@/types'

/**
 * Indici italiani e mondiali più comuni, come punto di partenza: il ticker resta modificabile a
 * mano dalla pagina Mercati, non viene cercato o verificato da nessuna API.
 */
const DEFAULT_INDICES: Array<Pick<MarketIndex, 'name' | 'ticker' | 'region'>> = [
  { name: 'FTSE MIB', ticker: 'FTSEMIB', region: 'italia' },
  { name: 'S&P 500', ticker: 'SPX', region: 'mondo' },
  { name: 'Dow Jones', ticker: 'DJI', region: 'mondo' },
  { name: 'Nasdaq Composite', ticker: 'IXIC', region: 'mondo' },
  { name: 'DAX (Germania)', ticker: 'DAX', region: 'mondo' },
  { name: 'FTSE 100 (Regno Unito)', ticker: 'UKX', region: 'mondo' },
  { name: 'Euro Stoxx 50', ticker: 'STOXX50E', region: 'mondo' },
  { name: 'Nikkei 225 (Giappone)', ticker: 'N225', region: 'mondo' },
]

/**
 * Crea la lista di indici di default alla prima apertura della pagina Mercati. La transazione
 * serializza il check-e-scrivi contro chiamate concorrenti (es. React StrictMode che monta due
 * volte in sviluppo, o due tab aperte sulla stessa app), altrimenti entrambe leggerebbero
 * "count=0" prima che la prima scrittura sia commit, duplicando i default.
 */
export async function ensureDefaultIndices(): Promise<void> {
  await db.transaction('rw', db.marketIndices, async () => {
    const count = await db.marketIndices.count()
    if (count > 0) return
    const rows: MarketIndex[] = DEFAULT_INDICES.map((def) => ({
      id: makeId(),
      ...def,
      currentPrice: null,
      changePercent: null,
    }))
    await db.marketIndices.bulkAdd(rows)
  })
}

export async function listIndices(): Promise<MarketIndex[]> {
  return db.marketIndices.toArray()
}

export async function updateIndexTicker(id: string, ticker: string): Promise<void> {
  await db.marketIndices.update(id, { ticker: ticker.trim(), currentPrice: null, changePercent: null })
}

export async function addIndex(input: Pick<MarketIndex, 'name' | 'ticker' | 'region'>): Promise<MarketIndex> {
  const index: MarketIndex = { id: makeId(), ...input, currentPrice: null, changePercent: null }
  await db.marketIndices.add(index)
  return index
}

export async function deleteIndex(id: string): Promise<void> {
  await db.marketIndices.delete(id)
}
