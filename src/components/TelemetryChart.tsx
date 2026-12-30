import React from 'react';
import type { TelemetryPacketV1, ThresholdConfig, UnitPreference } from '../types/domain';
import { formatRainfall, formatWaterLevel } from '../core/units';

interface TelemetryChartProps {
  history: TelemetryPacketV1[];
  metric: 'water' | 'rain';
  thresholds: ThresholdConfig;
  unit: UnitPreference;
}

export const TelemetryChart: React.FC<TelemetryChartProps> = ({
  history,
  metric,
  thresholds,
  unit,
}) => {
  const recent = history.slice(-20);
  if (recent.length === 0) {
    return (
      <div className="empty-state" style={{ padding: 'var(--space-6)' }}>
        <h3>No readings recorded yet</h3>
        <p>Start or step the simulator, or connect an opt-in serial device to populate this chart.</p>
      </div>
    );
  }

  const width = 620;
  const height = 210;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const watchVal = metric === 'water' ? thresholds.waterWatchCm : thresholds.rainWatchMmHr;
  const crossedVal = metric === 'water' ? thresholds.waterCrossedCm : thresholds.rainCrossedMmHr;

  const values = recent.map((p) => (metric === 'water' ? p.waterLevelCm : p.rainfallMmHr));
  const validNums = values.filter((v): v is number => v !== null && Number.isFinite(v));
  const maxY = Math.max(crossedVal * 1.18, ...(validNums.length ? validNums : [10]), 20);

  const xOf = (idx: number) =>
    recent.length === 1 ? padL + plotW / 2 : padL + (idx / (recent.length - 1)) * plotW;
  const yOf = (val: number) => padT + plotH - (Math.max(0, Math.min(val, maxY)) / maxY) * plotH;

  // Build segments breaking at null/missing readings
  const pathSegments: string[] = [];
  let currentSegment = '';
  recent.forEach((p, idx) => {
    const val = metric === 'water' ? p.waterLevelCm : p.rainfallMmHr;
    const ok = metric === 'water' ? p.sensorFlags.waterOk : p.sensorFlags.rainOk;
    if (val === null || !ok || !p.sensorFlags.commOk) {
      if (currentSegment) {
        pathSegments.push(currentSegment);
        currentSegment = '';
      }
      return;
    }
    const cmd = currentSegment ? 'L' : 'M';
    currentSegment += `${cmd}${xOf(idx).toFixed(1)},${yOf(val).toFixed(1)} `;
  });
  if (currentSegment) pathSegments.push(currentSegment);

  const anySimulated = recent.some((p) => p.source === 'simulator');
  const latest = recent[recent.length - 1];
  const latestVal = metric === 'water' ? latest.waterLevelCm : latest.rainfallMmHr;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="schematic-svg"
        role="img"
        aria-label={`${metric === 'water' ? 'Water level' : 'Rainfall'} telemetry chart. ${
          anySimulated ? 'Contains SIMULATED readings.' : ''
        } Latest value: ${
          metric === 'water' ? formatWaterLevel(latestVal, unit) : formatRainfall(latestVal, unit)
        }.`}
        style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)' }}
      >
        {/* Background grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * t;
          const labelVal = maxY * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#e5ebf0" strokeWidth="1" />
              <text
                x={padL - 6}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#5a6d79"
                fontFamily="var(--font-mono)"
              >
                {metric === 'water'
                  ? unit === 'imperial'
                    ? (labelVal / 2.54).toFixed(0)
                    : labelVal.toFixed(0)
                  : unit === 'imperial'
                    ? (labelVal / 25.4).toFixed(1)
                    : labelVal.toFixed(0)}
              </text>
            </g>
          );
        })}

        {/* Watch threshold line */}
        <line
          x1={padL}
          y1={yOf(watchVal)}
          x2={width - padR}
          y2={yOf(watchVal)}
          stroke="#c77d0b"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
        <text x={width - padR - 4} y={yOf(watchVal) - 4} textAnchor="end" fontSize="10" fill="#8a5300" fontWeight="600">
          Watch ({metric === 'water' ? formatWaterLevel(watchVal, unit) : formatRainfall(watchVal, unit)})
        </text>

        {/* Crossed threshold line */}
        <line
          x1={padL}
          y1={yOf(crossedVal)}
          x2={width - padR}
          y2={yOf(crossedVal)}
          stroke="#a61e26"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
        <text x={width - padR - 4} y={yOf(crossedVal) - 4} textAnchor="end" fontSize="10" fill="#a61e26" fontWeight="600">
          Threshold ({metric === 'water' ? formatWaterLevel(crossedVal, unit) : formatRainfall(crossedVal, unit)})
        </text>

        {/* Watermark for simulated readings */}
        {anySimulated && (
          <text
            x={padL + plotW / 2}
            y={padT + plotH / 2 + 6}
            textAnchor="middle"
            fontSize="26"
            fontWeight="800"
            fill="#5b3286"
            opacity="0.09"
          >
            SIMULATED
          </text>
        )}

        {/* Line segments */}
        {pathSegments.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={metric === 'water' ? '#0e5a72' : '#1a4f8b'}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}

        {/* Data points */}
        {recent.map((p, idx) => {
          const val = metric === 'water' ? p.waterLevelCm : p.rainfallMmHr;
          const ok = metric === 'water' ? p.sensorFlags.waterOk : p.sensorFlags.rainOk;
          if (val === null || !ok || !p.sensorFlags.commOk) {
            return (
              <g key={p.sequence}>
                <line
                  x1={xOf(idx) - 4}
                  y1={padT + plotH - 8}
                  x2={xOf(idx) + 4}
                  y2={padT + plotH}
                  stroke="#a61e26"
                  strokeWidth="2"
                />
                <line
                  x1={xOf(idx) + 4}
                  y1={padT + plotH - 8}
                  x2={xOf(idx) - 4}
                  y2={padT + plotH}
                  stroke="#a61e26"
                  strokeWidth="2"
                />
              </g>
            );
          }
          return (
            <circle
              key={p.sequence}
              cx={xOf(idx)}
              cy={yOf(val)}
              r="3.5"
              fill={p.source === 'simulator' ? '#5b3286' : '#146c43'}
              stroke="#ffffff"
              strokeWidth="1.5"
            >
              <title>{`#${p.sequence} (${p.source}): ${
                metric === 'water' ? formatWaterLevel(val, unit) : formatRainfall(val, unit)
              } at ${new Date(p.timestamp).toLocaleTimeString()}`}</title>
            </circle>
          );
        })}

        {/* Axis labels */}
        <text x={padL} y={height - 10} fontSize="10" fill="#5a6d79">
          Older (#{recent[0].sequence})
        </text>
        <text x={width - padR} y={height - 10} textAnchor="end" fontSize="10" fill="#5a6d79">
          Latest (#{latest.sequence})
        </text>
      </svg>
      <div className="row" style={{ marginTop: 'var(--space-2)', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
        <span>● Purple dot = SIMULATED</span>
        <span>● Green dot = Physical device</span>
        <span>× Red mark = Missing / invalid / link loss</span>
      </div>
    </div>
  );
};
