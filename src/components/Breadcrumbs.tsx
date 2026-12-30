import React from 'react';
import { useApp } from '../state/AppContext';
import { navEntry } from '../core/navigation';

export const Breadcrumbs: React.FC = () => {
  const { activePage, routeItemId, setActivePage } = useApp();
  const entry = navEntry(activePage);
  return (
    <nav className="breadcrumbs no-print" aria-label="Breadcrumb">
      <button type="button" onClick={() => setActivePage('dashboard')}>AapdaSetu</button>
      <span aria-hidden="true">›</span>
      <span>{entry.group}</span>
      <span aria-hidden="true">›</span>
      {routeItemId ? (
        <>
          <button type="button" onClick={() => setActivePage(activePage)}>{entry.label}</button>
          <span aria-hidden="true">›</span>
          <span aria-current="page" className="mono">{routeItemId}</span>
        </>
      ) : (
        <span aria-current="page">{entry.label}</span>
      )}
    </nav>
  );
};

export const ProgressBar: React.FC<{ percent: number; label: string }> = ({ percent, label }) => (
  <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label}>
    <span style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
  </div>
);
