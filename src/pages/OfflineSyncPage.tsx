import React from 'react';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { StatusBadge, SyncStatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { SAMPLE_PROTOCOL_PACKET } from '../core/hardwareSpec';
import { formatDateTime } from '../core/units';

export const OfflineSyncPage: React.FC = () => {
  const {
    data,
    systemMode,
    updateSettings,
    triggerSimulatedSync,
    resolveConflictItem,
  } = useApp();

  const pendingCount = data.syncQueue.filter((q) => q.status === 'pending').length;
  const failedCount = data.syncQueue.filter((q) => q.status === 'failed').length;
  const syncedCount = data.syncQueue.filter((q) => q.status === 'synced_simulated').length;

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Offline Communications &amp; Local Queue</h1>
          <p className="page-subtitle">
            AapdaSetu operates fully locally without a cloud API. Changes queue in browser storage.
            Any sync action below is <strong>SIMULATED</strong> — no LoRa, mesh, SMS, or cloud server is claimed.
          </p>
        </div>
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => updateSettings({ simulateOffline: !data.settings.simulateOffline })}
          >
            <WifiOff size={15} aria-hidden="true" />
            {data.settings.simulateOffline ? 'Exit simulated offline' : 'Simulate offline mode'}
          </button>
        </div>
      </div>

      <div className="callout callout-warn">
        <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Honest transport note:</strong> Current build mode is <strong>{systemMode.toUpperCase()}</strong>.
          There is no live LoRa, mesh, SMS gateway, or remote cloud server connected in this prototype.
        </span>
      </div>

      {/* Queue summary & simulated controls */}
      <div className="grid grid-3">
        <div className="card card-compact">
          <div className="metric-label">Pending (Local)</div>
          <div className="metric-value">{pendingCount}</div>
        </div>
        <div className="card card-compact">
          <div className="metric-label">Failed / Conflict</div>
          <div className="metric-value">{failedCount}</div>
        </div>
        <div className="card card-compact">
          <div className="metric-label">Synced (Simulated)</div>
          <div className="metric-value">{syncedCount}</div>
        </div>
      </div>

      <div className="card stack">
        <div className="row-between">
          <div>
            <h2 className="card-title">Local Outbox Queue ({data.syncQueue.length})</h2>
            <p className="card-subtitle">
              Test queue persistence, simulated failure retry, and conflict resolution strategies.
            </p>
          </div>
          <div className="row">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={data.syncQueue.length === 0}
              onClick={() => triggerSimulatedSync()}
            >
              <RefreshCw size={14} aria-hidden="true" />
              Run simulated sync
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={data.syncQueue.length === 0}
              onClick={() => triggerSimulatedSync({ simulateConflict: true })}
            >
              Simulate conflict
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={data.syncQueue.length === 0}
              onClick={() => triggerSimulatedSync({ simulateFailure: true })}
            >
              Simulate failure
            </button>
          </div>
        </div>

        {data.syncQueue.length === 0 ? (
          <EmptyState
            title="Local queue is empty"
            description="Save a preparedness plan, submit a community report, or create a recovery task to see it queued locally."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Attempts</th>
                  <th>Updated</th>
                  <th>Resolution / Notes</th>
                </tr>
              </thead>
              <tbody>
                {data.syncQueue.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.label}</strong>
                      <div className="mono" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                        {item.entityId}
                      </div>
                    </td>
                    <td>{item.entityType.replace('_', ' ')}</td>
                    <td><SyncStatusBadge status={item.status} /></td>
                    <td className="mono">{item.attempts}</td>
                    <td style={{ fontSize: 'var(--text-xs)' }}>{formatDateTime(item.updatedAt)}</td>
                    <td>
                      {item.hasConflict ? (
                        <div className="stack-sm">
                          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-danger)' }}>
                            {item.conflictSummary}
                          </span>
                          <div className="row">
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => resolveConflictItem(item.id, 'keep_local')}
                            >
                              Keep local
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => resolveConflictItem(item.id, 'accept_remote_simulated')}
                            >
                              Accept peer (sim)
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => resolveConflictItem(item.id, 'manual_review')}
                            >
                              Manual review
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                          {item.lastError ?? (item.resolution ? `Resolved: ${item.resolution}` : '—')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Versioned JSON Contract */}
      <div className="card stack-sm">
        <div className="row-between">
          <div>
            <h2 className="card-title">Versioned Telemetry Contract</h2>
            <p className="card-subtitle">
              Future ESP32 nodes exchange newline-delimited JSON conforming to <code>aapdasetu.telemetry/v1</code>.
            </p>
          </div>
          <StatusBadge tone="info">Schema v1</StatusBadge>
        </div>
        <pre className="code-block">{JSON.stringify(SAMPLE_PROTOCOL_PACKET, null, 2)}</pre>
      </div>
    </div>
  );
};
