import { validateTelemetryPacket } from './validation';
import type {
  EvaluatedTelemetry,
  ProposedRiskState,
  SensorValidity,
  TelemetryPacketV1,
  ThresholdConfig,
} from '../types/domain';

/**
 * Evaluates a single telemetry packet against freshness, sensor flags, bounds, and synthetic thresholds.
 * Never treats missing, invalid, disconnected, or stale readings as normal/current.
 */
export function evaluateTelemetry(
  packet: TelemetryPacketV1 | null,
  thresholds: ThresholdConfig,
  nowMs: number = Date.now(),
  options: { disconnected?: boolean } = {}
): EvaluatedTelemetry {
  if (options.disconnected) {
    return {
      packet,
      health: 'disconnected',
      waterHealth: 'disconnected',
      rainHealth: 'disconnected',
      proposedRisk: 'unknown',
      reasons: ['Sensor link disconnected. Last reading (if any) is not current.'],
      ageSeconds: packet ? Math.max(0, (nowMs - Date.parse(packet.timestamp)) / 1000) : null,
    };
  }

  if (!packet) {
    return {
      packet: null,
      health: 'missing',
      waterHealth: 'missing',
      rainHealth: 'missing',
      proposedRisk: 'unknown',
      reasons: ['No telemetry packet received yet.'],
      ageSeconds: null,
    };
  }

  const parsedTs = Date.parse(packet.timestamp);
  if (Number.isNaN(parsedTs)) {
    return {
      packet,
      health: 'invalid',
      waterHealth: 'invalid',
      rainHealth: 'invalid',
      proposedRisk: 'unknown',
      reasons: ['Telemetry timestamp is invalid.'],
      ageSeconds: null,
    };
  }

  const ageSeconds = (nowMs - parsedTs) / 1000;
  const reasons: string[] = [];

  if (!packet.sensorFlags.commOk) {
    return {
      packet,
      health: 'disconnected',
      waterHealth: 'disconnected',
      rainHealth: 'disconnected',
      proposedRisk: 'unknown',
      reasons: ['Communication flag reports commOk = false (link interrupted).'],
      ageSeconds,
    };
  }

  const isStale = ageSeconds > thresholds.staleAfterSeconds;
  if (isStale) {
    reasons.push(
      `Reading is stale (${Math.round(ageSeconds)}s old; stale timeout is ${thresholds.staleAfterSeconds}s).`
    );
  }

  const waterHealth: SensorValidity = (() => {
    if (!packet.sensorFlags.waterOk) return 'invalid';
    if (packet.waterLevelCm === null || !Number.isFinite(packet.waterLevelCm)) return 'missing';
    if (packet.waterLevelCm < -5 || packet.waterLevelCm > 1000) return 'invalid';
    if (isStale) return 'stale';
    return 'valid';
  })();

  const rainHealth: SensorValidity = (() => {
    if (!packet.sensorFlags.rainOk) return 'invalid';
    if (packet.rainfallMmHr === null || !Number.isFinite(packet.rainfallMmHr)) return 'missing';
    if (packet.rainfallMmHr < 0 || packet.rainfallMmHr > 500) return 'invalid';
    if (isStale) return 'stale';
    return 'valid';
  })();

  if (waterHealth === 'invalid') reasons.push('Water-level sensor reported invalid flag or out-of-bounds value.');
  if (waterHealth === 'missing') reasons.push('Water-level reading is missing (null).');
  if (rainHealth === 'invalid') reasons.push('Rainfall sensor reported invalid flag or out-of-bounds value.');
  if (rainHealth === 'missing') reasons.push('Rainfall reading is missing (null).');

  let health: SensorValidity = 'valid';
  if (isStale) {
    health = 'stale';
  } else if (waterHealth === 'invalid' || rainHealth === 'invalid') {
    health = 'invalid';
  } else if (waterHealth === 'missing' && rainHealth === 'missing') {
    health = 'missing';
  } else if (waterHealth === 'missing' || rainHealth === 'missing') {
    health = 'invalid';
  }

  // If stale or both invalid/missing, risk cannot be claimed as normal
  if (isStale || (waterHealth !== 'valid' && rainHealth !== 'valid')) {
    return {
      packet,
      health,
      waterHealth,
      rainHealth,
      proposedRisk: 'unknown',
      reasons,
      ageSeconds,
    };
  }

  let proposedRisk: ProposedRiskState = 'normal';

  if (waterHealth === 'valid' && packet.waterLevelCm !== null) {
    if (packet.waterLevelCm >= thresholds.waterCrossedCm) {
      proposedRisk = 'threshold_crossed';
      reasons.push(
        `Water level ${packet.waterLevelCm.toFixed(1)} cm crossed synthetic threshold (${thresholds.waterCrossedCm} cm).`
      );
    } else if (packet.waterLevelCm >= thresholds.waterWatchCm) {
      if (proposedRisk === 'normal') proposedRisk = 'watch';
      reasons.push(
        `Water level ${packet.waterLevelCm.toFixed(1)} cm reached synthetic watch level (${thresholds.waterWatchCm} cm).`
      );
    }
  }

  if (rainHealth === 'valid' && packet.rainfallMmHr !== null) {
    if (packet.rainfallMmHr >= thresholds.rainCrossedMmHr) {
      proposedRisk = 'threshold_crossed';
      reasons.push(
        `Rainfall ${packet.rainfallMmHr.toFixed(1)} mm/hr crossed synthetic threshold (${thresholds.rainCrossedMmHr} mm/hr).`
      );
    } else if (packet.rainfallMmHr >= thresholds.rainWatchMmHr) {
      if (proposedRisk === 'normal') proposedRisk = 'watch';
      reasons.push(
        `Rainfall ${packet.rainfallMmHr.toFixed(1)} mm/hr reached synthetic watch level (${thresholds.rainWatchMmHr} mm/hr).`
      );
    }
  }

  if (reasons.length === 0) {
    reasons.push('Current valid readings are below configured synthetic watch thresholds.');
  }

  return {
    packet,
    health,
    waterHealth,
    rainHealth,
    proposedRisk,
    reasons,
    ageSeconds,
  };
}

/**
 * Safely parses a newline-delimited JSON packet from an ESP32 Web Serial stream.
 */
export function parseSerialTelemetryLine(line: string): {
  ok: boolean;
  packet?: TelemetryPacketV1;
  error?: string;
} {
  const trimmed = line.trim();
  if (!trimmed) return { ok: false, error: 'Empty serial line.' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'Malformed JSON from serial device.' };
  }
  const result = validateTelemetryPacket(parsed);
  if (!result.ok || !result.value) {
    return { ok: false, error: result.errors.join(' ') };
  }
  return { ok: true, packet: result.value };
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}
