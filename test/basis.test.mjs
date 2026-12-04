import test from "node:test";
import assert from "node:assert/strict";
import { analyzeBasisAndFunding } from "../src/core.mjs";

const sampleSpot = { solana: { usd: 100.0 } };
const sampleTickers = [
  { market: "Binance (Futures)", symbol: "SOLUSDT", index_id: "SOL", price: "100.50", funding_rate: 0.01, open_interest: 500000000, volume_24h: 1200000000 },
  { market: "OKX (Futures)", symbol: "SOL-USDT-SWAP", index_id: "SOL", price: "100.00", funding_rate: 0.03, open_interest: 300000000, volume_24h: 800000000 },
];

test("computes spot basis in bps and annualized funding APR", () => {
  const res = analyzeBasisAndFunding(sampleTickers, sampleSpot, { asset: "SOL" });
  assert.equal(res.venues[0].spotBasisBps, 50);
  assert.equal(res.venues[1].annualFundingPct, 32.85);
});

test("detects BASIS_DIVERGENCE and EXTREME_FUNDING alerts", () => {
  const res = analyzeBasisAndFunding(sampleTickers, sampleSpot, { asset: "SOL", basisAlertBps: 25, fundingAnnualAlertPct: 25 });
  assert.ok(res.alerts.some((a) => a.type === "BASIS_DIVERGENCE"));
  assert.ok(res.alerts.some((a) => a.type === "EXTREME_FUNDING"));
});

test("computes cross-venue spread in bps and total open interest", () => {
  const res = analyzeBasisAndFunding(sampleTickers, sampleSpot, { asset: "SOL" });
  assert.equal(res.crossVenueSpreadBps, 50);
  assert.equal(res.totalOpenInterestUsd, 800000000);
});

test("includes CoinGecko attribution", () => {
  const res = analyzeBasisAndFunding(sampleTickers, sampleSpot, { asset: "SOL" });
  assert.ok(res.attribution.includes("CoinGecko"));
});
