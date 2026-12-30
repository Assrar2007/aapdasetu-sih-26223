import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  HelpCircle,
  Radio,
  ShieldAlert,
  UserCheck,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type {
  DataSource,
  IncidentStatus,
  ProposedRiskState,
  SensorValidity,
  SyncItemStatus,
  SystemMode,
} from '../types/domain';
import { INCIDENT_STATUS_LABELS } from '../core/constants';

export const StatusBadge: React.FC<{
  tone: 'ok' | 'warn' | 'danger' | 'info' | 'sim' | 'neutral';
  icon?: React.ReactNode;
  children: React.ReactNode;
}> = ({ tone, icon, children }) => (
  <span className={`badge badge-${tone}`}>
    {icon}
    <span>{children}</span>
  </span>
);

export const SystemModeBadge: React.FC<{ mode: SystemMode }> = ({ mode }) => {
  if (mode === 'simulator') {
    return (
      <StatusBadge tone="sim" icon={<FlaskConical size={13} aria-hidden="true" />}>
        SIMULATOR MODE
      </StatusBadge>
    );
  }
  if (mode === 'serial_device') {
    return (
      <StatusBadge tone="ok" icon={<Radio size={13} aria-hidden="true" />}>
        SERIAL NODE CONNECTED
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone="warn" icon={<WifiOff size={13} aria-hidden="true" />}>
      OFFLINE (LOCAL ONLY)
    </StatusBadge>
  );
};

export const SensorHealthBadge: React.FC<{ health: SensorValidity }> = ({ health }) => {
  switch (health) {
    case 'valid':
      return (
        <StatusBadge tone="ok" icon={<CheckCircle2 size={13} aria-hidden="true" />}>
          Valid
        </StatusBadge>
      );
    case 'stale':
      return (
        <StatusBadge tone="warn" icon={<Clock size={13} aria-hidden="true" />}>
          Stale
        </StatusBadge>
      );
    case 'invalid':
      return (
        <StatusBadge tone="danger" icon={<AlertTriangle size={13} aria-hidden="true" />}>
          Invalid
        </StatusBadge>
      );
    case 'disconnected':
      return (
        <StatusBadge tone="danger" icon={<WifiOff size={13} aria-hidden="true" />}>
          Disconnected
        </StatusBadge>
      );
    default:
      return (
        <StatusBadge tone="neutral" icon={<HelpCircle size={13} aria-hidden="true" />}>
          Missing
        </StatusBadge>
      );
  }
};

export const RiskStateBadge: React.FC<{ risk: ProposedRiskState }> = ({ risk }) => {
  switch (risk) {
    case 'threshold_crossed':
      return (
        <StatusBadge tone="danger" icon={<ShieldAlert size={13} aria-hidden="true" />}>
          Threshold crossed
        </StatusBadge>
      );
    case 'watch':
      return (
        <StatusBadge tone="warn" icon={<AlertTriangle size={13} aria-hidden="true" />}>
          Watch level
        </StatusBadge>
      );
    case 'normal':
      return (
        <StatusBadge tone="ok" icon={<CheckCircle2 size={13} aria-hidden="true" />}>
          Below thresholds
        </StatusBadge>
      );
    default:
      return (
        <StatusBadge tone="neutral" icon={<HelpCircle size={13} aria-hidden="true" />}>
          Unknown
        </StatusBadge>
      );
  }
};

export const IncidentStatusBadge: React.FC<{ status: IncidentStatus }> = ({ status }) => {
  const map: Record<
    IncidentStatus,
    { tone: 'ok' | 'warn' | 'danger' | 'info' | 'neutral'; icon: React.ReactNode }
  > = {
    unreviewed: { tone: 'warn', icon: <Clock size={13} aria-hidden="true" /> },
    under_review: { tone: 'info', icon: <HelpCircle size={13} aria-hidden="true" /> },
    confirmed: { tone: 'danger', icon: <ShieldAlert size={13} aria-hidden="true" /> },
    rejected: { tone: 'neutral', icon: <XCircle size={13} aria-hidden="true" /> },
    resolved: { tone: 'ok', icon: <CheckCircle2 size={13} aria-hidden="true" /> },
  };
  const cfg = map[status];
  return (
    <StatusBadge tone={cfg.tone} icon={cfg.icon}>
      {INCIDENT_STATUS_LABELS[status]}
    </StatusBadge>
  );
};

export const SourceBadge: React.FC<{ source: DataSource }> = ({ source }) => {
  switch (source) {
    case 'simulator':
      return (
        <StatusBadge tone="sim" icon={<FlaskConical size={12} aria-hidden="true" />}>
          SIMULATED
        </StatusBadge>
      );
    case 'physical_device':
      return (
        <StatusBadge tone="ok" icon={<Radio size={12} aria-hidden="true" />}>
          DEVICE NODE
        </StatusBadge>
      );
    case 'community_report':
      return (
        <StatusBadge tone="info" icon={<UserCheck size={12} aria-hidden="true" />}>
          COMMUNITY REPORT
        </StatusBadge>
      );
    default:
      return (
        <StatusBadge tone="neutral" icon={<UserCheck size={12} aria-hidden="true" />}>
          OPERATOR ENTRY
        </StatusBadge>
      );
  }
};

export const SyncStatusBadge: React.FC<{ status: SyncItemStatus }> = ({ status }) => {
  switch (status) {
    case 'synced_simulated':
      return (
        <StatusBadge tone="ok" icon={<CheckCircle2 size={12} aria-hidden="true" />}>
          Synced (Simulated)
        </StatusBadge>
      );
    case 'failed':
      return (
        <StatusBadge tone="danger" icon={<AlertTriangle size={12} aria-hidden="true" />}>
          Failed / Conflict
        </StatusBadge>
      );
    default:
      return (
        <StatusBadge tone="warn" icon={<Clock size={12} aria-hidden="true" />}>
          Pending (Local)
        </StatusBadge>
      );
  }
};
