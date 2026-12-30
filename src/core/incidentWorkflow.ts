import type {
  DataSource,
  EvaluatedTelemetry,
  IncidentRecord,
  IncidentStatus,
  ThresholdConfig,
  TimelineEntry,
} from '../types/domain';

export const ALLOWED_INCIDENT_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  unreviewed: ['under_review'],
  under_review: ['confirmed', 'rejected'],
  confirmed: ['resolved', 'under_review'],
  rejected: ['under_review'],
  resolved: ['under_review'],
};

export function thresholdVersionLabel(t: ThresholdConfig): string {
  return `${t.isSyntheticDefault ? 'synthetic-default' : 'operator-edited'}@${t.lastUpdatedAt}`;
}

export const INCIDENT_LIFECYCLE: Array<{ status: IncidentStatus; label: string; help: string }> = [
  { status: 'unreviewed', label: 'Unreviewed', help: 'Created from a threshold crossing or by an operator. NOT a confirmed event.' },
  { status: 'under_review', label: 'Under review', help: 'An operator is checking sensor health and corroborating reports.' },
  { status: 'confirmed', label: 'Confirmed (local)', help: 'Operator explicitly confirmed a local alert state. No external message is sent.' },
  { status: 'resolved', label: 'Resolved / Rejected', help: 'Closed with a recorded reason.' },
];

export function canTransitionIncident(from: IncidentStatus, to: IncidentStatus): boolean {
  return ALLOWED_INCIDENT_TRANSITIONS[from].includes(to);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createIncidentFromTelemetry(
  evaluated: EvaluatedTelemetry,
  thresholds: ThresholdConfig,
  zone: string,
  operatorLabel: string
): IncidentRecord {
  const now = new Date().toISOString();
  const source: DataSource = evaluated.packet?.source === 'physical_device' ? 'physical_device' : 'simulator';
  const title =
    evaluated.proposedRisk === 'threshold_crossed'
      ? `Threshold crossed (${source === 'simulator' ? 'SIMULATED' : 'DEVICE'})`
      : evaluated.health === 'disconnected' || evaluated.health === 'stale'
        ? `Sensor link issue (${evaluated.health.toUpperCase()})`
        : `Sensor watch event (${source === 'simulator' ? 'SIMULATED' : 'DEVICE'})`;

  const triggerReason = evaluated.reasons.join(' ');
  const entry: TimelineEntry = {
    id: makeId('tl'),
    timestamp: now,
    actor: source === 'simulator' ? 'Simulator' : evaluated.packet?.nodeId ?? 'Device Node',
    source,
    summary: `Incident created as UNREVIEWED: ${title}`,
    detail: triggerReason,
    tone: source === 'simulator' ? 'sim' : 'warn',
  };

  return {
    id: makeId('inc'),
    title,
    zone,
    createdAt: now,
    updatedAt: now,
    status: 'unreviewed',
    source,
    proposedRiskAtCreation: evaluated.proposedRisk,
    triggerReason,
    thresholdVersion: thresholdVersionLabel(thresholds),
    triggerInputs: {
      waterLevelCm: evaluated.packet?.waterLevelCm ?? null,
      rainfallMmHr: evaluated.packet?.rainfallMmHr ?? null,
      sensorHealth: evaluated.health,
      thresholdSnapshot: {
        waterWatchCm: thresholds.waterWatchCm,
        waterCrossedCm: thresholds.waterCrossedCm,
        rainWatchMmHr: thresholds.rainWatchMmHr,
        rainCrossedMmHr: thresholds.rainCrossedMmHr,
      },
    },
    linkedReportIds: [],
    operatorLabel,
    hasConflict: false,
    conflictNote: '',
    publicAlertConfirmed: false,
    publicAlertChannelNote: 'No external public delivery channel configured in this prototype.',
    acknowledgedAt: null,
    acknowledgedBy: '',
    followUpAction: '',
    timeline: [entry],
  };
}

export interface TransitionResult {
  ok: boolean;
  incident?: IncidentRecord;
  error?: string;
}

/**
 * Transitions an incident strictly through the human review state machine.
 * Enforces operator label confirmation before moving to 'confirmed'.
 */
export function transitionIncidentStatus(
  incident: IncidentRecord,
  toStatus: IncidentStatus,
  actorLabel: string,
  note: string,
  options: { confirmPublicAlert?: boolean } = {}
): TransitionResult {
  if (!canTransitionIncident(incident.status, toStatus)) {
    return {
      ok: false,
      error: `Invalid workflow transition from "${incident.status}" to "${toStatus}". Human review steps cannot be skipped.`,
    };
  }

  const trimmedActor = actorLabel.trim();
  if (!trimmedActor) {
    return { ok: false, error: 'Operator label is required to record a review action.' };
  }

  if (toStatus === 'confirmed' && !options.confirmPublicAlert) {
    return {
      ok: false,
      error: 'Explicit human confirmation checkbox is required before confirming a community alert state.',
    };
  }

  const now = new Date().toISOString();
  const tone: TimelineEntry['tone'] =
    toStatus === 'confirmed'
      ? 'danger'
      : toStatus === 'resolved'
        ? 'ok'
        : toStatus === 'rejected'
          ? 'info'
          : 'warn';

  const summaryMap: Record<IncidentStatus, string> = {
    unreviewed: 'Marked unreviewed',
    under_review: `Review started by ${trimmedActor}`,
    confirmed: `Confirmed by operator ${trimmedActor} (local alert state only — no external SMS/broadcast sent)`,
    rejected: `Rejected / dismissed by ${trimmedActor}`,
    resolved: `Marked resolved by ${trimmedActor}`,
  };

  const entry: TimelineEntry = {
    id: makeId('tl'),
    timestamp: now,
    actor: trimmedActor,
    source: 'operator_entry',
    summary: summaryMap[toStatus],
    detail: note.trim() || undefined,
    tone,
  };

  return {
    ok: true,
    incident: {
      ...incident,
      status: toStatus,
      updatedAt: now,
      operatorLabel: trimmedActor,
      publicAlertConfirmed: toStatus === 'confirmed' ? true : incident.publicAlertConfirmed,
      acknowledgedAt: incident.acknowledgedAt ?? now,
      acknowledgedBy: incident.acknowledgedBy || trimmedActor,
      timeline: [...incident.timeline, entry],
    },
  };
}

export function addIncidentFollowUp(
  incident: IncidentRecord,
  actorLabel: string,
  followUpAction: string,
  conflict?: { hasConflict: boolean; conflictNote: string }
): IncidentRecord {
  const now = new Date().toISOString();
  const entry: TimelineEntry = {
    id: makeId('tl'),
    timestamp: now,
    actor: actorLabel.trim() || 'Operator',
    source: 'operator_entry',
    summary: 'Follow-up note updated',
    detail: followUpAction.trim() || conflict?.conflictNote || undefined,
    tone: conflict?.hasConflict ? 'warn' : 'info',
  };
  return {
    ...incident,
    updatedAt: now,
    followUpAction: followUpAction.trim(),
    hasConflict: conflict ? conflict.hasConflict : incident.hasConflict,
    conflictNote: conflict ? conflict.conflictNote.trim() : incident.conflictNote,
    acknowledgedAt: incident.acknowledgedAt ?? now,
    acknowledgedBy: incident.acknowledgedBy || actorLabel.trim() || 'Operator',
    timeline: [...incident.timeline, entry],
  };
}
