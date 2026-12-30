import React from 'react';
import type { PreparednessPlan } from '../types/domain';

interface SchematicMapProps {
  plan: PreparednessPlan;
  selectedRouteId?: string | null;
  onSelectRoute?: (routeId: string) => void;
}

const COLS = 12;
const ROWS = 8;
const CELL = 52;
const W = COLS * CELL;
const H = ROWS * CELL;

const ZONE_FILLS = ['#e8f1f5', '#eef4f1', '#f3f1f8', '#f9f3e8'];

export const SchematicMap: React.FC<SchematicMapProps> = ({
  plan,
  selectedRouteId,
  onSelectRoute,
}) => {
  return (
    <div className="schematic-map-wrap">
      <div className="schematic-map-toolbar">
        <div className="row">
          <span className="badge badge-warn">PROTOTYPE SCHEMATIC MAP — NOT REAL GEOGRAPHY</span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
            Editable 12×8 local grid for evacuation route planning
          </span>
        </div>
        <div className="row" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
          <span>▲ Assembly Point</span>
          <span>■ Shelter Slot</span>
          <span>◆ Proposed Node</span>
          <span>--- Blocked Route</span>
        </div>
      </div>
      <div style={{ padding: 'var(--space-3)', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="schematic-svg"
          role="img"
          aria-label="Prototype schematic grid map showing editable locality zones, assembly points, shelter slots, proposed sensor node, and evacuation routes. Not real geographic data."
          style={{ minWidth: 540, background: '#ffffff', border: '1px solid var(--color-border)' }}
        >
          {/* Zones */}
          {plan.zones.map((zone, idx) => (
            <g key={zone.id}>
              <rect
                x={zone.gridX * CELL}
                y={zone.gridY * CELL}
                width={zone.gridW * CELL}
                height={zone.gridH * CELL}
                fill={ZONE_FILLS[idx % ZONE_FILLS.length]}
                stroke="#9fb0bc"
                strokeWidth="1.5"
              />
              <text
                x={zone.gridX * CELL + 10}
                y={zone.gridY * CELL + 20}
                fontSize="12"
                fontWeight="700"
                fill="#1f3442"
              >
                {zone.name}
              </text>
            </g>
          ))}

          {/* Grid lines */}
          {Array.from({ length: COLS + 1 }).map((_, c) => (
            <line
              key={`c-${c}`}
              x1={c * CELL}
              y1={0}
              x2={c * CELL}
              y2={H}
              stroke="#dbe4ea"
              strokeWidth="0.75"
            />
          ))}
          {Array.from({ length: ROWS + 1 }).map((_, r) => (
            <line
              key={`r-${r}`}
              x1={0}
              y1={r * CELL}
              x2={W}
              y2={r * CELL}
              stroke="#dbe4ea"
              strokeWidth="0.75"
            />
          ))}

          {/* Routes */}
          {plan.routes.map((route) => {
            if (route.waypoints.length < 2) return null;
            const d = route.waypoints
              .map((pt, i) => `${i === 0 ? 'M' : 'L'}${(pt.x + 0.5) * CELL},${(pt.y + 0.5) * CELL}`)
              .join(' ');
            const isSelected = route.id === selectedRouteId;
            return (
              <g
                key={route.id}
                onClick={() => onSelectRoute?.(route.id)}
                style={{ cursor: onSelectRoute ? 'pointer' : 'default' }}
              >
                <path
                  d={d}
                  fill="none"
                  stroke={route.blocked ? '#a61e26' : isSelected ? '#0e5a72' : '#146c43'}
                  strokeWidth={isSelected ? 5 : 3.5}
                  strokeDasharray={route.blocked ? '8 6' : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                >
                  <title>{`${route.name}${route.blocked ? ' (BLOCKED)' : ''} — ${route.statusNote}`}</title>
                </path>
              </g>
            );
          })}

          {/* Locations */}
          {plan.locations.map((loc) => {
            const cx = (loc.gridX + 0.5) * CELL;
            const cy = (loc.gridY + 0.5) * CELL;
            return (
              <g key={loc.id}>
                {loc.kind === 'assembly_point' && (
                  <polygon
                    points={`${cx},${cy - 11} ${cx - 10},${cy + 8} ${cx + 10},${cy + 8}`}
                    fill="#146c43"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                )}
                {loc.kind === 'shelter' && (
                  <rect
                    x={cx - 9}
                    y={cy - 9}
                    width={18}
                    height={18}
                    rx={2}
                    fill="#1a4f8b"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                )}
                {loc.kind === 'sensor_node' && (
                  <polygon
                    points={`${cx},${cy - 11} ${cx + 11},${cy} ${cx},${cy + 11} ${cx - 11},${cy}`}
                    fill="#5b3286"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                )}
                {loc.kind === 'landmark' && (
                  <circle cx={cx} cy={cy} r={8} fill="#8a5300" stroke="#ffffff" strokeWidth="2" />
                )}
                <text
                  x={cx}
                  y={cy + 22}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#13212a"
                >
                  {loc.label.length > 24 ? `${loc.label.slice(0, 22)}…` : loc.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
