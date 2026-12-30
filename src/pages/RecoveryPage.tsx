import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { RECOVERY_CATEGORY_LABELS, RECOVERY_STATUS_LABELS } from '../core/constants';
import { formatDateTime } from '../core/units';
import type { RecoveryCategory, RecoveryStatus } from '../types/domain';

export const RecoveryPage: React.FC = () => {
  const { data, activePlan, addRecoveryTask, updateRecoveryTask, deleteRecoveryTask } = useApp();

  const [category, setCategory] = useState<RecoveryCategory>('cleanup_task');
  const [title, setTitle] = useState('');
  const [zone, setZone] = useState(activePlan.zones[0]?.name ?? '');
  const [assigneeLabel, setAssigneeLabel] = useState('');
  const [notes, setNotes] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addRecoveryTask({
      category,
      title: title.trim(),
      zone: zone.trim() || 'Unassigned',
      assigneeLabel: assigneeLabel.trim() || 'Unassigned',
      status: 'open',
      notes: notes.trim(),
    });
    setTitle('');
    setAssigneeLabel('');
    setNotes('');
  };

  const totalSaved = data.recoveryTasks.length;
  const openCount = data.recoveryTasks.filter((t) => t.status === 'open').length;
  const inProgressCount = data.recoveryTasks.filter((t) => t.status === 'in_progress').length;
  const completedCount = data.recoveryTasks.filter((t) => t.status === 'completed').length;

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Recovery &amp; Resource Tracking</h1>
          <p className="page-subtitle">
            Record infrastructure damage, assistance requests, and cleanup tasks using locally entered labels.
            All totals below are computed strictly from your saved records — no invented stock or casualty numbers.
          </p>
        </div>
      </div>

      <div className="grid grid-4">
        <div className="card card-compact">
          <div className="metric-label">Total Saved Records</div>
          <div className="metric-value">{totalSaved}</div>
        </div>
        <div className="card card-compact">
          <div className="metric-label">Open</div>
          <div className="metric-value">{openCount}</div>
        </div>
        <div className="card card-compact">
          <div className="metric-label">In Progress</div>
          <div className="metric-value">{inProgressCount}</div>
        </div>
        <div className="card card-compact">
          <div className="metric-label">Completed</div>
          <div className="metric-value">{completedCount}</div>
        </div>
      </div>

      <div className="grid grid-sidebar-split">
        <div className="card stack">
          <h2 className="card-title">Recovery Tasks ({totalSaved})</h2>
          {data.recoveryTasks.length === 0 ? (
            <EmptyState
              title="No recovery records yet"
              description="Add a cleanup task, damage note, or local assistance request using the form."
            />
          ) : (
            <div className="stack-sm">
              {data.recoveryTasks.map((task) => (
                <div key={task.id} className="card card-compact stack-sm">
                  <div className="row-between">
                    <div className="row">
                      <StatusBadge tone="info">{RECOVERY_CATEGORY_LABELS[task.category]}</StatusBadge>
                      <strong>{task.title}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label={`Delete ${task.title}`}
                      onClick={() => deleteRecoveryTask(task.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                  {task.notes && <p style={{ fontSize: 'var(--text-sm)' }}>{task.notes}</p>}
                  <div className="row-between">
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                      Zone: {task.zone} · Assignee: {task.assigneeLabel} · {formatDateTime(task.updatedAt)}
                    </span>
                    <select
                      aria-label={`Status for ${task.title}`}
                      className="select"
                      style={{ maxWidth: 160, minHeight: 32, fontSize: 'var(--text-xs)' }}
                      value={task.status}
                      onChange={(e) =>
                        updateRecoveryTask(task.id, { status: e.target.value as RecoveryStatus })
                      }
                    >
                      {Object.entries(RECOVERY_STATUS_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form className="card stack" onSubmit={handleAdd}>
          <h2 className="card-title">Add Recovery Record</h2>
          <div className="field">
            <label htmlFor="rec-cat">Category</label>
            <select
              id="rec-cat"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value as RecoveryCategory)}
            >
              <option value="infrastructure_damage">Infrastructure damage</option>
              <option value="assistance_request">Assistance request</option>
              <option value="cleanup_task">Cleanup task</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="rec-title">Task / Item Title *</label>
            <input
              id="rec-title"
              className="input"
              placeholder="e.g., Clear silt from drain grating"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="rec-zone">Zone</label>
            <input
              id="rec-zone"
              className="input"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rec-assignee">Assignee Label (local)</label>
            <input
              id="rec-assignee"
              className="input"
              placeholder="e.g., Cleanup-Group-A"
              value={assigneeLabel}
              onChange={(e) => setAssigneeLabel(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rec-notes">Notes</label>
            <textarea
              id="rec-notes"
              className="textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            <Plus size={16} aria-hidden="true" />
            Save recovery record
          </button>
        </form>
      </div>
    </div>
  );
};
