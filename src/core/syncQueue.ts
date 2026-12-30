import type { ConflictStrategy, SyncQueueItem } from '../types/domain';

export function enqueueSyncItem(
  queue: SyncQueueItem[],
  item: Pick<SyncQueueItem, 'entityType' | 'entityId' | 'label'>
): SyncQueueItem[] {
  const now = new Date().toISOString();
  const newItem: SyncQueueItem = {
    id: `sync-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    entityType: item.entityType,
    entityId: item.entityId,
    label: item.label,
    createdAt: now,
    updatedAt: now,
    status: 'pending',
    attempts: 0,
    lastError: null,
    hasConflict: false,
    conflictSummary: null,
    resolution: null,
  };
  return [newItem, ...queue];
}

/**
 * Simulates syncing pending queue items locally (NO real network/cloud delivery).
 */
export function runSimulatedSync(
  queue: SyncQueueItem[],
  options: { simulateFailure?: boolean; simulateConflict?: boolean } = {}
): SyncQueueItem[] {
  const now = new Date().toISOString();
  return queue.map((item, idx) => {
    if (item.status === 'synced_simulated') return item;
    if (options.simulateFailure) {
      return {
        ...item,
        status: 'failed',
        attempts: item.attempts + 1,
        updatedAt: now,
        lastError: 'SIMULATED transport failure — item kept safely in local queue.',
      };
    }
    if (options.simulateConflict && idx === 0 && !item.resolution) {
      return {
        ...item,
        status: 'failed',
        attempts: item.attempts + 1,
        updatedAt: now,
        hasConflict: true,
        conflictSummary:
          'SIMULATED version conflict: local edit timestamp differs from peer snapshot. Choose a resolution strategy.',
        lastError: 'Conflict requires operator resolution.',
      };
    }
    return {
      ...item,
      status: 'synced_simulated',
      attempts: item.attempts + 1,
      updatedAt: now,
      lastError: null,
      hasConflict: false,
    };
  });
}

export function resolveSyncConflict(
  queue: SyncQueueItem[],
  itemId: string,
  strategy: ConflictStrategy
): SyncQueueItem[] {
  const now = new Date().toISOString();
  return queue.map((item) => {
    if (item.id !== itemId) return item;
    if (strategy === 'manual_review') {
      return {
        ...item,
        resolution: 'manual_review',
        status: 'pending',
        updatedAt: now,
        lastError: 'Flagged for manual operator review before retry.',
      };
    }
    return {
      ...item,
      resolution: strategy,
      hasConflict: false,
      conflictSummary: null,
      status: 'synced_simulated',
      updatedAt: now,
      lastError: null,
    };
  });
}
