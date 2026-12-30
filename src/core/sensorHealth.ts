import { evaluateTelemetry } from './sensorAdapter';
import type {
  CalibrationItem,
  EvaluatedTelemetry,
  SystemMode,
  TelemetryPacketV1,
  ThresholdConfig,
} from '../types/domain';

export type NodeDisplayState = 'no_data' | 'disconnected' | 'stale' | 'invalid' | 'missing' | 'live_simulated' | 'live_physical';

export type BatteryState = 'unknown' | 'ok' | 'low' | 'critical';

/** Prototype battery bands for a single Li-ion cell; illustrative, NOT a calibrated gauge. */
export function batteryState(mv: number | null | undefined): BatteryState {
  if (mv === null || mv === undefined || !Number.isFinite(mv)) return 'unknown';
  if (mv < 3300) return 'critical';
  if (mv < 3600) return 'low';
  return 'ok';
}

export function nodeDisplayState(ev: EvaluatedTelemetry): NodeDisplayState {
  if (!ev.packet) return ev.health === 'disconnected' ? 'disconnected' : 'no_data';
  if (ev.health === 'disconnected') return 'disconnected';
  if (ev.health === 'stale') return 'stale';
  if (ev.health === 'invalid') return 'invalid';
  if (ev.health === 'missing') return 'missing';
  return ev.packet.source === 'physical_device' ? 'live_physical' : 'live_simulated';
}

export interface SequenceReport {
  packets: number;
  gaps: number;
  missingPackets: number;
  resets: number;
}

/** Detects sequence gaps and resets within the buffered history of each node. */
export function sequenceReport(history: TelemetryPacketV1[]): SequenceReport {
  let gaps = 0;
  let missing = 0;
  let resets = 0;
  const lastByNode = new Map<string, number>();
  for (const p of history) {
    const prev = lastByNode.get(p.nodeId);
    if (prev !== undefined) {
      if (p.sequence <= prev) resets += 1;
      else if (p.sequence > prev + 1) {
        gaps += 1;
        missing += p.sequence - prev - 1;
      }
    }
    lastByNode.set(p.nodeId, p.sequence);
  }
  return { packets: history.length, gaps, missingPackets: missing, resets };
}

export interface SensorHealthSummary {
  state: NodeDisplayState;
  evaluated: EvaluatedTelemetry;
  battery: BatteryState;
  connectionMode: SystemMode;
  sequence: SequenceReport;
  flags: { waterOk: boolean; rainOk: boolean; commOk: boolean } | null;
  verifiedChecks: number;
  totalChecks: number;
  /** True only when every applicable bench item has operator-entered evidence. Simulator data never counts. */
  benchVerified: boolean;
}

export function summarizeSensorHealth(
  history: TelemetryPacketV1[],
  thresholds: ThresholdConfig,
  mode: SystemMode,
  calibration: CalibrationItem[],
  nowMs = Date.now()
): SensorHealthSummary {
  const latest = history.length ? history[history.length - 1] : null;
  const evaluated = evaluateTelemetry(latest, thresholds, nowMs, { disconnected: mode === 'offline' && !latest });
  const applicable = calibration.filter((c) => c.state !== 'not_applicable');
  const verified = applicable.filter((c) => c.state === 'verified_on_bench' && c.evidenceNote.trim().length > 0);
  return {
    state: nodeDisplayState(evaluated),
    evaluated,
    battery: batteryState(latest?.batteryMv),
    connectionMode: mode,
    sequence: sequenceReport(history),
    flags: latest ? latest.sensorFlags : null,
    verifiedChecks: verified.length,
    totalChecks: applicable.length,
    benchVerified: applicable.length > 0 && verified.length === applicable.length,
  };
}

export function createDefaultCalibrationChecklist(): CalibrationItem[] {
  const labels = [
    'Ultrasonic/water sensor reads a known reference distance on the bench',
    'Rain gauge tipping count matches a measured water volume',
    'Battery voltage reading compared against a multimeter',
    'Node emits valid aapdasetu.telemetry/v1 JSON over serial',
    'Sequence numbers increment without gaps over a 10-minute bench run',
    'Enclosure and cable glands inspected for water ingress',
  ];
  return labels.map((label, i) => ({
    id: `cal-${i + 1}`,
    label,
    state: 'not_physically_verified',
    evidenceNote: '',
    updatedAt: null,
  }));
}
