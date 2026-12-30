import { makeId } from './ids';
import type { RecoveryStatus, RecoveryTask, ResourceRecord, TaskPriority, TaskType } from '../types/domain';

export const PRIORITY_RANK: Record<TaskPriority, number> = { critical: 0, high: 1, medium: 2, low: 3 };

export interface TaskFilter {
  query?: string;
  taskType?: TaskType | 'all';
  priority?: TaskPriority | 'all';
  status?: RecoveryStatus | 'all';
  zone?: string | 'all';
}

export function filterTasks(tasks: RecoveryTask[], f: TaskFilter): RecoveryTask[] {
  const q = (f.query ?? '').trim().toLowerCase();
  return tasks
    .filter((t) => !f.taskType || f.taskType === 'all' || t.taskType === f.taskType)
    .filter((t) => !f.priority || f.priority === 'all' || t.priority === f.priority)
    .filter((t) => !f.status || f.status === 'all' || t.status === f.status)
    .filter((t) => !f.zone || f.zone === 'all' || t.zone === f.zone)
    .filter((t) => !q || `${t.title} ${t.notes} ${t.assigneeLabel} ${t.zone}`.toLowerCase().includes(q))
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || b.updatedAt.localeCompare(a.updatedAt));
}

export interface ResourceTotal {
  category: string;
  unitLabel: string;
  quantity: number;
  records: number;
}

/** Totals derived ONLY from operator-entered records, grouped by category + unit (units are never mixed). */
export function resourceTotals(resources: ResourceRecord[]): ResourceTotal[] {
  const map = new Map<string, ResourceTotal>();
  for (const r of resources) {
    if (!Number.isFinite(r.quantity) || r.quantity < 0) continue;
    const key = `${r.category.trim().toLowerCase()}|${r.unitLabel.trim().toLowerCase()}`;
    const cur = map.get(key) ?? { category: r.category.trim(), unitLabel: r.unitLabel.trim(), quantity: 0, records: 0 };
    cur.quantity += r.quantity;
    cur.records += 1;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => a.category.localeCompare(b.category));
}

export function validateResourceInput(input: Partial<ResourceRecord>): string[] {
  const errors: string[] = [];
  if (!input.category?.trim()) errors.push('Category is required.');
  if (!input.label?.trim()) errors.push('Label is required.');
  if (typeof input.quantity !== 'number' || !Number.isFinite(input.quantity) || input.quantity < 0) {
    errors.push('Quantity must be a number ≥ 0.');
  }
  return errors;
}

export function createResource(input: Omit<ResourceRecord, 'id' | 'updatedAt'>, now = new Date().toISOString()): ResourceRecord {
  return { ...input, id: makeId('res'), updatedAt: now };
}

export function taskCounts(tasks: RecoveryTask[]) {
  return {
    total: tasks.length,
    open: tasks.filter((t) => t.status === 'open').length,
    inProgress: tasks.filter((t) => t.status === 'in_progress').length,
    completed: tasks.filter((t) => t.status === 'completed').length,
    deferred: tasks.filter((t) => t.status === 'deferred').length,
  };
}

/** Applies a patch and appends a human-readable change entry for each changed tracked field. */
export function applyTaskPatch(task: RecoveryTask, patch: Partial<RecoveryTask>, actor: string, now = new Date().toISOString()): RecoveryTask {
  const tracked: Array<keyof RecoveryTask> = ['status', 'priority', 'assigneeLabel', 'notes', 'zone', 'taskType', 'title'];
  const changes = tracked
    .filter((k) => k in patch && patch[k] !== task[k])
    .map((k) => (k === 'notes' ? 'notes updated' : `${String(k)}: ${String(task[k])} → ${String(patch[k])}`));
  if (changes.length === 0) return task;
  return {
    ...task,
    ...patch,
    updatedAt: now,
    history: [...(task.history ?? []), { id: makeId('tc'), timestamp: now, actor, summary: changes.join('; ') }],
  };
}
