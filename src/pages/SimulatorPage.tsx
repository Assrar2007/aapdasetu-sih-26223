import React, { useState } from 'react';
import { FlaskConical, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { RiskStateBadge, SensorHealthBadge, SourceBadge, StatusBadge } from '../components/StatusBadge';
import { TelemetryChart } from '../components/TelemetryChart';
import { SIMULATOR_SCENARIOS } from '../core/constants';
import { formatDateTime, formatRainfall, formatWaterLevel } from '../core/units';

export const SimulatorPage: React.FC = () => {
  const {
    data,
    scenarioId,
    simRunning,
    simStep,
    simTotalFrames,
    setScenario,
    startSimulator,
    pauseSimulator,
    stepSimulator,
    resetSimulator,
    latestPacket,
    evaluatedTelemetry,
    updateThresholds,
  } = useApp();

  const unit = data.settings.unitPreference;
  const [waterWatch, setWaterWatch] = useState(String(data.thresholds.waterWatchCm));
  const [waterCrossed, setWaterCrossed] = useState(String(data.thresholds.waterCrossedCm));
  const [rainWatch, setRainWatch] = useState(String(data.thresholds.rainWatchMmHr));
  const [rainCrossed, setRainCrossed] = useState(String(data.thresholds.rainCrossedMmHr));
  const [staleSec, setStaleSec] = useState(String(data.thresholds.staleAfterSeconds));
  const [threshErrors, setThreshErrors] = useState<string[]>([]);

  const handleSaveThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateThresholds({
      waterWatchCm: Number(waterWatch),
      waterCrossedCm: Number(waterCrossed),
      rainWatchMmHr: Number(rainWatch),
      rainCrossedMmHr: Number(rainCrossed),
      staleAfterSeconds: Number(staleSec),
    });
    setThreshErrors(res.ok ? [] : res.errors);
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Sensor &amp; Alert Simulator</h1>
          <p className="page-subtitle">
            Deterministic scenarios that demonstrate telemetry evaluation, stale/invalid handling, and threshold transitions
            when no physical sensor node is attached. <strong>Simulator output is not a flood forecast.</strong>
          </p>
        </div>
        <StatusBadge tone="sim" icon={<FlaskConical size={13} aria-hidden="true" />}>
          EVERY READING MARKED SIMULATED
        </StatusBadge>
      </div>

      {/* Scenario selector & controls */}
      <div className="card stack">
        <div className="row-between">
          <div>
            <h2 className="card-title">Scenario Controls</h2>
            <p className="card-subtitle">
              Frame step: <strong className="mono">{simStep}</strong> (loops cleanly across {simTotalFrames} deterministic frames)
            </p>
          </div>
          <div className="row">
            {simRunning ? (
              <button type="button" className="btn btn-primary" onClick={pauseSimulator}>
                <Pause size={16} aria-hidden="true" />
                Pause
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={startSimulator}>
                <Play size={16} aria-hidden="true" />
                Start
              </button>
            )}
            <button type="button" className="btn" onClick={stepSimulator}>
              <SkipForward size={16} aria-hidden="true" />
              Step once
            </button>
            <button type="button" className="btn" onClick={resetSimulator}>
              <RotateCcw size={16} aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-3">
          {SIMULATOR_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              className={`card card-compact ${scenarioId === sc.id ? 'highlight-sim' : ''}`}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                borderColor: scenarioId === sc.id ? 'var(--color-sim)' : undefined,
              }}
              onClick={() => setScenario(sc.id)}
            >
              <strong style={{ fontSize: 'var(--text-sm)' }}>{sc.label}</strong>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginTop: 4 }}>
                {sc.description}
              </p>
            </button>
          ))}
        </div>

        {/* Current evaluated snapshot */}
        <div className="callout callout-sim">
          <div className="stack-sm" style={{ width: '100%' }}>
            <div className="row">
              {latestPacket ? <SourceBadge source={latestPacket.source} /> : <StatusBadge tone="neutral">No packet</StatusBadge>}
              <SensorHealthBadge health={evaluatedTelemetry.health} />
              <RiskStateBadge risk={evaluatedTelemetry.proposedRisk} />
              {latestPacket && (
                <span className="mono" style={{ fontSize: 'var(--text-xs)' }}>
                  Seq #{latestPacket.sequence} · {formatDateTime(latestPacket.timestamp)}
                </span>
              )}
            </div>
            <div style={{ fontSize: 'var(--text-sm)' }}>
              Water: <strong>{formatWaterLevel(latestPacket?.waterLevelCm, unit)}</strong> · Rainfall:{' '}
              <strong>{formatRainfall(latestPacket?.rainfallMmHr, unit)}</strong> · Reason:{' '}
              {evaluatedTelemetry.reasons.join(' ')}
            </div>
          </div>
        </div>
      </div>

      {/* Dual charts */}
      <div className="grid grid-2">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 'var(--space-3)' }}>
            Water Level (SIMULATED)
          </h2>
          <TelemetryChart
            history={data.telemetryHistory}
            metric="water"
            thresholds={data.thresholds}
            unit={unit}
          />
        </div>
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 'var(--space-3)' }}>
            Rainfall Rate (SIMULATED)
          </h2>
          <TelemetryChart
            history={data.telemetryHistory}
            metric="rain"
            thresholds={data.thresholds}
            unit={unit}
          />
        </div>
      </div>

      {/* Editable synthetic thresholds */}
      <form className="card stack" onSubmit={handleSaveThresholds}>
        <div>
          <h2 className="card-title">Editable Demo Thresholds (Illustrative Only)</h2>
          <p className="card-subtitle">
            These synthetic values are used purely to demonstrate state transitions. Real deployments require local
            authority guidance and physical sensor calibration.
          </p>
        </div>

        {threshErrors.length > 0 && (
          <div className="callout callout-danger" role="alert">
            <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
              {threshErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-3">
          <div className="field">
            <label htmlFor="th-ww">Water watch (cm)</label>
            <input id="th-ww" type="number" className="input" value={waterWatch} onChange={(e) => setWaterWatch(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="th-wc">Water threshold crossed (cm)</label>
            <input id="th-wc" type="number" className="input" value={waterCrossed} onChange={(e) => setWaterCrossed(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="th-rw">Rainfall watch (mm/hr)</label>
            <input id="th-rw" type="number" className="input" value={rainWatch} onChange={(e) => setRainWatch(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="th-rc">Rainfall threshold crossed (mm/hr)</label>
            <input id="th-rc" type="number" className="input" value={rainCrossed} onChange={(e) => setRainCrossed(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="th-stale">Stale timeout (seconds)</label>
            <input id="th-stale" type="number" className="input" value={staleSec} onChange={(e) => setStaleSec(e.target.value)} />
          </div>
        </div>
        <div className="row">
          <button type="submit" className="btn btn-primary">
            Apply demo thresholds
          </button>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            Last updated: {formatDateTime(data.thresholds.lastUpdatedAt)}
          </span>
        </div>
      </form>
    </div>
  );
};
