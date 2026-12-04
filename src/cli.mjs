#!/usr/bin/env node
import {
  fetchDerivativesTickers,
  fetchSpotReference,
  fetchSolanaSlot,
  analyzeBasisAndFunding,
} from "./core.mjs";

function getFlag(args, name, fallback) {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

async function main() {
  const args = process.argv.slice(2);
  const asset = getFlag(args, "--asset", "SOL");
  const basisAlertBps = Number(getFlag(args, "--basis-bps", "25"));
  const asJson = args.includes("--json");

  const [tickers, spot, slot] = await Promise.all([
    fetchDerivativesTickers(),
    fetchSpotReference(),
    fetchSolanaSlot(),
  ]);

  const report = analyzeBasisAndFunding(tickers, spot, { asset, basisAlertBps });
  if (asJson) {
    console.log(JSON.stringify({ ...report, solanaSlot: slot }, null, 2));
    return;
  }

  console.log(`=== SolBasis Monitor: ${report.asset} | Spot $${report.spotUsd} | Solana Slot ${slot} ===`);
  console.log(`Venues: ${report.venueCount} | Total OI: $${Math.round(report.totalOpenInterestUsd).toLocaleString("en-US")} | Cross-Venue Spread: ${report.crossVenueSpreadBps} bps`);
  for (const v of report.venues.slice(0, 6)) {
    console.log(`  - ${v.market} (${v.symbol}): $${v.perpPriceUsd} | Basis ${v.spotBasisBps} bps | Funding ${v.funding8hPct}% (${v.annualFundingPct}% APR) | OI $${Math.round(v.openInterestUsd).toLocaleString("en-US")}`);
  }
  console.log(`Alerts (${report.alerts.length}):`);
  for (const a of report.alerts.slice(0, 5)) {
    console.log(`  [${a.type}] ${a.detail}`);
  }
  console.log(report.attribution);
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
