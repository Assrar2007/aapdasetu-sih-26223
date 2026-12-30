import React, { useMemo, useState } from 'react';
import { Download, Printer, Search, Trash2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { InsightsPanel } from '../features/insights/InsightsPanel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { IncidentStatusBadge, SourceBadge } from '../components/StatusBadge';
import { filterIncidents } from '../core/filtering';
import { downloadJsonFile } from '../core/persistence';
import { formatDateTime, formatRainfall, formatWaterLevel } from '../core/units';
import type { DataSource, IncidentRecord, IncidentStatus } from '../types/domain';

export const HistoryPage: React.FC = () => {
  const { data, deleteIncident, notify } = useApp();
  const unit = data.settings.unitPreference;

  const [query, setQuery] = useState('');
  const [zone, setZone] = useState('all');
  const [status, setStatus] = useState<IncidentStatus | 'all'>('all');
  const [source, setSource] = useState<DataSource | 'all'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [detailIncident, setDetailIncident] = useState<IncidentRecord | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const zones = useMemo(
    () => Array.from(new Set(data.incidents.map((i) => i.zone))),
    [data.incidents]
  );

  const filtered = useMemo(
    () =>
      filterIncidents(data.incidents, {
        query,
        zone,
        status,
        source,
        dateFrom: dateFrom || undefined,
      }),
    [data.incidents, query, zone, status, source, dateFrom]
  );

  const exportIncidentReport = (inc: IncidentRecord) => {
    downloadJsonFile(`aapdasetu-incident-${inc.id}.json`, {
      prototypeNotice:
        'AapdaSetu student prototype incident report (SIH PS 26223). Verify data source labels before citing.',
      exportedAt: new Date().toISOString(),
      incident: inc,
      linkedReports: data.reports.filter((r) => inc.linkedReportIds.includes(r.id)),
    });
    notify(`Exported incident report ${inc.id} as JSON.`);
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">History &amp; Insights</h1>
          <p className="page-subtitle">
            Search, filter, inspect full event timelines, and export JSON or printable prototype incident reports.
          </p>
        </div>
        <div className="page-actions no-print">
          <button type="button" className="btn" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            Print current view
          </button>
        </div>
      </div>

      <InsightsPanel />

      {/* Filters */}
      <div className="card no-print">
        <div className="grid grid-4">
          <div className="field">
            <label htmlFor="hist-q">Search</label>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                aria-hidden="true"
                style={{ position: 'absolute', left: 10, top: 12, color: 'var(--color-text-muted)' }}
              />
              <input
                id="hist-q"
                className="input"
                style={{ paddingLeft: 32 }}
                placeholder="ID, title, zone, reason..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="hist-zone">Zone</label>
            <select id="hist-zone" className="select" value={zone} onChange={(e) => setZone(e.target.value)}>
              <option value="all">All zones</option>
              {zones.map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="hist-status">Status</label>
            <select
              id="hist-status"
              className="select"
              value={status}
              onChange={(e) => setStatus(e.target.value as IncidentStatus | 'all')}
            >
              <option value="all">All statuses</option>
              <option value="unreviewed">Unreviewed</option>
              <option value="under_review">Under review</option>
              <option value="confirmed">Confirmed</option>
              <option value="rejected">Rejected</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="hist-source">Source</label>
            <select
              id="hist-source"
              className="select"
              value={source}
              onChange={(e) => setSource(e.target.value as DataSource | 'all')}
            >
              <option value="all">All sources</option>
              <option value="simulator">Simulated</option>
              <option value="physical_device">Physical device</option>
              <option value="community_report">Community report</option>
              <option value="operator_entry">Operator entry</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="hist-date">From date</label>
            <input
              id="hist-date"
              type="date"
              className="input"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No incidents match your filters"
          description="Incidents generated by the simulator or operator review workflow will appear here with full export options."
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Incident</th>
                  <th>Source</th>
                  <th>Zone</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="no-print">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inc) => (
                  <tr key={inc.id}>
                    <td>
                      <strong>{inc.title}</strong>
                      <div className="mono" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                        {inc.id}
                      </div>
                    </td>
                    <td><SourceBadge source={inc.source} /></td>
                    <td>{inc.zone}</td>
                    <td><IncidentStatusBadge status={inc.status} /></td>
                    <td style={{ fontSize: 'var(--text-xs)' }}>{formatDateTime(inc.createdAt)}</td>
                    <td className="no-print">
                      <div className="row">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setDetailIncident(inc)}
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => exportIncidentReport(inc)}
                        >
                          <Download size={13} aria-hidden="true" />
                          JSON
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          aria-label={`Delete ${inc.id}`}
                          onClick={() => setPendingDeleteId(inc.id)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail view */}
      {detailIncident && (
        <div className="card stack">
          <div className="row-between">
            <div>
              <h2 className="card-title">Incident Detail: {detailIncident.title}</h2>
              <p className="card-subtitle">
                Prototype report — Data source clearly stamped below.
              </p>
            </div>
            <div className="row no-print">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => exportIncidentReport(detailIncident)}
              >
                <Download size={14} aria-hidden="true" />
                Export JSON report
              </button>
              <button type="button" className="btn btn-sm" onClick={() => window.print()}>
                <Printer size={14} aria-hidden="true" />
                Print
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setDetailIncident(null)}>
                Close
              </button>
            </div>
          </div>

          <div className="row">
            <SourceBadge source={detailIncident.source} />
            <IncidentStatusBadge status={detailIncident.status} />
            <span className="mono" style={{ fontSize: 'var(--text-xs)' }}>ID: {detailIncident.id}</span>
          </div>

          <p style={{ fontSize: 'var(--text-sm)' }}>
            <strong>Trigger reason:</strong> {detailIncident.triggerReason}
          </p>
          <p style={{ fontSize: 'var(--text-sm)' }}>
            <strong>Readings snapshot:</strong> Water{' '}
            {formatWaterLevel(detailIncident.triggerInputs.waterLevelCm, unit)} · Rainfall{' '}
            {formatRainfall(detailIncident.triggerInputs.rainfallMmHr, unit)} · Health:{' '}
            {detailIncident.triggerInputs.sensorHealth}
          </p>

          <h3 style={{ fontSize: 'var(--text-base)' }}>Full Timeline</h3>
          <ul className="timeline">
            {detailIncident.timeline.map((t) => (
              <li key={t.id} className={`timeline-item ${t.tone}`}>
                <strong style={{ fontSize: 'var(--text-sm)' }}>{t.summary}</strong>
                {t.detail && <div style={{ fontSize: 'var(--text-xs)' }}>{t.detail}</div>}
                <div className="timeline-meta">
                  <span>{formatDateTime(t.timestamp)}</span>
                  <span>{t.actor}</span>
                  <SourceBadge source={t.source} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="Delete incident record?"
        description="This permanently removes the incident from local browser storage. Export a JSON copy first if you need to keep it."
        confirmLabel="Delete record"
        danger
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          if (pendingDeleteId) {
            deleteIncident(pendingDeleteId);
            if (detailIncident?.id === pendingDeleteId) setDetailIncident(null);
          }
          setPendingDeleteId(null);
        }}
      />
    </div>
  );
};
