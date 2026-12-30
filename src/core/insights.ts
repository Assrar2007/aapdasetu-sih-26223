import type { AppDataState, IncidentRecord } from '../types/domain';

export const MIN_SAMPLE_FOR_RATES = 3;

export interface Rate {
  numerator: number;
  denominator: number;
  /** null when the denominator is below the minimum sample size. */
  percent: number | null;
}

export function rate(numerator: number, denominator: number, min = MIN_SAMPLE_FOR_RATES): Rate {
  return { numerator, denominator, percent: denominator >= min ? Math.round((numerator / denominator) * 100) : null };
}

function countBy<T>(items: T[], key: (t: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const it of items) out[key(it)] = (out[key(it)] ?? 0) + 1;
  return out;
}

function firstReviewSeconds(inc: IncidentRecord): number | null {
  const start = Date.parse(inc.createdAt);
  const review = inc.timeline.find((t) => t.source === 'operator_entry' && /review started/i.test(t.summary));
  if (!review || Number.isNaN(start)) return null;
  const s = (Date.parse(review.timestamp) - start) / 1000;
  return Number.isFinite(s) && s >= 0 ? s : null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export interface Insights {
  hasEnoughData: boolean;
  totals: { incidents: number; reports: number; tasks: number; drills: number; packets: number };
  incidentsByStatus: Record<string, number>;
  incidentsBySource: Record<string, number>;
  incidentsBySensorHealth: Record<string, number>;
  reportsByStatus: Record<string, number>;
  reportsByType: Record<string, number>;
  recordsByDate: Array<{ date: string; incidents: number; reports: number }>;
  confirmationRate: Rate;
  rejectionRate: Rate;
  reportReviewRate: Rate;
  taskCompletionRate: Rate;
  medianTimeToReviewSeconds: number | null;
  timeToReviewSample: number;
  resolutionReasons: Array<{ reason: string; count: number }>;
}

/**
 * Aggregates ONLY saved local records. Zone/location text and reporter labels are intentionally excluded
 * from the output. Drill (exercise) data is counted separately and never mixed into incident stats.
 */
export function computeInsights(data: Pick<AppDataState, 'incidents' | 'reports' | 'recoveryTasks' | 'drills' | 'telemetryHistory'>): Insights {
  const { incidents, reports, recoveryTasks, drills, telemetryHistory } = data;
  const reviewed = incidents.filter((i) => ['confirmed', 'rejected', 'resolved'].includes(i.status));
  const confirmedEver = incidents.filter((i) => i.status === 'confirmed' || i.status === 'resolved' || i.publicAlertConfirmed);
  const reviewTimes = incidents.map(firstReviewSeconds).filter((x): x is number => x !== null);

  const dates = new Map<string, { incidents: number; reports: number }>();
  for (const i of incidents) {
    const d = i.createdAt.slice(0, 10);
    const cur = dates.get(d) ?? { incidents: 0, reports: 0 };
    cur.incidents += 1;
    dates.set(d, cur);
  }
  for (const r of reports) {
    const d = r.createdAt.slice(0, 10);
    const cur = dates.get(d) ?? { incidents: 0, reports: 0 };
    cur.reports += 1;
    dates.set(d, cur);
  }

  const reasons = countBy(
    incidents.filter((i) => i.closureReason && (i.status === 'resolved' || i.status === 'rejected')),
    (i) => `${i.status}: ${i.closureReason!.trim().slice(0, 60)}`
  );

  return {
    hasEnoughData: incidents.length + reports.length + recoveryTasks.length >= MIN_SAMPLE_FOR_RATES,
    totals: {
      incidents: incidents.length,
      reports: reports.length,
      tasks: recoveryTasks.length,
      drills: drills.length,
      packets: telemetryHistory.length,
    },
    incidentsByStatus: countBy(incidents, (i) => i.status),
    incidentsBySource: countBy(incidents, (i) => i.source),
    incidentsBySensorHealth: countBy(incidents, (i) => i.triggerInputs?.sensorHealth ?? 'unknown'),
    reportsByStatus: countBy(reports, (r) => r.status),
    reportsByType: countBy(reports, (r) => r.reportType),
    recordsByDate: [...dates.entries()].map(([date, v]) => ({ date, ...v })).sort((a, b) => a.date.localeCompare(b.date)),
    confirmationRate: rate(confirmedEver.length, reviewed.length),
    rejectionRate: rate(incidents.filter((i) => i.status === 'rejected').length, reviewed.length),
    reportReviewRate: rate(reports.filter((r) => r.status !== 'unreviewed').length, reports.length),
    taskCompletionRate: rate(recoveryTasks.filter((t) => t.status === 'completed').length, recoveryTasks.length),
    medianTimeToReviewSeconds: median(reviewTimes),
    timeToReviewSample: reviewTimes.length,
    resolutionReasons: Object.entries(reasons).map(([reason, count]) => ({ reason, count })),
  };
}
