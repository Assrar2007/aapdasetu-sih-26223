import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createInitialAppState, SIMULATOR_SCENARIOS } from '../core/constants';
import { addIncidentFollowUp, createIncidentFromTelemetry, transitionIncidentStatus } from '../core/incidentWorkflow';
import { clearAppStateStorage, loadAppState, saveAppState } from '../core/persistence';
import { evaluateTelemetry, isWebSerialSupported, parseSerialTelemetryLine } from '../core/sensorAdapter';
import { generateSimulatedPacket, getScenarioFrameCount } from '../core/simulator';
import { enqueueSyncItem, resolveSyncConflict, retrySyncQueueItem, runSimulatedSync } from '../core/syncQueue';
import { validateThresholds } from '../core/validation';
import { buildHash, pageTitle, parseHash } from '../core/navigation';
import { applyTaskPatch, createResource } from '../core/resources';
import { createRevision } from '../core/planRevisions';
import { makeId } from '../core/ids';
import type {
  AppDataState,
  CommunityReport,
  ConflictStrategy,
  EvaluatedTelemetry,
  IncidentRecord,
  IncidentStatus,
  CalibrationItem,
  DrillRecord,
  MaintenanceEntry,
  PageId,
  Playbook,
  PreparednessPlan,
  ResourceRecord,
  RecoveryTask,
  SerialConnectionState,
  SimulatorScenarioId,
  SystemMode,
  TelemetryPacketV1,
  ThresholdConfig,
  UnitPreference,
} from '../types/domain';

interface ToastMessage {
  id: string;
  text: string;
}

interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
}

interface AppContextValue {
  data: AppDataState;
  activePlan: PreparednessPlan;
  activePage: PageId;
  setActivePage: (page: PageId, itemId?: string | null) => void;
  routeItemId: string | null;
  selectedIncidentId: string | null;
  setSelectedIncidentId: (id: string | null) => void;
  storageWarning: string | null;
  dismissStorageWarning: () => void;
  toasts: ToastMessage[];
  notify: (text: string) => void;
  dismissToast: (id: string) => void;

  // Mode & telemetry
  systemMode: SystemMode;
  isBrowserOffline: boolean;
  latestPacket: TelemetryPacketV1 | null;
  evaluatedTelemetry: EvaluatedTelemetry;

  // Simulator
  scenarioId: SimulatorScenarioId;
  simRunning: boolean;
  simStep: number;
  simTotalFrames: number;
  setScenario: (id: SimulatorScenarioId) => void;
  startSimulator: () => void;
  pauseSimulator: () => void;
  stepSimulator: () => void;
  resetSimulator: () => void;

  // Web Serial
  serialState: SerialConnectionState;
  connectSerialDevice: () => Promise<void>;
  disconnectSerialDevice: () => Promise<void>;

  // Actions
  updateThresholds: (next: Partial<ThresholdConfig>) => { ok: boolean; errors: string[] };
  savePlan: (plan: PreparednessPlan) => void;
  duplicatePlan: (planId: string) => void;
  setActivePlan: (planId: string) => void;
  importPlan: (plan: PreparednessPlan) => void;
  submitCommunityReport: (input: {
    reportType: CommunityReport['reportType'];
    reporterLabel: string;
    zone: string;
    locationDescription: string;
    explicitLocationNote: string;
    notes: string;
  }) => CommunityReport;
  updateReportStatus: (reportId: string, status: IncidentStatus) => void;
  linkReportToIncident: (reportId: string, incidentId: string) => void;
  createIncidentNow: (zone?: string) => IncidentRecord;
  changeIncidentStatus: (
    incidentId: string,
    toStatus: IncidentStatus,
    note: string,
    options?: { confirmPublicAlert?: boolean }
  ) => { ok: boolean; error?: string };
  saveIncidentFollowUp: (
    incidentId: string,
    followUpAction: string,
    conflict?: { hasConflict: boolean; conflictNote: string }
  ) => void;
  deleteIncident: (incidentId: string) => void;
  deleteReport: (reportId: string) => void;
  addRecoveryTask: (input: Omit<RecoveryTask, 'id' | 'createdAt' | 'updatedAt' | 'history'>) => void;
  updateRecoveryTask: (taskId: string, patch: Partial<RecoveryTask>) => void;
  deleteRecoveryTask: (taskId: string) => void;
  triggerSimulatedSync: (options?: { simulateFailure?: boolean; simulateConflict?: boolean }) => void;
  resolveConflictItem: (itemId: string, strategy: ConflictStrategy) => void;
  updateSettings: (patch: Partial<AppDataState['settings']>) => void;
  setUnitPreference: (unit: UnitPreference) => void;
  importFullBackup: (next: AppDataState) => void;
  clearAllLocalData: () => void;
  savePlaybook: (pb: Playbook) => void;
  saveDrill: (drill: DrillRecord) => void;
  deleteDrill: (id: string) => void;
  upsertResource: (input: Omit<ResourceRecord, 'id' | 'updatedAt'> & { id?: string }) => void;
  deleteResource: (id: string) => void;
  addMaintenanceEntry: (entry: Omit<MaintenanceEntry, 'id' | 'timestamp' | 'operator'>) => void;
  updateCalibrationItem: (id: string, patch: Partial<CalibrationItem>) => void;
  retrySyncItem: (itemId: string) => void;
  discardSyncedItems: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialLoad = useMemo(() => loadAppState(), []);
  const [data, setData] = useState<AppDataState>(initialLoad.state);
  const [storageWarning, setStorageWarning] = useState<string | null>(initialLoad.warning);
  const initialRoute = useMemo(() => parseHash(typeof window !== 'undefined' ? window.location.hash : ''), []);
  const [activePage, setActivePageState] = useState<PageId>(initialRoute.page);
  const [routeItemId, setRouteItemId] = useState<string | null>(initialRoute.itemId);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(
    initialRoute.page === 'incidents' ? initialRoute.itemId : null
  );

