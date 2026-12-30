import { describe, expect, it } from 'vitest';
import { generateSimulatedPacket } from '../core/simulator';

describe('simulator determinism', () => {
  it('produces identical readings for the same scenario, step, and timestamp', () => {
    const fixedNow = Date.parse('2026-12-30T10:00:00.000Z');
    const a = generateSimulatedPacket('rising_water', 5, 10, fixedNow);
    const b = generateSimulatedPacket('rising_water', 5, 10, fixedNow);
    expect(a).toEqual(b);
    expect(a.source).toBe('simulator');
    expect(a.schema).toBe('aapdasetu.telemetry/v1');
  });

  it('produces null water reading and waterOk=false in sensor_dropout scenario', () => {
    const p = generateSimulatedPacket('sensor_dropout', 1, 2, Date.now());
    expect(p.waterLevelCm).toBeNull();
    expect(p.sensorFlags.waterOk).toBe(false);
    expect(p.sensorFlags.rainOk).toBe(true);
  });

  it('produces commOk=false in comm_loss scenario frame 2', () => {
    const p = generateSimulatedPacket('comm_loss', 2, 3, Date.now());
    expect(p.sensorFlags.commOk).toBe(false);
  });
});
