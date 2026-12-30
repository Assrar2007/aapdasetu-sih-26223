import { TELEMETRY_SCHEMA_VERSION } from './constants';
import type {
  AppDataState,
  CommunityReport,
  PreparednessPlan,
  TelemetryPacketV1,
  ThresholdConfig,
} from '../types/domain';

export interface ValidationResult<T> {
  ok: boolean;
  value?: T;
  errors: string[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumberOrNull(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

export function validateTelemetryPacket(raw: unknown): ValidationResult<TelemetryPacketV1> {
  const errors: string[] = [];
  if (!isObject(raw)) {
    return { ok: false, errors: ['Telemetry payload must be a JSON object.'] };
  }
  if (raw.schema !== TELEMETRY_SCHEMA_VERSION) {
    errors.push(`Unsupported or missing schema. Expected "${TELEMETRY_SCHEMA_VERSION}".`);
  }
  if (typeof raw.nodeId !== 'string' || raw.nodeId.trim().length === 0) {
    errors.push('nodeId must be a non-empty string.');
  }
  if (typeof raw.sequence !== 'number' || !Number.isInteger(raw.sequence) || raw.sequence < 0) {
    errors.push('sequence must be a non-negative integer.');
  }
  if (typeof raw.timestamp !== 'string' || Number.isNaN(Date.parse(raw.timestamp))) {
    errors.push('timestamp must be a valid ISO-8601 string.');
  }
  if (raw.source !== 'simulator' && raw.source !== 'physical_device') {
    errors.push('source must be "simulator" or "physical_device".');
  }
  if (!isFiniteNumberOrNull(raw.waterLevelCm)) {
    errors.push('waterLevelCm must be a finite number or null.');
  } else if (typeof raw.waterLevelCm === 'number' && (raw.waterLevelCm < -5 || raw.waterLevelCm > 1000)) {
    errors.push('waterLevelCm is outside plausible prototype bounds (-5 to 1000 cm).');
  }
  if (!isFiniteNumberOrNull(raw.rainfallMmHr)) {
    errors.push('rainfallMmHr must be a finite number or null.');
  } else if (typeof raw.rainfallMmHr === 'number' && (raw.rainfallMmHr < 0 || raw.rainfallMmHr > 500)) {
    errors.push('rainfallMmHr is outside plausible prototype bounds (0 to 500 mm/hr).');
  }
  if (!isFiniteNumberOrNull(raw.batteryMv)) {
    errors.push('batteryMv must be a finite number or null.');
  }
  if (!isObject(raw.sensorFlags)) {
    errors.push('sensorFlags object is required.');
  } else {
    for (const flag of ['waterOk', 'rainOk', 'commOk']) {
      if (typeof raw.sensorFlags[flag] !== 'boolean') {
        errors.push(`sensorFlags.${flag} must be a boolean.`);
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: raw as unknown as TelemetryPacketV1,
    errors: [],
  };
}

export function validateThresholds(input: Partial<ThresholdConfig>): ValidationResult<ThresholdConfig> {
  const errors: string[] = [];
  const waterWatchCm = Number(input.waterWatchCm);
  const waterCrossedCm = Number(input.waterCrossedCm);
  const rainWatchMmHr = Number(input.rainWatchMmHr);
  const rainCrossedMmHr = Number(input.rainCrossedMmHr);
  const staleAfterSeconds = Number(input.staleAfterSeconds);

  if (!Number.isFinite(waterWatchCm) || waterWatchCm <= 0) {
    errors.push('Water watch threshold must be greater than 0 cm.');
  }
  if (!Number.isFinite(waterCrossedCm) || waterCrossedCm <= waterWatchCm) {
    errors.push('Water threshold-crossed value must be greater than the watch value.');
  }
  if (!Number.isFinite(rainWatchMmHr) || rainWatchMmHr <= 0) {
    errors.push('Rainfall watch threshold must be greater than 0 mm/hr.');
  }
  if (!Number.isFinite(rainCrossedMmHr) || rainCrossedMmHr <= rainWatchMmHr) {
    errors.push('Rainfall threshold-crossed value must be greater than the watch value.');
  }
  if (!Number.isFinite(staleAfterSeconds) || staleAfterSeconds < 5 || staleAfterSeconds > 3600) {
    errors.push('Stale timeout must be between 5 and 3600 seconds.');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      waterWatchCm,
      waterCrossedCm,
      rainWatchMmHr,
      rainCrossedMmHr,
      staleAfterSeconds,
      isSyntheticDefault: Boolean(input.isSyntheticDefault),
      lastUpdatedAt: new Date().toISOString(),
      operatorNote:
        (input.operatorNote ?? '').trim() ||
        'Edited demo threshold — requires local authority and sensor calibration.',
    },
    errors: [],
  };
}

export function validateCommunityReportInput(input: {
  reporterLabel: string;
  reportType: string;
  zone: string;
  notes: string;
}): ValidationResult<Pick<CommunityReport, 'reporterLabel' | 'reportType' | 'zone' | 'notes'>> {
  const errors: string[] = [];
  if (!input.reporterLabel.trim()) {
    errors.push('Please enter an operator or community label (e.g., Volunteer-A).');
  }
  if (!['observation', 'blocked_route', 'urgent_assistance', 'infrastructure_issue'].includes(input.reportType)) {
    errors.push('Please choose a valid report type.');
  }
  if (!input.zone.trim()) {
    errors.push('Please select or enter a zone.');
  }
  if (input.notes.trim().length < 5) {
    errors.push('Please provide at least a brief observation note (5+ characters).');
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      reporterLabel: input.reporterLabel.trim(),
      reportType: input.reportType as CommunityReport['reportType'],
      zone: input.zone.trim(),
      notes: input.notes.trim(),
    },
    errors: [],
  };
}

export function validatePlanImport(raw: unknown): ValidationResult<PreparednessPlan> {
  const errors: string[] = [];
  if (!isObject(raw)) {
    return { ok: false, errors: ['Imported plan JSON must be an object.'] };
  }
  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    errors.push('Plan must include a non-empty "name".');
  }
  if (!Array.isArray(raw.zones)) {
    errors.push('Plan must include a "zones" array.');
  }
  if (!Array.isArray(raw.locations)) {
    errors.push('Plan must include a "locations" array.');
  }
  if (!Array.isArray(raw.routes)) {
    errors.push('Plan must include a "routes" array.');
  }
  if (!Array.isArray(raw.checklist)) {
    errors.push('Plan must include a "checklist" array.');
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: raw as unknown as PreparednessPlan,
    errors: [],
  };
}

export function validateAppStateImport(raw: unknown): ValidationResult<AppDataState> {
  const errors: string[] = [];
  if (!isObject(raw)) {
    return { ok: false, errors: ['Backup JSON must be an object.'] };
  }
  if (raw.schemaVersion !== 1) {
    errors.push('Unsupported backup schemaVersion. Expected 1.');
  }
  if (!Array.isArray(raw.plans) || raw.plans.length === 0) {
    errors.push('Backup must contain at least one preparedness plan.');
  }
  if (!Array.isArray(raw.incidents)) {
    errors.push('Backup must contain an "incidents" array.');
  }
  if (!Array.isArray(raw.reports)) {
    errors.push('Backup must contain a "reports" array.');
  }
  if (!Array.isArray(raw.recoveryTasks)) {
    errors.push('Backup must contain a "recoveryTasks" array.');
  }
  if (!Array.isArray(raw.syncQueue)) {
    errors.push('Backup must contain a "syncQueue" array.');
  }
  if (!isObject(raw.thresholds)) {
    errors.push('Backup must contain a "thresholds" object.');
  } else {
    const tCheck = validateThresholds(raw.thresholds as Partial<ThresholdConfig>);
    if (!tCheck.ok) {
      errors.push(...tCheck.errors.map((e) => `thresholds: ${e}`));
    }
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: raw as unknown as AppDataState,
    errors: [],
  };
}
