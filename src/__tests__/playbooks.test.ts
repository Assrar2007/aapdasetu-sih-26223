import { describe, expect, it } from 'vitest';
import { addPlaybookStep, createDefaultPlaybooks, moveStep, playbookProgress, resetPlaybook, updatePlaybookStep } from '../core/playbooks';
import { migrateAppState } from '../core/migration';
import { createInitialAppState } from '../core/constants';

describe('response playbooks', () => {
  it('ships the five prototype scenarios with role-labelled ordered steps', () => {
    const pbs = createDefaultPlaybooks();
    expect(pbs.map((p) => p.scenario)).toEqual(['rising_water', 'heavy_rainfall', 'sensor_failure', 'comm_loss', 'recovery']);
    for (const pb of pbs) {
      expect(pb.steps.every((s, i) => s.order === i + 1 && s.roleLabel.length > 0 && s.status === 'not_started')).toBe(true);
    }
  });

  it('computes progress excluding skipped steps', () => {
    let pb = createDefaultPlaybooks()[0];
    expect(playbookProgress(pb).percent).toBe(0);
    pb = updatePlaybookStep(pb, pb.steps[0].id, { status: 'done' });
    pb = updatePlaybookStep(pb, pb.steps[1].id, { status: 'skipped' });
    const p = playbookProgress(pb);
    expect(p.done).toBe(1);
    expect(p.skipped).toBe(1);
    expect(p.percent).toBe(Math.round((1 / (pb.steps.length - 1)) * 100));
  });

  it('adds, reorders, notes, and resets steps', () => {
    let pb = createDefaultPlaybooks()[2];
    const n = pb.steps.length;
    pb = addPlaybookStep(pb, 'Check cable', 'Technical Volunteer');
    expect(pb.steps).toHaveLength(n + 1);
    const last = pb.steps[n];
    pb = moveStep(pb, last.id, -1);
    expect(pb.steps[n - 1].id).toBe(last.id);
    expect(pb.steps[n - 1].order).toBe(n);
    pb = updatePlaybookStep(pb, last.id, { notes: 'loose connector', status: 'done' });
    pb = resetPlaybook(pb);
    expect(pb.steps.every((s) => s.status === 'not_started' && s.notes === '')).toBe(true);
  });

  it('persists playbook progress through a save/load round trip', () => {
    const state = createInitialAppState();
    state.playbooks[0] = updatePlaybookStep(state.playbooks[0], state.playbooks[0].steps[0].id, { status: 'done', notes: 'ok' });
    const res = migrateAppState(JSON.parse(JSON.stringify(state)));
    expect(res.ok).toBe(true);
    expect(res.state!.playbooks[0].steps[0].status).toBe('done');
    expect(res.state!.playbooks[0].steps[0].notes).toBe('ok');
  });
});
