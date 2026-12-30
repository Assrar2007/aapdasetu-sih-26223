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
import { formatDateTime, formatRainfall, formatRelativeAge, formatWaterLevel } from '../core/units';

export const DashboardPage: React.FC = () => {
  const {
    data,
    activePlan,
    systemMode,
    latestPacket,
    evaluatedTelemetry,
    setActivePage,
    setSelectedIncidentId,
    simRunning,
    startSimulator,
    pauseSimulator,
    setScenario,
  } = useApp();

  const unit = data.settings.unitPreference;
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
          <h1 className="page-title">Community Dashboard</h1>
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
              setSelectedIncidentId(confirmedIncidents[0].id);
              setActivePage('incidents');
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
                      setSelectedIncidentId(inc.id);
                      setActivePage('incidents');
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
