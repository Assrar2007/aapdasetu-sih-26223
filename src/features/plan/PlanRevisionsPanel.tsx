import React, { useState } from 'react';
import { CheckCircle2, Circle, FileText } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { EmptyState } from '../../components/EmptyState';
import { ProgressBar } from '../../components/Breadcrumbs';
import { assessPlanCompleteness, diffPlans, planChecklistText } from '../../core/planRevisions';
import { downloadTextFile } from '../../core/persistence';
import { formatDateTime } from '../../core/units';
import type { PreparednessPlan } from '../../types/domain';

export const PlanRevisionsPanel: React.FC<{ draft: PreparednessPlan }> = ({ draft }) => {
  const { data, notify } = useApp();
  const revisions = data.planRevisions.filter((r) => r.planId === draft.id).sort((a, b) => b.version - a.version);
  const [leftId, setLeftId] = useState<string>('');
  const [rightId, setRightId] = useState<string>('draft');
  const completeness = assessPlanCompleteness(draft);

  const resolve = (id: string): PreparednessPlan | null =>
    id === 'draft' ? draft : revisions.find((r) => r.id === id)?.snapshot ?? null;
  const left = resolve(leftId || revisions[0]?.id || '');
  const right = resolve(rightId);
  const diff = left && right ? diffPlans(left, right) : [];

  return (
    <div className="grid grid-2">
      <div className="card stack-sm">
        <div className="row-between">
          <h2 className="card-title">Completeness checks</h2>
          <strong>{completeness.percent}%</strong>
        </div>
        <ProgressBar percent={completeness.percent} label="Plan completeness" />
        <p className="card-subtitle">Checks only that fields are filled in; it cannot judge whether the plan is adequate in the real world.</p>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }} className="stack-sm">
          {completeness.checks.map((c) => (
            <li key={c.id} className="row" style={{ fontSize: 'var(--text-sm)' }}>
              {c.ok ? <CheckCircle2 size={16} color="var(--color-ok, #2f7d4f)" aria-label="complete" /> : <Circle size={16} aria-label="incomplete" />}
              <span>{c.label}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn"
          onClick={() => {
            downloadTextFile(`aapdasetu-checklist-${draft.id}.txt`, planChecklistText(draft));
            notify('Checklist exported as a text file.');
          }}
        >
          <FileText size={15} aria-hidden="true" /> Export checklist (.txt)
        </button>
      </div>

      <div className="card stack-sm">
        <h2 className="card-title">Saved revisions ({revisions.length})</h2>
        {revisions.length === 0 ? (
          <EmptyState title="No saved revisions yet" description="Each “Save plan” creates a numbered local revision you can compare." />
        ) : (
          <>
            <ul style={{ margin: 0, paddingLeft: '1rem', fontSize: 'var(--text-sm)' }}>
              {revisions.slice(0, 8).map((r) => (
                <li key={r.id}>v{r.version} · {formatDateTime(r.savedAt)} · {r.savedBy}</li>
              ))}
            </ul>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="rev-left">Compare from</label>
                <select id="rev-left" className="select" value={leftId || revisions[0].id} onChange={(e) => setLeftId(e.target.value)}>
                  {revisions.map((r) => <option key={r.id} value={r.id}>v{r.version}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="rev-right">To</label>
                <select id="rev-right" className="select" value={rightId} onChange={(e) => setRightId(e.target.value)}>
                  <option value="draft">Current unsaved draft</option>
                  {revisions.map((r) => <option key={r.id} value={r.id}>v{r.version}</option>)}
                </select>
              </div>
            </div>
            {diff.length === 0 ? (
              <p className="card-subtitle">No differences.</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: '1rem', fontSize: 'var(--text-sm)' }} aria-label="Revision differences">
                {diff.map((d, i) => (
                  <li key={i} className={`diff-${d.change}`}><strong>{d.change}</strong> · {d.section}: {d.label}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
};
