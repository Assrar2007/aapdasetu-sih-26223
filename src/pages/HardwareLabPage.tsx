import React from 'react';
import { Cpu, Radio, ShieldCheck, Usb } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import {
  BUILD_STAGES,
  ESP32_BENCH_NOTES,
  HARDWARE_BOM,
  HARDWARE_PIN_TABLE,
  SAMPLE_PROTOCOL_PACKET,
} from '../core/hardwareSpec';

export const HardwareLabPage: React.FC = () => {
  const { serialState, connectSerialDevice, disconnectSerialDevice } = useApp();

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Hardware Lab — Proposed Local Sensor Node</h1>
          <p className="page-subtitle">
            Buildable student prototype architecture centered on an ESP32 microcontroller with non-contact water-level
            sensing, rainfall pulse sensing, local LED/buzzer feedback, and optional OLED readout.
          </p>
        </div>
        <StatusBadge tone="warn" icon={<Cpu size={13} aria-hidden="true" />}>
          PROPOSED CONCEPT — NOT YET ASSEMBLED
        </StatusBadge>
      </div>

      {/* Clear distinction notice */}
      <div className="callout callout-info">
        <ShieldCheck size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Implemented vs. Proposed:</strong> The software simulator, validation parser, incident workflow,
          and opt-in Web Serial listener are <strong>implemented in this web app</strong>. The physical ESP32 node,
          sensors, enclosure, and power pack documented below are <strong>proposed hardware</strong> and have not
          been assembled or field-tested inside this workspace.
        </div>
      </div>

      {/* Data flow */}
      <div className="card stack-sm">
        <h2 className="card-title">Proposed End-to-End Node Data Flow</h2>
        <div className="grid grid-4" style={{ marginTop: 'var(--space-2)' }}>
          <div className="card card-compact" style={{ background: 'var(--color-surface-alt)' }}>
            <strong>1. Local Sensing</strong>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginTop: 4 }}>
              Ultrasonic probe measures distance to water surface; tipping-bucket reed switch counts rain pulses.
            </p>
          </div>
          <div className="card card-compact" style={{ background: 'var(--color-surface-alt)' }}>
            <strong>2. ESP32 Edge Node</strong>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginTop: 4 }}>
              Filters spikes, tracks sensor validity flags, drives local LED/buzzer, emits JSON packet.
            </p>
          </div>
          <div className="card card-compact" style={{ background: 'var(--color-surface-alt)' }}>
            <strong>3. Local Transport</strong>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginTop: 4 }}>
              USB Web Serial (opt-in for bench test). Future option: local Wi-Fi / LoRa / store-and-forward (not built yet).
            </p>
          </div>
          <div className="card card-compact" style={{ background: 'var(--color-surface-alt)' }}>
            <strong>4. Operator Review</strong>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginTop: 4 }}>
              AapdaSetu validates schema, checks staleness, and requires human review before confirming alerts.
            </p>
          </div>
        </div>
      </div>

      {/* Opt-in Web Serial bench-test connector */}
      <div className="card stack-sm">
        <div className="row-between">
          <div>
            <h2 className="card-title">Opt-In Web Serial Adapter (Bench Test)</h2>
            <p className="card-subtitle">
              Connect a future ESP32 streaming newline-delimited <code>aapdasetu.telemetry/v1</code> JSON at 115200 baud.
              Simulator mode remains available anytime.
            </p>
          </div>
          <div className="row">
            {serialState.connected ? (
              <button type="button" className="btn btn-danger" onClick={disconnectSerialDevice}>
                <Radio size={15} aria-hidden="true" />
                Disconnect Serial
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!serialState.supported || serialState.connecting}
                onClick={connectSerialDevice}
              >
                <Usb size={15} aria-hidden="true" />
                {serialState.connecting ? 'Connecting…' : 'Connect USB Serial (Opt-In)'}
              </button>
            )}
          </div>
        </div>
        {!serialState.supported && (
          <div className="callout callout-warn">
            Web Serial API is not supported in this browser (use Chromium-based desktop browser for bench testing).
            All simulator features work normally.
          </div>
        )}
        {serialState.lastError && (
          <div className="callout callout-danger" role="alert">
            <strong>Serial status:</strong> {serialState.lastError}
          </div>
        )}
        {serialState.connected && (
          <div className="callout callout-ok">
            Connected: {serialState.portLabel}. Last valid packet: {serialState.lastPacketAt ?? 'waiting for JSON line…'}
          </div>
        )}
      </div>

      {/* Pin table */}
      <div className="card stack-sm">
        <h2 className="card-title">Proposed Connection &amp; Pin Table (ESP32 DevKit)</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Component / Signal</th>
                <th>ESP32 Pin</th>
                <th>Signal Type</th>
                <th>Voltage / Safety Note</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {HARDWARE_PIN_TABLE.map((row) => (
                <tr key={row.esp32Pin}>
                  <td>{row.component}</td>
                  <td className="mono">{row.esp32Pin}</td>
                  <td>{row.signalType}</td>
                  <td>{row.voltageNote}</td>
                  <td>
                    <StatusBadge tone={row.status === 'Proposed' ? 'warn' : 'neutral'}>
                      {row.status}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* BOM */}
      <div className="card stack-sm">
        <h2 className="card-title">Bill of Materials (BOM)</h2>
        <p className="card-subtitle">
          Costs are intentionally marked <strong>“Cost to be researched”</strong> because no vendor quote has been
          attached to this prototype.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Role</th>
                <th>Qty</th>
                <th>Approx. Cost</th>
                <th>Notes</th>
                <th>Build State</th>
              </tr>
            </thead>
            <tbody>
              {HARDWARE_BOM.map((b) => (
                <tr key={b.item}>
                  <td><strong>{b.item}</strong></td>
                  <td>{b.role}</td>
                  <td>{b.quantity}</td>
                  <td>{b.estimatedCost}</td>
                  <td style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>{b.sourceNote}</td>
                  <td><StatusBadge tone="warn">{b.buildStatus}</StatusBadge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Staged build plan & safe bench-test notes */}
      <div className="grid grid-2">
        <div className="card stack-sm">
          <h2 className="card-title">Staged Build Plan</h2>
          <div className="stack-sm">
            {BUILD_STAGES.map((st) => (
              <div key={st.stage} className="card card-compact">
                <div className="row-between">
                  <strong>
                    {st.stage}: {st.title}
                  </strong>
                  <StatusBadge tone={st.status.startsWith('Implemented') ? 'ok' : 'warn'}>
                    {st.status}
                  </StatusBadge>
                </div>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginTop: 4 }}>
                  {st.goal}
                </p>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 2 }}>
                  Exit criteria: {st.exitCriteria}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="card stack-sm">
          <h2 className="card-title">Weatherproofing, Power &amp; Safe Bench-Test Notes</h2>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: 'var(--text-sm)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {ESP32_BENCH_NOTES.map((note) => (
              <li key={note}>{note}</li>
            ))}
            <li>
              Use a downward-facing cable drip loop, rubber gaskets/cable glands, and a small silica desiccant packet
              inside the enclosure before any outdoor observation.
            </li>
            <li>
              Do <strong>not</strong> mount or inspect a sensor node in moving floodwater or near mains power lines.
            </li>
          </ul>
          <h3 style={{ fontSize: 'var(--text-base)', marginTop: 'var(--space-2)' }}>
            Sample JSON Packet (<code>aapdasetu.telemetry/v1</code>)
          </h3>
          <pre className="code-block">{JSON.stringify(SAMPLE_PROTOCOL_PACKET, null, 2)}</pre>
        </div>
      </div>
    </div>
  );
};
