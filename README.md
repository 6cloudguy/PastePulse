# PastePulse

Real-time PC and laptop thermal health diagnostics — combining a clean, privacy-first web dashboard with a lightweight, open-source local companion agent.

- **100% Real Telemetry** — zero synthetic readings or fake temperatures. Missing sensors display `—`, and incomplete scans return **Inconclusive** instead of a false healthy score.
- **100% Local & Private** — the agent binds strictly to `127.0.0.1:47321` (localhost only). No data leaves your computer.
- **GitHub Pages Ready** — static React + Vite frontend with automated deployment workflow (`.github/workflows/deploy.yml`).

---

## Features

- **Scanner** — Live telemetry dashboard with auto-connect, auto-detection of Intel/AMD CPU architectures (`TjMax`), duration presets (`30s` / `60s` / `120s`), guided `Idle → Load → Cool-down` scan, live chart, and top running processes (*is heat justified?*).
- **Diagnostic Report** — Health score gauge, evidence-grounded verdict, root-cause likelihood breakdown, `TjMax` reference line, per-core load chart (when exposed), prioritized next steps, JSON export, and print/PDF support.
- **History & Compare** — Automatically stores completed scans locally (`localStorage`). Select any two scans to compare **Before vs. After** servicing (`°C`, core delta, `°C/W`, spike & cool-down speed).
- **Sensor Setup** — Live checklist showing exactly which hardware sensors are active vs. blocked, plus copy-paste setup commands.

---

## Quick Start

### Windows (Recommended — One Download)
1. Install the Defender-safe **PawnIO** driver once (PowerShell as Administrator):
   ```powershell
   winget install namazso.PawnIO
   ```
2. Download **[PastePulseAgent.exe](https://github.com/thefayid/PastePulse/releases/latest/download/PastePulseAgent.exe)** and run it (accept the Administrator prompt).
3. Open **[https://thefayid.github.io/PastePulse/](https://thefayid.github.io/PastePulse/)**, click **Allow** for local network access, and run a **60s scan**!

### Developers / Linux (Python Source Agent)
```bash
pip install -r agent/requirements.txt
python agent/pastepulse_agent.py
```

### 2. Run the web dashboard locally
```bash
npm install
npm run dev
```
Open `http://localhost:5173/` — it connects to the local agent automatically.

---

## Sensor Support

| Sensor | Source | Admin Needed? |
| :--- | :--- | :---: |
| CPU load %, clocks & top running apps | `psutil` | No |
| NVIDIA GPU temp, power & utilization | `nvidia-smi` | No |
| CPU die °C, per-core Δ, watts, fan RPM, GPU hotspot | LibreHardwareMonitor / OpenHardwareMonitor WMI | Run LHM |
| Windows CPU thermal zone fallback | `MSAcpi_ThermalZoneTemperature` | Yes (Admin) |
| Linux CPU temp & fan RPM | `/sys/class/hwmon` | No |

---

## Scripts

```bash
npm test       # Run Vitest unit test suite
npm run lint   # Run oxlint
npm run build  # Type-check and build dist/
```

To package a standalone Windows executable for the agent:
```powershell
.\agent\build_exe.ps1
```

---

## Deploying to GitHub Pages

1. Push this repository to GitHub (`main` branch).
2. Open **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The included `.github/workflows/deploy.yml` builds and publishes `dist/` automatically on every push to `main`.

> **Note:** When using the HTTPS `github.io` site, click **Allow** if Chromium/Edge prompts for local network access to reach `ws://127.0.0.1:47321`.

---

## Limitations

Software telemetry infers cooling degradation from thermal patterns and cannot physically inspect thermal paste. Always verify findings with full sensors before opening a laptop or desktop.
