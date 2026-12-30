import { playbookProgress } from './playbooks';
import { assessPlanCompleteness } from './planRevisions';
import type { AppDataState, PreparednessPlan } from '../types/domain';

export interface DashboardSummary {
  reviewQueue: { unreviewedIncidents: number; underReview: number; confirmed: number; unreviewedReports: number };
  pendingOffline: { pending: number; failed: number; conflicts: number };
  plan: { name: string; completenessPercent: number; missing: string[]; revisions: number; checklistDone: number; checklistTotal: number };
  tasks: { open: number; inProgress: number; highPriorityOpen: number };
  playbooksInProgress: Array<{ id: string; title: string; percent: number }>;
  activeDrills: number;
  recentEvents: Array<{ id: string; timestamp: string; label: string; kind: 'incident' | 'report' | 'task' | 'drill'; refId: string }>;
}

export function computeDashboard(data: AppDataState, activePlan: PreparednessPlan): DashboardSummary {
  const completeness = assessPlanCompleteness(activePlan);
  const open = data.recoveryTasks.filter((t) => t.status === 'open' || t.status === 'in_progress');
  const events: DashboardSummary['recentEvents'] = [
    ...data.incidents.map((i) => ({ id: `i-${i.id}`, timestamp: i.updatedAt, label: `Incident (${i.status.replace('_', ' ')}): ${i.title}`, kind: 'incident' as const, refId: i.id })),
    ...data.reports.map((r) => ({ id: `r-${r.id}`, timestamp: r.createdAt, label: `Community report (${r.status.replace('_', ' ')}): ${r.reportType.replace('_', ' ')}`, kind: 'report' as const, refId: r.id })),
    ...data.recoveryTasks.map((t) => ({ id: `t-${t.id}`, timestamp: t.updatedAt, label: `Task (${t.status.replace('_', ' ')}): ${t.title}`, kind: 'task' as const, refId: t.id })),
    ...data.drills.map((d) => ({ id: `d-${d.id}`, timestamp: d.log[d.log.length - 1]?.timestamp ?? d.createdAt, label: `EXERCISE drill (${d.status}): ${d.title}`, kind: 'drill' as const, refId: d.id })),
  ]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 8);

  return {
    reviewQueue: {
      unreviewedIncidents: data.incidents.filter((i) => i.status === 'unreviewed').length,
      underReview: data.incidents.filter((i) => i.status === 'under_review').length,
      confirmed: data.incidents.filter((i) => i.status === 'confirmed').length,
      unreviewedReports: data.reports.filter((r) => r.status === 'unreviewed').length,
    },
    pendingOffline: {
      pending: data.syncQueue.filter((q) => q.status === 'pending').length,
      failed: data.syncQueue.filter((q) => q.status === 'failed' && !q.hasConflict).length,
      conflicts: data.syncQueue.filter((q) => q.hasConflict).length,
    },
    plan: {
      name: activePlan.name,
      completenessPercent: completeness.percent,
      missing: completeness.checks.filter((c) => !c.ok).map((c) => c.label),
      revisions: data.planRevisions.filter((r) => r.planId === activePlan.id).length,
      checklistDone: activePlan.checklist.filter((c) => c.checked).length,
      checklistTotal: activePlan.checklist.length,
    },
    tasks: {
      open: data.recoveryTasks.filter((t) => t.status === 'open').length,
      inProgress: data.recoveryTasks.filter((t) => t.status === 'in_progress').length,
      highPriorityOpen: open.filter((t) => t.priority === 'high' || t.priority === 'critical').length,
    },
    playbooksInProgress: data.playbooks
      .map((p) => ({ id: p.id, title: p.title, percent: playbookProgress(p).percent, started: p.steps.some((s) => s.status !== 'not_started') }))
      .filter((p) => p.started && p.percent < 100)
      .map(({ id, title, percent }) => ({ id, title, percent })),
    activeDrills: data.drills.filter((d) => d.status === 'running' || d.status === 'paused').length,
    recentEvents: events,
  };
}
