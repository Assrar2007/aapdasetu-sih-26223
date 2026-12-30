import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FlaskConical,
  Map,
  MessageSquarePlus,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import {
  IncidentStatusBadge,
  RiskStateBadge,
  SensorHealthBadge,
  SourceBadge,
  StatusBadge,
} from '../components/StatusBadge';
import { TelemetryChart } from '../components/TelemetryChart';
import { EmptyState } from '../components/EmptyState';
import { computeDashboard } from '../core/dashboard';
import { ProgressBar } from '../components/Breadcrumbs';
import type { PageId } from '../types/domain';
import { formatDateTime, formatRainfall, formatRelativeAge, formatWaterLevel } from '../core/units';

export const DashboardPage: React.FC = () => {
  const {
    data,
    activePlan,
    systemMode,
    latestPacket,
    evaluatedTelemetry,
    setActivePage,
    simRunning,
    startSimulator,
    pauseSimulator,
    setScenario,
  } = useApp();

  const unit = data.settings.unitPreference;
  const summary = computeDashboard(data, activePlan);
  const eventTarget: Record<string, PageId> = { incident: 'incidents', report: 'reporting', task: 'resources', drill: 'drills' };
  const openIncidents = data.incidents.filter(
    (i) => i.status === 'unreviewed' || i.status === 'under_review' || i.status === 'confirmed'
  );
  const confirmedIncidents = data.incidents.filter((i) => i.status === 'confirmed');
  const activeReports = data.reports.filter(
    (r) => r.status === 'unreviewed' || r.status === 'under_review'
  );
  const checklistDone = activePlan.checklist.filter((c) => c.checked).length;
  const blockedRoutes = activePlan.routes.filter((r) => r.blocked).length;

  const isReadingCurrent =
    evaluatedTelemetry.health === 'valid' && latestPacket !== null;
  const isStaleOrBad =
    evaluatedTelemetry.health === 'stale' ||
    evaluatedTelemetry.health === 'invalid' ||
    evaluatedTelemetry.health === 'disconnected';

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">
            Local flood preparedness, telemetry status, and human-reviewed incident workflow for{' '}
            <strong>{activePlan.localityLabel}</strong>.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setActivePage('incidents')}>
            <ShieldAlert size={16} aria-hidden="true" />
            Review alert
          </button>
          <button type="button" className="btn" onClick={() => setActivePage('reporting')}>
            <MessageSquarePlus size={16} aria-hidden="true" />
            Report an observation
          </button>
          <button type="button" className="btn" onClick={() => setActivePage('preparedness')}>
            <Map size={16} aria-hidden="true" />
            Open preparedness plan
          </button>
        </div>
      </div>

      {/* Prominent alert / stale status callout */}
      {confirmedIncidents.length > 0 && (
        <div className="callout callout-danger" role="alert">
          <ShieldAlert size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <strong>
              {confirmedIncidents.length} operator-confirmed local{' '}
              {confirmedIncidents.length === 1 ? 'incident' : 'incidents'} active.
            </strong>{' '}
            Prototype notice: no external public SMS/broadcast has been sent by this app.
          </div>
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => {
              setActivePage('incidents', confirmedIncidents[0].id);
            }}
          >
            Inspect
          </button>
        </div>
      )}

      {isStaleOrBad && (
        <div className="callout callout-warn" role="alert">
          <AlertTriangle size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <strong>Sensor health warning ({evaluatedTelemetry.health.toUpperCase()}):</strong>{' '}
            {evaluatedTelemetry.reasons.join(' ')} Do not treat previous readings as current.
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setActivePage('simulator')}>
            Check simulator
          </button>
        </div>
      )}

      {/* Telemetry & system KPI cards */}
      <div className="grid grid-4">
        <div className={`card card-compact ${systemMode === 'simulator' ? 'highlight-sim' : ''}`}>
          <div className="metric-label">Water Level</div>
          <div className="metric-value">
            {latestPacket && evaluatedTelemetry.waterHealth === 'valid'
              ? formatWaterLevel(latestPacket.waterLevelCm, unit)
              : 'No current'}
          </div>
          <div className="row" style={{ marginTop: 'var(--space-2)' }}>
            <SensorHealthBadge health={evaluatedTelemetry.waterHealth} />
            {latestPacket && <SourceBadge source={latestPacket.source} />}
          </div>
          {latestPacket && evaluatedTelemetry.waterHealth !== 'valid' && latestPacket.waterLevelCm !== null && (
            <div className="metric-meta">
              Last seen ({evaluatedTelemetry.waterHealth}): {formatWaterLevel(latestPacket.waterLevelCm, unit)}
            </div>
          )}
        </div>

        <div className={`card card-compact ${systemMode === 'simulator' ? 'highlight-sim' : ''}`}>
          <div className="metric-label">Rainfall Rate</div>
          <div className="metric-value">
            {latestPacket && evaluatedTelemetry.rainHealth === 'valid'
              ? formatRainfall(latestPacket.rainfallMmHr, unit)
              : 'No current'}
          </div>
          <div className="row" style={{ marginTop: 'var(--space-2)' }}>
            <SensorHealthBadge health={evaluatedTelemetry.rainHealth} />
            {latestPacket && <SourceBadge source={latestPacket.source} />}
          </div>
          {latestPacket && evaluatedTelemetry.rainHealth !== 'valid' && latestPacket.rainfallMmHr !== null && (
            <div className="metric-meta">
              Last seen ({evaluatedTelemetry.rainHealth}): {formatRainfall(latestPacket.rainfallMmHr, unit)}
            </div>
          )}
        </div>

        <div className="card card-compact">
          <div className="metric-label">Proposed Risk State</div>
          <div style={{ marginTop: 'var(--space-3)' }}>
            <RiskStateBadge risk={evaluatedTelemetry.proposedRisk} />
          </div>
          <div className="metric-meta" style={{ marginTop: 'var(--space-2)' }}>
            {latestPacket ? (
              <>
                <Clock size={12} style={{ verticalAlign: -2, marginRight: 4 }} aria-hidden="true" />
                {formatRelativeAge(evaluatedTelemetry.ageSeconds)} · {formatDateTime(latestPacket.timestamp)}
              </>
            ) : (
              'No telemetry packet received yet.'
            )}
          </div>
        </div>

        <div className="card card-compact">
          <div className="metric-label">Workflow Summary</div>
          <div className="metric-value">{openIncidents.length}</div>
          <div className="metric-meta">
            Open incidents ({confirmedIncidents.length} confirmed) · {activeReports.length} unverified reports
          </div>
          <div className="metric-meta" style={{ marginTop: 4 }}>
            Plan checklist: {checklistDone}/{activePlan.checklist.length} · Blocked routes: {blockedRoutes}
          </div>
        </div>
      </div>

      {/* Operations summary — every figure below is derived from saved local records */}
      <div className="grid grid-4">
        <button type="button" className="card card-compact" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setActivePage('incidents')}>
          <div className="metric-label">Review queue</div>
          <div className="metric-value">{summary.reviewQueue.unreviewedIncidents + summary.reviewQueue.underReview + summary.reviewQueue.unreviewedReports}</div>
          <div className="metric-meta">
            {summary.reviewQueue.unreviewedIncidents} unreviewed · {summary.reviewQueue.underReview} under review incidents · {summary.reviewQueue.unreviewedReports} unverified reports
          </div>
        </button>
        <button type="button" className="card card-compact" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setActivePage('sync')}>
          <div className="metric-label">Offline queue (local)</div>
          <div className="metric-value">{summary.pendingOffline.pending + summary.pendingOffline.failed + summary.pendingOffline.conflicts}</div>
          <div className="metric-meta">
            {summary.pendingOffline.pending} pending · {summary.pendingOffline.failed} failed · {summary.pendingOffline.conflicts} conflicts — nothing transmitted
          </div>
        </button>
        <button type="button" className="card card-compact" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setActivePage('preparedness')}>
          <div className="metric-label">Plan completeness</div>
          <div className="metric-value">{summary.plan.completenessPercent}%</div>
          <ProgressBar percent={summary.plan.completenessPercent} label="Plan completeness" />
          <div className="metric-meta">
            {summary.plan.revisions} saved revision{summary.plan.revisions === 1 ? '' : 's'}
            {summary.plan.missing.length > 0 && ` · Missing: ${summary.plan.missing[0]}`}
          </div>
        </button>
        <button type="button" className="card card-compact" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setActivePage('resources')}>
          <div className="metric-label">Open tasks</div>
          <div className="metric-value">{summary.tasks.open + summary.tasks.inProgress}</div>
          <div className="metric-meta">
            {summary.tasks.open} open · {summary.tasks.inProgress} in progress · {summary.tasks.highPriorityOpen} high/critical
          </div>
        </button>
      </div>

      <div className="grid grid-2">
        <div className="card stack-sm">
          <h2 className="card-title">Recent events</h2>
          {summary.recentEvents.length === 0 ? (
            <EmptyState title="No saved activity yet" description="Incidents, reports, tasks, and drills appear here once recorded." />
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }} className="stack-sm">
              {summary.recentEvents.map((ev) => (
                <li key={ev.id}>
                  <button type="button" className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'space-between', textAlign: 'left' }} onClick={() => setActivePage(eventTarget[ev.kind], ev.refId)}>
                    <span>{ev.kind === 'drill' ? <StatusBadge tone="sim">EXERCISE</StatusBadge> : null} {ev.label}</span>
                    <span className="mono" style={{ fontSize: 'var(--text-xs)' }}>{formatDateTime(ev.timestamp)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card stack-sm">
          <h2 className="card-title">Playbooks &amp; drills</h2>
          {summary.playbooksInProgress.length === 0 ? (
            <p className="card-subtitle">No playbook is partially complete.</p>
          ) : (
            summary.playbooksInProgress.map((pb) => (
              <button key={pb.id} type="button" className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'space-between' }} onClick={() => setActivePage('playbooks', pb.id)}>
                <span>{pb.title}</span><span className="mono">{pb.percent}%</span>
              </button>
            ))
          )}
          <div className="row-between" style={{ fontSize: 'var(--text-sm)' }}>
            <span>Active exercise drills</span>
            <button type="button" className="btn btn-sm" onClick={() => setActivePage('drills')}>{summary.activeDrills} active</button>
          </div>
          <div className="row-between" style={{ fontSize: 'var(--text-sm)' }}>
            <span>Sensor node health</span>
            <button type="button" className="btn btn-sm" onClick={() => setActivePage('sensor_health')}>
              <SensorHealthBadge health={evaluatedTelemetry.health} />
            </button>
          </div>
        </div>
      </div>

      {/* Main split */}
      <div className="grid grid-sidebar-split">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent Water-Level Readings</h2>
              <p className="card-subtitle">
                {isReadingCurrent
                  ? 'Displaying readings with source, validity, and synthetic demo thresholds.'
                  : 'Waiting for fresh valid telemetry. Missing, stale, or invalid readings are never masked as normal.'}
              </p>
            </div>
            <div className="row">
              {systemMode === 'simulator' && (
                <>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setScenario('rising_water');
                      startSimulator();
                    }}
                  >
                    <FlaskConical size={14} aria-hidden="true" />
                    Demo: Rising Water
                  </button>
                  {simRunning ? (
                    <button type="button" className="btn btn-sm" onClick={pauseSimulator}>
                      Pause
                    </button>
                  ) : (
                    <button type="button" className="btn btn-sm btn-primary" onClick={startSimulator}>
                      Start
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
          <TelemetryChart
            history={data.telemetryHistory}
            metric="water"
            thresholds={data.thresholds}
            unit={unit}
          />
          <div className="callout callout-info" style={{ marginTop: 'var(--space-4)' }}>
            <span>
              <strong>Reason summary:</strong> {evaluatedTelemetry.reasons.join(' ')} Thresholds are synthetic
              defaults requiring local authority calibration.
            </span>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Active Incidents</h2>
                <p className="card-subtitle">Human review required before confirmation.</p>
              </div>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setActivePage('incidents')}>
                Console <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
            {openIncidents.length === 0 ? (
              <EmptyState
                title="No active incidents"
                description="When a sensor threshold is crossed or an operator creates an event, it appears here as Unreviewed."
              />
            ) : (
              <div className="stack-sm">
                {openIncidents.slice(0, 4).map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    className="card card-compact"
                    style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                    onClick={() => {
                      setActivePage('incidents', inc.id);
                    }}
                  >
                    <div className="row-between">
                      <strong style={{ fontSize: 'var(--text-sm)' }}>{inc.title}</strong>
                      <IncidentStatusBadge status={inc.status} />
                    </div>
                    <div className="row" style={{ marginTop: 6, fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                      <SourceBadge source={inc.source} />
                      <span>{inc.zone}</span>
                      <span>{formatDateTime(inc.updatedAt)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Preparedness Plan Status</h2>
                <p className="card-subtitle">{activePlan.name}</p>
              </div>
              <StatusBadge tone="warn">Prototype Map</StatusBadge>
            </div>
            <div className="stack-sm" style={{ fontSize: 'var(--text-sm)' }}>
              <div className="row-between">
                <span>Editable zones</span>
                <strong>{activePlan.zones.length}</strong>
              </div>
              <div className="row-between">
                <span>Assembly points / shelter slots</span>
                <strong>
                  {activePlan.locations.filter((l) => l.kind === 'assembly_point' || l.kind === 'shelter').length}
                </strong>
              </div>
              <div className="row-between">
                <span>Evacuation routes ({blockedRoutes} marked blocked)</span>
                <strong>{activePlan.routes.length}</strong>
              </div>
              <div className="row-between">
                <span>Checklist completed</span>
                <strong>
                  {checklistDone} / {activePlan.checklist.length}
                </strong>
              </div>
              <div className="row-between">
                <span>Last updated</span>
                <span className="mono" style={{ fontSize: 'var(--text-xs)' }}>
                  {formatDateTime(activePlan.updatedAt)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
