import React, { useMemo, useState } from 'react';
import { MessageSquarePlus, Search } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { IncidentStatusBadge, SourceBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { filterReports } from '../core/filtering';
import { validateCommunityReportInput } from '../core/validation';
import { REPORT_TYPE_LABELS } from '../core/constants';
import { formatDateTime } from '../core/units';
import type { IncidentStatus, ReportType } from '../types/domain';

export const ReportingPage: React.FC = () => {
  const { data, activePlan, submitCommunityReport, updateReportStatus } = useApp();

  // Form state
  const [reportType, setReportType] = useState<ReportType>('observation');
  const [reporterLabel, setReporterLabel] = useState('');
  const [zone, setZone] = useState(activePlan.zones[0]?.name ?? 'Zone A (Low-lying)');
  const [locationDescription, setLocationDescription] = useState('');
  const [explicitLocationNote, setExplicitLocationNote] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  // Filter state
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<ReportType | 'all'>('all');
  const [filterZone, setFilterZone] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<IncidentStatus | 'all'>('all');
  const [dateFrom, setDateFrom] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateCommunityReportInput({
      reporterLabel,
      reportType,
      zone,
      notes,
    });
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    setErrors([]);
    submitCommunityReport({
      reportType,
      reporterLabel,
      zone,
      locationDescription,
      explicitLocationNote,
      notes,
    });
    setNotes('');
    setLocationDescription('');
    setExplicitLocationNote('');
  };

  const zones = useMemo(
    () => Array.from(new Set([...activePlan.zones.map((z) => z.name), ...data.reports.map((r) => r.zone)])),
    [activePlan.zones, data.reports]
  );

  const filtered = useMemo(
    () =>
      filterReports(data.reports, {
        query,
        type: filterType,
        zone: filterZone,
        status: filterStatus,
        dateFrom: dateFrom || undefined,
      }),
    [data.reports, query, filterType, filterZone, filterStatus, dateFrom]
  );

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Community Reporting</h1>
          <p className="page-subtitle">
            Submit local observations, blocked routes, urgent assistance needs, or infrastructure issues.
            Submitted reports are always marked <strong>COMMUNITY REPORT (Unverified)</strong> until reviewed.
          </p>
        </div>
      </div>

      <div className="grid grid-sidebar-split">
        {/* Form */}
        <form className="card stack" onSubmit={handleSubmit} noValidate>
          <h2 className="card-title">Report an Observation</h2>
          <p className="card-subtitle">
            No precise GPS is required or silently collected. Avoid entering sensitive personal information.
          </p>

          {errors.length > 0 && (
            <div className="callout callout-danger" role="alert">
              <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="form-grid">
            <div className="field">
              <label htmlFor="rep-label">Operator / Reporter Label *</label>
              <input
                id="rep-label"
                className="input"
                placeholder="e.g., Volunteer-B or Resident-Label"
                value={reporterLabel}
                onChange={(e) => setReporterLabel(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="rep-type">Report Type *</label>
              <select
                id="rep-type"
                className="select"
                value={reportType}
                onChange={(e) => setReportType(e.target.value as ReportType)}
              >
                <option value="observation">Local observation</option>
                <option value="blocked_route">Blocked route</option>
                <option value="urgent_assistance">Urgent assistance need</option>
                <option value="infrastructure_issue">Infrastructure issue</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="rep-zone">Zone *</label>
              <select
                id="rep-zone"
                className="select"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
              >
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
                <option value="Other / Unlisted zone">Other / Unlisted zone</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="rep-loc">Optional Location Description</label>
              <input
                id="rep-loc"
                className="input"
                placeholder="e.g., Near culvert corner (no GPS required)"
                value={locationDescription}
                onChange={(e) => setLocationDescription(e.target.value)}
              />
            </div>

            <div className="field field-full">
              <label htmlFor="rep-notes">Observation Notes *</label>
              <textarea
                id="rep-notes"
                className="textarea"
                placeholder="Describe what you directly observed, approximate depth if safe, or blocked access..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                required
              />
            </div>

            <div className="field field-full">
              <label htmlFor="rep-explicit-loc">Optional Manual Coordinate Note (only if you choose)</label>
              <input
                id="rep-explicit-loc"
                className="input"
                placeholder="Leave blank unless you explicitly enter a reference note"
                value={explicitLocationNote}
                onChange={(e) => setExplicitLocationNote(e.target.value)}
              />
              <span className="field-hint">
                This app never requests browser geolocation automatically.
              </span>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            <MessageSquarePlus size={16} aria-hidden="true" />
            Submit as unverified report
          </button>
        </form>

        {/* Reports list + filters */}
        <div className="card stack">
          <h2 className="card-title">Submitted Reports ({filtered.length})</h2>
          <div className="form-grid">
            <div className="field field-full">
              <label htmlFor="rep-search">Search</label>
              <div style={{ position: 'relative' }}>
                <Search
                  size={15}
                  aria-hidden="true"
                  style={{ position: 'absolute', left: 10, top: 12, color: 'var(--color-text-muted)' }}
                />
                <input
                  id="rep-search"
                  className="input"
                  style={{ paddingLeft: 32 }}
                  placeholder="Search notes, reporter label, zone..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="rep-f-type">Type</label>
              <select
                id="rep-f-type"
                className="select"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as ReportType | 'all')}
              >
                <option value="all">All types</option>
                <option value="observation">Local observation</option>
                <option value="blocked_route">Blocked route</option>
                <option value="urgent_assistance">Urgent assistance</option>
                <option value="infrastructure_issue">Infrastructure issue</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="rep-f-status">Status</label>
              <select
                id="rep-f-status"
                className="select"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as IncidentStatus | 'all')}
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
              <label htmlFor="rep-f-zone">Zone</label>
              <select
                id="rep-f-zone"
                className="select"
                value={filterZone}
                onChange={(e) => setFilterZone(e.target.value)}
              >
                <option value="all">All zones</option>
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="rep-f-date">From date</label>
              <input
                id="rep-f-date"
                type="date"
                className="input"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No matching community reports"
              description="Submit an observation using the form or clear the filters above."
            />
          ) : (
            <div className="stack-sm">
              {filtered.map((rep) => (
                <div key={rep.id} className="card card-compact stack-sm">
                  <div className="row-between">
                    <div className="row">
                      <SourceBadge source={rep.source} />
                      <strong>{REPORT_TYPE_LABELS[rep.reportType]}</strong>
                    </div>
                    <IncidentStatusBadge status={rep.status} />
                  </div>
                  <p style={{ fontSize: 'var(--text-sm)' }}>{rep.notes}</p>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                    By {rep.reporterLabel} · {rep.zone}
                    {rep.locationDescription ? ` · ${rep.locationDescription}` : ''} ·{' '}
                    {formatDateTime(rep.createdAt)}
                  </div>
                  <div className="row">
                    <label htmlFor={`rep-st-${rep.id}`} className="sr-only">
                      Review status for {rep.id}
                    </label>
                    <select
                      id={`rep-st-${rep.id}`}
                      className="select"
                      style={{ maxWidth: 170, minHeight: 32, fontSize: 'var(--text-xs)' }}
                      value={rep.status}
                      onChange={(e) => updateReportStatus(rep.id, e.target.value as IncidentStatus)}
                    >
                      <option value="unreviewed">Unreviewed</option>
                      <option value="under_review">Under review</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="rejected">Rejected</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
