import React, { useState } from 'react';
import { CheckCircle2, Pause, Play, Plus, Send, Square, Trash2 } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { SIMULATOR_SCENARIOS } from '../../core/constants';
import {
  addFollowUp,
  createDrill,
  drillDurationSeconds,
  recordOperatorAction,
  releaseInject,
  toggleFollowUp,
  transitionDrill,
  updateReview,
  validateDrillInput,
} from '../../core/drills';
import { formatDateTime } from '../../core/units';
import type { DrillRecord, DrillStatus, SimulatorScenarioId } from '../../types/domain';

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

const STATUS_TONE: Record<DrillStatus, 'neutral' | 'sim' | 'warn' | 'ok'> = {
  draft: 'neutral',
  running: 'sim',
  paused: 'warn',
  completed: 'ok',
};

const fmtDuration = (s: number | null) => (s === null ? '—' : `${Math.floor(s / 60)}m ${s % 60}s`);

const DrillForm: React.FC<{ onCreate: (d: DrillRecord) => void }> = ({ onCreate }) => {
  const [title, setTitle] = useState('');
  const [scenarioId, setScenarioId] = useState<SimulatorScenarioId>('rising_water');
  const [zoneLabel, setZoneLabel] = useState('Demo Zone A (fictional)');
  const [roles, setRoles] = useState('Duty Operator\nCommunity Coordinator\nVolunteer Lead');
  const [objectives, setObjectives] = useState('');
  const [injects, setInjects] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault();
        const input = { title, scenarioId, zoneLabel, participantRoles: lines(roles), objectives: lines(objectives), injects: lines(injects) };
        const errs = validateDrillInput(input);
        setErrors(errs);
        if (errs.length) return;
        onCreate(createDrill(input));
        setTitle('');
        setObjectives('');
        setInjects('');
      }}
    >
      <h2 className="card-title">Plan a new tabletop drill</h2>
      <p className="card-subtitle">All drill records are EXERCISE data and never appear as real incidents or reports.</p>
      {errors.length > 0 && (
        <div className="callout callout-danger" role="alert">
          <ul style={{ margin: 0 }}>{errors.map((er) => <li key={er}>{er}</li>)}</ul>
        </div>
      )}
      <div className="field">
        <label htmlFor="dr-title">Drill title *</label>
        <input id="dr-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Monsoon tabletop #1" />
      </div>
      <div className="field">
        <label htmlFor="dr-scn">Simulator scenario</label>
        <select id="dr-scn" className="select" value={scenarioId} onChange={(e) => setScenarioId(e.target.value as SimulatorScenarioId)}>
          {SIMULATOR_SCENARIOS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="dr-zone">Demo zone label * (fictional)</label>
        <input id="dr-zone" className="input" value={zoneLabel} onChange={(e) => setZoneLabel(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="dr-roles">Participant roles * (one per line, roles not names)</label>
        <textarea id="dr-roles" className="textarea" rows={3} value={roles} onChange={(e) => setRoles(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="dr-obj">Objectives * (one per line)</label>
        <textarea id="dr-obj" className="textarea" rows={3} value={objectives} onChange={(e) => setObjectives(e.target.value)} placeholder="e.g., Practice human review of a threshold crossing" />
      </div>
      <div className="field">
        <label htmlFor="dr-inj">Injects / events in order (one per line)</label>
        <textarea id="dr-inj" className="textarea" rows={4} value={injects} onChange={(e) => setInjects(e.target.value)} placeholder={'e.g., Simulated sensor shows watch level\nVolunteer reports water on a lane (fictional)'} />
      </div>
      <button type="submit" className="btn btn-primary"><Plus size={16} aria-hidden="true" /> Create exercise drill</button>
    </form>
  );
};

export const DrillsPage: React.FC = () => {
  const { data, saveDrill, deleteDrill, routeItemId, setActivePage, setScenario, notify } = useApp();
  const drill = data.drills.find((d) => d.id === routeItemId) ?? null;
  const [actionText, setActionText] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const move = (to: DrillStatus) => {
    if (!drill) return;
    const res = transitionDrill(drill, to);
    if (!res.ok) return notify(res.error ?? 'Invalid drill transition.');
    saveDrill(res.drill);
    if (to === 'running' && drill.status === 'draft') {
      setScenario(drill.scenarioId);
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Drill &amp; Scenario Planner</h1>
          <p className="page-subtitle">
            Tabletop exercises using the deterministic simulator scenarios. Exercise records are stored separately from
            community reports and incidents.
          </p>
        </div>
      </div>
      <div className="exercise-banner" role="note">EXERCISE / SIMULATION DATA — nothing on this page is a real event.</div>

      <div className="grid grid-sidebar-split">
        <div className="stack">
          {!drill ? (
            <div className="card stack-sm">
              <h2 className="card-title">Saved drills ({data.drills.length})</h2>
              {data.drills.length === 0 ? (
                <EmptyState title="No drills yet" description="Create a tabletop drill with the form to start practicing the review workflow." />
              ) : (
                data.drills.map((d) => (
                  <button key={d.id} type="button" className="card card-compact" style={{ textAlign: 'left', width: '100%', cursor: 'pointer' }} onClick={() => setActivePage('drills', d.id)}>
                    <div className="row-between">
                      <strong>{d.title}</strong>
                      <StatusBadge tone={STATUS_TONE[d.status]}>EXERCISE · {d.status}</StatusBadge>
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 4 }}>
                      {SIMULATOR_SCENARIOS.find((s) => s.id === d.scenarioId)?.label} · {d.zoneLabel} · created {formatDateTime(d.createdAt)}
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <>
              <div className="card stack">
                <div className="row-between">
                  <div>
                    <h2 className="card-title">{drill.title}</h2>
                    <p className="card-subtitle">
                      Scenario: {SIMULATOR_SCENARIOS.find((s) => s.id === drill.scenarioId)?.label} · Zone: {drill.zoneLabel} · Duration: {fmtDuration(drillDurationSeconds(drill))}
                    </p>
                  </div>
                  <StatusBadge tone={STATUS_TONE[drill.status]}>EXERCISE · {drill.status}</StatusBadge>
                </div>
                <div className="row">
                  {drill.status === 'draft' && <button type="button" className="btn btn-primary" onClick={() => move('running')}><Play size={15} aria-hidden="true" /> Start drill</button>}
                  {drill.status === 'running' && <button type="button" className="btn" onClick={() => move('paused')}><Pause size={15} aria-hidden="true" /> Pause</button>}
                  {drill.status === 'paused' && <button type="button" className="btn btn-primary" onClick={() => move('running')}><Play size={15} aria-hidden="true" /> Resume</button>}
                  {(drill.status === 'running' || drill.status === 'paused') && <button type="button" className="btn" onClick={() => move('completed')}><Square size={15} aria-hidden="true" /> Complete drill</button>}
                  {drill.status !== 'draft' && <button type="button" className="btn btn-ghost" onClick={() => setActivePage('simulator')}>Open simulator</button>}
                  <button type="button" className="btn btn-ghost" onClick={() => setActivePage('drills')}>All drills</button>
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(true)}><Trash2 size={14} aria-hidden="true" /> Delete</button>
                </div>
                <div className="grid grid-2">
                  <div>
                    <h3 className="metric-label">Participant roles</h3>
                    <ul>{drill.participantRoles.map((r) => <li key={r}>{r}</li>)}</ul>
                  </div>
                  <div>
                    <h3 className="metric-label">Objectives</h3>
                    <ul>{drill.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
                  </div>
                </div>
              </div>

              <div className="card stack-sm">
                <h2 className="card-title">Injects</h2>
                {drill.injects.length === 0 ? (
                  <p className="card-subtitle">No injects defined for this drill.</p>
                ) : (
                  drill.injects.map((inj) => (
                    <div key={inj.id} className="row-between">
                      <span>#{inj.order} {inj.label}</span>
                      {inj.released ? (
                        <StatusBadge tone="ok">Released {formatDateTime(inj.releasedAt)}</StatusBadge>
                      ) : (
                        <button type="button" className="btn btn-sm" disabled={drill.status !== 'running'} onClick={() => saveDrill(releaseInject(drill, inj.id))}>
                          <Send size={13} aria-hidden="true" /> Release inject
                        </button>
                      )}
                    </div>
                  ))
                )}
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveDrill(recordOperatorAction(drill, actionText));
                    setActionText('');
                  }}
                >
                  <label htmlFor="dr-action" className="sr-only">Record operator action</label>
                  <input id="dr-action" className="input" style={{ flex: 1 }} placeholder={drill.status === 'running' ? 'Record an operator action (exercise)…' : 'Start or resume the drill to record actions'} disabled={drill.status !== 'running'} value={actionText} onChange={(e) => setActionText(e.target.value)} />
                  <button type="submit" className="btn" disabled={drill.status !== 'running' || !actionText.trim()}>Log action</button>
                </form>
              </div>

              <div className="card stack-sm">
                <h2 className="card-title">Exercise timeline ({drill.log.length})</h2>
                <ol className="timeline">
                  {drill.log.map((l) => (
                    <li key={l.id} className="timeline-item">
                      <div className="timeline-meta">{formatDateTime(l.timestamp)} · {l.kind.replace('_', ' ')}</div>
                      <div>{l.summary}</div>
                    </li>
                  ))}
                </ol>
              </div>

              {drill.status === 'completed' && (
                <div className="card stack">
                  <h2 className="card-title">After-action review</h2>
                  <div className="field">
                    <label htmlFor="aar-well">Worked well</label>
                    <textarea key={`${drill.id}-w`} id="aar-well" className="textarea" defaultValue={drill.review.workedWell} onBlur={(e) => saveDrill(updateReview(drill, { workedWell: e.target.value }))} />
                  </div>
                  <div className="field">
                    <label htmlFor="aar-imp">Needs improvement</label>
                    <textarea key={`${drill.id}-i`} id="aar-imp" className="textarea" defaultValue={drill.review.needsImprovement} onBlur={(e) => saveDrill(updateReview(drill, { needsImprovement: e.target.value }))} />
                  </div>
                  <div className="stack-sm">
                    <h3 className="metric-label">Follow-up tasks ({drill.review.followUps.filter((f) => f.done).length}/{drill.review.followUps.length} done)</h3>
                    {drill.review.followUps.map((f) => (
                      <label key={f.id} className="checkbox-row">
                        <input type="checkbox" checked={f.done} onChange={() => saveDrill(toggleFollowUp(drill, f.id))} />
                        <span>{f.text}</span>
                      </label>
                    ))}
                    <form className="row" onSubmit={(e) => { e.preventDefault(); saveDrill(addFollowUp(drill, followUp)); setFollowUp(''); }}>
                      <label htmlFor="aar-fu" className="sr-only">New follow-up</label>
                      <input id="aar-fu" className="input" style={{ flex: 1 }} value={followUp} onChange={(e) => setFollowUp(e.target.value)} placeholder="Add a follow-up task" />
                      <button type="submit" className="btn" disabled={!followUp.trim()}><CheckCircle2 size={14} aria-hidden="true" /> Add</button>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        <DrillForm onCreate={(d) => { saveDrill(d); setActivePage('drills', d.id); notify('EXERCISE drill created as draft.'); }} />
      </div>

      <ConfirmDialog
        open={confirmDelete && !!drill}
        danger
        title="Delete exercise drill?"
        description="This removes the drill, its timeline, and after-action review from local storage."
        confirmLabel="Delete drill"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          if (drill) deleteDrill(drill.id);
          setConfirmDelete(false);
          setActivePage('drills');
        }}
      />
    </div>
  );
};
