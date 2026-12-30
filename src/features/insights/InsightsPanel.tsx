import React from 'react';
import { useApp } from '../../state/AppContext';
import { EmptyState } from '../../components/EmptyState';
import { computeInsights, MIN_SAMPLE_FOR_RATES, type Rate } from '../../core/insights';

const RateCard: React.FC<{ label: string; r: Rate; what: string }> = ({ label, r, what }) => (
  <div className="card card-compact">
    <div className="metric-label">{label}</div>
    <div className="metric-value">{r.percent === null ? '—' : `${r.percent}%`}</div>
    <div className="metric-meta">
      {r.numerator} of {r.denominator} {what}
      {r.percent === null && ` · needs ≥ ${MIN_SAMPLE_FOR_RATES} records for a rate`}
    </div>
  </div>
);

const Bars: React.FC<{ title: string; counts: Record<string, number> }> = ({ title, counts }) => {
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, n]) => s + n, 0);
  const max = Math.max(1, ...entries.map(([, n]) => n));
  return (
    <div className="card stack-sm">
      <h3 className="card-title" style={{ fontSize: 'var(--text-base)' }}>{title} <span style={{ fontWeight: 400, fontSize: 'var(--text-xs)' }}>(n = {total})</span></h3>
      {entries.length === 0 ? (
        <p className="card-subtitle">No saved records.</p>
      ) : (
        entries.map(([k, n]) => (
          <div key={k} className="bar-row">
            <span>{k.replace(/_/g, ' ')}</span>
            <div className="progress" aria-hidden="true"><span style={{ width: `${(n / max) * 100}%`, background: 'var(--color-primary, #1d4f91)' }} /></div>
            <span className="mono">{n}</span>
          </div>
        ))
      )}
    </div>
  );
};

export const InsightsPanel: React.FC = () => {
  const { data } = useApp();
  const ins = computeInsights(data);

  return (
    <section className="stack" aria-labelledby="insights-title">
      <div>
        <h2 id="insights-title" className="card-title">Insights from saved local records</h2>
        <p className="card-subtitle">
          Counts come only from this browser’s saved data. No predictive accuracy, flood probability, or population
          coverage is implied. Zone descriptions and reporter labels are excluded from aggregates. Exercise drills
          ({ins.totals.drills}) are counted separately and never mixed into incident figures.
        </p>
      </div>
      {!ins.hasEnoughData ? (
        <EmptyState
          title="Not enough saved data yet"
          description={`Insights appear after at least ${MIN_SAMPLE_FOR_RATES} incidents, reports, or tasks are saved (currently ${ins.totals.incidents + ins.totals.reports + ins.totals.tasks}).`}
        />
      ) : (
        <>
          <div className="grid grid-4">
            <RateCard label="Confirmed after review" r={ins.confirmationRate} what="reviewed incidents" />
            <RateCard label="Rejected after review" r={ins.rejectionRate} what="reviewed incidents" />
            <RateCard label="Reports reviewed" r={ins.reportReviewRate} what="community reports" />
            <RateCard label="Tasks completed" r={ins.taskCompletionRate} what="saved tasks" />
          </div>
          <div className="card card-compact">
            <div className="metric-label">Median time from incident creation to review start</div>
            <div className="metric-value">
              {ins.medianTimeToReviewSeconds === null ? '—' : `${Math.round(ins.medianTimeToReviewSeconds / 60)} min`}
            </div>
            <div className="metric-meta">Based on {ins.timeToReviewSample} incident(s) with saved review timestamps.</div>
          </div>
          <div className="grid grid-3">
            <Bars title="Incidents by status" counts={ins.incidentsByStatus} />
            <Bars title="Incidents by source" counts={ins.incidentsBySource} />
            <Bars title="Sensor health at incident creation" counts={ins.incidentsBySensorHealth} />
            <Bars title="Reports by status" counts={ins.reportsByStatus} />
            <Bars title="Reports by type" counts={ins.reportsByType} />
            <Bars title="Records by date (incidents + reports)" counts={Object.fromEntries(ins.recordsByDate.map((d) => [d.date, d.incidents + d.reports]))} />
          </div>
          <div className="card stack-sm">
            <h3 className="card-title" style={{ fontSize: 'var(--text-base)' }}>Resolution / rejection reasons</h3>
            {ins.resolutionReasons.length === 0 ? (
              <p className="card-subtitle">No closed incidents with a recorded reason yet.</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: '1rem' }}>{ins.resolutionReasons.map((r) => <li key={r.reason}>{r.reason} ({r.count})</li>)}</ul>
            )}
          </div>
        </>
      )}
    </section>
  );
};
