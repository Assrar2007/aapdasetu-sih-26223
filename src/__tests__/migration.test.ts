import { describe, expect, it } from 'vitest';
import { migrateAppState } from '../core/migration';
import { createInitialAppState } from '../core/constants';
import { validateAppStateImport } from '../core/validation';
import { parseHash, buildHash } from '../core/navigation';
import { retrySyncQueueItem, runSimulatedSync, enqueueSyncItem, resolveSyncConflict } from '../core/syncQueue';

function v1State() {
  const s = createInitialAppState() as unknown as Record<string, unknown>;
  for (const k of ['playbooks', 'drills', 'resources', 'maintenanceLog', 'calibrationChecklist', 'planRevisions']) delete s[k];
  s.schemaVersion = 1;
  s.recoveryTasks = [{ id: 'rec-1', category: 'cleanup_task', title: 'Old', zone: 'Z', assigneeLabel: 'A', status: 'open', notes: '', createdAt: 'x', updatedAt: 'x' }];
  return s;
}

describe('persistence migration', () => {
  it('migrates v1 data to v2 with safe defaults and task fields', () => {
    const res = migrateAppState(v1State());
    expect(res.ok).toBe(true);
    expect(res.state!.schemaVersion).toBe(2);
    expect(res.state!.playbooks).toHaveLength(5);
    expect(res.state!.calibrationChecklist.every((c) => c.state === 'not_physically_verified')).toBe(true);
    expect(res.state!.drills).toEqual([]);
    expect(res.state!.recoveryTasks[0]).toMatchObject({ priority: 'medium', taskType: 'recovery', history: [] });
    expect(res.notes.join(' ')).toMatch(/v1 to v2/);
  });

  it('rejects malformed or unknown data instead of crashing', () => {
    expect(migrateAppState(null).ok).toBe(false);
    expect(migrateAppState('nope').ok).toBe(false);
    expect(migrateAppState({ schemaVersion: 3 }).ok).toBe(false);
    expect(migrateAppState({ schemaVersion: 2, plans: [] }).ok).toBe(false);
    expect(validateAppStateImport({ ...v1State(), thresholds: { waterWatchCm: -1 } }).ok).toBe(false);
  });

  it('drops malformed entries in new collections and forces drills to be exercises', () => {
    const s = createInitialAppState() as unknown as Record<string, unknown>;
    s.resources = [{ id: 'ok', category: 'a', label: 'b', quantity: 2, unitLabel: 'u', zone: '', availabilityNote: '', updatedAt: '' }, { id: 'bad', quantity: 'many' }, 42];
    s.drills = [{ id: 'd', status: 'draft', log: [], isExercise: false }];
    const res = migrateAppState(s);
    expect(res.ok).toBe(true);
    expect(res.state!.resources).toHaveLength(1);
    expect(res.state!.drills[0].isExercise).toBe(true);
    expect(res.notes.join(' ')).toMatch(/2 malformed/);
  });
});

describe('hash navigation', () => {
  it('round-trips pages and item ids, and falls back to overview', () => {
    expect(parseHash(buildHash('incidents', 'inc-1'))).toEqual({ page: 'incidents', itemId: 'inc-1' });
    expect(parseHash('#/sensor-health')).toEqual({ page: 'sensor_health', itemId: null });
    expect(parseHash('#/unknown/x')).toEqual({ page: 'dashboard', itemId: null });
    expect(parseHash('')).toEqual({ page: 'dashboard', itemId: null });
  });
});

describe('offline conflict handling', () => {
  it('never auto-resolves a conflict on a later sync and supports retry of failed items', () => {
    let q = enqueueSyncItem([], { entityType: 'resource_record', entityId: 'r', label: 'x' });
    q = runSimulatedSync(q, { simulateConflict: true });
    expect(q[0].hasConflict).toBe(true);
    q = runSimulatedSync(q);
    expect(q[0].hasConflict).toBe(true);
    expect(retrySyncQueueItem(q, q[0].id)[0].status).toBe('failed'); // conflicts need a decision, not a retry
    q = resolveSyncConflict(q, q[0].id, 'manual_review');
    expect(q[0].status).toBe('pending');
    expect(q[0].hasConflict).toBe(false);
    q = runSimulatedSync(q, { simulateFailure: true });
    q = retrySyncQueueItem(q, q[0].id);
    expect(q[0].status).toBe('pending');
    expect(q[0].history!.map((h) => h.summary)).toContain('Operator requested retry');
  });
});
