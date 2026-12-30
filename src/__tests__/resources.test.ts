import { describe, expect, it } from 'vitest';
import { applyTaskPatch, filterTasks, resourceTotals, validateResourceInput } from '../core/resources';
import type { RecoveryTask, ResourceRecord } from '../types/domain';

const task = (p: Partial<RecoveryTask>): RecoveryTask => ({
  id: Math.random().toString(36),
  category: 'cleanup_task',
  taskType: 'recovery',
  priority: 'medium',
  history: [],
  title: 'Task',
  zone: 'Zone A',
  assigneeLabel: 'Team-1',
  status: 'open',
  notes: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...p,
});

const res = (p: Partial<ResourceRecord>): ResourceRecord => ({
  id: Math.random().toString(36),
  category: 'Sandbags',
  label: 'Store',
  quantity: 1,
  unitLabel: 'units',
  zone: '',
  availabilityNote: '',
  updatedAt: '',
  ...p,
});

describe('resource coordination', () => {
  const tasks = [
    task({ title: 'Clear drain', priority: 'low', zone: 'Zone A' }),
    task({ title: 'Check lane', priority: 'critical', taskType: 'response', zone: 'Zone B' }),
    task({ title: 'Count tarps', priority: 'high', taskType: 'logistics', status: 'completed', notes: 'store room' }),
  ];

  it('filters by type, priority, status, zone, and search; sorts by priority', () => {
    expect(filterTasks(tasks, {}).map((t) => t.title)).toEqual(['Check lane', 'Count tarps', 'Clear drain']);
    expect(filterTasks(tasks, { taskType: 'response' })).toHaveLength(1);
    expect(filterTasks(tasks, { priority: 'low' })[0].title).toBe('Clear drain');
    expect(filterTasks(tasks, { status: 'completed' })).toHaveLength(1);
    expect(filterTasks(tasks, { zone: 'Zone B' })).toHaveLength(1);
    expect(filterTasks(tasks, { query: 'STORE' })[0].title).toBe('Count tarps');
    expect(filterTasks(tasks, { taskType: 'all', priority: 'all', status: 'all', zone: 'all' })).toHaveLength(3);
  });

  it('totals only entered records, grouped by category and unit, never mixing units', () => {
    expect(resourceTotals([])).toEqual([]);
    const totals = resourceTotals([
      res({ quantity: 10 }),
      res({ category: 'sandbags ', quantity: 5 }),
      res({ quantity: 2, unitLabel: 'pallets' }),
      res({ quantity: Number.NaN }),
    ]);
    expect(totals).toHaveLength(2);
    const units = totals.find((t) => t.unitLabel === 'units')!;
    expect(units.quantity).toBe(15);
    expect(units.records).toBe(2);
  });

  it('validates resource input', () => {
    expect(validateResourceInput({ category: '', label: '', quantity: -1 })).toHaveLength(3);
    expect(validateResourceInput({ category: 'A', label: 'B', quantity: 0 })).toEqual([]);
  });

  it('records task change history only for real changes', () => {
    const t = tasks[0];
    expect(applyTaskPatch(t, { status: 'open' }, 'Op')).toBe(t);
    const next = applyTaskPatch(t, { status: 'in_progress', assigneeLabel: 'Team-2' }, 'Op');
    expect(next.history).toHaveLength(1);
    expect(next.history[0].summary).toContain('status: open → in_progress');
    expect(next.history[0].actor).toBe('Op');
  });
});
