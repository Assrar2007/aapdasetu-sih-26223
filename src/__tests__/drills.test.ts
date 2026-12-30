import { describe, expect, it } from 'vitest';
import { addFollowUp, createDrill, recordOperatorAction, releaseInject, toggleFollowUp, transitionDrill, validateDrillInput } from '../core/drills';
import { computeInsights } from '../core/insights';
import { computeDashboard } from '../core/dashboard';
import { createInitialAppState } from '../core/constants';

const input = {
  title: 'Tabletop 1',
  scenarioId: 'rising_water' as const,
  zoneLabel: 'Demo Zone A',
  participantRoles: ['Duty Operator', ''],
  objectives: ['Practice review'],
  injects: ['Sensor watch level', 'Fictional report'],
};

describe('drill planner', () => {
  it('validates required fields', () => {
    expect(validateDrillInput({ ...input, title: '', participantRoles: [] })).toHaveLength(2);
    expect(validateDrillInput(input)).toEqual([]);
  });

  it('follows draft → running → paused → running → completed and rejects invalid moves', () => {
    let d = createDrill(input);
    expect(d.isExercise).toBe(true);
    expect(d.participantRoles).toEqual(['Duty Operator']);
    expect(transitionDrill(d, 'paused').ok).toBe(false);
    expect(transitionDrill(d, 'completed').ok).toBe(false);
    d = transitionDrill(d, 'running').drill;
    expect(d.startedAt).not.toBeNull();
    d = transitionDrill(d, 'paused').drill;
    // actions and injects are only recorded while running
    expect(recordOperatorAction(d, 'ignored')).toBe(d);
    expect(releaseInject(d, d.injects[0].id)).toBe(d);
    d = transitionDrill(d, 'running').drill;
    expect(d.log[d.log.length - 1].summary).toMatch(/resumed/);
    d = releaseInject(d, d.injects[0].id);
    d = recordOperatorAction(d, 'Opened incident console');
    d = transitionDrill(d, 'completed').drill;
    expect(d.completedAt).not.toBeNull();
    expect(transitionDrill(d, 'running').ok).toBe(false);
    const kinds = d.log.map((l) => l.kind);
    expect(kinds).toContain('inject');
    expect(kinds).toContain('operator_action');
    // chronological
    const ts = d.log.map((l) => l.timestamp);
    expect([...ts].sort()).toEqual(ts);
  });

  it('records after-action follow-ups', () => {
    let d = addFollowUp(createDrill(input), 'Update contact roles');
    expect(d.review.followUps).toHaveLength(1);
    d = toggleFollowUp(d, d.review.followUps[0].id);
    expect(d.review.followUps[0].done).toBe(true);
  });

  it('keeps exercise data out of incidents, reports, and incident insights', () => {
    const state = createInitialAppState();
    let d = createDrill(input);
    d = transitionDrill(d, 'running').drill;
    state.drills = [d];
    expect(state.incidents).toHaveLength(0);
    expect(state.reports).toHaveLength(0);
    const ins = computeInsights(state);
    expect(ins.totals.incidents).toBe(0);
    expect(ins.totals.drills).toBe(1);
    const dash = computeDashboard(state, state.plans[0]);
    expect(dash.activeDrills).toBe(1);
    expect(dash.reviewQueue.unreviewedIncidents).toBe(0);
    expect(dash.recentEvents[0].label).toMatch(/^EXERCISE/);
  });
});
