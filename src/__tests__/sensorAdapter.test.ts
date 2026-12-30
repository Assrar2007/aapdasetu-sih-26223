import { describe, expect, it } from 'vitest';
import { DEFAULT_THRESHOLDS } from '../core/constants';
import { evaluateTelemetry, parseSerialTelemetryLine } from '../core/sensorAdapter';
import type { TelemetryPacketV1 } from '../types/domain';

const baseTime = Date.parse('2026-12-30T10:00:00.000Z');

function makePacket(overrides: Partial<TelemetryPacketV1> = {}): TelemetryPacketV1 {
  return {
    schema: 'aapdasetu.telemetry/v1',
    nodeId: 'TEST-NODE',
    sequence: 1,
    timestamp: new Date(baseTime).toISOString(),
    source: 'simulator',
    waterLevelCm: 20,
    rainfallMmHr: 5,
    batteryMv: 4000,
    sensorFlags: { waterOk: true, rainOk: true, commOk: true },
    ...overrides,
  };
}

describe('evaluateTelemetry', () => {
  it('returns missing when packet is null', () => {
    const res = evaluateTelemetry(null, DEFAULT_THRESHOLDS, baseTime);
    expect(res.health).toBe('missing');
    expect(res.proposedRisk).toBe('unknown');
  });

  it('detects watch and threshold_crossed transitions', () => {
    const watchRes = evaluateTelemetry(makePacket({ waterLevelCm: 50 }), DEFAULT_THRESHOLDS, baseTime);
    expect(watchRes.health).toBe('valid');
    expect(watchRes.proposedRisk).toBe('watch');

    const crossedRes = evaluateTelemetry(makePacket({ waterLevelCm: 85 }), DEFAULT_THRESHOLDS, baseTime);
    expect(crossedRes.health).toBe('valid');
    expect(crossedRes.proposedRisk).toBe('threshold_crossed');
  });

  it('marks stale readings as unknown risk rather than normal', () => {
    const staleNow = baseTime + (DEFAULT_THRESHOLDS.staleAfterSeconds + 15) * 1000;
    const res = evaluateTelemetry(makePacket({ waterLevelCm: 10 }), DEFAULT_THRESHOLDS, staleNow);
    expect(res.health).toBe('stale');
    expect(res.proposedRisk).toBe('unknown');
  });

  it('marks disconnected when commOk is false', () => {
    const res = evaluateTelemetry(
      makePacket({ sensorFlags: { waterOk: false, rainOk: false, commOk: false } }),
      DEFAULT_THRESHOLDS,
      baseTime
    );
    expect(res.health).toBe('disconnected');
    expect(res.proposedRisk).toBe('unknown');
  });

  it('parses valid serial JSON and rejects malformed input', () => {
    const ok = parseSerialTelemetryLine(JSON.stringify(makePacket()));
    expect(ok.ok).toBe(true);
    const bad = parseSerialTelemetryLine('{not valid json');
    expect(bad.ok).toBe(false);
  });
});
