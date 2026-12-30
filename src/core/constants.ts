import { createDefaultPlaybooks } from './playbooks';
import { createDefaultCalibrationChecklist } from './sensorHealth';
import type {
  AppDataState,
  ChecklistItem,
  PreparednessPlan,
  SimulatorScenarioId,
  ThresholdConfig,
} from '../types/domain';

export const APP_STORAGE_KEY = 'aapdasetu_state_v1';
export const TELEMETRY_SCHEMA_VERSION = 'aapdasetu.telemetry/v1';

/**
 * Illustrative, synthetic thresholds ONLY.
 * Must be calibrated with actual sensor placement and local authorities before any real use.
 */
export const DEFAULT_THRESHOLDS: ThresholdConfig = {
  waterWatchCm: 45,
  waterCrossedCm: 80,
  rainWatchMmHr: 25,
  rainCrossedMmHr: 50,
  staleAfterSeconds: 45,
  isSyntheticDefault: true,
  lastUpdatedAt: '2026-01-01T00:00:00.000Z',
  operatorNote:
    'Synthetic prototype defaults for demonstration only. Require local authority and sensor calibration.',
};

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  {
    id: 'chk-1',
    category: 'household_community',
    text: 'Confirm locally designated assembly point labels with community volunteers.',
    checked: false,
  },
  {
    id: 'chk-2',
    category: 'household_community',
    text: 'Review drainage clearing tasks before heavy rain season (do not assume cleared).',
    checked: false,
  },
  {
    id: 'chk-3',
    category: 'comm_loss',
    text: 'Document fallback face-to-face check-in location if mobile network or power fails.',
    checked: false,
  },
  {
    id: 'chk-4',
    category: 'comm_loss',
    text: 'Keep a printed copy of the current locality preparedness plan and contact roles.',
    checked: false,
  },
  {
    id: 'chk-5',
    category: 'accessibility',
    text: 'Identify households needing step-free routes, mobility aid support, or extra check-in time.',
    checked: false,
  },
  {
    id: 'chk-6',
    category: 'accessibility',
    text: 'Record plain-language landmark cues for routes instead of relying only on map pins.',
    checked: false,
  },
  {
    id: 'chk-7',
    category: 'essential_supplies',
    text: 'Check local availability of torch/batteries, potable water containers, and basic first-aid items.',
    checked: false,
  },
  {
    id: 'chk-8',
    category: 'essential_supplies',
    text: 'Keep important paper documents in a waterproof pouch and note local storage location.',
    checked: false,
  },
];

export function createStarterPlan(): PreparednessPlan {
  return {
    id: 'plan-template-1',
    name: 'Blank Locality Template (Editable Prototype)',
    localityLabel: 'Demo Locality (Replace with your locality name)',
    updatedAt: new Date().toISOString(),
    isPrototypeSchematic: true,
    notes:
      'Template uses generic placeholder labels only. Replace zones, assembly points, routes, contact roles, and shelter notes with verified local information.',
    zones: [
      {
        id: 'zone-a',
        name: 'Zone A (Low-lying)',
        riskNote: 'Editable placeholder zone near drainage channel.',
        gridX: 0,
        gridY: 4,
        gridW: 4,
        gridH: 4,
      },
      {
        id: 'zone-b',
        name: 'Zone B (Mid-slope)',
        riskNote: 'Editable placeholder residential lane.',
        gridX: 4,
        gridY: 2,
        gridW: 4,
        gridH: 6,
      },
      {
        id: 'zone-c',
        name: 'Zone C (Higher ground)',
        riskNote: 'Editable placeholder higher-ground area.',
        gridX: 8,
        gridY: 0,
        gridW: 4,
        gridH: 8,
      },
    ],
    locations: [
      {
        id: 'loc-sensor-1',
        kind: 'sensor_node',
        label: 'Proposed Node-01 (Schematic)',
        zone: 'Zone A (Low-lying)',
        notes: 'Proposed local sensor placement; no physical hardware installed.',
        accessibilityNote: 'Maintain safe access for inspection above high-water mark.',
        gridX: 1,
        gridY: 6,
      },
      {
        id: 'loc-asm-1',
        kind: 'assembly_point',
        label: 'Assembly Point 1 (Placeholder)',
        zone: 'Zone C (Higher ground)',
        notes: 'Enter locally verified open ground or courtyard here.',
        accessibilityNote: 'Verify step-free access locally.',
        gridX: 9,
        gridY: 2,
      },
      {
        id: 'loc-shelter-1',
        kind: 'shelter',
        label: 'Shelter Slot 1 (Unverified)',
        zone: 'Zone C (Higher ground)',
        notes: 'No real shelter entered. Add local capacity and permission notes manually.',
        accessibilityNote: 'To be confirmed locally.',
        gridX: 10,
        gridY: 5,
      },
    ],
    routes: [
      {
        id: 'route-1',
        name: 'Primary Schematic Route (A -> C)',
        fromLabel: 'Zone A (Low-lying)',
        toLabel: 'Assembly Point 1 (Placeholder)',
        statusNote: 'Prototype schematic path — verify road condition on ground.',
        blocked: false,
        waypoints: [
          { x: 2, y: 6 },
          { x: 5, y: 5 },
          { x: 7, y: 3 },
          { x: 9, y: 2 },
        ],
      },
      {
        id: 'route-2',
        name: 'Alternate Schematic Route (B -> Shelter)',
        fromLabel: 'Zone B (Mid-slope)',
        toLabel: 'Shelter Slot 1 (Unverified)',
        statusNote: 'Prototype alternate path — verify lighting and drainage.',
        blocked: false,
        waypoints: [
          { x: 5, y: 6 },
          { x: 8, y: 6 },
          { x: 10, y: 5 },
        ],
      },
    ],
    contactRoles: [
      {
        id: 'role-1',
        roleTitle: 'Community Coordinator Role',
        localLabel: '(Enter locally assigned label)',
        responsibility: 'Reviews incoming reports and confirms incidents before sharing locally.',
        note: 'Do not store sensitive personal data here.',
      },
      {
        id: 'role-2',
        roleTitle: 'Sensor Node Caretaker Role',
        localLabel: '(Enter locally assigned label)',
        responsibility: 'Checks proposed node enclosure, power, and bench-test status.',
        note: 'Safety first: do not inspect during active flooding.',
      },
    ],
    checklist: DEFAULT_CHECKLIST.map((item) => ({ ...item })),
  };
}

