import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, ShieldAlert, XCircle } from 'lucide-react';
import { useApp } from '../state/AppContext';
import {
  IncidentStatusBadge,
  RiskStateBadge,
  SensorHealthBadge,
  SourceBadge,
} from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { ALLOWED_INCIDENT_TRANSITIONS, INCIDENT_LIFECYCLE } from '../core/incidentWorkflow';
import { formatDateTime, formatRainfall, formatWaterLevel } from '../core/units';
import { REPORT_TYPE_LABELS } from '../core/constants';

export const IncidentConsolePage: React.FC = () => {
  const {
    data,
    activePlan,
    selectedIncidentId,
    setActivePage,
    evaluatedTelemetry,
    createIncidentNow,
    changeIncidentStatus,
    saveIncidentFollowUp,
    linkReportToIncident,
  } = useApp();

  const unit = data.settings.unitPreference;
  const [reviewNote, setReviewNote] = useState('');
  const [confirmCheck, setConfirmCheck] = useState(false);
  const [followUpText, setFollowUpText] = useState('');
  const [conflictFlag, setConflictFlag] = useState(false);
  const [conflictNote, setConflictNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const selectedIncident = useMemo(
    () =>
      data.incidents.find((i) => i.id === selectedIncidentId) ??
      data.incidents[0] ??
      null,
    [data.incidents, selectedIncidentId]
  );

  // Unified chronological feed of sensor packets + community reports
  const unifiedFeed = useMemo(() => {
    const items: Array<{
      id: string;
      time: string;
      kind: 'telemetry' | 'report';
      summary: string;
      detail: string;
      source: 'simulator' | 'physical_device' | 'community_report';
      badge?: React.ReactNode;
    }> = [];

    for (const pkt of data.telemetryHistory.slice(-10)) {
      items.push({
        id: `pkt-${pkt.sequence}-${pkt.timestamp}`,
        time: pkt.timestamp,
        kind: 'telemetry',
        summary: `Water: ${formatWaterLevel(pkt.waterLevelCm, unit)} · Rain: ${formatRainfall(pkt.rainfallMmHr, unit)}`,
        detail: pkt.note ?? (pkt.sensorFlags.commOk ? 'Telemetry packet' : 'Communication lost'),
        source: pkt.source,
      });
    }

    for (const rep of data.reports.slice(0, 10)) {
      items.push({
        id: rep.id,
        time: rep.createdAt,
        kind: 'report',
        summary: `${REPORT_TYPE_LABELS[rep.reportType]} — ${rep.zone}`,
        detail: `${rep.reporterLabel}: ${rep.notes}`,
        source: 'community_report',
        badge: <IncidentStatusBadge status={rep.status} />,
      });
    }

    return items.sort((a, b) => Date.parse(b.time) - Date.parse(a.time)).slice(0, 14);
  }, [data.reports, data.telemetryHistory, unit]);

  const handleTransition = (toStatus: 'under_review' | 'confirmed' | 'rejected' | 'resolved') => {
    if (!selectedIncident) return;
    setActionError(null);
    const res = changeIncidentStatus(selectedIncident.id, toStatus, reviewNote, {
      confirmPublicAlert: confirmCheck,
    });
    if (!res.ok) {
      setActionError(res.error ?? 'Could not transition incident.');
      return;
    }
    setReviewNote('');
    setConfirmCheck(false);
  };

  const handleFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncident) return;
    saveIncidentFollowUp(selectedIncident.id, followUpText, {
      hasConflict: conflictFlag,
      conflictNote,
    });
    setFollowUpText('');
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">During-Event Incident Console</h1>
          <p className="page-subtitle">
            Chronological sensor &amp; community feed with mandatory human review:
            <strong> Unreviewed → Under review → Confirmed / Rejected → Resolved</strong>.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              const inc = createIncidentNow(activePlan.zones[0]?.name);
              setActivePage('incidents', inc.id);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Create incident from current state
          </button>
        </div>
      </div>

      {evaluatedTelemetry.health !== 'valid' && (
        <div className="callout callout-warn" role="status">
          <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Current sensor health is <strong>{evaluatedTelemetry.health.toUpperCase()}</strong>.{' '}
            {evaluatedTelemetry.reasons.join(' ')} Rely on human verification before taking any action.
          </span>
        </div>
      )}

      <div className="grid grid-sidebar-split">
        {/* Left: Selected incident review panel */}
        <div className="stack">
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Incidents Queue ({data.incidents.length})</h2>
                <p className="card-subtitle">Select an incident to inspect inputs, review, and log follow-up.</p>
              </div>
            </div>
            {data.incidents.length === 0 ? (
              <EmptyState
                title="No incidents logged yet"
                description="Run the Rising Water scenario in the Simulator or click 'Create incident from current state' to practice the review workflow."
              />
            ) : (
              <div className="stack-sm">
                {data.incidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    className={`card card-compact ${
                      selectedIncident?.id === inc.id ? 'highlight-warn' : ''
                    }`}
                    style={{
                      textAlign: 'left',
                      cursor: 'pointer',
                      width: '100%',
                      borderColor:
                        selectedIncident?.id === inc.id ? 'var(--color-accent)' : undefined,
                    }}
                    onClick={() => setActivePage('incidents', inc.id)}
                  >
                    <div className="row-between">
                      <strong>{inc.title}</strong>
                      <IncidentStatusBadge status={inc.status} />
                    </div>
                    <div className="row" style={{ marginTop: 6, fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                      <SourceBadge source={inc.source} />
                      <span>{inc.zone}</span>
                      <span>{formatDateTime(inc.updatedAt)}</span>
                      {inc.hasConflict && <span className="badge badge-warn">Conflicting reports</span>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedIncident && (
            <div className="card stack">
              <div className="row-between">
                <div>
                  <h2 className="card-title">{selectedIncident.title}</h2>
                  <p className="card-subtitle">
                    ID: <span className="mono">{selectedIncident.id}</span> · Zone: {selectedIncident.zone}
                  </p>
                </div>
                <IncidentStatusBadge status={selectedIncident.status} />
              </div>

              <div className="callout callout-info">
                <div className="stack-sm">
                  <div className="row">
                    <SourceBadge source={selectedIncident.source} />
                    <RiskStateBadge risk={selectedIncident.proposedRiskAtCreation} />
                    <SensorHealthBadge health={selectedIncident.triggerInputs.sensorHealth} />
                  </div>
                  <div style={{ fontSize: 'var(--text-sm)' }}>
                    <strong>Trigger reason:</strong> {selectedIncident.triggerReason}
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                    Inputs at creation — Water:{' '}
                    {formatWaterLevel(selectedIncident.triggerInputs.waterLevelCm, unit)} (watch{' '}
                    {formatWaterLevel(selectedIncident.triggerInputs.thresholdSnapshot.waterWatchCm, unit)} / crossed{' '}
                    {formatWaterLevel(selectedIncident.triggerInputs.thresholdSnapshot.waterCrossedCm, unit)}) · Rain:{' '}
                    {formatRainfall(selectedIncident.triggerInputs.rainfallMmHr, unit)} (watch{' '}
                    {formatRainfall(selectedIncident.triggerInputs.thresholdSnapshot.rainWatchMmHr, unit)} / crossed{' '}
                    {formatRainfall(selectedIncident.triggerInputs.thresholdSnapshot.rainCrossedMmHr, unit)})
                  </div>
                </div>
              </div>

              {/* Lifecycle stepper — makes the human-review path explicit */}
              <ol className="row" aria-label="Human review lifecycle" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 'var(--space-2)' }}>
                {INCIDENT_LIFECYCLE.map((stage, idx) => {
                  const order = ['unreviewed', 'under_review', 'confirmed', 'resolved'];
                  const cur = selectedIncident.status === 'rejected' ? 3 : order.indexOf(selectedIncident.status);
                  const state = idx < cur ? 'done' : idx === cur ? 'current' : 'todo';
                  return (
                    <li key={stage.status} title={stage.help} aria-current={state === 'current' ? 'step' : undefined}
                      className={`badge ${state === 'current' ? 'badge-warn' : state === 'done' ? 'badge-ok' : 'badge-neutral'}`}>
                      {idx + 1}. {stage.status === 'resolved' && selectedIncident.status === 'rejected' ? 'Rejected' : stage.label}
                    </li>
                  );
                })}
              </ol>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                {INCIDENT_LIFECYCLE.find((l) => l.status === selectedIncident.status)?.help ??
                  'Closed with a recorded reason.'}{' '}
                A sensor threshold crossing is a prompt for review, never a confirmed disaster.
              </p>

              <dl className="kv">
                <dt>Created</dt><dd>{formatDateTime(selectedIncident.createdAt)}</dd>
                <dt>Last updated</dt><dd>{formatDateTime(selectedIncident.updatedAt)}</dd>
                <dt>Threshold config</dt><dd className="mono" style={{ fontSize: 'var(--text-xs)' }}>{selectedIncident.thresholdVersion ?? 'not recorded (pre-v2 record)'}</dd>
                <dt>Operator actions</dt><dd>{selectedIncident.timeline.filter((t) => t.source === 'operator_entry').length}</dd>
                {selectedIncident.closureReason && (<><dt>Closure reason</dt><dd>{selectedIncident.closureReason}</dd></>)}
                <dt>Related reports</dt>
                <dd>
                  {selectedIncident.linkedReportIds.length === 0 ? 'None linked' : (
                    <ul style={{ margin: 0, paddingLeft: '1rem' }}>
                      {selectedIncident.linkedReportIds.map((rid) => {
                        const r = data.reports.find((x) => x.id === rid);
                        return <li key={rid}>{r ? `${REPORT_TYPE_LABELS[r.reportType]} · ${r.status.replace('_', ' ')} · ${formatDateTime(r.createdAt)}` : `${rid} (deleted)`}</li>;
                      })}
                    </ul>
                  )}
                </dd>
              </dl>

              {/* Human review workflow controls */}
              <div className="stack-sm">
                <h3 style={{ fontSize: 'var(--text-base)' }}>Human Review Actions</h3>
                <div className="field">
                  <label htmlFor="review-note">Operator review note / reason</label>
                  <span className="field-hint">A reason is required to reject or resolve.</span>
                  <textarea
                    id="review-note"
                    className="textarea"
                    placeholder="Document verification check, conflicting report check, or reason for status change..."
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                  />
                </div>

                {ALLOWED_INCIDENT_TRANSITIONS[selectedIncident.status].includes('confirmed') && (
                  <label className="checkbox-row callout callout-danger">
                    <input
                      type="checkbox"
                      checked={confirmCheck}
                      onChange={(e) => setConfirmCheck(e.target.checked)}
                    />
                    <span>
                      I am the local operator confirming this event after review. I understand this prototype sets a
                      local alert state only and does <strong>not</strong> send SMS or official emergency broadcasts.
                    </span>
                  </label>
                )}

                {actionError && (
                  <div className="callout callout-danger" role="alert">
                    {actionError}
                  </div>
                )}

                <div className="row">
                  {ALLOWED_INCIDENT_TRANSITIONS[selectedIncident.status].includes('under_review') && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleTransition('under_review')}
                    >
                      Start review
                    </button>
                  )}
                  {ALLOWED_INCIDENT_TRANSITIONS[selectedIncident.status].includes('confirmed') && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => handleTransition('confirmed')}
                    >
                      <ShieldAlert size={16} aria-hidden="true" />
                      Confirm local alert
                    </button>
                  )}
                  {ALLOWED_INCIDENT_TRANSITIONS[selectedIncident.status].includes('rejected') && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleTransition('rejected')}
                    >
                      <XCircle size={16} aria-hidden="true" />
                      Reject / Dismiss
                    </button>
                  )}
                  {ALLOWED_INCIDENT_TRANSITIONS[selectedIncident.status].includes('resolved') && (
                    <button
                      type="button"
                      className="btn btn-ok"
                      onClick={() => handleTransition('resolved')}
                    >
                      <CheckCircle2 size={16} aria-hidden="true" />
                      Mark resolved
                    </button>
                  )}
                </div>
              </div>

              <hr className="divider" />

              {/* Follow-up & conflicting report flag */}
              <form className="stack-sm" onSubmit={handleFollowUp}>
                <h3 style={{ fontSize: 'var(--text-base)' }}>Acknowledgement, Follow-Up &amp; Conflicts</h3>
                <div className="field">
                  <label htmlFor="followup-input">Follow-up action note</label>
                  <input
                    id="followup-input"
                    className="input"
                    placeholder={selectedIncident.followUpAction || 'e.g., Asked lane volunteer to visually confirm drain'}
                    value={followUpText}
                    onChange={(e) => setFollowUpText(e.target.value)}
                  />
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={conflictFlag}
                    onChange={(e) => setConflictFlag(e.target.checked)}
                  />
                  <span>Flag conflicting community or sensor reports</span>
                </label>
                {conflictFlag && (
                  <input
                    className="input"
                    placeholder="Describe the conflicting observation..."
                    value={conflictNote}
                    onChange={(e) => setConflictNote(e.target.value)}
                  />
                )}
                <div className="row">
                  <button type="submit" className="btn btn-sm btn-primary">
                    Save follow-up
                  </button>
                  {selectedIncident.acknowledgedAt && (
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                      Acknowledged by {selectedIncident.acknowledgedBy} at{' '}
                      {formatDateTime(selectedIncident.acknowledgedAt)}
                    </span>
                  )}
                </div>
              </form>

              <hr className="divider" />

              {/* Event timeline */}
              <div className="stack-sm">
                <h3 style={{ fontSize: 'var(--text-base)' }}>Event Timeline</h3>
                <ul className="timeline">
                  {selectedIncident.timeline.map((entry) => (
                    <li key={entry.id} className={`timeline-item ${entry.tone}`}>
                      <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>{entry.summary}</div>
                      {entry.detail && (
                        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                          {entry.detail}
                        </div>
                      )}
                      <div className="timeline-meta">
                        <span>{formatDateTime(entry.timestamp)}</span>
                        <span>Actor: {entry.actor}</span>
                        <SourceBadge source={entry.source} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Right: Chronological feed & report linker */}
        <div className="stack">
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 'var(--space-2)' }}>
              Combined Live Feed (Time Order)
            </h2>
            <p className="card-subtitle" style={{ marginBottom: 'var(--space-3)' }}>
              Sensor telemetry and community-submitted reports are always visually distinguished.
            </p>
            {unifiedFeed.length === 0 ? (
              <EmptyState
                title="Feed is empty"
                description="Start the simulator or submit a community observation to see chronological events here."
              />
            ) : (
              <ul className="timeline">
                {unifiedFeed.map((item) => (
                  <li key={item.id} className={`timeline-item ${item.kind === 'report' ? 'info' : 'sim'}`}>
                    <div className="row-between">
                      <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>{item.summary}</span>
                      {item.badge}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                      {item.detail}
                    </div>
                    <div className="timeline-meta">
                      <span>{formatDateTime(item.time)}</span>
                      <SourceBadge source={item.source} />
                      {item.kind === 'report' && selectedIncident && (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => linkReportToIncident(item.id, selectedIncident.id)}
                        >
                          Link to selected incident
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
