import React, { useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SystemModeBadge } from '../components/StatusBadge';
import { downloadJsonFile } from '../core/persistence';
import { validateAppStateImport } from '../core/validation';

export const SettingsPage: React.FC = () => {
  const {
    data,
    systemMode,
    updateSettings,
    setUnitPreference,
    importFullBackup,
    clearAllLocalData,
    notify,
  } = useApp();

  const [confirmClear, setConfirmClear] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const handleExportAll = () => {
    downloadJsonFile(`aapdasetu-backup-${new Date().toISOString().slice(0, 10)}.json`, data);
    notify('Full local workspace backup exported as JSON.');
  };

  const handleImportAll = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const res = validateAppStateImport(parsed);
      if (!res.ok || !res.value) {
        setImportError(res.errors.join(' '));
        return;
      }
      importFullBackup(res.value);
    } catch {
      setImportError('Backup file could not be parsed as valid JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings &amp; Local Data Handling</h1>
          <p className="page-subtitle">
            Manage display units, local operator label, backup export/import, and explicit data deletion.
          </p>
        </div>
        <SystemModeBadge mode={systemMode} />
      </div>

      <div className="grid grid-2">
        <div className="card stack">
          <h2 className="card-title">Preferences</h2>
          <div className="field">
            <label htmlFor="set-op">Default Operator Label</label>
            <input
              id="set-op"
              className="input"
              value={data.settings.operatorLabel}
              onChange={(e) => updateSettings({ operatorLabel: e.target.value })}
            />
            <span className="field-hint">
              Used when stamping incident reviews and follow-up logs. Avoid entering sensitive personal info.
            </span>
          </div>

          <div className="field">
            <label htmlFor="set-units">Display Units</label>
            <select
              id="set-units"
              className="select"
              value={data.settings.unitPreference}
              onChange={(e) => setUnitPreference(e.target.value as 'metric' | 'imperial')}
            >
              <option value="metric">Metric (cm, mm/hr)</option>
              <option value="imperial">Imperial (in, in/hr)</option>
            </select>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={data.settings.simulateOffline}
              onChange={(e) => updateSettings({ simulateOffline: e.target.checked })}
            />
            <span>Simulate offline (local-only) mode</span>
          </label>
        </div>

        <div className="card stack">
          <h2 className="card-title">Storage &amp; Privacy</h2>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
            {data.settings.retentionNote}
          </p>
          <div className="stack-sm" style={{ fontSize: 'var(--text-sm)' }}>
            <div className="row-between">
              <span>Saved preparedness plans</span>
              <strong>{data.plans.length}</strong>
            </div>
            <div className="row-between">
              <span>Saved incidents</span>
              <strong>{data.incidents.length}</strong>
            </div>
            <div className="row-between">
              <span>Saved community reports</span>
              <strong>{data.reports.length}</strong>
            </div>
            <div className="row-between">
              <span>Saved recovery tasks</span>
              <strong>{data.recoveryTasks.length}</strong>
            </div>
            <div className="row-between">
              <span>Telemetry buffer packets</span>
              <strong>{data.telemetryHistory.length}</strong>
            </div>
          </div>

          <div className="row">
            <button type="button" className="btn btn-primary" onClick={handleExportAll}>
              <Download size={16} aria-hidden="true" />
              Export full JSON backup
            </button>
            <label className="btn" style={{ cursor: 'pointer' }}>
              <Upload size={16} aria-hidden="true" />
              Restore backup JSON
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImportAll}
                className="sr-only"
              />
            </label>
          </div>

          {importError && (
            <div className="callout callout-danger" role="alert">
              <strong>Restore rejected:</strong> {importError}
            </div>
          )}

          <hr className="divider" />

          <div className="stack-sm">
            <strong style={{ fontSize: 'var(--text-sm)', color: 'var(--color-danger)' }}>
              Danger Zone
            </strong>
            <button
              type="button"
              className="btn btn-danger"
              style={{ alignSelf: 'flex-start' }}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={16} aria-hidden="true" />
              Clear all local data
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear all local AapdaSetu records?"
        description="This deletes all saved plans, incidents, community reports, recovery tasks, queue items, and telemetry history from browser storage and reloads a fresh blank template."
        confirmLabel="Yes, clear everything"
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          clearAllLocalData();
          setConfirmClear(false);
        }}
      />
    </div>
  );
};