export function createInitialAppState(): AppDataState {
  const starterPlan = createStarterPlan();
  return {
    schemaVersion: 2,
    playbooks: createDefaultPlaybooks(),
    drills: [],
    resources: [],
    maintenanceLog: [],
    calibrationChecklist: createDefaultCalibrationChecklist(),
    planRevisions: [],
    activePlanId: starterPlan.id,
    plans: [starterPlan],
    incidents: [],
    reports: [],
    recoveryTasks: [],
    syncQueue: [],
    telemetryHistory: [],
    thresholds: { ...DEFAULT_THRESHOLDS },
    settings: {
      unitPreference: 'metric',
      operatorLabel: 'Operator-1 (Local)',
      retentionNote:
        'All records are stored locally in this browser (localStorage). Clearing browser data or using Clear All Data removes them permanently unless exported.',
      simulateOffline: false,
    },
  };
}

export interface ScenarioMeta {
  id: SimulatorScenarioId;
  label: string;
  description: string;
  totalSteps: number;
}

export const SIMULATOR_SCENARIOS: ScenarioMeta[] = [
  {
    id: 'baseline',
    label: 'Baseline (Normal)',
    description: 'Steady low water level and light/no rainfall. All simulated flags healthy.',
    totalSteps: 10,
  },
  {
    id: 'rising_water',
    label: 'Rising Water',
    description: 'Deterministic ramp from normal -> watch -> water threshold crossed.',
    totalSteps: 12,
  },
  {
    id: 'intense_rainfall',
    label: 'Intense Rainfall',
    description: 'Rapid rainfall spike crossing watch and threshold levels with moderate water rise.',
    totalSteps: 12,
  },
  {
    id: 'sensor_dropout',
    label: 'Sensor Dropout',
    description: 'Water sensor fails to report (null/invalid flag) while rain sensor remains active.',
    totalSteps: 10,
  },
  {
    id: 'comm_loss',
    label: 'Communication Loss',
    description: 'Node stops sending updates so readings age into a stale/disconnected state.',
    totalSteps: 10,
  },
  {
    id: 'recovery',
    label: 'Post-Peak Recovery',
    description: 'Receding water level and tapering rainfall back toward baseline.',
    totalSteps: 10,
  },
];

export const REPORT_TYPE_LABELS = {
  observation: 'Local observation',
  blocked_route: 'Blocked route',
  urgent_assistance: 'Urgent assistance need',
  infrastructure_issue: 'Infrastructure issue',
} as const;

export const INCIDENT_STATUS_LABELS = {
  unreviewed: 'Unreviewed',
  under_review: 'Under review',
  confirmed: 'Confirmed',
  rejected: 'Rejected',
  resolved: 'Resolved',
} as const;

export const RECOVERY_CATEGORY_LABELS = {
  infrastructure_damage: 'Infrastructure damage',
  assistance_request: 'Assistance request',
  cleanup_task: 'Cleanup task',
} as const;

export const RECOVERY_STATUS_LABELS = {
  open: 'Open',
  in_progress: 'In progress',
  completed: 'Completed',
  deferred: 'Deferred',
} as const;
