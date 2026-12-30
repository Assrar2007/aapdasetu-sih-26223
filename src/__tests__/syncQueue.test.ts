import { describe, expect, it } from 'vitest';
import { enqueueSyncItem, resolveSyncConflict, runSimulatedSync } from '../core/syncQueue';

describe('offline sync queue', () => {
  it('enqueues pending items, simulates failure/conflict, and resolves conflicts', () => {
    let q = enqueueSyncItem([], {
      entityType: 'community_report',
      entityId: 'rep-1',
      label: 'Blocked drain report',
    });
    expect(q).toHaveLength(1);
    expect(q[0].status).toBe('pending');

    q = runSimulatedSync(q, { simulateFailure: true });
    expect(q[0].status).toBe('failed');
    expect(q[0].attempts).toBe(1);

    q = runSimulatedSync(q, { simulateConflict: true });
    expect(q[0].hasConflict).toBe(true);

    q = resolveSyncConflict(q, q[0].id, 'keep_local');
    expect(q[0].hasConflict).toBe(false);
    expect(q[0].status).toBe('synced_simulated');
    expect(q[0].resolution).toBe('keep_local');
  });
});