  const setActivePage = useCallback((page: PageId, itemId: string | null = null) => {
    setActivePageState(page);
    setRouteItemId(itemId);
    if (page === 'incidents' && itemId) setSelectedIncidentId(itemId);
    const hash = buildHash(page, itemId);
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    window.scrollTo?.(0, 0);
  }, []);

  // Keep page state in sync with browser back/forward and manual hash edits
  useEffect(() => {
    const onNav = () => {
      const r = parseHash(window.location.hash);
      setActivePageState(r.page);
      setRouteItemId(r.itemId);
      if (r.page === 'incidents' && r.itemId) setSelectedIncidentId(r.itemId);
    };
    window.addEventListener('popstate', onNav);
    window.addEventListener('hashchange', onNav);
    if (!window.location.hash) window.history.replaceState(null, '', buildHash(initialRoute.page));
    return () => {
      window.removeEventListener('popstate', onNav);
      window.removeEventListener('hashchange', onNav);
    };
  }, [initialRoute.page]);

  useEffect(() => {
    document.title = pageTitle(activePage);
  }, [activePage]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isBrowserOffline, setIsBrowserOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Simulator state
  const [scenarioId, setScenarioId] = useState<SimulatorScenarioId>('baseline');
  const [simRunning, setSimRunning] = useState<boolean>(false);
  const [simStep, setSimStep] = useState<number>(0);
  const seqRef = useRef<number>(
    initialLoad.state.telemetryHistory.length
      ? initialLoad.state.telemetryHistory[initialLoad.state.telemetryHistory.length - 1].sequence
      : 0
  );

  // Serial device state
  const [serialState, setSerialState] = useState<SerialConnectionState>({
    supported: isWebSerialSupported(),
    connected: false,
    connecting: false,
    lastError: null,
    portLabel: null,
    lastPacketAt: null,
  });
  const serialPortRef = useRef<SerialPortLike | null>(null);
  const serialReaderRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);

