import type { PageId } from '../types/domain';

export interface NavEntry {
  id: PageId;
  label: string;
  group: 'COMMAND' | 'PLAN' | 'FIELD OPERATIONS' | 'RECORDS & SYSTEM';
  path: string;
}

export const NAV_ENTRIES: NavEntry[] = [
  { id: 'dashboard', label: 'Overview', group: 'COMMAND', path: 'overview' },
  { id: 'incidents', label: 'Incident Console', group: 'COMMAND', path: 'incidents' },
  { id: 'reporting', label: 'Community Reports', group: 'COMMAND', path: 'reports' },
  { id: 'preparedness', label: 'Preparedness Plan', group: 'PLAN', path: 'plan' },
  { id: 'drills', label: 'Drill & Scenarios', group: 'PLAN', path: 'drills' },
  { id: 'playbooks', label: 'Response Playbooks', group: 'PLAN', path: 'playbooks' },
  { id: 'simulator', label: 'Sensor Simulator', group: 'FIELD OPERATIONS', path: 'simulator' },
  { id: 'sensor_health', label: 'Sensor Health', group: 'FIELD OPERATIONS', path: 'sensor-health' },
  { id: 'resources', label: 'Resource Coordination', group: 'FIELD OPERATIONS', path: 'resources' },
  { id: 'recovery', label: 'Recovery', group: 'FIELD OPERATIONS', path: 'recovery' },
  { id: 'history', label: 'History & Insights', group: 'RECORDS & SYSTEM', path: 'history' },
  { id: 'hardware', label: 'Hardware Lab', group: 'RECORDS & SYSTEM', path: 'hardware' },
  { id: 'sync', label: 'Offline & Sync', group: 'RECORDS & SYSTEM', path: 'sync' },
  { id: 'settings', label: 'Settings', group: 'RECORDS & SYSTEM', path: 'settings' },
];

export const NAV_GROUPS = ['COMMAND', 'PLAN', 'FIELD OPERATIONS', 'RECORDS & SYSTEM'] as const;

export function navEntry(id: PageId): NavEntry {
  return NAV_ENTRIES.find((n) => n.id === id) ?? NAV_ENTRIES[0];
}

export interface Route {
  page: PageId;
  itemId: string | null;
}

/** Parses "#/incidents/inc-123" → { page: 'incidents', itemId: 'inc-123' }. Unknown paths fall back to overview. */
export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const entry = NAV_ENTRIES.find((n) => n.path === parts[0]);
  return { page: entry?.id ?? 'dashboard', itemId: entry && parts[1] ? decodeURIComponent(parts[1]) : null };
}

export function buildHash(page: PageId, itemId?: string | null): string {
  const base = `#/${navEntry(page).path}`;
  return itemId ? `${base}/${encodeURIComponent(itemId)}` : base;
}

export function pageTitle(page: PageId): string {
  return `${navEntry(page).label} · AapdaSetu (prototype)`;
}
