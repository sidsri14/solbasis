const ASSET_TO_CG_ID = {
  SOL: "solana",
  JUP: "jupiter-exchange-solana",
  BONK: "bonk",
  WIF: "dogwifcoin",
  RAY: "raydium",
};

const DEFAULT_SOLANA_RPC = "https://api.mainnet-beta.solana.com";

export async function fetchDerivativesTickers(apiKey = process.env.COINGECKO_API_KEY) {
  const base = apiKey ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
  const headers = apiKey ? { "x-cg-pro-api-key": apiKey } : {};
  const res = await fetch(`${base}/derivatives?include_tickers=unexpired`, { headers });
  if (!res.ok) throw new Error(`CoinGecko derivatives error ${res.status}`);
  return res.json();
}

export async function fetchSpotReference(apiKey = process.env.COINGECKO_API_KEY) {
  const base = apiKey ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
  const headers = apiKey ? { "x-cg-pro-api-key": apiKey } : {};
  const ids = Object.values(ASSET_TO_CG_ID).join(",");
  const res = await fetch(`${base}/simple/price?ids=${ids}&vs_currencies=usd`, { headers });
  if (!res.ok) throw new Error(`CoinGecko simple/price error ${res.status}`);
  return res.json();
}

export async function fetchSolanaSlot(rpcUrl = process.env.SOLANA_RPC_URL || DEFAULT_SOLANA_RPC) {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSlot" }),
  });
  const json = await res.json();
  return json.result ?? null;
}

export function analyzeBasisAndFunding(
  tickers = [],
  spotPrices = {},
  { asset = "SOL", basisAlertBps = 25, fundingAnnualAlertPct = 25 } = {}
) {
  const sym = asset.toUpperCase();
  const cgId = ASSET_TO_CG_ID[sym] || "solana";
  const spotUsd = Number(spotPrices?.[cgId]?.usd ?? 0);

  const matching = (tickers || [])
    .filter((t) => {
      const idx = (t.index_id || "").toUpperCase();
      const s = (t.symbol || "").toUpperCase();
      return idx === sym || s.startsWith(sym + "USDT") || s.startsWith(sym + "-USDT") || s.startsWith(sym + "_USDT");
    })
    .map((t) => {
      const perpPrice = Number(t.price || 0);
      const funding8hPct = Number(t.funding_rate ?? 0);
      const annualFundingPct = funding8hPct * 3 * 365;
      const spotBasisBps = spotUsd > 0 && perpPrice > 0 ? ((perpPrice - spotUsd) / spotUsd) * 10000 : null;
      return {
        market: t.market,
        symbol: t.symbol,
        perpPriceUsd: perpPrice,
        indexPriceUsd: t.index ? Number(t.index) : null,
        spotBasisBps: spotBasisBps !== null ? Number(spotBasisBps.toFixed(2)) : null,
        funding8hPct: Number(funding8hPct.toFixed(4)),
        annualFundingPct: Number(annualFundingPct.toFixed(2)),
        openInterestUsd: Number(t.open_interest || 0),
        volume24hUsd: Number(t.volume_24h || 0),
      };
    })
    .filter((v) => v.perpPriceUsd > 0)
    .sort((a, b) => b.openInterestUsd - a.openInterestUsd);

  const prices = matching.map((m) => m.perpPriceUsd);
  const minP = prices.length ? Math.min(...prices) : 0;
  const maxP = prices.length ? Math.max(...prices) : 0;
  const crossVenueSpreadBps = minP > 0 ? Number((((maxP - minP) / minP) * 10000).toFixed(2)) : 0;
  const totalOpenInterestUsd = matching.reduce((s, m) => s + m.openInterestUsd, 0);

  const alerts = [];
  for (const v of matching) {
    if (v.spotBasisBps !== null && Math.abs(v.spotBasisBps) >= basisAlertBps) {
      alerts.push({
        type: "BASIS_DIVERGENCE",
        venue: v.market,
        detail: `${v.market} (${v.symbol}) trades at ${v.spotBasisBps} bps vs CoinGecko spot ($${spotUsd}).`,
      });
    }
    if (Math.abs(v.annualFundingPct) >= fundingAnnualAlertPct) {
      alerts.push({
        type: "EXTREME_FUNDING",
        venue: v.market,
        detail: `${v.market} annualized funding is ${v.annualFundingPct}% (${v.funding8hPct}% / 8h).`,
      });
    }
  }
  if (crossVenueSpreadBps >= basisAlertBps) {
    alerts.push({
      type: "CROSS_VENUE_SPREAD",
      venue: "Multi-Venue",
      detail: `Perp spread across venues is ${crossVenueSpreadBps} bps ($${minP} to $${maxP}).`,
    });
  }

  return {
    asset: sym,
    spotUsd,
    venueCount: matching.length,
    totalOpenInterestUsd,
    crossVenueSpreadBps,
    venues: matching,
    alerts,
    attribution: "Data provided by CoinGecko (https://www.coingecko.com/)",
  };
}
