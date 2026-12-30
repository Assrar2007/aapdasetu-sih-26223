# AapdaSetu — Community Flood Preparedness & Response Prototype

**SIH Problem Statement 26223:** *"Student Innovation — Disaster management includes ideas related to risk mitigation, planning and management before, after or during a disaster."*

AapdaSetu is a local-first, offline-capable community flood preparedness and response prototype paired with a buildable low-cost ESP32 sensor-node design concept.

> **Important Prototype Notice:** AapdaSetu is a **student prototype and decision-support aid** — not an official flood forecasting system or emergency alert service. Human operator confirmation is strictly required before an event is promoted to a local confirmed alert state, and no external SMS/public broadcast channel is claimed or connected.

---

## Implemented vs. Proposed

| Component | Status | Notes |
|---|---|---|
| Local-first React + TypeScript web workspace (14 destinations in 4 groups) | **Implemented (Software)** | Persists in `localStorage`; works without any cloud API. Hash routes keep page, breadcrumbs, title and browser back/forward in sync. |
| Response Playbooks (5 editable prototype checklists) | **Implemented (Software)** | Generic role-based steps; **not official instructions** — must be reviewed by qualified local authorities. |
| Drill & Scenario Planner (tabletop exercises) | **Implemented (Software)** | All drill data is marked EXERCISE and stored apart from incidents/reports. |
| Resource Coordination (resources + task board) | **Implemented (Software)** | Nothing pre-seeded; totals come only from entered records; edits are queued offline. |
| Sensor Health & Maintenance | **Implemented (Software)** | Bench checklist defaults to *Not physically verified*; simulator data never counts as verification. |
| History & Insights | **Implemented (Software)** | Aggregates saved records only, shows denominators, hides rates below n = 3, excludes zone/reporter text. |
| Versioned plan revisions, completeness checks, checklist export | **Implemented (Software)** | Completeness checks only that fields are filled. |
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
- **Persistence:** `localStorage` (key `aapdasetu_state_v1`) holding `schemaVersion: 2`. `core/migration.ts` upgrades v1 data in place (adds playbooks, drills, resources, maintenance log, calibration checklist, plan revisions; adds `priority`/`taskType`/`history` to tasks), drops malformed entries in new collections and reports how many were skipped, and falls back to a clean state (with a visible warning) if core data is unreadable. Backup imports go through the same migration and only replace data after validation passes.
- **Testing:** Vitest unit tests (40) covering simulator determinism, telemetry staleness/validity, review state machine, offline queue/conflicts/retry, filtering, import validation, v1→v2 migration and malformed data, playbook progress/persistence, drill transitions and exercise separation, task filtering/resource totals, sensor-health states, dashboard aggregation, insights privacy and empty states, and hash routing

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
│   ├── migration.ts        # v1 → v2 migration + malformed-entry sanitising
│   ├── navigation.ts       # Grouped nav, hash routes (#/page/itemId), page titles
│   ├── playbooks.ts        # Playbook templates, progress, step edits
│   ├── drills.ts           # Drill state machine (draft→running⇄paused→completed), injects, AAR
│   ├── resources.ts        # Task filtering, resource totals, task change history
│   ├── sensorHealth.ts     # Node display state, battery bands, sequence gaps, bench verification
│   ├── insights.ts         # Privacy-aware aggregates with denominators
│   ├── dashboard.ts        # Overview aggregation
│   ├── planRevisions.ts    # Revisions, diff, completeness, checklist text
│   ├── units.ts            # Metric (cm, mm/hr) & Imperial (in, in/hr) formatting
│   └── hardwareSpec.ts     # ESP32 pin table, BOM ("Cost to be researched"), staged build plan
├── state/AppContext.tsx    # App state, simulator interval, Web Serial reader
├── components/             # Layout, StatusBadge, TelemetryChart, SchematicMap, ConfirmDialog, EmptyState
├── features/               # playbooks/, drills/, resources/ (TaskBoard shared with Recovery), sensorHealth/, insights/, plan/
└── pages/                  # Original views (Overview, Preparedness, Incidents, Reporting, Simulator, Hardware Lab, Offline & Sync, Recovery, History, Settings)
```

### Navigation

| Group | Destinations (route) |
|---|---|
| COMMAND | Overview `#/overview` · Incident Console `#/incidents/:id` · Community Reports `#/reports` |
| PLAN | Preparedness Plan `#/plan` · Drill & Scenarios `#/drills/:id` · Response Playbooks `#/playbooks/:id` |
| FIELD OPERATIONS | Sensor Simulator `#/simulator` · Sensor Health `#/sensor-health` · Resource Coordination `#/resources/:taskId` · Recovery `#/recovery` |
| RECORDS & SYSTEM | History & Insights `#/history` · Hardware Lab `#/hardware` · Offline & Sync `#/sync` · Settings `#/settings` |

```text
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

1. Open **Overview** in clearly labeled **SIMULATOR MODE**.
2. Open **Preparedness Plan**, edit a local label or toggle a route blocked/open on the prototype schematic map, and click **Save plan**.
3. Open **Sensor Simulator**, select **Rising Water**, and click **Start** (or **Step once**). Observe readings stamped `SIMULATED` and synthetic threshold crossing.
4. Open **Community Reports**, submit an observation, and confirm it appears as **COMMUNITY REPORT (Unverified)**.
5. Open **Incident Console**, select the auto-created `UNREVIEWED` incident, click **Start review**, tick the explicit human confirmation checkbox, and click **Confirm local alert**. Inspect the event timeline.
6. Return to **Sensor Simulator** and switch to **Communication Loss** or **Sensor Dropout** to demonstrate stale/invalid/disconnected handling (values never disguised as normal).
7. Open **Hardware Lab** to present the proposed ESP32 node, pin table, BOM, safe bench-test notes, and opt-in Web Serial adapter.
8. In the Incident Console, **Reject** or **Mark resolved** — a reason is required and shown in the record and in Insights.
9. Open **Response Playbooks → Rising water observation**, tick steps, add a note; progress shows on the Overview.
10. Open **Drill & Scenarios**, create a drill (fictional zone, roles, objectives, injects), Start → release an inject → log an action → Pause/Resume → Complete, then fill the after-action review. Note that no incident or report was created.
11. Open **Resource Coordination**, add a resource and a task, filter by priority/zone, change status, and expand the change history. The same task appears in **Recovery** if its type is Recovery.
12. Open **Sensor Health** to see node state, sequence gaps, the *Not physically verified* bench checklist, a maintenance log, and the packet validator.
13. Open **Offline & Sync**: simulate a conflict, open **Details**, resolve deliberately, retry a failed item.
14. Open **History & Insights** for aggregates (or the “not enough saved data” state) and export a JSON incident report.

---

## Limitations & Safety Notes

- Thresholds are synthetic defaults and require calibration with physical sensor placement and local authorities.
- No real geographic map data, shelters, phone numbers, rescue teams, or victim counts are included.
- Browser storage (`localStorage`) is local to the device and browser profile; export JSON backups before clearing browser data.
- Playbooks are generic prototype checklists, not official procedures. Drill data is fictional exercise data.
- Insights are descriptive counts from one browser's small local dataset; they make no predictive, probability, or coverage claims.
- Battery bands and the bench checklist are illustrative; **no physical sensor testing has been performed** for this repository.
- "Synced" queue items are a simulation state only; nothing is transmitted to any server or public alert channel.
- UI was smoke-tested in a Chromium browser (all 14 routes render, drill flow, back/forward); there are no automated component/E2E tests.
- Browser Web Serial requires a Chromium-based desktop browser and explicit user permission.
