// Market data layer — REAL live prices where a free public API exists,
// honestly-labeled simulation where it doesn't (blueprint §104: no fakery
// presented as real).
//
//  - Crypto: Binance public REST API (no key required) → source: "live"
//  - Stocks/FX: deterministic simulation, clearly labeled → source: "simulated"
//
// Server-side only. Prices are cached for 5s to stay well inside rate limits.

export interface Quote {
  symbol: string
  price: number
  changePct24h: number | null
  source: "live" | "simulated"
}

const CRYPTO_PAIRS: Record<string, string> = {
  BTC: "BTCUSDT", ETH: "ETHUSDT", SOL: "SOLUSDT", ADA: "ADAUSDT",
  DOGE: "DOGEUSDT", XRP: "XRPUSDT", BNB: "BNBUSDT", LINK: "LINKUSDT",
}

const SIM_SEED: Record<string, number> = {
  AAPL: 224, TSLA: 245, NVDA: 128, GOOGL: 165, MSFT: 420,
  SPY: 545, QQQ: 470,
}

export function listTradableSymbols(): { symbol: string; kind: "crypto" | "simulated" }[] {
  return [
    ...Object.keys(CRYPTO_PAIRS).map((s) => ({ symbol: s, kind: "crypto" as const })),
    ...Object.keys(SIM_SEED).map((s) => ({ symbol: s, kind: "simulated" as const })),
  ]
}

// ---- Live crypto prices (Binance) -------------------------------------------

let cryptoCache: { at: number; quotes: Map<string, Quote> } = { at: 0, quotes: new Map() }

async function fetchCryptoQuotes(): Promise<Map<string, Quote>> {
  if (Date.now() - cryptoCache.at < 5000 && cryptoCache.quotes.size > 0) {
    return cryptoCache.quotes
  }
  const pairs = Object.values(CRYPTO_PAIRS)
  const url = `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(pairs))}`
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) })
  if (!res.ok) throw new Error(`Binance API ${res.status}`)
  const data = (await res.json()) as { symbol: string; lastPrice: string; priceChangePercent: string }[]
  const bySymbol = new Map(data.map((d) => [d.symbol, d]))
  const quotes = new Map<string, Quote>()
  for (const [sym, pair] of Object.entries(CRYPTO_PAIRS)) {
    const t = bySymbol.get(pair)
    if (t) {
      quotes.set(sym, {
        symbol: sym,
        price: parseFloat(t.lastPrice),
        changePct24h: parseFloat(t.priceChangePercent),
        source: "live",
      })
    }
  }
  cryptoCache = { at: Date.now(), quotes }
  return quotes
}

function simulatedQuote(symbol: string): Quote {
  const base = SIM_SEED[symbol] ?? 100
  const t = Math.floor(Date.now() / 5000)
  const noise = Math.sin(t * 0.7 + symbol.length) * 0.012 + Math.sin(t * 0.21) * 0.008
  return {
    symbol,
    price: +(base * (1 + noise)).toFixed(4),
    changePct24h: null,
    source: "simulated",
  }
}

/** Get all quotes. Falls back to last cache (or sim) if Binance is down. */
export async function getAllQuotes(): Promise<Quote[]> {
  let crypto: Map<string, Quote>
  try {
    crypto = await fetchCryptoQuotes()
  } catch {
    crypto = cryptoCache.quotes // stale is better than fake — may be empty
  }
  const out: Quote[] = []
  for (const sym of Object.keys(CRYPTO_PAIRS)) {
    const q = crypto.get(sym)
    if (q) out.push(q)
  }
  for (const sym of Object.keys(SIM_SEED)) out.push(simulatedQuote(sym))
  return out
}

/** Get one price; returns null when a live symbol is unavailable (honest). */
export async function getQuote(symbol: string): Promise<Quote | null> {
  const s = symbol.toUpperCase()
  if (CRYPTO_PAIRS[s]) {
    try {
      const quotes = await fetchCryptoQuotes()
      return quotes.get(s) ?? null
    } catch {
      return cryptoCache.quotes.get(s) ?? null
    }
  }
  if (SIM_SEED[s]) return simulatedQuote(s)
  return null
}

/** Candlestick history for the chart (live for crypto, none for simulated). */
export async function getKlines(
  symbol: string,
  interval: string = "15m",
  limit: number = 96,
): Promise<{ time: number; open: number; high: number; low: number; close: number }[] | null> {
  const pair = CRYPTO_PAIRS[symbol.toUpperCase()]
  if (!pair) return null
  const safeInterval = ["1m", "5m", "15m", "1h", "4h", "1d"].includes(interval) ? interval : "15m"
  const res = await fetch(
    `https://api.binance.com/api/v3/klines?symbol=${pair}&interval=${safeInterval}&limit=${Math.min(limit, 200)}`,
    { signal: AbortSignal.timeout(6000) },
  )
  if (!res.ok) return null
  const raw = (await res.json()) as [number, string, string, string, string][]
  return raw.map((k) => ({
    time: k[0],
    open: parseFloat(k[1]),
    high: parseFloat(k[2]),
    low: parseFloat(k[3]),
    close: parseFloat(k[4]),
  }))
}
