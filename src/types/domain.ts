export type SystemMode = 'simulator' | 'serial_device' | 'offline';

export type DataSource = 'simulator' | 'physical_device' | 'community_report' | 'operator_entry';

export type SensorValidity = 'valid' | 'stale' | 'invalid' | 'missing' | 'disconnected';

export type ProposedRiskState = 'normal' | 'watch' | 'threshold_crossed' | 'unknown';

export type IncidentStatus =
  | 'unreviewed'
  | 'under_review'
  | 'confirmed'
  | 'rejected'
  | 'resolved';

export type ReportType =
  | 'observation'
  | 'blocked_route'
  | 'urgent_assistance'
  | 'infrastructure_issue';

export type RecoveryCategory = 'infrastructure_damage' | 'assistance_request' | 'cleanup_task';

export type RecoveryStatus = 'open' | 'in_progress' | 'completed' | 'deferred';

export type SyncItemStatus = 'pending' | 'synced_simulated' | 'failed';

export type ConflictStrategy = 'keep_local' | 'accept_remote_simulated' | 'manual_review';

export type SimulatorScenarioId =
  | 'baseline'
  | 'rising_water'
  | 'intense_rainfall'
  | 'sensor_dropout'
  | 'comm_loss'
  | 'recovery';

export type UnitPreference = 'metric' | 'imperial';

export type PageId =
  | 'dashboard'
  | 'preparedness'
  | 'incidents'
  | 'reporting'
  | 'simulator'
  | 'hardware'
  | 'sync'
  | 'recovery'
  | 'history'
  | 'settings';

/**
 * Versioned JSON message contract for a future ESP32 local sensor node.
 * Schema version: aapdasetu.telemetry/v1
 */
export interface TelemetryPacketV1 {
  schema: 'aapdasetu.telemetry/v1';
  nodeId: string;
  sequence: number;
  timestamp: string; // ISO-8601
  source: 'simulator' | 'physical_device';
  waterLevelCm: number | null;
  rainfallMmHr: number | null;
  batteryMv: number | null;
  sensorFlags: {
    waterOk: boolean;
    rainOk: boolean;
    commOk: boolean;
  };
  note?: string;
}

export interface ThresholdConfig {
  waterWatchCm: number;
  waterCrossedCm: number;
  rainWatchMmHr: number;
  rainCrossedMmHr: number;
  staleAfterSeconds: number;
  isSyntheticDefault: boolean;
  lastUpdatedAt: string;
  operatorNote: string;
}

export interface EvaluatedTelemetry {
  packet: TelemetryPacketV1 | null;
  health: SensorValidity;
  waterHealth: SensorValidity;
  rainHealth: SensorValidity;
  proposedRisk: ProposedRiskState;
  reasons: string[];
  ageSeconds: number | null;
}

export interface TimelineEntry {
  id: string;
  timestamp: string;
  actor: string;
  source: DataSource;
  summary: string;
  detail?: string;
  tone: 'info' | 'warn' | 'danger' | 'ok' | 'sim';
}

export interface IncidentRecord {
  id: string;
  title: string;
  zone: string;
  createdAt: string;
  updatedAt: string;
  status: IncidentStatus;
  source: DataSource;
  proposedRiskAtCreation: ProposedRiskState;
  triggerReason: string;
  triggerInputs: {
    waterLevelCm: number | null;
    rainfallMmHr: number | null;
    sensorHealth: SensorValidity;
    thresholdSnapshot: Pick<
      ThresholdConfig,
      'waterWatchCm' | 'waterCrossedCm' | 'rainWatchMmHr' | 'rainCrossedMmHr'
    >;
  };
  linkedReportIds: string[];
  operatorLabel: string;
  hasConflict: boolean;
  conflictNote: string;
  publicAlertConfirmed: boolean;
  publicAlertChannelNote: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string;
  followUpAction: string;
  timeline: TimelineEntry[];
}

export interface CommunityReport {
  id: string;
  reportType: ReportType;
  reporterLabel: string;
  createdAt: string;
  zone: string;
  locationDescription: string;
  explicitLocationNote: string;
  notes: string;
  status: IncidentStatus;
  source: 'community_report';
  reviewedBy: string;
  reviewedAt: string | null;
  linkedIncidentId: string | null;
}

export interface PlanZone {
  id: string;
  name: string;
  riskNote: string;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
}

export interface PlanLocation {
  id: string;
  kind: 'assembly_point' | 'shelter' | 'landmark' | 'sensor_node';
  label: string;
  zone: string;
  notes: string;
  accessibilityNote: string;
  gridX: number;
  gridY: number;
}

export interface EvacuationRoute {
  id: string;
  name: string;
  fromLabel: string;
  toLabel: string;
  statusNote: string;
  blocked: boolean;
  waypoints: Array<{ x: number; y: number }>;
}

export interface ContactRole {
  id: string;
  roleTitle: string;
  localLabel: string;
  responsibility: string;
  note: string;
}

export interface ChecklistItem {
  id: string;
  category: 'household_community' | 'comm_loss' | 'accessibility' | 'essential_supplies';
  text: string;
  checked: boolean;
}

export interface PreparednessPlan {
  id: string;
  name: string;
  localityLabel: string;
  updatedAt: string;
  isPrototypeSchematic: boolean;
  notes: string;
  zones: PlanZone[];
  locations: PlanLocation[];
  routes: EvacuationRoute[];
  contactRoles: ContactRole[];
  checklist: ChecklistItem[];
}

export interface RecoveryTask {
  id: string;
  category: RecoveryCategory;
  title: string;
  zone: string;
  assigneeLabel: string;
  status: RecoveryStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'community_report' | 'preparedness_plan' | 'incident_update' | 'recovery_task';
  entityId: string;
  label: string;
  createdAt: string;
  updatedAt: string;
  status: SyncItemStatus;
  attempts: number;
  lastError: string | null;
  hasConflict: boolean;
  conflictSummary: string | null;
  resolution: ConflictStrategy | null;
}

export interface AppSettings {
  unitPreference: UnitPreference;
  operatorLabel: string;
  retentionNote: string;
  simulateOffline: boolean;
}

export interface AppDataState {
  schemaVersion: 1;
  activePlanId: string;
  plans: PreparednessPlan[];
  incidents: IncidentRecord[];
  reports: CommunityReport[];
  recoveryTasks: RecoveryTask[];
  syncQueue: SyncQueueItem[];
  telemetryHistory: TelemetryPacketV1[];
  thresholds: ThresholdConfig;
  settings: AppSettings;
}

export interface SerialConnectionState {
  supported: boolean;
  connected: boolean;
  connecting: boolean;
  lastError: string | null;
  portLabel: string | null;
  lastPacketAt: string | null;
}
