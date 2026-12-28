# Saudi chart feed

The independent `saudi-sectors-charts` Worker serves read-only Saudi candles from Yahoo Finance.
Deploy from the repository root with `wrangler deploy --config worker/chart/wrangler.toml`.
The configured origin is PortalNode GitHub Pages. A localhost origin is also accepted for preview.
No API keys, KV namespaces or scheduled triggers are required.

Use `GET /bars?symbol=2222&interval=1m`. Symbols are four-digit Saudi listings or TASI.
The response contains `symbol`, `interval`, `asOf` (the exchange quote timestamp in Unix seconds)
and `bars` (Unix seconds, open, high, low, close, volume). The ranges are five sessions
for 1m and one month for 5m. The 1d response only returns the latest session.
Availability, timestamps and delays depend on the provider. Do not infer auction volume
from an intraday series. A closing price print may be reported with zero volume.

The browser polls the active symbol on a 15-second timer during the usual session and the delay window.
The edge cache retains validated responses for 14 seconds. The site checks the existing official
OHLC files every two minutes while awaiting a close. Only a newer verified file may advance the
archive in memory. No worker code writes to the repository. The stored five-minute series is
a fallback for five-minute and coarser resolutions. One minute requires the live endpoint.

Run `node --test scripts/*.test.mjs tests/*.test.mjs` before deploying. Verify a stock and TASI
on the technical page, including the clock, fullscreen, drawing positions and indicator panes.
The countdown uses ordinary Saudi market hours and excludes weekends, without a holiday calendar.
