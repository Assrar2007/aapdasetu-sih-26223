import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { taskCounts } from '../core/resources';
import { TaskBoard, TaskForm } from '../features/resources/TaskBoard';

export const RecoveryPage: React.FC = () => {
  const { data, setActivePage } = useApp();
  const recovery = data.recoveryTasks.filter((t) => t.taskType === 'recovery');
  const c = taskCounts(recovery);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Recovery</h1>
          <p className="page-subtitle">
            Infrastructure damage notes, assistance requests, and cleanup tasks. Counts are computed only from saved
            tasks. Recovery tasks share one store with Resource Coordination, so edits appear in both places.
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setActivePage('resources')}>
          Resource Coordination <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-4">
        <div className="card card-compact"><div className="metric-label">Saved recovery tasks</div><div className="metric-value">{c.total}</div></div>
        <div className="card card-compact"><div className="metric-label">Open</div><div className="metric-value">{c.open}</div></div>
        <div className="card card-compact"><div className="metric-label">In progress</div><div className="metric-value">{c.inProgress}</div></div>
        <div className="card card-compact"><div className="metric-label">Completed</div><div className="metric-value">{c.completed}</div></div>
      </div>

      <div className="grid grid-sidebar-split">
        <TaskBoard title="Recovery tasks" initialFilter={{ taskType: 'recovery' }} />
        <TaskForm defaultType="recovery" />
      </div>
    </div>
  );
};
