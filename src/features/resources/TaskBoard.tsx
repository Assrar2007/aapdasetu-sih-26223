import React, { useMemo, useState } from 'react';
import { History, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { RECOVERY_CATEGORY_LABELS, RECOVERY_STATUS_LABELS } from '../../core/constants';
import { filterTasks, taskCounts, type TaskFilter } from '../../core/resources';
import { formatDateTime } from '../../core/units';
import type { RecoveryCategory, RecoveryStatus, RecoveryTask, TaskPriority, TaskType } from '../../types/domain';

export const PRIORITY_LABELS: Record<TaskPriority, string> = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
export const TASK_TYPE_LABELS: Record<TaskType, string> = { response: 'Response', recovery: 'Recovery', logistics: 'Logistics', maintenance: 'Maintenance' };
const PRIORITY_TONE: Record<TaskPriority, 'danger' | 'warn' | 'info' | 'neutral'> = { critical: 'danger', high: 'warn', medium: 'info', low: 'neutral' };

const TaskCard: React.FC<{ task: RecoveryTask; highlighted: boolean }> = ({ task, highlighted }) => {
  const { updateRecoveryTask, deleteRecoveryTask } = useApp();
  const [showHistory, setShowHistory] = useState(false);
  return (
    <div className="card card-compact stack-sm" id={`task-${task.id}`} style={highlighted ? { outline: '2px solid var(--color-primary, #1d4f91)' } : undefined}>
      <div className="row-between">
        <div className="row">
          <StatusBadge tone={PRIORITY_TONE[task.priority]}>{PRIORITY_LABELS[task.priority]}</StatusBadge>
          <StatusBadge tone="neutral">{TASK_TYPE_LABELS[task.taskType]}</StatusBadge>
          <StatusBadge tone="info">{RECOVERY_CATEGORY_LABELS[task.category]}</StatusBadge>
          <strong>{task.title}</strong>
        </div>
        <button type="button" className="btn btn-sm" aria-label={`Delete ${task.title}`} onClick={() => deleteRecoveryTask(task.id)}>
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`st-${task.id}`}>Status</label>
          <select id={`st-${task.id}`} className="select" value={task.status} onChange={(e) => updateRecoveryTask(task.id, { status: e.target.value as RecoveryStatus })}>
            {Object.entries(RECOVERY_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`pr-${task.id}`}>Priority</label>
          <select id={`pr-${task.id}`} className="select" value={task.priority} onChange={(e) => updateRecoveryTask(task.id, { priority: e.target.value as TaskPriority })}>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`as-${task.id}`}>Assigned role</label>
          <input key={`as-${task.updatedAt}`} id={`as-${task.id}`} className="input" defaultValue={task.assigneeLabel} onBlur={(e) => updateRecoveryTask(task.id, { assigneeLabel: e.target.value.trim() || 'Unassigned' })} />
        </div>
        <div className="field">
          <label htmlFor={`zn-${task.id}`}>Zone label</label>
          <input key={`zn-${task.updatedAt}`} id={`zn-${task.id}`} className="input" defaultValue={task.zone} onBlur={(e) => updateRecoveryTask(task.id, { zone: e.target.value.trim() || 'Unassigned' })} />
        </div>
        <div className="field field-full">
          <label htmlFor={`nt-${task.id}`}>Notes</label>
          <textarea key={`nt-${task.updatedAt}`} id={`nt-${task.id}`} className="textarea" rows={2} defaultValue={task.notes} onBlur={(e) => updateRecoveryTask(task.id, { notes: e.target.value })} />
        </div>
      </div>
      <div className="row-between" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
        <span>Updated {formatDateTime(task.updatedAt)}</span>
        <button type="button" className="btn btn-sm btn-ghost" aria-expanded={showHistory} onClick={() => setShowHistory((v) => !v)}>
          <History size={13} aria-hidden="true" /> Change history ({task.history.length})
        </button>
      </div>
      {showHistory && (
        <ol className="timeline">
          {[...task.history].reverse().map((h) => (
            <li key={h.id} className="timeline-item">
              <div className="timeline-meta">{formatDateTime(h.timestamp)} · {h.actor}</div>
              <div>{h.summary}</div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

export const TaskForm: React.FC<{ defaultType?: TaskType }> = ({ defaultType = 'recovery' }) => {
  const { activePlan, addRecoveryTask } = useApp();
  const [title, setTitle] = useState('');
  const [taskType, setTaskType] = useState<TaskType>(defaultType);
  const [category, setCategory] = useState<RecoveryCategory>('cleanup_task');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [zone, setZone] = useState(activePlan.zones[0]?.name ?? '');
  const [assigneeLabel, setAssigneeLabel] = useState('');
  const [notes, setNotes] = useState('');
  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        addRecoveryTask({ title: title.trim(), taskType, category, priority, zone: zone.trim() || 'Unassigned', assigneeLabel: assigneeLabel.trim() || 'Unassigned', status: 'open', notes: notes.trim() });
        setTitle('');
        setNotes('');
      }}
    >
      <h2 className="card-title">Add task</h2>
      <div className="field">
        <label htmlFor="tf-title">Title *</label>
        <input id="tf-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g., Clear silt from drain grating" />
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="tf-type">Task type</label>
          <select id="tf-type" className="select" value={taskType} onChange={(e) => setTaskType(e.target.value as TaskType)}>
            {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tf-cat">Category</label>
          <select id="tf-cat" className="select" value={category} onChange={(e) => setCategory(e.target.value as RecoveryCategory)}>
            {Object.entries(RECOVERY_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tf-pri">Priority</label>
          <select id="tf-pri" className="select" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tf-zone">Zone label</label>
          <input id="tf-zone" className="input" list="tf-zone-list" value={zone} onChange={(e) => setZone(e.target.value)} />
          <datalist id="tf-zone-list">{activePlan.zones.map((z) => <option key={z.id} value={z.name} />)}</datalist>
        </div>
      </div>
      <div className="field">
        <label htmlFor="tf-as">Assigned role (not a personal name)</label>
        <input id="tf-as" className="input" placeholder="e.g., Cleanup-Group-A" value={assigneeLabel} onChange={(e) => setAssigneeLabel(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="tf-notes">Notes</label>
        <textarea id="tf-notes" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <button type="submit" className="btn btn-primary"><Plus size={16} aria-hidden="true" /> Save task</button>
    </form>
  );
};

export const TaskBoard: React.FC<{ initialFilter?: TaskFilter; title?: string }> = ({ initialFilter = {}, title = 'Task board' }) => {
  const { data, routeItemId } = useApp();
  const [filter, setFilter] = useState<TaskFilter>({ query: '', taskType: 'all', priority: 'all', status: 'all', zone: 'all', ...initialFilter });
  const zones = useMemo(() => [...new Set(data.recoveryTasks.map((t) => t.zone))].sort(), [data.recoveryTasks]);
  const visible = filterTasks(data.recoveryTasks, filter);
  const counts = taskCounts(visible);
  return (
    <div className="card stack">
      <div className="row-between">
        <h2 className="card-title">{title}</h2>
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }} aria-live="polite">
          Showing {visible.length} of {data.recoveryTasks.length} saved · {counts.open} open · {counts.inProgress} in progress · {counts.completed} completed
        </span>
      </div>
      <div className="filter-bar" role="search">
        <div className="field">
          <label htmlFor="tb-q">Search</label>
          <input id="tb-q" className="input" value={filter.query} onChange={(e) => setFilter({ ...filter, query: e.target.value })} placeholder="Title, notes, role…" />
        </div>
        <div className="field">
          <label htmlFor="tb-type">Type</label>
          <select id="tb-type" className="select" value={filter.taskType} onChange={(e) => setFilter({ ...filter, taskType: e.target.value as TaskFilter['taskType'] })}>
            <option value="all">All types</option>
            {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tb-pri">Priority</label>
          <select id="tb-pri" className="select" value={filter.priority} onChange={(e) => setFilter({ ...filter, priority: e.target.value as TaskFilter['priority'] })}>
            <option value="all">All priorities</option>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tb-st">Status</label>
          <select id="tb-st" className="select" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value as TaskFilter['status'] })}>
            <option value="all">All statuses</option>
            {Object.entries(RECOVERY_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tb-zone">Zone</label>
          <select id="tb-zone" className="select" value={filter.zone} onChange={(e) => setFilter({ ...filter, zone: e.target.value })}>
            <option value="all">All zones</option>
            {zones.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
        </div>
      </div>
      {data.recoveryTasks.length === 0 ? (
        <EmptyState title="No tasks saved yet" description="Add a response or recovery task with the form. Nothing is pre-seeded." />
      ) : visible.length === 0 ? (
        <EmptyState title="No tasks match these filters" description="Clear a filter to see more saved tasks." />
      ) : (
        <div className="stack-sm">{visible.map((t) => <TaskCard key={t.id} task={t} highlighted={t.id === routeItemId} />)}</div>
      )}
    </div>
  );
};
