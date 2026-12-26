# PastePulse

Real-time PC and laptop thermal paste health checker — private, accurate, and runs locally on your device.

### Open the app: **[https://thefayid.github.io/PastePulse/](https://thefayid.github.io/PastePulse/)**

Everything you need — **live scanning, setup instructions, history, comparison, and downloadable reports** — is built right into the website.

---

## Quick Start

1. Open **[https://thefayid.github.io/PastePulse/](https://thefayid.github.io/PastePulse/)**.
2. Click **Download Windows Agent (.exe)** and run it (accept the Administrator prompt).
3. *(First time only, for full CPU °C / core deltas / wattage)* Run once in Administrator PowerShell:
   ```powershell
   winget install namazso.PawnIO
   ```
4. Click **Allow** when your browser asks for local network access, then click **Start 60s Scan**.

---

## Highlights

- **Real Hardware Data** — zero fake or estimated temperatures; missing sensors show `—`.
- **100% Local & Private** — runs strictly on `127.0.0.1`; nothing is uploaded anywhere.
- **Full Diagnostics** — CPU package °C, per-core delta, GPU core & hotspot Δ, wattage, running apps, scan history, and before/after comparison.

---

## For Developers

```bash
npm install
npm run dev      # Start local web dev server
npm test         # Run unit tests
npm run build    # Build production dist/
```

The C#/.NET 8 companion agent (`agent-dotnet/`, bundling `LibreHardwareMonitorLib`) is built and released automatically on every `v*` tag push via GitHub Actions. An optional Python source agent is also available in `agent/`.
