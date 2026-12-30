import React, { useState } from 'react';
import { AlertTriangle, Plus } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { EmptyState } from '../../components/EmptyState';
import { SensorHealthBadge, SourceBadge, StatusBadge, SystemModeBadge } from '../../components/StatusBadge';
import { summarizeSensorHealth, type NodeDisplayState } from '../../core/sensorHealth';
import { validateTelemetryPacket } from '../../core/validation';
import { SAMPLE_PROTOCOL_PACKET } from '../../core/hardwareSpec';
import { formatDateTime, formatRelativeAge } from '../../core/units';
import type { CalibrationState, MaintenanceEntry } from '../../types/domain';

const STATE_INFO: Record<NodeDisplayState, { label: string; tone: 'ok' | 'warn' | 'danger' | 'sim' | 'neutral'; text: string }> = {
  no_data: { label: 'NO DATA', tone: 'neutral', text: 'No telemetry packet has been received in this session buffer.' },
  disconnected: { label: 'DISCONNECTED', tone: 'danger', text: 'Sensor link is disconnected. Any last value is not current.' },
  stale: { label: 'STALE', tone: 'warn', text: 'Last packet is older than the stale timeout. Do not treat it as current.' },
  invalid: { label: 'INVALID', tone: 'danger', text: 'Last packet failed validation or bounds checks.' },
  missing: { label: 'MISSING CHANNEL', tone: 'warn', text: 'A sensor channel reported null or a failed flag.' },
  live_simulated: { label: 'LIVE · SIMULATED', tone: 'sim', text: 'Fresh packet from the built-in simulator. This says nothing about a physical sensor.' },
  live_physical: { label: 'LIVE · PHYSICAL DEVICE', tone: 'ok', text: 'Fresh packet received over Web Serial. Accuracy is unverified unless the bench checklist has evidence.' },
};

const CAL_LABELS: Record<CalibrationState, string> = {
  not_physically_verified: 'Not physically verified',
  verified_on_bench: 'Verified on bench (evidence noted)',
  failed: 'Failed on bench',
  not_applicable: 'Not applicable',
};

const BATTERY_TONE = { unknown: 'neutral', ok: 'ok', low: 'warn', critical: 'danger' } as const;

