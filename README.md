# SolBasis — Solana Perp Funding, Basis & Risk Monitor

Built for the **Long Tail: Trading & Financial Markets with CoinGecko Data** Solana hackathon.

SolBasis helps Solana traders, delta-neutral LPs, and treasuries monitor perpetual funding rates, spot-vs-perp basis in bps, open interest concentration, and cross-venue spreads across CoinGecko-covered derivatives venues.

## How CoinGecko API is used
- Queries `GET /api/v3/derivatives?include_tickers=unexpired` for live perpetual mark prices, index prices, 8-hour funding rates, open interest, and 24h volume.
- Queries `GET /api/v3/simple/price` for live CoinGecko spot reference prices across `SOL`, `JUP`, `BONK`, `WIF`, and `RAY`.
- Computes spot-vs-perp basis (bps), annualized funding APR, cross-venue spreads, and carry sizing with explicit divergence alerts.
- Data provided by [CoinGecko](https://www.coingecko.com/).

## How Solana is used
- Queries Solana Mainnet JSON-RPC (`getSlot`) to anchor perp/spot basis snapshots to live Solana slot height.

## Screenshots

![Overview](docs/screenshots/01-overview.png)
![Venue Basis](docs/screenshots/02-venues.png)
![Alerts and Carry](docs/screenshots/03-alerts.png)
![Tests and CI](docs/screenshots/04-tests.png)

## Setup & Usage
```bash
cp .env.example .env
npm test
npm run scan -- --asset SOL --basis-bps 15
```
