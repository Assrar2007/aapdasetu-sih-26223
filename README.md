# AapdaSetu — Community Flood Preparedness & Response Prototype

**SIH Problem Statement 26223:** *"Student Innovation — Disaster management includes ideas related to risk mitigation, planning and management before, after or during a disaster."*

AapdaSetu is a local-first, offline-capable community flood preparedness and response prototype paired with a buildable low-cost ESP32 sensor-node design concept.

> **Important Prototype Notice:** AapdaSetu is a **student prototype and decision-support aid** — not an official flood forecasting system or emergency alert service. Human operator confirmation is strictly required before an event is promoted to a local confirmed alert state, and no external SMS/public broadcast channel is claimed or connected.

---

## Implemented vs. Proposed

| Component | Status | Notes |
|---|---|---|
| Local-first React + TypeScript web workspace (10 views) | **Implemented (Software)** | Persists in `localStorage`; works without any cloud API. |
| Deterministic sensor & alert simulator (6 scenarios) | **Implemented (Software)** | Every reading is stamped `SIMULATED`. |
| Human-in-the-loop incident review workflow | **Implemented (Software)** | Enforces `unreviewed → under_review → confirmed / rejected → resolved` with explicit checkbox. |
| Preparedness plan + editable 12×8 schematic map + JSON/print export | **Implemented (Software)** | Generic placeholders only; no real shelters or roads invented. |
| Community reporting + search/filter + offline local queue | **Implemented (Software)** | Sync actions are explicitly **SIMULATED**. |
| Recovery & resource task tracker | **Implemented (Software)** | Totals computed strictly from saved records. |
| Opt-in Web Serial adapter (`aapdasetu.telemetry/v1`) | **Implemented (Software)** | Safe permission/error handling; simulator stays available. |
| ESP32 sensor node (ultrasonic + rain gauge + LED/buzzer + OLED) | **Proposed (Hardware)** | Documented in Hardware Lab; **not yet assembled or field-tested**. |
| LoRa / Mesh / SMS / Cloud delivery | **Not implemented** | Not claimed as active anywhere in the prototype. |

---

## Stack & Architecture

- **Frontend:** Vite 6 + React 19 + TypeScript (strict mode) + `lucide-react`
- **Styling:** Custom calm, high-contrast civic design tokens (`src/styles/tokens.css`, `src/styles/app.css`) with print styles, visible focus rings, mobile drawer navigation, and `prefers-reduced-motion` support
- **Charts & Map:** Accessible custom SVG telemetry charts and editable 12×8 schematic grid map (zero heavy chart/map runtime dependencies)
- **Persistence:** `localStorage` with schema validation and safe fallback on malformed data
- **Testing:** Vitest unit tests covering simulator determinism, telemetry staleness/validity, review state machine, offline queue/conflicts, filtering, and import validation

```
src/
├── types/domain.ts         # Strict domain types & aapdasetu.telemetry/v1 contract
├── core/                   # Pure logic separated from UI
│   ├── constants.ts        # Synthetic demo thresholds, checklist, scenarios
│   ├── validation.ts       # Telemetry, threshold, report, plan, backup validators
│   ├── sensorAdapter.ts    # Health evaluation (valid/stale/invalid/missing/disconnected) + Web Serial parser
│   ├── simulator.ts        # Deterministic scenarios (baseline, rising_water, intense_rainfall, sensor_dropout, comm_loss, recovery)
│   ├── incidentWorkflow.ts # Human review state machine & timeline
│   ├── filtering.ts        # Pure report/incident search & filter helpers
│   ├── syncQueue.ts        # Local queue + simulated sync & conflict resolution
│   ├── persistence.ts      # localStorage hydration, save, clear, JSON export
│   ├── units.ts            # Metric (cm, mm/hr) & Imperial (in, in/hr) formatting
│   └── hardwareSpec.ts     # ESP32 pin table, BOM ("Cost to be researched"), staged build plan
├── state/AppContext.tsx    # App state, simulator interval, Web Serial reader
├── components/             # Layout, StatusBadge, TelemetryChart, SchematicMap, ConfirmDialog, EmptyState
└── pages/                  # 10 views (Dashboard, Preparedness, Incidents, Reporting, Simulator, Hardware Lab, Offline & Sync, Recovery, History, Settings)
```

---

## Local Run & Test Commands

```bash
npm install
npm run dev          # Start local dev server (http://localhost:5173)
npm run typecheck    # TypeScript strict typecheck (tsc --noEmit)
npm test             # Run Vitest unit tests (vitest run)
npm run build        # Production build (tsc -b && vite build)
```

---

## Versioned Hardware Protocol (`aapdasetu.telemetry/v1`)

Future ESP32 bench nodes send newline-delimited JSON at `115200` baud:

```json
{
  "schema": "aapdasetu.telemetry/v1",
  "nodeId": "ESP32-NODE-01",
  "sequence": 42,
  "timestamp": "2026-12-30T11:00:00.000Z",
  "source": "physical_device",
  "waterLevelCm": 38.4,
  "rainfallMmHr": 12.5,
  "batteryMv": 3980,
  "sensorFlags": {
    "waterOk": true,
    "rainOk": true,
    "commOk": true
  },
  "note": "Bench test reading — illustrative example only"
}
```

---

## Hardware Concept (Staged Build Plan)

1. **Stage 1 — Software Simulator (Implemented):** Validate protocol, stale/invalid handling, review workflow, and exports.
2. **Stage 2 — Safe Indoor Bench Test (Proposed):** Wire ESP32 + waterproof ultrasonic probe (with 1k/2k divider on 5V ECHO) + LEDs + buzzer over a dry indoor target.
3. **Stage 3 — Node Integration & Enclosure (Proposed):** Add rain-gauge pulse counter, optional SSD1306 OLED, regulated battery backup, IP65 enclosure with cable glands & drip loop.
4. **Stage 4 — Supervised Field Observation (Proposed):** Mount beside a supervised test drain with local permission and compare against ruler measurements.

All BOM costs are marked **"Cost to be researched"** until local vendor quotes are collected.

---

## SIH Demonstration Walkthrough

1. Open **Dashboard** in clearly labeled **SIMULATOR MODE**.
2. Open **Preparedness Plan**, edit a local label or toggle a route blocked/open on the prototype schematic map, and click **Save plan**.
3. Open **Sensor Simulator**, select **Rising Water**, and click **Start** (or **Step once**). Observe readings stamped `SIMULATED` and synthetic threshold crossing.
4. Open **Community Reports**, submit an observation, and confirm it appears as **COMMUNITY REPORT (Unverified)**.
5. Open **Incident Console**, select the auto-created `UNREVIEWED` incident, click **Start review**, tick the explicit human confirmation checkbox, and click **Confirm local alert**. Inspect the event timeline.
6. Return to **Sensor Simulator** and switch to **Communication Loss** or **Sensor Dropout** to demonstrate stale/invalid/disconnected handling (values never disguised as normal).
7. Open **Hardware Lab** to present the proposed ESP32 node, pin table, BOM, safe bench-test notes, and opt-in Web Serial adapter.
8. Open **History & Exports** and export a prototype JSON incident report (or print view).

---

## Limitations & Safety Notes

- Thresholds are synthetic defaults and require calibration with physical sensor placement and local authorities.
- No real geographic map data, shelters, phone numbers, rescue teams, or victim counts are included.
- Browser storage (`localStorage`) is local to the device and browser profile; export JSON backups before clearing browser data.
- Browser Web Serial requires a Chromium-based desktop browser and explicit user permission.
