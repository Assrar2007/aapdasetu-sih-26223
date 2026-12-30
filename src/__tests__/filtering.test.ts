import { describe, expect, it } from 'vitest';
import { filterIncidents, filterReports } from '../core/filtering';
import type { CommunityReport, IncidentRecord } from '../types/domain';

describe('filtering', () => {
  it('filters community reports by type, zone, status, and search query', () => {
    const reports: CommunityReport[] = [
      {
        id: 'r1',
        reportType: 'blocked_route',
        reporterLabel: 'Vol-A',
        createdAt: '2026-12-30T08:00:00.000Z',
        zone: 'Zone A',
        locationDescription: 'Culvert',
        explicitLocationNote: '',
        notes: 'Branch blocking lane',
        status: 'unreviewed',
        source: 'community_report',
        reviewedBy: '',
        reviewedAt: null,
        linkedIncidentId: null,
      },
      {
        id: 'r2',
        reportType: 'observation',
        reporterLabel: 'Vol-B',
        createdAt: '2026-12-28T08:00:00.000Z',
        zone: 'Zone B',
        locationDescription: '',
        explicitLocationNote: '',
        notes: 'Light puddle near steps',
        status: 'resolved',
        source: 'community_report',
        reviewedBy: 'Op-1',
        reviewedAt: '2026-12-28T09:00:00.000Z',
        linkedIncidentId: null,
      },
    ];

    expect(filterReports(reports, { type: 'blocked_route' })).toHaveLength(1);
    expect(filterReports(reports, { zone: 'Zone B' })).toHaveLength(1);
    expect(filterReports(reports, { query: 'culvert' })).toHaveLength(1);
    expect(filterReports(reports, { dateFrom: '2026-12-29' })).toHaveLength(1);
  });

  it('filters incidents by source and status', () => {
    const incidents: IncidentRecord[] = [
      {
        id: 'inc-1',
        title: 'Threshold crossed',
        zone: 'Zone A',
        createdAt: '2026-12-30T09:00:00.000Z',
        updatedAt: '2026-12-30T09:00:00.000Z',
        status: 'confirmed',
        source: 'simulator',
        proposedRiskAtCreation: 'threshold_crossed',
        triggerReason: 'Water high',
        triggerInputs: {
          waterLevelCm: 90,
          rainfallMmHr: 40,
          sensorHealth: 'valid',
          thresholdSnapshot: { waterWatchCm: 45, waterCrossedCm: 80, rainWatchMmHr: 25, rainCrossedMmHr: 50 },
        },
        linkedReportIds: [],
        operatorLabel: 'Op-1',
        hasConflict: false,
        conflictNote: '',
        publicAlertConfirmed: true,
        publicAlertChannelNote: '',
        acknowledgedAt: null,
        acknowledgedBy: '',
        followUpAction: '',
        timeline: [],
      },
    ];

    expect(filterIncidents(incidents, { source: 'simulator', status: 'confirmed' })).toHaveLength(1);
    expect(filterIncidents(incidents, { source: 'physical_device' })).toHaveLength(0);
  });
});
