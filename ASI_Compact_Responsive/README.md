# Deriv Scanner 1HZ100V (Volatility 100 1s) Single Bollinger B
Standalone static website using the original V10 engine and public market feed. No API token, real-money orders or database. Start a local server with `python -m http.server 8000` from this folder; open http://localhost:8000. For Netlify, extract the ZIP and upload the folder containing index.html, or publish this directory from Git. Open index.html directly (or serve via localhost/Netlify). The website automatically connects and starts paper scanning when live ticks arrive. Pause and Disconnect remain available; Reconnect starts scanning again. Direct file access requires a browser/network that permits the public WebSocket. Mobile browsers may suspend activity in the background. The feed requests 201 historical ticks and requires contiguous one-second ticks. Pause stops new signals; pending signals settle; disconnect cancels pending signals. CSV exports all settled/cancelled rows; the table displays the latest 200. Local storage is specific to the browser and website origin. Original BB5 risk gate retained even though redundant. Historical rate not verified. Broker connectivity must be checked after deployment. Tests: node --test tests/bollinger.test.js.

Trade History: use the top toolbar button to open the separate responsive dialog. Close or press Escape to return to the dashboard. Scanning continues while the dialog is open. The button shows the total record count; the table shows the latest 200 records and Export CSV retains all records.

## Professional dashboard edition
The independent dashboard uses a custom Canvas chart (area/line, 50/100/201 ticks, price/time axes, crosshair). Official Deriv SmartCharts and Quill Icons Park README files were reviewed through GitHub, but their React packages are not bundled: npm registry was unreachable in the build environment. References: https://github.com/deriv-com/deriv-smartcharts and https://github.com/deriv-com/quill-icons-park. This is not an official Deriv product. The existing public Deriv market feed and Bollinger engine remain unchanged. JavaScript syntax checks and both original engine tests passed; live broker connectivity and browser rendering were not verified in this environment.

## Signal alarm
Tap Alarm OFF to enable automatic sound for new live paper signals. Test alarm plays a sample without changing the toggle. Sound is off after reload; keep the page open and audio enabled. Browser or operating system background restrictions may prevent sound. No real-money execution is added.

## Dashboard redesign
Dark reference-inspired layout, responsive navigation and original Strategy B controls. No simulated random prices, fake balance or real orders added.

## Market Explorer
Fetches the public Deriv active_symbols catalog dynamically, with category and search filters. The selected chart uses its own read-only WebSocket, independently of Strategy B (fixed to 1HZ100V). Other symbols are view-only. Availability depends on the public API; closed markets may show historical data only. No real-money orders. Live browser/API integration has not been verified in this environment.

## Signal intelligence
Local descriptive analytics refresh on each accepted strategy tick. WIN/LOSS means, recent 20 outcomes, streaks and Wilson interval are computed from stored paper outcomes; cancelled outcomes are excluded. JSON export is available. No external AI model, prediction or broker execution. Strategy B is unchanged.

## Responsive UI update
Navy/emerald dashboard, collapsible mobile navigation, persistent light/dark preference, responsive metrics and chart, and horizontally scrollable data tables. Existing paper-trading engine, storage key and statistical calculations are unchanged. Run `node --test tests/*.test.js` to verify existing logic. Browser/device and live-feed validation is still required before deployment.