export const SensorHealthPage: React.FC = () => {
  const { data, systemMode, addMaintenanceEntry, updateCalibrationItem, notify } = useApp();
  const summary = summarizeSensorHealth(data.telemetryHistory, data.thresholds, systemMode, data.calibrationChecklist, Date.now());
  const info = STATE_INFO[summary.state];
  const p = summary.evaluated.packet;

  const [checkType, setCheckType] = useState<MaintenanceEntry['checkType']>('visual_inspection');
  const [nodeId, setNodeId] = useState(p?.nodeId ?? 'node-01');
  const [mNotes, setMNotes] = useState('');
  const [packetText, setPacketText] = useState(JSON.stringify(SAMPLE_PROTOCOL_PACKET, null, 2));
  const [inspect, setInspect] = useState<{ ok: boolean; errors: string[] } | null>(null);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Sensor Health &amp; Maintenance</h1>
          <p className="page-subtitle">Node status, maintenance log, bench verification checklist, and packet inspection.</p>
        </div>
        <SystemModeBadge mode={systemMode} />
      </div>

      <div className="callout callout-warn" role="note">
        <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          Simulator data can never show that a sensor is calibrated or reliable. Bench items stay
          <strong> “Not physically verified”</strong> until an operator records real test evidence.
        </span>
      </div>

      <div className="grid grid-2">
        <div className="card stack-sm">
          <div className="row-between">
            <h2 className="card-title">Latest node status</h2>
            <StatusBadge tone={info.tone}>{info.label}</StatusBadge>
          </div>
          <p style={{ fontSize: 'var(--text-sm)' }}>{info.text}</p>
          {p ? (
            <dl className="kv">
              <dt>Node ID</dt><dd className="mono">{p.nodeId}</dd>
              <dt>Source</dt><dd><SourceBadge source={p.source} /></dd>
              <dt>Packet sequence</dt><dd className="mono">#{p.sequence}</dd>
              <dt>Reading time</dt><dd>{formatDateTime(p.timestamp)} ({formatRelativeAge(summary.evaluated.ageSeconds)})</dd>
              <dt>Overall health</dt><dd><SensorHealthBadge health={summary.evaluated.health} /></dd>
              <dt>Water channel</dt><dd><SensorHealthBadge health={summary.evaluated.waterHealth} /></dd>
              <dt>Rain channel</dt><dd><SensorHealthBadge health={summary.evaluated.rainHealth} /></dd>
              <dt>Battery</dt><dd><StatusBadge tone={BATTERY_TONE[summary.battery]}>{p.batteryMv ?? '—'} mV · {summary.battery}</StatusBadge> <span style={{ fontSize: 'var(--text-xs)' }}>(illustrative bands)</span></dd>
              <dt>Sensor flags</dt>
              <dd className="row">
                {summary.flags && (Object.entries(summary.flags) as Array<[string, boolean]>).map(([k, v]) => (
                  <StatusBadge key={k} tone={v ? 'ok' : 'danger'}>{k}: {v ? 'OK' : 'FAIL'}</StatusBadge>
                ))}
              </dd>
              <dt>Connection mode</dt><dd>{systemMode.replace('_', ' ')}</dd>
            </dl>
          ) : (
            <EmptyState title="No packets yet" description="Start the Sensor Simulator or connect a serial device from the Hardware Lab." />
          )}
          {summary.evaluated.reasons.length > 0 && <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>Reasons: {summary.evaluated.reasons.join(' ')}</p>}
        </div>

        <div className="card stack-sm">
          <h2 className="card-title">Packet buffer integrity</h2>
          <dl className="kv">
            <dt>Packets in buffer</dt><dd>{summary.sequence.packets}</dd>
            <dt>Sequence gaps</dt><dd>{summary.sequence.gaps} ({summary.sequence.missingPackets} packets missing)</dd>
            <dt>Sequence resets</dt><dd>{summary.sequence.resets}</dd>
            <dt>Stale timeout</dt><dd>{data.thresholds.staleAfterSeconds}s</dd>
            <dt>Bench checks</dt><dd>{summary.verifiedChecks} of {summary.totalChecks} applicable items have evidence</dd>
          </dl>
          <StatusBadge tone={summary.benchVerified ? 'ok' : 'warn'}>
            {summary.benchVerified ? 'All bench items have operator-entered evidence (not a certification)' : 'NOT PHYSICALLY VERIFIED'}
          </StatusBadge>
        </div>
      </div>

      <div className="card stack">
        <h2 className="card-title">Calibration / verification checklist (bench testing)</h2>
        <p className="card-subtitle">Mark an item verified only with real bench evidence. A note is required for the item to count.</p>
        {data.calibrationChecklist.map((c) => (
          <div key={c.id} className="form-grid" style={{ borderBottom: '1px solid var(--color-border, #e3e7ee)', paddingBottom: 8 }}>
            <div className="field">
              <label htmlFor={`cal-${c.id}`}>{c.label}</label>
              <select
                id={`cal-${c.id}`}
                className="select"
                value={c.state}
                onChange={(e) => {
                  const state = e.target.value as CalibrationState;
                  if (state === 'verified_on_bench' && !c.evidenceNote.trim()) notify('Add an evidence note — verified items without evidence are not counted.');
                  updateCalibrationItem(c.id, { state });
                }}
              >
                {Object.entries(CAL_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor={`cal-ev-${c.id}`}>Evidence note {c.updatedAt && <span style={{ fontWeight: 400 }}>· {formatDateTime(c.updatedAt)}</span>}</label>
              <input key={`${c.id}-${c.updatedAt}`} id={`cal-ev-${c.id}`} className="input" defaultValue={c.evidenceNote} placeholder="e.g., Measured 50.0 cm vs reading 49.6 cm, multimeter 3.91 V" onBlur={(e) => e.target.value !== c.evidenceNote && updateCalibrationItem(c.id, { evidenceNote: e.target.value })} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-sidebar-split">
        <div className="card stack-sm">
          <h2 className="card-title">Maintenance log ({data.maintenanceLog.length})</h2>
          {data.maintenanceLog.length === 0 ? (
            <EmptyState title="No maintenance logged" description="Record inspections, battery checks, cleaning, or bench tests as you perform them." />
          ) : (
            <ol className="timeline">
              {data.maintenanceLog.map((m) => (
                <li key={m.id} className="timeline-item">
                  <div className="timeline-meta">{formatDateTime(m.timestamp)} · {m.operator} · <span className="mono">{m.nodeId}</span> · {m.checkType.replace('_', ' ')}</div>
                  <div>{m.notes}</div>
                </li>
              ))}
            </ol>
          )}
        </div>
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (!mNotes.trim()) return;
            addMaintenanceEntry({ checkType, nodeId: nodeId.trim() || 'unknown-node', notes: mNotes.trim() });
            setMNotes('');
          }}
        >
          <h2 className="card-title">Log a maintenance check</h2>
          <div className="field">
            <label htmlFor="mt-type">Check type</label>
            <select id="mt-type" className="select" value={checkType} onChange={(e) => setCheckType(e.target.value as MaintenanceEntry['checkType'])}>
              <option value="visual_inspection">Visual inspection</option>
              <option value="battery_check">Battery check</option>
              <option value="cleaning">Cleaning</option>
              <option value="bench_test">Bench test</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="mt-node">Node ID</label>
            <input id="mt-node" className="input" value={nodeId} onChange={(e) => setNodeId(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="mt-notes">What was checked / found *</label>
            <textarea id="mt-notes" className="textarea" value={mNotes} onChange={(e) => setMNotes(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary" disabled={!mNotes.trim()}><Plus size={16} aria-hidden="true" /> Save log entry</button>
        </form>
      </div>

      <div className="card stack-sm">
        <h2 className="card-title">Packet inspection (aapdasetu.telemetry/v1)</h2>
        <p className="card-subtitle">Paste a JSON packet to run it through the same validator the app uses for serial input. Nothing is ingested.</p>
        <label htmlFor="pk-text" className="sr-only">Packet JSON</label>
        <textarea id="pk-text" className="textarea mono" rows={10} value={packetText} onChange={(e) => { setPacketText(e.target.value); setInspect(null); }} />
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              try {
                const r = validateTelemetryPacket(JSON.parse(packetText));
                setInspect({ ok: r.ok, errors: r.errors });
              } catch (err) {
                setInspect({ ok: false, errors: [`JSON parse error: ${err instanceof Error ? err.message : 'invalid JSON'}`] });
              }
            }}
          >
            Validate packet
          </button>
          {p && <button type="button" className="btn btn-ghost" onClick={() => { setPacketText(JSON.stringify(p, null, 2)); setInspect(null); }}>Load latest packet</button>}
        </div>
        {inspect && (
          <div className={`callout ${inspect.ok ? 'callout-ok' : 'callout-danger'}`} role="status">
            {inspect.ok ? 'Packet is structurally valid for aapdasetu.telemetry/v1. (Validity does not imply accurate readings.)' : <ul style={{ margin: 0 }}>{inspect.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
          </div>
        )}
      </div>
    </div>
  );
};
