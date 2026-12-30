import { describe, expect, it } from 'vitest';
import { batteryState, createDefaultCalibrationChecklist, sequenceReport, summarizeSensorHealth } from '../core/sensorHealth';
import { DEFAULT_THRESHOLDS } from '../core/constants';
import type { TelemetryPacketV1 } from '../types/domain';

const NOW = Date.parse('2026-06-01T10:00:00.000Z');
const pkt = (p: Partial<TelemetryPacketV1> = {}): TelemetryPacketV1 => ({
  schema: 'aapdasetu.telemetry/v1',
  nodeId: 'node-01',
  sequence: 1,
  timestamp: new Date(NOW - 2000).toISOString(),
  source: 'simulator',
  waterLevelCm: 20,
  rainfallMmHr: 2,
  batteryMv: 3900,
  sensorFlags: { waterOk: true, rainOk: true, commOk: true },
  ...p,
});

describe('sensor health', () => {
  it('distinguishes no data, simulated, physical, stale, missing, invalid and disconnected', () => {
    const cal = createDefaultCalibrationChecklist();
    const s = (h: TelemetryPacketV1[], mode: 'simulator' | 'offline' | 'serial_device' = 'simulator') =>
      summarizeSensorHealth(h, DEFAULT_THRESHOLDS, mode, cal, NOW).state;
    expect(s([])).toBe('no_data');
    expect(s([], 'offline')).toBe('disconnected');
    expect(s([pkt()])).toBe('live_simulated');
    expect(s([pkt({ source: 'physical_device' })], 'serial_device')).toBe('live_physical');
    expect(s([pkt({ timestamp: new Date(NOW - 3_600_000).toISOString() })])).toBe('stale');
    expect(s([pkt({ waterLevelCm: null, sensorFlags: { waterOk: false, rainOk: true, commOk: true } })])).toMatch(/missing|invalid/);
    expect(s([pkt({ waterLevelCm: 5000 })])).toBe('invalid');
  });

  it('maps battery voltage to illustrative bands', () => {
    expect(batteryState(null)).toBe('unknown');
    expect(batteryState(3200)).toBe('critical');
    expect(batteryState(3500)).toBe('low');
    expect(batteryState(4000)).toBe('ok');
  });

  it('detects sequence gaps and resets', () => {
    const r = sequenceReport([pkt({ sequence: 1 }), pkt({ sequence: 2 }), pkt({ sequence: 5 }), pkt({ sequence: 1 })]);
    expect(r).toEqual({ packets: 4, gaps: 1, missingPackets: 2, resets: 1 });
  });

  it('never reports bench verification from simulator data or without evidence', () => {
    const cal = createDefaultCalibrationChecklist();
    const fresh = summarizeSensorHealth([pkt()], DEFAULT_THRESHOLDS, 'simulator', cal, NOW);
    expect(fresh.benchVerified).toBe(false);
    expect(fresh.verifiedChecks).toBe(0);
    const noEvidence = cal.map((c) => ({ ...c, state: 'verified_on_bench' as const }));
    expect(summarizeSensorHealth([pkt()], DEFAULT_THRESHOLDS, 'simulator', noEvidence, NOW).benchVerified).toBe(false);
    const withEvidence = noEvidence.map((c) => ({ ...c, evidenceNote: 'measured' }));
    expect(summarizeSensorHealth([], DEFAULT_THRESHOLDS, 'simulator', withEvidence, NOW).benchVerified).toBe(true);
  });
});
