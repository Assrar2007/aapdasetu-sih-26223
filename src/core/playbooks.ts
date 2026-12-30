import { makeId } from './ids';
import type { Playbook, PlaybookScenario, PlaybookStep, PlaybookStepStatus } from '../types/domain';

/**
 * Prototype checklists only. Wording is deliberately generic and role-based; these are NOT official
 * emergency procedures and must be reviewed by qualified local authorities before operational use.
 */
const TEMPLATES: Array<{ scenario: PlaybookScenario; title: string; description: string; steps: Array<[string, string]> }> = [
  {
    scenario: 'rising_water',
    title: 'Rising water observation',
    description: 'Checklist for when a sensor reading or community observation suggests water is rising.',
    steps: [
      ['Check sensor health and reading age before acting on any value', 'Duty Operator'],
      ['Look for corroborating community reports in the same zone', 'Duty Operator'],
      ['Open or review the related incident in the Incident Console (human review)', 'Duty Operator'],
      ['Contact the locally designated coordinator role using the plan contact list', 'Community Coordinator'],
      ['Review assembly points and routes marked in the preparedness plan', 'Community Coordinator'],
      ['Record decisions and observations in the incident timeline', 'Duty Operator'],
    ],
  },
  {
    scenario: 'heavy_rainfall',
    title: 'Heavy rainfall observation',
    description: 'Checklist for sustained heavy rainfall readings or reports.',
    steps: [
      ['Confirm rainfall reading is fresh and the rain sensor flag is OK', 'Duty Operator'],
      ['Note whether water level is also changing', 'Duty Operator'],
      ['Ask volunteers to submit observations for low-lying zones', 'Volunteer Lead'],
      ['Review drainage-related recovery tasks still open', 'Field Team Lead'],
      ['Decide on escalation through human review; log rationale', 'Community Coordinator'],
    ],
  },
  {
    scenario: 'sensor_failure',
    title: 'Sensor failure or stale reading',
    description: 'Checklist for missing, invalid, or stale sensor data.',
    steps: [
      ['Treat the last reading as NOT current; note its age', 'Duty Operator'],
      ['Check Sensor Health page for flags, battery, and packet sequence', 'Technical Volunteer'],
      ['Switch to community observations as the primary input for now', 'Duty Operator'],
      ['Schedule a maintenance check and log it', 'Technical Volunteer'],
      ['Record the outage window in the maintenance log', 'Technical Volunteer'],
    ],
  },
  {
    scenario: 'comm_loss',
    title: 'Communication loss',
    description: 'Checklist for when local connectivity or the sensor link is lost.',
    steps: [
      ['Switch the app to offline mode; confirm records still save locally', 'Duty Operator'],
      ['Use the plan’s communication-loss checklist items', 'Community Coordinator'],
      ['Keep the local queue; do not assume anything was delivered', 'Duty Operator'],
      ['Review queued items and conflicts once connectivity returns', 'Duty Operator'],
    ],
  },
  {
    scenario: 'recovery',
    title: 'Recovery and cleanup',
    description: 'Checklist for the period after water recedes.',
    steps: [
      ['Resolve or close incidents with a recorded reason', 'Duty Operator'],
      ['Log damage observations and cleanup needs as recovery tasks', 'Field Team Lead'],
      ['Update resource records from actual counts only', 'Logistics Volunteer'],
      ['Inspect the sensor node and log maintenance', 'Technical Volunteer'],
      ['Hold an after-action review and record follow-ups', 'Community Coordinator'],
    ],
  },
];

export function createDefaultPlaybooks(now: string = new Date().toISOString()): Playbook[] {
  return TEMPLATES.map((t) => ({
    id: `pb-${t.scenario}`,
    scenario: t.scenario,
    title: t.title,
    description: t.description,
    updatedAt: now,
    steps: t.steps.map(([action, roleLabel], i) => ({
      id: `pb-${t.scenario}-s${i + 1}`,
      order: i + 1,
      action,
      roleLabel,
      status: 'not_started' as PlaybookStepStatus,
      notes: '',
      updatedAt: null,
    })),
  }));
}

export interface PlaybookProgress {
  total: number;
  done: number;
  skipped: number;
  inProgress: number;
  percent: number;
}

export function playbookProgress(pb: Playbook): PlaybookProgress {
  const total = pb.steps.length;
  const done = pb.steps.filter((s) => s.status === 'done').length;
  const skipped = pb.steps.filter((s) => s.status === 'skipped').length;
  const inProgress = pb.steps.filter((s) => s.status === 'in_progress').length;
  const actionable = total - skipped;
  return { total, done, skipped, inProgress, percent: actionable === 0 ? 0 : Math.round((done / actionable) * 100) };
}

export function updatePlaybookStep(
  pb: Playbook,
  stepId: string,
  patch: Partial<Pick<PlaybookStep, 'status' | 'notes' | 'roleLabel' | 'action'>>,
  now: string = new Date().toISOString()
): Playbook {
  return {
    ...pb,
    updatedAt: now,
    steps: pb.steps.map((s) => (s.id === stepId ? { ...s, ...patch, updatedAt: now } : s)),
  };
}

export function addPlaybookStep(pb: Playbook, action: string, roleLabel: string, now = new Date().toISOString()): Playbook {
  const step: PlaybookStep = {
    id: makeId('pbs'),
    order: pb.steps.length + 1,
    action: action.trim(),
    roleLabel: roleLabel.trim() || 'Unassigned role',
    status: 'not_started',
    notes: '',
    updatedAt: now,
  };
  return { ...pb, updatedAt: now, steps: [...pb.steps, step] };
}

export function removePlaybookStep(pb: Playbook, stepId: string, now = new Date().toISOString()): Playbook {
  return {
    ...pb,
    updatedAt: now,
    steps: pb.steps.filter((s) => s.id !== stepId).map((s, i) => ({ ...s, order: i + 1 })),
  };
}

export function moveStep(pb: Playbook, stepId: string, dir: -1 | 1): Playbook {
  const idx = pb.steps.findIndex((s) => s.id === stepId);
  const target = idx + dir;
  if (idx < 0 || target < 0 || target >= pb.steps.length) return pb;
  const steps = [...pb.steps];
  [steps[idx], steps[target]] = [steps[target], steps[idx]];
  return { ...pb, steps: steps.map((s, i) => ({ ...s, order: i + 1 })) };
}

export function resetPlaybook(pb: Playbook, now = new Date().toISOString()): Playbook {
  return { ...pb, updatedAt: now, steps: pb.steps.map((s) => ({ ...s, status: 'not_started', notes: '', updatedAt: now })) };
}
