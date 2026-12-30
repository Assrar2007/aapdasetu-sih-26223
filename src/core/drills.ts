import { makeId } from './ids';
import type { DrillLogEntry, DrillRecord, DrillStatus, SimulatorScenarioId } from '../types/domain';

export const DRILL_TRANSITIONS: Record<DrillStatus, DrillStatus[]> = {
  draft: ['running'],
  running: ['paused', 'completed'],
  paused: ['running', 'completed'],
  completed: [],
};

export function canTransitionDrill(from: DrillStatus, to: DrillStatus): boolean {
  return DRILL_TRANSITIONS[from].includes(to);
}

export interface NewDrillInput {
  title: string;
  scenarioId: SimulatorScenarioId;
  zoneLabel: string;
  participantRoles: string[];
  objectives: string[];
  injects: string[];
}

const clean = (list: string[]) => list.map((s) => s.trim()).filter(Boolean);

export function validateDrillInput(input: NewDrillInput): string[] {
  const errors: string[] = [];
  if (!input.title.trim()) errors.push('Drill title is required.');
  if (!input.zoneLabel.trim()) errors.push('A demo zone label is required.');
  if (clean(input.participantRoles).length === 0) errors.push('Add at least one participant role.');
  if (clean(input.objectives).length === 0) errors.push('Add at least one objective.');
  return errors;
}

function log(kind: DrillLogEntry['kind'], summary: string, now: string): DrillLogEntry {
  return { id: makeId('dl'), timestamp: now, kind, summary };
}

export function createDrill(input: NewDrillInput, now = new Date().toISOString()): DrillRecord {
  return {
    id: makeId('drill'),
    isExercise: true,
    title: input.title.trim(),
    scenarioId: input.scenarioId,
    zoneLabel: input.zoneLabel.trim(),
    participantRoles: clean(input.participantRoles),
    objectives: clean(input.objectives),
    injects: clean(input.injects).map((label, i) => ({ id: makeId('inj'), order: i + 1, label, released: false, releasedAt: null })),
    status: 'draft',
    createdAt: now,
    startedAt: null,
    completedAt: null,
    log: [log('state', 'EXERCISE drill created (draft)', now)],
    review: { workedWell: '', needsImprovement: '', followUps: [] },
  };
}

const STATE_LABEL: Record<DrillStatus, string> = {
  draft: 'Draft',
  running: 'EXERCISE running',
  paused: 'EXERCISE paused',
  completed: 'EXERCISE completed',
};

export function transitionDrill(
  drill: DrillRecord,
  to: DrillStatus,
  now = new Date().toISOString()
): { ok: boolean; drill: DrillRecord; error?: string } {
  if (!canTransitionDrill(drill.status, to)) {
    return { ok: false, drill, error: `Cannot move drill from ${drill.status} to ${to}.` };
  }
  const verb = to === 'running' && drill.status === 'paused' ? 'EXERCISE resumed' : STATE_LABEL[to];
  return {
    ok: true,
    drill: {
      ...drill,
      status: to,
      startedAt: drill.startedAt ?? (to === 'running' ? now : null),
      completedAt: to === 'completed' ? now : drill.completedAt,
      log: [...drill.log, log('state', verb, now)],
    },
  };
}

export function releaseInject(drill: DrillRecord, injectId: string, now = new Date().toISOString()): DrillRecord {
  if (drill.status !== 'running') return drill;
  const inj = drill.injects.find((i) => i.id === injectId);
  if (!inj || inj.released) return drill;
  return {
    ...drill,
    injects: drill.injects.map((i) => (i.id === injectId ? { ...i, released: true, releasedAt: now } : i)),
    log: [...drill.log, log('inject', `Inject #${inj.order} released: ${inj.label}`, now)],
  };
}

export function recordOperatorAction(drill: DrillRecord, text: string, now = new Date().toISOString()): DrillRecord {
  if (drill.status !== 'running' || !text.trim()) return drill;
  return { ...drill, log: [...drill.log, log('operator_action', text.trim(), now)] };
}

export function updateReview(drill: DrillRecord, patch: Partial<Pick<DrillRecord['review'], 'workedWell' | 'needsImprovement'>>): DrillRecord {
  return { ...drill, review: { ...drill.review, ...patch } };
}

export function addFollowUp(drill: DrillRecord, text: string): DrillRecord {
  if (!text.trim()) return drill;
  return { ...drill, review: { ...drill.review, followUps: [...drill.review.followUps, { id: makeId('fu'), text: text.trim(), done: false }] } };
}

export function toggleFollowUp(drill: DrillRecord, id: string): DrillRecord {
  return {
    ...drill,
    review: { ...drill.review, followUps: drill.review.followUps.map((f) => (f.id === id ? { ...f, done: !f.done } : f)) },
  };
}

export function drillDurationSeconds(drill: DrillRecord, nowMs = Date.now()): number | null {
  if (!drill.startedAt) return null;
  const end = drill.completedAt ? Date.parse(drill.completedAt) : nowMs;
  return Math.max(0, Math.round((end - Date.parse(drill.startedAt)) / 1000));
}
