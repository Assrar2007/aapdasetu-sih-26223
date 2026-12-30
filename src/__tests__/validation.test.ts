import { describe, expect, it } from 'vitest';
import {
  validateAppStateImport,
  validatePlanImport,
  validateTelemetryPacket,
  validateThresholds,
} from '../core/validation';

describe('validation', () => {
  it('rejects threshold configurations where crossed <= watch', () => {
    const res = validateThresholds({
      waterWatchCm: 80,
      waterCrossedCm: 50,
      rainWatchMmHr: 20,
      rainCrossedMmHr: 40,
      staleAfterSeconds: 30,
    });
    expect(res.ok).toBe(false);
  });

  it('rejects malformed telemetry packets', () => {
    const res = validateTelemetryPacket({ schema: 'wrong', nodeId: '' });
    expect(res.ok).toBe(false);
  });

  it('rejects malformed plan and backup imports safely', () => {
    expect(validatePlanImport(null).ok).toBe(false);
    expect(validatePlanImport({ name: 'Test' }).ok).toBe(false);
    expect(validateAppStateImport({ schemaVersion: 99 }).ok).toBe(false);
  });
});
