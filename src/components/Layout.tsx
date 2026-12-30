import React, { useState } from 'react';
import {
  Activity,
  Archive,
  Boxes,
  ClipboardCheck,
  HeartPulse,
  ListChecks,
  Timer,
  Cpu,
  FlaskConical,
  LayoutDashboard,
  Map,
  Menu,
  MessageSquarePlus,
  RefreshCw,
  Settings,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { SensorHealthBadge, SystemModeBadge } from './StatusBadge';
import type { PageId } from '../types/domain';
import { NAV_ENTRIES, NAV_GROUPS } from '../core/navigation';
import { Breadcrumbs } from './Breadcrumbs';

const NAV_ICONS: Record<PageId, React.ReactNode> = {
  dashboard: <LayoutDashboard size={17} aria-hidden="true" />,
  incidents: <ShieldAlert size={17} aria-hidden="true" />,
  reporting: <MessageSquarePlus size={17} aria-hidden="true" />,
  preparedness: <Map size={17} aria-hidden="true" />,
  drills: <Timer size={17} aria-hidden="true" />,
  playbooks: <ListChecks size={17} aria-hidden="true" />,
  simulator: <FlaskConical size={17} aria-hidden="true" />,
  sensor_health: <HeartPulse size={17} aria-hidden="true" />,
  resources: <Boxes size={17} aria-hidden="true" />,
  recovery: <ClipboardCheck size={17} aria-hidden="true" />,
  history: <Archive size={17} aria-hidden="true" />,
  hardware: <Cpu size={17} aria-hidden="true" />,
  sync: <RefreshCw size={17} aria-hidden="true" />,
  settings: <Settings size={17} aria-hidden="true" />,
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activePage,
    setActivePage,
    systemMode,
    evaluatedTelemetry,
    data,
    toasts,
    dismissToast,
    storageWarning,
    dismissStorageWarning,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const openIncidents = data.incidents.filter(
    (i) => i.status === 'unreviewed' || i.status === 'under_review' || i.status === 'confirmed'
  ).length;
  const pendingQueue = data.syncQueue.filter((q) => q.status === 'pending' || q.status === 'failed').length;
  const unreviewedReports = data.reports.filter((r) => r.status === 'unreviewed').length;

  const activeDrills = data.drills.filter((d) => d.status === 'running' || d.status === 'paused').length;

  const handleNav = (id: PageId) => {
    setActivePage(id);
    setMobileOpen(false);
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div
        className={`sidebar-overlay ${mobileOpen ? 'open' : ''}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-brand">
          <div className="sidebar-brand-title">
            <Activity size={22} aria-hidden="true" />
            <span>AapdaSetu</span>
          </div>
          <div className="sidebar-brand-sub">SIH PS 26223 · Local Flood Prototype</div>
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map((section) => (
            <div key={section} role="group" aria-label={section}>
              <div className="nav-section-label">{section}</div>
              {NAV_ENTRIES.filter((item) => item.group === section).map((item) => {
                let badge: React.ReactNode = null;
                if (item.id === 'incidents' && openIncidents > 0) {
                  badge = <span className="nav-badge danger">{openIncidents}</span>;
                } else if (item.id === 'reporting' && unreviewedReports > 0) {
                  badge = <span className="nav-badge warn">{unreviewedReports}</span>;
                } else if (item.id === 'sync' && pendingQueue > 0) {
                  badge = <span className="nav-badge">{pendingQueue}</span>;
                } else if (item.id === 'drills' && activeDrills > 0) {
                  badge = <span className="nav-badge" title="Active EXERCISE">{activeDrills}</span>;
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="nav-button"
                    aria-current={activePage === item.id ? 'page' : undefined}
                    onClick={() => handleNav(item.id)}
                  >
                    {NAV_ICONS[item.id]}
                    <span>{item.label}</span>
                    {badge}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          Student prototype for preparedness &amp; review. Not an official forecasting or warning service.
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <SystemModeBadge mode={systemMode} />
            <SensorHealthBadge health={evaluatedTelemetry.health} />
          </div>
          <div className="topbar-right">
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
              Operator: <strong>{data.settings.operatorLabel}</strong>
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => handleNav('reporting')}
            >
              Report observation
            </button>
          </div>
        </header>

        {systemMode === 'simulator' && (
          <div className="sim-banner" role="status">
            <span>
              SIMULATED DATA ACTIVE — No physical sensor node is connected. Values and thresholds are illustrative only.
            </span>
            <button
              type="button"
              className="btn btn-sm no-print"
              onClick={() => handleNav('simulator')}
            >
              Open simulator
            </button>
          </div>
        )}

        {systemMode === 'offline' && (
          <div className="offline-banner" role="status">
            <WifiOff size={15} aria-hidden="true" />
            <span>
              Offline / Local-only mode active. Changes are saved in this browser and queued locally. No cloud delivery is claimed.
            </span>
          </div>
        )}

        <div className="disclaimer-banner">
          <span>
            Prototype notice: AapdaSetu is a student decision-support prototype — not an official emergency alert or flood forecast system. Operator confirmation is required before promoting any event.
          </span>
        </div>

        <main id="main-content" className="page-content">
          {storageWarning && (
            <div className="callout callout-warn" role="alert">
              <span style={{ flex: 1 }}>{storageWarning}</span>
              <button
                type="button"
                className="btn btn-sm"
                aria-label="Dismiss storage warning"
                onClick={dismissStorageWarning}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          )}
          <Breadcrumbs />
          {children}
        </main>
      </div>

      {toasts.length > 0 && (
        <div className="toast-container" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="toast">
              <span>{t.text}</span>
              <button
                type="button"
                style={{
                  background: 'transparent',
                  border: 0,
                  color: '#ffffff',
                  cursor: 'pointer',
                  padding: 2,
                }}
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
