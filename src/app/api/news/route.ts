import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"

// Local curated news catalog (no external API required).
// Categories: crypto | market | local
const CATALOG = [
  // crypto
  { id: "c1", category: "crypto", title: "Bitcoin Holds Above $63K as ETF Inflows Continue", source: "CryptoWire", url: "https://example.com/c1", description: "Spot Bitcoin ETFs see net inflows for the 4th consecutive session.", publishedAt: "2026-08-07T08:00:00Z" },
  { id: "c2", category: "crypto", title: "Ethereum Staking Yield Climbs After Pectra Upgrade", source: "ETHDaily", url: "https://example.com/c2", description: "Validator participation rises, smoothing issuance and fee burn dynamics.", publishedAt: "2026-08-07T06:30:00Z" },
  { id: "c3", category: "crypto", title: "Solana Outage Postmortem: Validator Coordination Improved", source: "SolanaMag", url: "https://example.com/c3", description: "Engineering team details how the latest fork reduces slot skew.", publishedAt: "2026-08-06T22:00:00Z" },
  { id: "c4", category: "crypto", title: "Stablecoin Supply Hits New All-Time High", source: "StableWatch", url: "https://example.com/c4", description: "USDT and USDC combined supply crosses $220B amid rising on-chain activity.", publishedAt: "2026-08-06T18:00:00Z" },
  { id: "c5", category: "crypto", title: "Layer-2 TVL Reaches $58B as Base and Arbitrum Lead", source: "L2Beat", url: "https://example.com/c5", description: "Rollup ecosystem grows as users seek lower fees.", publishedAt: "2026-08-06T14:00:00Z" },
  // market
  { id: "m1", category: "market", title: "S&P 500 Closes at Record High on Earnings Strength", source: "MarketPulse", url: "https://example.com/m1", description: "Index finishes up 0.6% as tech and industrials lead gains.", publishedAt: "2026-08-07T20:00:00Z" },
  { id: "m2", category: "market", title: "Nvidia Beats Estimates, Guides Higher on Data Center Demand", source: "EarningsToday", url: "https://example.com/m2", description: "Revenue up 78% YoY, with hyperscaler orders extending into 2027.", publishedAt: "2026-08-07T16:30:00Z" },
  { id: "m3", category: "market", title: "Fed Holds Rates, Signals Patience on Cuts", source: "FedWatch", url: "https://example.com/m3", description: "Central bank keeps benchmark range steady, citing labor market resilience.", publishedAt: "2026-08-07T14:00:00Z" },
  { id: "m4", category: "market", title: "Oil Slides as OPEC+ Weighs Output Increase", source: "EnergyDesk", url: "https://example.com/m4", description: "Brent crude falls 2.1% on supply outlook.", publishedAt: "2026-08-06T19:00:00Z" },
  { id: "m5", category: "market", title: "Dollar Strengthens Ahead of Payrolls Report", source: "FXDaily", url: "https://example.com/m5", description: "DXY touches 104.5 as traders position for labor data.", publishedAt: "2026-08-06T15:00:00Z" },
  // local
  { id: "l1", category: "local", title: "City Council Approves New Transit Funding Package", source: "CityDesk", url: "https://example.com/l1", description: "$240M allocated over five years for bus and light rail expansion.", publishedAt: "2026-08-07T10:00:00Z" },
  { id: "l2", category: "local", title: "Public Libraries Expand Weekend Hours", source: "CityDesk", url: "https://example.com/l2", description: "All 18 branches will open Saturdays starting September 1.", publishedAt: "2026-08-07T09:00:00Z" },
  { id: "l3", category: "local", title: "Local Startup Raises $15M Series A", source: "TechLocal", url: "https://example.com/l3", description: "Climate-tech company plans to double headcount by year-end.", publishedAt: "2026-08-06T17:00:00Z" },
  { id: "l4", category: "local", title: "Weekend Festival Expected to Draw 50K Visitors", source: "CityDesk", url: "https://example.com/l4", description: "Road closures announced for downtown corridor.", publishedAt: "2026-08-06T12:00:00Z" },
  { id: "l5", category: "local", title: "School District Adds Computer Science to K-8 Curriculum", source: "EduLocal", url: "https://example.com/l5", description: "Pilot program launches in 12 schools this fall.", publishedAt: "2026-08-05T20:00:00Z" },
]

export async function GET(req: Request) {
  try {
    await requireUser()
    const url = new URL(req.url)
    const category = url.searchParams.get("category") || "all"
    const q = (url.searchParams.get("q") || "").toLowerCase()
    let items = CATALOG
    if (category !== "all") items = items.filter((i) => i.category === category)
    if (q) items = items.filter((i) => i.title.toLowerCase().includes(q) || i.description.toLowerCase().includes(q))
    return NextResponse.json({ articles: items })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}