  const notify = useCallback((text: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist changes to localStorage
  useEffect(() => {
    const res = saveAppState(data);
    if (!res.ok && res.error) {
      setStorageWarning(`Could not save locally: ${res.error}`);
    }
  }, [data]);

  // Browser online/offline listeners
  useEffect(() => {
    const onOnline = () => setIsBrowserOffline(false);
    const onOffline = () => setIsBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Clock tick for staleness detection
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 2000);
    return () => window.clearInterval(id);
  }, []);

  const appendTelemetryPacket = useCallback((packet: TelemetryPacketV1) => {
    setData((prev) => {
      const nextHistory = [...prev.telemetryHistory.slice(-49), packet];
      const evaluated = evaluateTelemetry(packet, prev.thresholds, Date.now());
      let nextIncidents = prev.incidents;

      // Auto-open an UNREVIEWED incident when threshold is crossed and none is currently open/under review
      const hasOpenThreshold = prev.incidents.some(
        (i) =>
          (i.status === 'unreviewed' || i.status === 'under_review' || i.status === 'confirmed') &&
          i.proposedRiskAtCreation === 'threshold_crossed'
      );
      if (evaluated.proposedRisk === 'threshold_crossed' && !hasOpenThreshold) {
        const defaultZone =
          prev.plans.find((p) => p.id === prev.activePlanId)?.zones[0]?.name ?? 'Unassigned zone';
        const inc = createIncidentFromTelemetry(
          evaluated,
          prev.thresholds,
          defaultZone,
          prev.settings.operatorLabel
        );
        nextIncidents = [inc, ...prev.incidents];
      }

      return {
        ...prev,
        telemetryHistory: nextHistory,
        incidents: nextIncidents,
      };
    });
  }, []);

  const stepSimulator = useCallback(() => {
    seqRef.current += 1;
    const nextPacket = generateSimulatedPacket(scenarioId, simStep, seqRef.current, Date.now());
    setSimStep((s) => s + 1);
    appendTelemetryPacket(nextPacket);
    setNowMs(Date.now());
  }, [appendTelemetryPacket, scenarioId, simStep]);

  // Simulator interval runner
  useEffect(() => {
    if (!simRunning || serialState.connected) return;
    const id = window.setInterval(() => {
      stepSimulator();
    }, 2400);
    return () => window.clearInterval(id);
  }, [simRunning, serialState.connected, stepSimulator]);

  const setScenario = useCallback(
    (id: SimulatorScenarioId) => {
      setScenarioId(id);
      setSimStep(0);
      const meta = SIMULATOR_SCENARIOS.find((s) => s.id === id);
      notify(`Simulator scenario set to: ${meta?.label ?? id} (SIMULATED).`);
    },
    [notify]
  );

  const startSimulator = useCallback(() => {
    if (serialState.connected) {
      notify('Disconnect the serial device first to run the simulator.');
      return;
    }
    setSimRunning(true);
    stepSimulator();
  }, [notify, serialState.connected, stepSimulator]);

  const pauseSimulator = useCallback(() => {
    setSimRunning(false);
  }, []);

  const resetSimulator = useCallback(() => {
    setSimRunning(false);
    setSimStep(0);
    setData((prev) => ({ ...prev, telemetryHistory: [] }));
    notify('Simulator telemetry buffer cleared.');
  }, [notify]);

  const disconnectSerialDevice = useCallback(async () => {
    try {
      if (serialReaderRef.current) {
        await serialReaderRef.current.cancel();
        serialReaderRef.current = null;
      }
      if (serialPortRef.current) {
        await serialPortRef.current.close();
        serialPortRef.current = null;
      }
    } catch {
      // safe close
    } finally {
      setSerialState((prev) => ({
        ...prev,
        connected: false,
        connecting: false,
        portLabel: null,
      }));
      notify('Serial device disconnected. Returned to simulator mode.');
    }
  }, [notify]);

  const connectSerialDevice = useCallback(async () => {
    if (!isWebSerialSupported()) {
      setSerialState((prev) => ({
        ...prev,
        supported: false,
        lastError:
          'Web Serial API is not available in this browser. Simulator mode remains fully usable.',
      }));
      return;
    }
    setSimRunning(false);
    setSerialState((prev) => ({ ...prev, connecting: true, lastError: null }));
    try {
      const serialObj = (navigator as unknown as {
        serial: { requestPort: () => Promise<SerialPortLike> };
      }).serial;
      const port = await serialObj.requestPort();
      await port.open({ baudRate: 115200 });
      serialPortRef.current = port;
      setSerialState((prev) => ({
        ...prev,
        connected: true,
        connecting: false,
        portLabel: 'USB Serial (115200 baud)',
        lastError: null,
      }));
      notify('Serial port opened. Expecting newline-delimited aapdasetu.telemetry/v1 JSON.');

      if (port.readable) {
        const reader = port.readable.getReader();
        serialReaderRef.current = reader;
        const decoder = new TextDecoder();
        let buffer = '';
        (async () => {
          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() ?? '';
              for (const line of lines) {
                if (!line.trim()) continue;
                const parsed = parseSerialTelemetryLine(line);
                if (parsed.ok && parsed.packet) {
                  appendTelemetryPacket({ ...parsed.packet, source: 'physical_device' });
                  setSerialState((prev) => ({
                    ...prev,
                    lastPacketAt: parsed.packet?.timestamp ?? new Date().toISOString(),
                    lastError: null,
                  }));
                } else {
                  setSerialState((prev) => ({
                    ...prev,
                    lastError: parsed.error ?? 'Ignored malformed serial frame.',
                  }));
                }
              }
            }
          } catch (err) {
            setSerialState((prev) => ({
              ...prev,
              connected: false,
              lastError: err instanceof Error ? err.message : 'Serial read error.',
            }));
          }
        })();
      }
    } catch (err) {
      setSerialState((prev) => ({
        ...prev,
        connected: false,
        connecting: false,
        lastError:
          err instanceof Error
            ? err.message
            : 'Serial connection cancelled or denied by browser.',
      }));
    }
  }, [appendTelemetryPacket, notify]);

  const systemMode: SystemMode = data.settings.simulateOffline || isBrowserOffline
    ? 'offline'
    : serialState.connected
      ? 'serial_device'
      : 'simulator';

  const latestPacket = data.telemetryHistory.length
    ? data.telemetryHistory[data.telemetryHistory.length - 1]
    : null;

  const evaluatedTelemetry = useMemo(
    () =>
      evaluateTelemetry(latestPacket, data.thresholds, nowMs, {
        disconnected: systemMode === 'offline' && !serialState.connected && !latestPacket,
      }),
    [latestPacket, data.thresholds, nowMs, systemMode, serialState.connected]
  );

  const activePlan = useMemo(
    () => data.plans.find((p) => p.id === data.activePlanId) ?? data.plans[0],
    [data.plans, data.activePlanId]
  );

  const updateThresholds = useCallback(
    (next: Partial<ThresholdConfig>) => {
      const result = validateThresholds(next);
      if (!result.ok || !result.value) {
        return { ok: false, errors: result.errors };
      }
      setData((prev) => ({
        ...prev,
        thresholds: { ...result.value!, isSyntheticDefault: false },
      }));
      notify('Demo thresholds updated (illustrative only).');
      return { ok: true, errors: [] };
    },
    [notify]
  );

  const savePlan = useCallback(
    (plan: PreparednessPlan) => {
      const stamped = { ...plan, updatedAt: new Date().toISOString() };
      setData((prev) => ({
        ...prev,
        plans: prev.plans.map((p) => (p.id === stamped.id ? stamped : p)),
        planRevisions: [createRevision(stamped, prev.planRevisions, prev.settings.operatorLabel), ...prev.planRevisions].slice(0, 60),
        syncQueue: enqueueSyncItem(prev.syncQueue, {
          entityType: 'preparedness_plan',
          entityId: stamped.id,
          label: `Plan update: ${stamped.name}`,
        }),
      }));
      notify('Preparedness plan saved as a new local revision and queued.');
    },
    [notify]
  );

  const duplicatePlan = useCallback(
    (planId: string) => {
      setData((prev) => {
        const src = prev.plans.find((p) => p.id === planId);
        if (!src) return prev;
        const copy: PreparednessPlan = {
          ...JSON.parse(JSON.stringify(src)),
          id: `plan-${Date.now().toString(36)}`,
          name: `${src.name} (Copy)`,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          activePlanId: copy.id,
          plans: [copy, ...prev.plans],
        };
      });
      notify('Plan duplicated locally.');
    },
    [notify]
  );

  const setActivePlan = useCallback((planId: string) => {
    setData((prev) => ({ ...prev, activePlanId: planId }));
  }, []);

  const importPlan = useCallback(
    (plan: PreparednessPlan) => {
      const normalized: PreparednessPlan = {
        ...plan,
        id: `plan-imp-${Date.now().toString(36)}`,
        updatedAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        activePlanId: normalized.id,
        plans: [normalized, ...prev.plans],
      }));
      notify(`Imported preparedness plan "${normalized.name}".`);
    },
    [notify]
  );

  const submitCommunityReport = useCallback(
    (input: {
      reportType: CommunityReport['reportType'];
      reporterLabel: string;
      zone: string;
      locationDescription: string;
      explicitLocationNote: string;
      notes: string;
    }) => {
      const report: CommunityReport = {
        id: `rep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        reportType: input.reportType,
        reporterLabel: input.reporterLabel.trim(),
        createdAt: new Date().toISOString(),
        zone: input.zone.trim(),
        locationDescription: input.locationDescription.trim(),
        explicitLocationNote: input.explicitLocationNote.trim(),
        notes: input.notes.trim(),
        status: 'unreviewed',
        source: 'community_report',
        reviewedBy: '',
        reviewedAt: null,
        linkedIncidentId: null,
      };
      setData((prev) => ({
        ...prev,
        reports: [report, ...prev.reports],
        syncQueue: enqueueSyncItem(prev.syncQueue, {
          entityType: 'community_report',
          entityId: report.id,
          label: `Community report (${report.reportType}) — ${report.zone}`,
        }),
      }));
      notify('Community report submitted as UNVERIFIED and added to local queue.');
      return report;
    },
    [notify]
  );

  const updateReportStatus = useCallback(
    (reportId: string, status: IncidentStatus) => {
      setData((prev) => ({
        ...prev,
        reports: prev.reports.map((r) =>
          r.id === reportId
            ? {
                ...r,
                status,
                reviewedBy: prev.settings.operatorLabel,
                reviewedAt: new Date().toISOString(),
              }
            : r
        ),
      }));
      notify(`Report status updated to ${status}.`);
    },
    [notify]
  );

  const linkReportToIncident = useCallback(
    (reportId: string, incidentId: string) => {
      setData((prev) => ({
        ...prev,
        reports: prev.reports.map((r) =>
          r.id === reportId ? { ...r, linkedIncidentId: incidentId } : r
        ),
        incidents: prev.incidents.map((inc) =>
          inc.id === incidentId && !inc.linkedReportIds.includes(reportId)
            ? {
                ...inc,
                linkedReportIds: [...inc.linkedReportIds, reportId],
                updatedAt: new Date().toISOString(),
              }
            : inc
        ),
      }));
      notify('Report linked to incident.');
    },
    [notify]
  );

  const createIncidentNow = useCallback(
    (zone?: string) => {
      const targetZone = zone ?? activePlan.zones[0]?.name ?? 'Unassigned zone';
      const inc = createIncidentFromTelemetry(
        evaluatedTelemetry,
        data.thresholds,
        targetZone,
        data.settings.operatorLabel
      );
      setData((prev) => ({
        ...prev,
        incidents: [inc, ...prev.incidents],
        syncQueue: enqueueSyncItem(prev.syncQueue, {
          entityType: 'incident_update',
          entityId: inc.id,
          label: `New incident: ${inc.title}`,
        }),
      }));
      notify('Created UNREVIEWED incident for operator review.');
      return inc;
    },
    [activePlan.zones, data.settings.operatorLabel, data.thresholds, evaluatedTelemetry, notify]
  );

  const changeIncidentStatus = useCallback(
    (
      incidentId: string,
      toStatus: IncidentStatus,
      note: string,
      options?: { confirmPublicAlert?: boolean }
    ) => {
      const target = data.incidents.find((i) => i.id === incidentId);
      if (!target) return { ok: false, error: 'Incident not found.' };
      if ((toStatus === 'resolved' || toStatus === 'rejected') && note.trim().length < 3) {
        return { ok: false, error: 'A reason is required to resolve or reject an incident.' };
      }
      const res = transitionIncidentStatus(
        target,
        toStatus,
        data.settings.operatorLabel,
        note,
        options
      );
      if (!res.ok || !res.incident) {
        return { ok: false, error: res.error };
      }
      setData((prev) => ({
        ...prev,
        incidents: prev.incidents.map((i) =>
          i.id === incidentId
            ? {
                ...res.incident!,
                closureReason:
                  toStatus === 'resolved' || toStatus === 'rejected' ? note.trim() : res.incident!.closureReason,
              }
            : i
        ),
        syncQueue: enqueueSyncItem(prev.syncQueue, {
          entityType: 'incident_update',
          entityId: incidentId,
          label: `Incident ${toStatus}: ${target.title}`,
        }),
      }));
      notify(`Incident moved to ${toStatus.replace('_', ' ')}.`);
      return { ok: true };
    },
    [data.incidents, data.settings.operatorLabel, notify]
  );

  const saveIncidentFollowUp = useCallback(
    (
      incidentId: string,
      followUpAction: string,
      conflict?: { hasConflict: boolean; conflictNote: string }
    ) => {
      setData((prev) => ({
        ...prev,
        incidents: prev.incidents.map((i) =>
          i.id === incidentId
            ? addIncidentFollowUp(i, prev.settings.operatorLabel, followUpAction, conflict)
            : i
        ),
      }));
      notify('Incident follow-up saved.');
    },
    [notify]
  );

  const deleteIncident = useCallback(
    (incidentId: string) => {
      setData((prev) => ({
        ...prev,
        incidents: prev.incidents.filter((i) => i.id !== incidentId),
      }));
      if (selectedIncidentId === incidentId) setSelectedIncidentId(null);
      notify('Incident deleted from local storage.');
    },
    [notify, selectedIncidentId]
  );

  const deleteReport = useCallback(
    (reportId: string) => {
      setData((prev) => ({
        ...prev,
        reports: prev.reports.filter((r) => r.id !== reportId),
      }));
      notify('Community report deleted from local storage.');
    },
    [notify]
  );

  const addRecoveryTask = useCallback(
    (input: Omit<RecoveryTask, 'id' | 'createdAt' | 'updatedAt' | 'history'>) => {
      const now = new Date().toISOString();
      const task: RecoveryTask = {
        ...input,
        id: `rec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: now,
        updatedAt: now,
        history: [{ id: makeId('tc'), timestamp: now, actor: data.settings.operatorLabel, summary: 'Task created' }],
      };
      setData((prev) => ({
        ...prev,
        recoveryTasks: [task, ...prev.recoveryTasks],
        syncQueue: enqueueSyncItem(prev.syncQueue, {
          entityType: 'recovery_task',
          entityId: task.id,
          label: `Recovery task: ${task.title}`,
        }),
      }));
      notify('Task recorded locally and queued.');
    },
    [notify, data.settings.operatorLabel]
  );

  const updateRecoveryTask = useCallback((taskId: string, patch: Partial<RecoveryTask>) => {
    setData((prev) => {
      const target = prev.recoveryTasks.find((t) => t.id === taskId);
      if (!target) return prev;
      const next = applyTaskPatch(target, patch, prev.settings.operatorLabel);
      if (next === target) return prev;
      return {
        ...prev,
        recoveryTasks: prev.recoveryTasks.map((t) => (t.id === taskId ? next : t)),
        syncQueue: enqueueSyncItem(prev.syncQueue, {
          entityType: 'recovery_task',
          entityId: taskId,
          label: `Task update: ${next.title}`,
        }),
      };
    });
  }, []);

  const savePlaybook = useCallback((pb: Playbook) => {
    setData((prev) => ({
      ...prev,
      playbooks: prev.playbooks.map((p) => (p.id === pb.id ? pb : p)),
    }));
  }, []);

  const saveDrill = useCallback((drill: DrillRecord) => {
    setData((prev) => ({
      ...prev,
      drills: prev.drills.some((d) => d.id === drill.id)
        ? prev.drills.map((d) => (d.id === drill.id ? drill : d))
        : [drill, ...prev.drills],
    }));
  }, []);

  const deleteDrill = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, drills: prev.drills.filter((d) => d.id !== id) }));
      notify('Exercise drill record deleted.');
    },
    [notify]
  );

  const upsertResource = useCallback(
    (input: Omit<ResourceRecord, 'id' | 'updatedAt'> & { id?: string }) => {
      setData((prev) => {
        const now = new Date().toISOString();
        const existing = input.id ? prev.resources.find((r) => r.id === input.id) : undefined;
        const record: ResourceRecord = existing
          ? { ...existing, ...input, id: existing.id, updatedAt: now }
          : createResource(input, now);
        return {
          ...prev,
          resources: existing
            ? prev.resources.map((r) => (r.id === record.id ? record : r))
            : [record, ...prev.resources],
          syncQueue: enqueueSyncItem(prev.syncQueue, {
            entityType: 'resource_record',
            entityId: record.id,
            label: `Resource ${existing ? 'update' : 'entry'}: ${record.label}`,
          }),
        };
      });
      notify('Resource record saved locally and queued.');
    },
    [notify]
  );

  const deleteResource = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, resources: prev.resources.filter((r) => r.id !== id) }));
      notify('Resource record deleted.');
    },
    [notify]
  );

  const addMaintenanceEntry = useCallback(
    (entry: Omit<MaintenanceEntry, 'id' | 'timestamp' | 'operator'>) => {
      setData((prev) => ({
        ...prev,
        maintenanceLog: [
          { ...entry, id: makeId('mnt'), timestamp: new Date().toISOString(), operator: prev.settings.operatorLabel },
          ...prev.maintenanceLog,
        ],
      }));
      notify('Maintenance check logged.');
    },
    [notify]
  );

  const updateCalibrationItem = useCallback((id: string, patch: Partial<CalibrationItem>) => {
    setData((prev) => ({
      ...prev,
      calibrationChecklist: prev.calibrationChecklist.map((c) =>
        c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
      ),
    }));
  }, []);

  const retrySyncItem = useCallback(
    (itemId: string) => {
      setData((prev) => ({
        ...prev,
        syncQueue: retrySyncQueueItem(prev.syncQueue, itemId),
      }));
      notify('Item returned to pending for the next simulated sync.');
    },
    [notify]
  );

  const discardSyncedItems = useCallback(() => {
    setData((prev) => ({ ...prev, syncQueue: prev.syncQueue.filter((q) => q.status !== 'synced_simulated') }));
    notify('Simulated-synced entries cleared from the outbox log. Source records are untouched.');
  }, [notify]);

  const deleteRecoveryTask = useCallback(
    (taskId: string) => {
      setData((prev) => ({
        ...prev,
        recoveryTasks: prev.recoveryTasks.filter((t) => t.id !== taskId),
      }));
      notify('Recovery task deleted.');
    },
    [notify]
  );

  const triggerSimulatedSync = useCallback(
    (options?: { simulateFailure?: boolean; simulateConflict?: boolean }) => {
      setData((prev) => ({
        ...prev,
        syncQueue: runSimulatedSync(prev.syncQueue, options),
      }));
      notify(
        options?.simulateFailure
          ? 'SIMULATED sync failure executed — items kept safely in queue.'
          : options?.simulateConflict
            ? 'SIMULATED sync conflict generated for review.'
            : 'SIMULATED sync completed locally (no real network delivery).'
      );
    },
    [notify]
  );

  const resolveConflictItem = useCallback(
    (itemId: string, strategy: ConflictStrategy) => {
      setData((prev) => ({
        ...prev,
        syncQueue: resolveSyncConflict(prev.syncQueue, itemId, strategy),
      }));
      notify(`Conflict resolution applied: ${strategy.replace(/_/g, ' ')}.`);
    },
    [notify]
  );

  const updateSettings = useCallback((patch: Partial<AppDataState['settings']>) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const setUnitPreference = useCallback(
    (unit: UnitPreference) => {
      updateSettings({ unitPreference: unit });
    },
    [updateSettings]
  );

  const importFullBackup = useCallback(
    (next: AppDataState) => {
      setData(next);
      setSimRunning(false);
      notify('Local backup imported and validated.');
    },
    [notify]
  );

  const clearAllLocalData = useCallback(() => {
    clearAppStateStorage();
    setSimRunning(false);
    setSimStep(0);
    setSelectedIncidentId(null);
    seqRef.current = 0;
    setData(createInitialAppState());
    notify('All local records cleared. Fresh prototype template loaded.');
  }, [notify]);

  const value: AppContextValue = {
    data,
    activePlan,
    activePage,
    setActivePage,
    routeItemId,
    selectedIncidentId,
    setSelectedIncidentId,
    storageWarning,
    dismissStorageWarning: () => setStorageWarning(null),
    toasts,
    notify,
    dismissToast,
    systemMode,
    isBrowserOffline,
    latestPacket,
    evaluatedTelemetry,
    scenarioId,
    simRunning,
    simStep,
    simTotalFrames: getScenarioFrameCount(scenarioId),
    setScenario,
    startSimulator,
    pauseSimulator,
    stepSimulator,
    resetSimulator,
    serialState,
    connectSerialDevice,
    disconnectSerialDevice,
    updateThresholds,
    savePlan,
    duplicatePlan,
    setActivePlan,
    importPlan,
    submitCommunityReport,
    updateReportStatus,
    linkReportToIncident,
    createIncidentNow,
    changeIncidentStatus,
    saveIncidentFollowUp,
    deleteIncident,
    deleteReport,
    addRecoveryTask,
    updateRecoveryTask,
    deleteRecoveryTask,
    triggerSimulatedSync,
    resolveConflictItem,
    updateSettings,
    setUnitPreference,
    importFullBackup,
    clearAllLocalData,
    savePlaybook,
    saveDrill,
    deleteDrill,
    upsertResource,
    deleteResource,
    addMaintenanceEntry,
    updateCalibrationItem,
    retrySyncItem,
    discardSyncedItems,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
