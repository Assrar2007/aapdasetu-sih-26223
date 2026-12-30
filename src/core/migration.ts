import { createDefaultPlaybooks } from './playbooks';
import { createDefaultCalibrationChecklist } from './sensorHealth';
import type {
  AppDataState,
  CalibrationItem,
  DrillRecord,
  MaintenanceEntry,
  Playbook,
  PlanRevision,
  RecoveryTask,
  ResourceRecord,
} from '../types/domain';

export const CURRENT_SCHEMA_VERSION = 2 as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Keep entries that are objects with a string id; count dropped entries. */
function sanitize<T>(list: unknown, check: (x: Record<string, unknown>) => boolean, fix: (x: Record<string, unknown>) => T, dropped: { n: number }): T[] {
  const out: T[] = [];
  for (const x of arr(list)) {
    if (isObj(x) && typeof x.id === 'string' && check(x)) out.push(fix(x));
    else dropped.n += 1;
  }
  return out;
}

const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const TASK_TYPES = ['response', 'recovery', 'logistics', 'maintenance'];

function fixTask(x: Record<string, unknown>): RecoveryTask {
  const t = x as unknown as RecoveryTask;
  return {
    ...t,
    title: str(x.title, 'Untitled task'),
    zone: str(x.zone, 'Unassigned'),
    assigneeLabel: str(x.assigneeLabel, 'Unassigned'),
    notes: str(x.notes),
    taskType: TASK_TYPES.includes(x.taskType as string) ? t.taskType : 'recovery',
    priority: PRIORITIES.includes(x.priority as string) ? t.priority : 'medium',
    history: Array.isArray(x.history) ? t.history : [],
  };
}

export interface MigrationResult {
  ok: boolean;
  state?: AppDataState;
  errors: string[];
  notes: string[];
}

/**
 * Migrates a parsed v1 or v2 state into the current shape. Core v1 fields must be present; new v2
 * collections fall back to safe defaults. Malformed entries inside new collections are dropped (and counted).
 */
export function migrateAppState(raw: unknown): MigrationResult {
  const errors: string[] = [];
  const notes: string[] = [];
  if (!isObj(raw)) return { ok: false, errors: ['Stored data is not a JSON object.'], notes };
  const version = raw.schemaVersion;
  if (version !== 1 && version !== 2) {
    return { ok: false, errors: [`Unsupported schemaVersion ${String(version)}. Expected 1 or 2.`], notes };
  }
  if (!Array.isArray(raw.plans) || raw.plans.length === 0) errors.push('Data must contain at least one preparedness plan.');
  for (const k of ['incidents', 'reports', 'recoveryTasks', 'syncQueue']) {
    if (!Array.isArray(raw[k])) errors.push(`Data must contain a "${k}" array.`);
  }
  if (!isObj(raw.thresholds)) errors.push('Data must contain a "thresholds" object.');
  if (!isObj(raw.settings)) errors.push('Data must contain a "settings" object.');
  if (errors.length) return { ok: false, errors, notes };

  if (version === 1) notes.push('Migrated local data from schema v1 to v2 (new playbooks, drills, resources, and sensor maintenance stores added).');

  const dropped = { n: 0 };
  const playbooks = sanitize<Playbook>(raw.playbooks, (x) => Array.isArray(x.steps), (x) => x as unknown as Playbook, dropped);
  const drills = sanitize<DrillRecord>(
    raw.drills,
    (x) => typeof x.status === 'string' && Array.isArray(x.log),
    (x) => ({ ...(x as unknown as DrillRecord), isExercise: true }),
    dropped
  );
  const resources = sanitize<ResourceRecord>(
    raw.resources,
    (x) => typeof x.quantity === 'number' && Number.isFinite(x.quantity),
    (x) => x as unknown as ResourceRecord,
    dropped
  );
  const maintenanceLog = sanitize<MaintenanceEntry>(raw.maintenanceLog, (x) => typeof x.timestamp === 'string', (x) => x as unknown as MaintenanceEntry, dropped);
  const calibration = sanitize<CalibrationItem>(raw.calibrationChecklist, (x) => typeof x.label === 'string', (x) => x as unknown as CalibrationItem, dropped);
  const planRevisions = sanitize<PlanRevision>(raw.planRevisions, (x) => isObj(x.snapshot) && typeof x.planId === 'string', (x) => x as unknown as PlanRevision, dropped);
  const recoveryTasks = sanitize<RecoveryTask>(raw.recoveryTasks, () => true, fixTask, dropped);
  if (dropped.n > 0) notes.push(`${dropped.n} malformed stored entr${dropped.n === 1 ? 'y was' : 'ies were'} skipped.`);

  const state = {
    ...(raw as unknown as AppDataState),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    telemetryHistory: arr(raw.telemetryHistory) as AppDataState['telemetryHistory'],
    recoveryTasks,
    playbooks: playbooks.length ? playbooks : createDefaultPlaybooks(),
    drills,
    resources,
    maintenanceLog,
    calibrationChecklist: calibration.length ? calibration : createDefaultCalibrationChecklist(),
    planRevisions,
  } as AppDataState;
  return { ok: true, state, errors: [], notes };
}
