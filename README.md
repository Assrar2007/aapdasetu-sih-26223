# AapdaSetu

A browser app that helps a local community team plan for floods, watch sensor readings, review reports and track recovery work, with or without an internet connection.

Built for Smart India Hackathon, problem statement 26223: "Student Innovation — Disaster management includes ideas related to risk mitigation, planning and management before, after or during a disaster."

**Live demo:** https://aapdasetu-sih-26223.vercel.app

> AapdaSetu is a student prototype and decision-support aid. It is not an official flood forecast or alert service. Sensor data in the demo comes from a simulator, and nothing is sent to SMS, public broadcast or any server.

## Why

When water starts rising in a neighbourhood, the people coordinating a response are usually working from phone calls, paper lists and whatever signal they have. We wanted one place where a ward or village team can keep its plan, see sensor readings, log what residents report, and make a human decision before anything is called an alert. It also had to keep working when the network drops.

## What you can do

- Keep a preparedness plan with an editable 12×8 schematic map (mark routes open or blocked), save revisions, compare them and export a checklist.
- Run the sensor simulator through six scenarios (baseline, rising water, intense rainfall, sensor dropout, communication loss, recovery). Every reading is stamped `SIMULATED`.
- Log community reports, which stay "Unverified" until someone reviews them, and move incidents through `unreviewed → under_review → confirmed / rejected → resolved`. Confirming needs an explicit checkbox and rejecting needs a reason.
- Work through five editable response playbooks and run tabletop drills with injects and an after-action review. Drill data is marked EXERCISE and kept apart from real incidents.
- Track resources and tasks by priority, zone and status, with a change history for each task.
- Check sensor health (stale, invalid, missing, disconnected), sequence gaps and a maintenance log, or connect a real device over Web Serial.
- Work offline: changes go into a local queue, and the Offline & Sync page lets you simulate conflicts and retries.

## How it works

Everything runs in the browser. State lives in `localStorage` under `aapdasetu_state_v1` (schema version 2); `src/core/migration.ts` upgrades older saved data and drops malformed entries with a warning. JSON backups go through the same validation before they replace anything.

Logic is kept in pure modules under `src/core/` (simulator, incident workflow, sync queue, validation, insights) and the pages only render it. Charts and the map are hand-written SVG, so there is no chart or map library.

History & Insights only counts saved records, shows the denominator, and hides rates when there are fewer than three records.

The Hardware Lab page describes a proposed ESP32 node (ultrasonic water level, rain gauge, LEDs, buzzer, optional OLED) with a pin table, a BOM marked "Cost to be researched" and a staged build plan. A device would send newline-delimited JSON at 115200 baud using the `aapdasetu.telemetry/v1` format defined in `src/types/domain.ts`.

## Tech stack

React 19 · TypeScript (strict) · Vite 6 · lucide-react · Vitest · plain CSS design tokens

## Run locally

```bash
npm install
npm run dev         # http://localhost:5173
npm test            # 40 Vitest unit tests
npm run typecheck
npm run build
```

No environment variables or API keys are needed.

## Project layout

```
src/core/        pure logic: simulator, incident workflow, sync queue, migration, insights
src/pages/       Overview, Plan, Incidents, Reports, Simulator, Hardware Lab, Sync, Recovery, History, Settings
src/features/    playbooks, drills, resources, sensor health, insights, plan revisions
src/state/       app state, simulator clock, Web Serial reader
src/__tests__/   unit tests
```

## Quick demo

1. Open **Sensor Simulator**, pick **Rising Water** and press **Start**.
2. Go to **Incident Console**, open the new `UNREVIEWED` incident, start a review, tick the confirmation box and confirm.
3. Switch the simulator to **Communication Loss** to see stale and disconnected readings flagged, not hidden.
4. Create a drill in **Drill & Scenarios**, release an inject, complete it and fill in the review. No incident is created.

## Status and limits

- The ESP32 node is a design only. It has not been built or field-tested.
- Thresholds are placeholder values and would need calibration with real sensors and local authorities.
- There is no real map data, shelters, phone numbers or rescue teams in the app.
- "Synced" is a simulated state. LoRa, mesh, SMS and cloud delivery are not implemented.
- Playbooks are generic checklists, not official procedures.
- Data stays in one browser profile, so export a backup before clearing browser data.
- Web Serial needs a Chromium-based desktop browser. There are unit tests but no end-to-end UI tests.

## Author

Mohammed Assrarullah ([@Assrar2007](https://github.com/Assrar2007)), B.Tech AI & Data Science, BSA Crescent Institute, Chennai.
