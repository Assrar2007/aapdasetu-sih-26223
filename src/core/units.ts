import type { UnitPreference } from '../types/domain';

export function formatWaterLevel(cm: number | null | undefined, unit: UnitPreference): string {
  if (cm === null || cm === undefined || !Number.isFinite(cm)) {
    return '—';
  }
  if (unit === 'imperial') {
    const inches = cm / 2.54;
    return `${inches.toFixed(1)} in`;
  }
  return `${cm.toFixed(1)} cm`;
}

export function formatRainfall(mmHr: number | null | undefined, unit: UnitPreference): string {
  if (mmHr === null || mmHr === undefined || !Number.isFinite(mmHr)) {
    return '—';
  }
  if (unit === 'imperial') {
    const inHr = mmHr / 25.4;
    return `${inHr.toFixed(2)} in/hr`;
  }
  return `${mmHr.toFixed(1)} mm/hr`;
}

export function waterUnitLabel(unit: UnitPreference): string {
  return unit === 'imperial' ? 'in' : 'cm';
}

export function rainUnitLabel(unit: UnitPreference): string {
  return unit === 'imperial' ? 'in/hr' : 'mm/hr';
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not available';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Invalid timestamp';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatRelativeAge(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return 'No timestamp';
  if (seconds < 0) return 'Future clock skew';
  if (seconds < 60) return `${Math.round(seconds)}s ago`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m ago`;
}
