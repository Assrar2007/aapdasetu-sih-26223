import React, { useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { ProgressBar } from '../../components/Breadcrumbs';
import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  addPlaybookStep,
  moveStep,
  playbookProgress,
  removePlaybookStep,
  resetPlaybook,
  updatePlaybookStep,
} from '../../core/playbooks';
import { formatDateTime } from '../../core/units';
import type { PlaybookStepStatus } from '../../types/domain';

const STATUS_LABELS: Record<PlaybookStepStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
  skipped: 'Skipped / N/A',
};

export const PlaybooksPage: React.FC = () => {
  const { data, savePlaybook, routeItemId, setActivePage, notify } = useApp();
  const selected = data.playbooks.find((p) => p.id === routeItemId) ?? data.playbooks[0];
  const [newAction, setNewAction] = useState('');
  const [newRole, setNewRole] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!selected) {
    return <p>No playbooks available. Use Settings → Clear all data to restore the prototype templates.</p>;
  }
  const progress = playbookProgress(selected);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Response Playbooks</h1>
          <p className="page-subtitle">
            Editable local checklists for common prototype scenarios. Progress and notes are saved in this browser.
          </p>
        </div>
      </div>

      <div className="callout callout-warn" role="note">
        <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Prototype checklists — not official emergency instructions.</strong> These steps are generic,
          role-based placeholders written for a student prototype. They must be reviewed and adapted by qualified local
          authorities before any operational use.
        </span>
      </div>

      <div className="grid grid-sidebar-split">
        <div className="card stack">
          <div className="row-between">
            <div>
              <h2 className="card-title">{selected.title}</h2>
              <p className="card-subtitle">{selected.description}</p>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={14} aria-hidden="true" /> Reset progress
            </button>
          </div>
          <div className="stack-sm">
            <div className="row-between" style={{ fontSize: 'var(--text-sm)' }}>
              <span>
                {progress.done} of {progress.total - progress.skipped} applicable steps done
                {progress.skipped > 0 && ` · ${progress.skipped} skipped`}
              </span>
              <strong>{progress.percent}%</strong>
            </div>
            <ProgressBar percent={progress.percent} label={`${selected.title} progress`} />
          </div>

          <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {selected.steps.map((step, idx) => (
              <li key={step.id} className={`step-row ${step.status === 'done' ? 'done' : ''}`}>
                <span className="step-num" aria-hidden="true">{step.order}</span>
                <div className="stack-sm">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={step.status === 'done'}
                      onChange={(e) =>
                        savePlaybook(updatePlaybookStep(selected, step.id, { status: e.target.checked ? 'done' : 'not_started' }))
                      }
                    />
                    <span className="step-action">{step.action}</span>
                  </label>
                  <div className="row" style={{ fontSize: 'var(--text-xs)' }}>
                    <StatusBadge tone="neutral">Role: {step.roleLabel}</StatusBadge>
                    {step.updatedAt && <span style={{ color: 'var(--color-text-muted)' }}>Updated {formatDateTime(step.updatedAt)}</span>}
                  </div>
                  <textarea
                    className="textarea"
                    key={`${step.id}-${step.updatedAt ?? ""}`}
                    aria-label={`Notes for step ${step.order}`}
                    placeholder="Operator notes (saved when you leave the field)"
                    defaultValue={step.notes}
                    rows={2}
                    onBlur={(e) => {
                      if (e.target.value !== step.notes) savePlaybook(updatePlaybookStep(selected, step.id, { notes: e.target.value }));
                    }}
                  />
                </div>
                <div className="stack-sm">
                  <select
                    className="select"
                    aria-label={`Status for step ${step.order}`}
                    value={step.status}
                    onChange={(e) => savePlaybook(updatePlaybookStep(selected, step.id, { status: e.target.value as PlaybookStepStatus }))}
                  >
                    {Object.entries(STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                  <div className="row">
                    <button type="button" className="btn btn-sm" aria-label={`Move step ${step.order} up`} disabled={idx === 0} onClick={() => savePlaybook(moveStep(selected, step.id, -1))}>
                      <ArrowUp size={14} aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn-sm" aria-label={`Move step ${step.order} down`} disabled={idx === selected.steps.length - 1} onClick={() => savePlaybook(moveStep(selected, step.id, 1))}>
                      <ArrowDown size={14} aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn-sm" aria-label={`Remove step ${step.order}`} onClick={() => savePlaybook(removePlaybookStep(selected, step.id))}>
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newAction.trim()) return;
              savePlaybook(addPlaybookStep(selected, newAction, newRole));
              setNewAction('');
              setNewRole('');
              notify('Step added to playbook.');
            }}
          >
            <div className="field">
              <label htmlFor="pb-new-action">New action</label>
              <input id="pb-new-action" className="input" value={newAction} onChange={(e) => setNewAction(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="pb-new-role">Responsible role label</label>
              <input id="pb-new-role" className="input" placeholder="e.g., Duty Operator" value={newRole} onChange={(e) => setNewRole(e.target.value)} />
            </div>
            <div className="field-full">
              <button type="submit" className="btn" disabled={!newAction.trim()}>
                <Plus size={14} aria-hidden="true" /> Add step
              </button>
            </div>
          </form>
        </div>

        <div className="card stack-sm">
          <h2 className="card-title">Scenarios</h2>
          {data.playbooks.map((pb) => {
            const p = playbookProgress(pb);
            return (
              <button
                key={pb.id}
                type="button"
                className="card card-compact"
                aria-current={pb.id === selected.id ? 'true' : undefined}
                style={{ textAlign: 'left', cursor: 'pointer', width: '100%', outline: pb.id === selected.id ? '2px solid var(--color-primary, #1d4f91)' : undefined }}
                onClick={() => setActivePage('playbooks', pb.id)}
              >
                <div className="row-between">
                  <strong style={{ fontSize: 'var(--text-sm)' }}>{pb.title}</strong>
                  <span className="mono" style={{ fontSize: 'var(--text-xs)' }}>{p.percent}%</span>
                </div>
                <div style={{ marginTop: 6 }}>
                  <ProgressBar percent={p.percent} label={`${pb.title} progress`} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset playbook progress?"
        description={`All step statuses and notes for "${selected.title}" will be cleared. Steps themselves are kept.`}
        confirmLabel="Reset progress"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          savePlaybook(resetPlaybook(selected));
          setConfirmReset(false);
          notify('Playbook progress reset.');
        }}
      />
    </div>
  );
};
