import { makeId } from './ids';
import type { PlanRevision, PreparednessPlan } from '../types/domain';

export interface CompletenessCheck {
  id: string;
  label: string;
  ok: boolean;
}

/** Checks only fields that actually exist on the plan; does not judge real-world adequacy. */
export function assessPlanCompleteness(plan: PreparednessPlan): { percent: number; checks: CompletenessCheck[] } {
  const checks: CompletenessCheck[] = [
    { id: 'name', label: 'Plan name and locality label set', ok: !!plan.name.trim() && !!plan.localityLabel.trim() },
    { id: 'zones', label: 'At least one zone defined', ok: plan.zones.length > 0 },
    { id: 'zone-notes', label: 'Every zone has a risk note', ok: plan.zones.length > 0 && plan.zones.every((z) => z.riskNote.trim().length > 0) },
    { id: 'assembly', label: 'At least one assembly point or shelter slot', ok: plan.locations.some((l) => l.kind === 'assembly_point' || l.kind === 'shelter') },
    { id: 'routes', label: 'At least one route recorded', ok: plan.routes.length > 0 },
    { id: 'contacts', label: 'At least one contact role with a local label', ok: plan.contactRoles.some((c) => c.localLabel.trim().length > 0) },
    { id: 'access', label: 'Accessibility notes on assembly points', ok: plan.locations.filter((l) => l.kind === 'assembly_point' || l.kind === 'shelter').some((l) => l.accessibilityNote.trim().length > 0) },
    { id: 'checklist', label: 'Checklist has items', ok: plan.checklist.length > 0 },
  ];
  const ok = checks.filter((c) => c.ok).length;
  return { percent: Math.round((ok / checks.length) * 100), checks };
}

export function createRevision(plan: PreparednessPlan, existing: PlanRevision[], savedBy: string, now = new Date().toISOString()): PlanRevision {
  const version = existing.filter((r) => r.planId === plan.id).reduce((m, r) => Math.max(m, r.version), 0) + 1;
  return { id: makeId('rev'), planId: plan.id, version, savedAt: now, savedBy, snapshot: JSON.parse(JSON.stringify(plan)) };
}

export interface PlanDiffLine {
  section: string;
  change: 'added' | 'removed' | 'changed';
  label: string;
}

function diffList<T extends { id: string }>(section: string, a: T[], b: T[], name: (t: T) => string): PlanDiffLine[] {
  const out: PlanDiffLine[] = [];
  const aMap = new Map(a.map((x) => [x.id, x]));
  const bMap = new Map(b.map((x) => [x.id, x]));
  for (const [id, x] of bMap) {
    const prev = aMap.get(id);
    if (!prev) out.push({ section, change: 'added', label: name(x) });
    else if (JSON.stringify(prev) !== JSON.stringify(x)) out.push({ section, change: 'changed', label: name(x) });
  }
  for (const [id, x] of aMap) if (!bMap.has(id)) out.push({ section, change: 'removed', label: name(x) });
  return out;
}

export function diffPlans(older: PreparednessPlan, newer: PreparednessPlan): PlanDiffLine[] {
  const out: PlanDiffLine[] = [];
  for (const f of ['name', 'localityLabel', 'notes'] as const) {
    if (older[f] !== newer[f]) out.push({ section: 'Plan', change: 'changed', label: `${f}: "${older[f]}" → "${newer[f]}"` });
  }
  out.push(...diffList('Zones', older.zones, newer.zones, (z) => z.name));
  out.push(...diffList('Locations', older.locations, newer.locations, (l) => l.label));
  out.push(...diffList('Routes', older.routes, newer.routes, (r) => r.name));
  out.push(...diffList('Contact roles', older.contactRoles, newer.contactRoles, (c) => c.roleTitle));
  out.push(...diffList('Checklist', older.checklist, newer.checklist, (c) => `${c.checked ? '☑' : '☐'} ${c.text}`));
  return out;
}

export function planChecklistText(plan: PreparednessPlan): string {
  const lines = [
    `AapdaSetu preparedness checklist — ${plan.name} (${plan.localityLabel})`,
    'PROTOTYPE — schematic grid only, not a verified map. Review with local authorities.',
    '',
  ];
  const groups = new Map<string, typeof plan.checklist>();
  for (const c of plan.checklist) groups.set(c.category, [...(groups.get(c.category) ?? []), c]);
  for (const [cat, items] of groups) {
    lines.push(`## ${cat.replace(/_/g, ' ')}`);
    for (const i of items) lines.push(`[${i.checked ? 'x' : ' '}] ${i.text}`);
    lines.push('');
  }
  return lines.join('\n');
}
