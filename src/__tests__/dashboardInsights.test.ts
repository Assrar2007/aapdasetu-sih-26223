import { describe, expect, it } from 'vitest';
import { computeDashboard } from '../core/dashboard';
import { computeInsights, rate } from '../core/insights';
import { createInitialAppState } from '../core/constants';
import { enqueueSyncItem } from '../core/syncQueue';
import type { CommunityReport, IncidentRecord } from '../types/domain';

const incident = (p: Partial<IncidentRecord>): IncidentRecord =>
  ({
    id: Math.random().toString(36),
    title: 'Inc',
    zone: 'Secret Lane 4',
    createdAt: '2026-06-01T10:00:00.000Z',
    updatedAt: '2026-06-01T10:00:00.000Z',
    status: 'unreviewed',
    source: 'simulator',
    proposedRiskAtCreation: 'threshold_crossed',
    triggerReason: '',
    triggerInputs: { waterLevelCm: 1, rainfallMmHr: 1, sensorHealth: 'valid', thresholdSnapshot: { waterWatchCm: 1, waterCrossedCm: 2, rainWatchMmHr: 1, rainCrossedMmHr: 2 } },
    linkedReportIds: [],
    operatorLabel: 'Op',
    hasConflict: false,
    conflictNote: '',
    publicAlertConfirmed: false,
    publicAlertChannelNote: '',
    acknowledgedAt: null,
    acknowledgedBy: '',
    followUpAction: '',
    timeline: [],
    ...p,
  }) as IncidentRecord;

describe('dashboard aggregation', () => {
  it('returns zeroed, honest values for a fresh state', () => {
    const s = createInitialAppState();
    const d = computeDashboard(s, s.plans[0]);
    expect(d.reviewQueue).toEqual({ unreviewedIncidents: 0, underReview: 0, confirmed: 0, unreviewedReports: 0 });
    expect(d.pendingOffline).toEqual({ pending: 0, failed: 0, conflicts: 0 });
    expect(d.tasks.open).toBe(0);
    expect(d.recentEvents).toEqual([]);
    expect(d.plan.revisions).toBe(0);
    expect(d.plan.completenessPercent).toBeGreaterThanOrEqual(0);
  });

  it('derives counts from saved records', () => {
    const s = createInitialAppState();
    s.incidents = [incident({ status: 'unreviewed' }), incident({ status: 'under_review' }), incident({ status: 'confirmed' })];
    s.syncQueue = enqueueSyncItem([], { entityType: 'community_report', entityId: 'r', label: 'x' });
    const d = computeDashboard(s, s.plans[0]);
    expect(d.reviewQueue.unreviewedIncidents).toBe(1);
    expect(d.reviewQueue.underReview).toBe(1);
    expect(d.reviewQueue.confirmed).toBe(1);
    expect(d.pendingOffline.pending).toBe(1);
    expect(d.recentEvents).toHaveLength(3);
  });
});

describe('insights', () => {
  it('shows the not-enough-data state for tiny datasets and hides rates below sample size', () => {
    const s = createInitialAppState();
    s.incidents = [incident({ status: 'confirmed', publicAlertConfirmed: true })];
    const ins = computeInsights(s);
    expect(ins.hasEnoughData).toBe(false);
    expect(ins.confirmationRate).toEqual({ numerator: 1, denominator: 1, percent: null });
    expect(rate(2, 4).percent).toBe(50);
  });

  it('aggregates without exposing zone or reporter text, and computes median review time from timestamps', () => {
    const s = createInitialAppState();
    s.incidents = [
      incident({ status: 'rejected', closureReason: 'Sensor glitch', timeline: [{ id: 't', timestamp: '2026-06-01T10:10:00.000Z', actor: 'Op', source: 'operator_entry', summary: 'Review started by Op', tone: 'warn' }] }),
      incident({ status: 'resolved', publicAlertConfirmed: true, closureReason: 'Water receded' }),
      incident({ status: 'unreviewed' }),
    ];
    s.reports = [{ id: 'r1', reportType: 'observation', reporterLabel: 'Ravi-private', createdAt: '2026-06-02T00:00:00.000Z', zone: 'Secret Lane 4', locationDescription: 'house 12', explicitLocationNote: '', notes: '', status: 'unreviewed', source: 'community_report', reviewedBy: '', reviewedAt: null, linkedIncidentId: null } as CommunityReport];
    const ins = computeInsights(s);
    expect(ins.hasEnoughData).toBe(true);
    expect(ins.confirmationRate.denominator).toBe(2);
    expect(ins.medianTimeToReviewSeconds).toBe(600);
    expect(ins.timeToReviewSample).toBe(1);
    expect(ins.recordsByDate).toEqual([
      { date: '2026-06-01', incidents: 3, reports: 0 },
      { date: '2026-06-02', incidents: 0, reports: 1 },
    ]);
    const json = JSON.stringify(ins);
    expect(json).not.toContain('Secret Lane');
    expect(json).not.toContain('Ravi-private');
    expect(json).not.toContain('house 12');
  });
});
