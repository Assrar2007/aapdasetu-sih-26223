import { APP_STORAGE_KEY, createInitialAppState } from './constants';
import { validateAppStateImport } from './validation';
import { migrateAppState } from './migration';
import type { AppDataState } from '../types/domain';

export function loadAppState(): { state: AppDataState; warning: string | null } {
  try {
    const raw = window.localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) {
      return { state: createInitialAppState(), warning: null };
    }
    const parsed: unknown = JSON.parse(raw);
    const validated = validateAppStateImport(parsed);
    if (!validated.ok || !validated.value) {
      return {
        state: createInitialAppState(),
        warning: `Stored local data was malformed and could not be loaded safely (${validated.errors[0] ?? 'validation failed'}). Started with a clean prototype state.`,
      };
    }
    const migrated = migrateAppState(parsed);
    return {
      state: validated.value,
      warning: migrated.notes.length ? migrated.notes.join(' ') : null,
    };
  } catch {
    return {
      state: createInitialAppState(),
      warning: 'Local storage could not be read. Started with a clean prototype state.',
    };
  }
}

export function saveAppState(state: AppDataState): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to persist data in localStorage.',
    };
  }
}

export function clearAppStateStorage(): void {
  try {
    window.localStorage.removeItem(APP_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
