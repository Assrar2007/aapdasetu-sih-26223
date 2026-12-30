import React, { useState } from 'react';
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
    retrySyncItem,
    discardSyncedItems,
  } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const conflictCount = data.syncQueue.filter((q) => q.hasConflict).length;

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
          <div className="metric-meta">{conflictCount} need a deliberate conflict decision</div>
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
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              disabled={syncedCount === 0}
              onClick={discardSyncedItems}
            >
              Clear simulated-synced log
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
                  <React.Fragment key={item.id}>
                  <tr>
                    <td>
                      <strong>{item.label}</strong>
                      <div className="mono" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                        {item.entityId}
                      </div>
                    </td>
                    <td>{item.entityType.replace(/_/g, ' ')}</td>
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
                        <div className="stack-sm">
                          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                            {item.lastError ?? (item.resolution ? `Resolved: ${item.resolution.replace(/_/g, ' ')}` : '—')}
                          </span>
                          {(item.status === 'failed' || item.resolution === 'manual_review') && item.status !== 'pending' && (
                            <button type="button" className="btn btn-sm" onClick={() => retrySyncItem(item.id)}>Retry</button>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        aria-expanded={openId === item.id}
                        onClick={() => setOpenId(openId === item.id ? null : item.id)}
                      >
                        {openId === item.id ? 'Hide details' : 'Details'}
                      </button>
                    </td>
                  </tr>
                  {openId === item.id && (
                    <tr>
                      <td colSpan={6}>
                        <dl className="kv">
                          <dt>Queue ID</dt><dd className="mono">{item.id}</dd>
                          <dt>Record</dt><dd className="mono">{item.entityType} / {item.entityId}</dd>
                          <dt>Created</dt><dd>{formatDateTime(item.createdAt)}</dd>
                          <dt>Delivery</dt><dd>None. “Synced” is a SIMULATION state; nothing was sent to any server or public alert channel.</dd>
                        </dl>
                        <ol className="timeline" aria-label="Item history">
                          {(item.history ?? []).map((h, i) => (
                            <li key={i} className="timeline-item">
                              <div className="timeline-meta">{formatDateTime(h.timestamp)}</div>
                              <div>{h.summary}</div>
                            </li>
                          ))}
                          {(item.history ?? []).length === 0 && <li className="timeline-item">No history recorded (item saved before v2).</li>}
                        </ol>
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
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
