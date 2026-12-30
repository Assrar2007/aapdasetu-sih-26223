import { describe, expect, it } from 'vitest';
import { DEFAULT_THRESHOLDS } from '../core/constants';
import { createIncidentFromTelemetry, transitionIncidentStatus } from '../core/incidentWorkflow';
import { evaluateTelemetry } from '../core/sensorAdapter';

describe('incident review workflow', () => {
  it('enforces unreviewed -> under_review -> confirmed with explicit human checkbox', () => {
    const now = Date.now();
    const evaled = evaluateTelemetry(
      {
        schema: 'aapdasetu.telemetry/v1',
        nodeId: 'SIM-NODE-01',
        sequence: 5,
        timestamp: new Date(now).toISOString(),
        source: 'simulator',
        waterLevelCm: 90,
        rainfallMmHr: 40,
        batteryMv: 3980,
        sensorFlags: { waterOk: true, rainOk: true, commOk: true },
      },
      DEFAULT_THRESHOLDS,
      now
    );

    const inc = createIncidentFromTelemetry(evaled, DEFAULT_THRESHOLDS, 'Zone A', 'Op-1');
    expect(inc.status).toBe('unreviewed');

    // Cannot skip straight to confirmed
    const skip = transitionIncidentStatus(inc, 'confirmed', 'Op-1', 'skip', { confirmPublicAlert: true });
    expect(skip.ok).toBe(false);

    // Move to under_review
    const underReview = transitionIncidentStatus(inc, 'under_review', 'Op-1', 'Checking feed');
    expect(underReview.ok).toBe(true);
    expect(underReview.incident?.status).toBe('under_review');

    // Cannot confirm without explicit human checkbox
    const noCheck = transitionIncidentStatus(underReview.incident!, 'confirmed', 'Op-1', 'Confirmed');
    expect(noCheck.ok).toBe(false);

    // Confirm with checkbox
    const confirmed = transitionIncidentStatus(underReview.incident!, 'confirmed', 'Op-1', 'Confirmed visually', {
      confirmPublicAlert: true,
    });
    expect(confirmed.ok).toBe(true);
    expect(confirmed.incident?.status).toBe('confirmed');
    expect(confirmed.incident?.publicAlertConfirmed).toBe(true);

    // Resolve
    const resolved = transitionIncidentStatus(confirmed.incident!, 'resolved', 'Op-1', 'Water receded');
    expect(resolved.ok).toBe(true);
    expect(resolved.incident?.status).toBe('resolved');
  });
});
