import React, { useState } from 'react';
import {
  Activity,
  Archive,
  ClipboardCheck,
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

interface NavItem {
  id: PageId;
  label: string;
  section: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', section: 'Core', icon: <LayoutDashboard size={17} aria-hidden="true" /> },
  { id: 'preparedness', label: 'Preparedness Plan', section: 'Before Event', icon: <Map size={17} aria-hidden="true" /> },
  { id: 'incidents', label: 'Incident Console', section: 'During Event', icon: <ShieldAlert size={17} aria-hidden="true" /> },
  { id: 'reporting', label: 'Community Reports', section: 'During Event', icon: <MessageSquarePlus size={17} aria-hidden="true" /> },
  { id: 'simulator', label: 'Sensor Simulator', section: 'Prototype Tools', icon: <FlaskConical size={17} aria-hidden="true" /> },
  { id: 'hardware', label: 'Hardware Lab', section: 'Prototype Tools', icon: <Cpu size={17} aria-hidden="true" /> },
  { id: 'sync', label: 'Offline & Sync', section: 'Prototype Tools', icon: <RefreshCw size={17} aria-hidden="true" /> },
  { id: 'recovery', label: 'Recovery & Tasks', section: 'After Event', icon: <ClipboardCheck size={17} aria-hidden="true" /> },
  { id: 'history', label: 'History & Exports', section: 'Records', icon: <Archive size={17} aria-hidden="true" /> },
  { id: 'settings', label: 'Settings & Data', section: 'Records', icon: <Settings size={17} aria-hidden="true" /> },
];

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

  const sections = Array.from(new Set(NAV_ITEMS.map((n) => n.section)));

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
          {sections.map((section) => (
            <div key={section}>
              <div className="nav-section-label">{section}</div>
              {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                let badge: React.ReactNode = null;
                if (item.id === 'incidents' && openIncidents > 0) {
                  badge = <span className="nav-badge danger">{openIncidents}</span>;
                } else if (item.id === 'reporting' && unreviewedReports > 0) {
                  badge = <span className="nav-badge warn">{unreviewedReports}</span>;
                } else if (item.id === 'sync' && pendingQueue > 0) {
                  badge = <span className="nav-badge">{pendingQueue}</span>;
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="nav-button"
                    aria-current={activePage === item.id ? 'page' : undefined}
                    onClick={() => handleNav(item.id)}
                  >
                    {item.icon}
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
