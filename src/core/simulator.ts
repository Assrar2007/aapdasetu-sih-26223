import { TELEMETRY_SCHEMA_VERSION } from './constants';
import type { SimulatorScenarioId, TelemetryPacketV1 } from '../types/domain';

interface ScenarioFrame {
  waterLevelCm: number | null;
  rainfallMmHr: number | null;
  batteryMv: number | null;
  waterOk: boolean;
  rainOk: boolean;
  commOk: boolean;
  /** Optional artificial age in seconds so comm_loss can demonstrate stale data immediately. */
  ageOffsetSec?: number;
  note: string;
}

const SCENARIO_FRAMES: Record<SimulatorScenarioId, ScenarioFrame[]> = {
  baseline: [
    { waterLevelCm: 14, rainfallMmHr: 0, batteryMv: 4050, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED baseline — dry conditions.' },
    { waterLevelCm: 15, rainfallMmHr: 1.5, batteryMv: 4045, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED light drizzle.' },
    { waterLevelCm: 16, rainfallMmHr: 2.0, batteryMv: 4040, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED steady low level.' },
    { waterLevelCm: 15.5, rainfallMmHr: 1.0, batteryMv: 4040, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED baseline stable.' },
  ],
  rising_water: [
    { waterLevelCm: 22, rainfallMmHr: 10, batteryMv: 4020, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED steady rain beginning.' },
    { waterLevelCm: 34, rainfallMmHr: 18, batteryMv: 4015, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED drain level slowly rising.' },
    { waterLevelCm: 48, rainfallMmHr: 26, batteryMv: 4010, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED watch level reached (water & rain).' },
    { waterLevelCm: 62, rainfallMmHr: 32, batteryMv: 4000, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED water continuing to climb.' },
    { waterLevelCm: 76, rainfallMmHr: 36, batteryMv: 3995, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED approaching synthetic threshold.' },
    { waterLevelCm: 86, rainfallMmHr: 42, batteryMv: 3985, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED water threshold crossed — operator review required.' },
    { waterLevelCm: 94, rainfallMmHr: 46, batteryMv: 3980, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED elevated water level sustained.' },
    { waterLevelCm: 91, rainfallMmHr: 38, batteryMv: 3975, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED peak stabilizing.' },
  ],
  intense_rainfall: [
    { waterLevelCm: 20, rainfallMmHr: 16, batteryMv: 4030, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED rain intensity increasing.' },
    { waterLevelCm: 29, rainfallMmHr: 29, batteryMv: 4025, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED rainfall watch threshold reached.' },
    { waterLevelCm: 41, rainfallMmHr: 54, batteryMv: 4015, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED rainfall threshold crossed.' },
    { waterLevelCm: 56, rainfallMmHr: 68, batteryMv: 4010, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED heavy downpour pulse.' },
    { waterLevelCm: 64, rainfallMmHr: 58, batteryMv: 4005, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED runoff lag rising water.' },
    { waterLevelCm: 69, rainfallMmHr: 44, batteryMv: 4000, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED rainfall easing slightly.' },
  ],
  sensor_dropout: [
    { waterLevelCm: 32, rainfallMmHr: 14, batteryMv: 3960, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED normal before water sensor dropout.' },
    { waterLevelCm: null, rainfallMmHr: 18, batteryMv: 3955, waterOk: false, rainOk: true, commOk: true, note: 'SIMULATED water sensor failure (waterOk = false, null reading).' },
    { waterLevelCm: null, rainfallMmHr: 22, batteryMv: 3950, waterOk: false, rainOk: true, commOk: true, note: 'SIMULATED water sensor still invalid — inspection needed when safe.' },
    { waterLevelCm: 38, rainfallMmHr: 15, batteryMv: 3950, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED water sensor recovered.' },
  ],
  comm_loss: [
    { waterLevelCm: 42, rainfallMmHr: 21, batteryMv: 3910, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED last healthy packet before link drop.' },
    { waterLevelCm: 42, rainfallMmHr: 21, batteryMv: 3910, waterOk: true, rainOk: true, commOk: true, ageOffsetSec: 95, note: 'SIMULATED stale reading (no fresh packet for 95s).' },
    { waterLevelCm: null, rainfallMmHr: null, batteryMv: null, waterOk: false, rainOk: false, commOk: false, note: 'SIMULATED communication loss (commOk = false).' },
    { waterLevelCm: 46, rainfallMmHr: 19, batteryMv: 3900, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED link restored — fresh packet received.' },
  ],
  recovery: [
    { waterLevelCm: 88, rainfallMmHr: 30, batteryMv: 3920, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED high water starting to recede.' },
    { waterLevelCm: 72, rainfallMmHr: 18, batteryMv: 3920, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED water falling below threshold.' },
    { waterLevelCm: 54, rainfallMmHr: 10, batteryMv: 3925, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED still in watch band during drainage.' },
    { waterLevelCm: 36, rainfallMmHr: 4, batteryMv: 3930, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED returning toward baseline.' },
    { waterLevelCm: 22, rainfallMmHr: 1, batteryMv: 3935, waterOk: true, rainOk: true, commOk: true, note: 'SIMULATED baseline range — continue monitoring.' },
  ],
};

/**
 * Deterministically produces the next TelemetryPacketV1 for a scenario and step index.
 * Always stamps source: 'simulator'.
 */
export function generateSimulatedPacket(
  scenarioId: SimulatorScenarioId,
  stepIndex: number,
  sequence: number,
  nowMs: number = Date.now(),
  nodeId: string = 'SIM-NODE-01'
): TelemetryPacketV1 {
  const frames = SCENARIO_FRAMES[scenarioId] ?? SCENARIO_FRAMES.baseline;
  const safeIndex = ((stepIndex % frames.length) + frames.length) % frames.length;
  const frame = frames[safeIndex];
  const ageOffsetMs = (frame.ageOffsetSec ?? 0) * 1000;

  return {
    schema: TELEMETRY_SCHEMA_VERSION,
    nodeId,
    sequence,
    timestamp: new Date(nowMs - ageOffsetMs).toISOString(),
    source: 'simulator',
    waterLevelCm: frame.waterLevelCm,
    rainfallMmHr: frame.rainfallMmHr,
    batteryMv: frame.batteryMv,
    sensorFlags: {
      waterOk: frame.waterOk,
      rainOk: frame.rainOk,
      commOk: frame.commOk,
    },
    note: frame.note,
  };
}

export function getScenarioFrameCount(scenarioId: SimulatorScenarioId): number {
  return (SCENARIO_FRAMES[scenarioId] ?? SCENARIO_FRAMES.baseline).length;
}
