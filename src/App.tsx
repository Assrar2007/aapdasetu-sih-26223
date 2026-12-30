import React from 'react';
import { Layout } from './components/Layout';
import { useApp } from './state/AppContext';
import { DashboardPage } from './pages/DashboardPage';
import { PreparednessPage } from './pages/PreparednessPage';
import { IncidentConsolePage } from './pages/IncidentConsolePage';
import { ReportingPage } from './pages/ReportingPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { HardwareLabPage } from './pages/HardwareLabPage';
import { OfflineSyncPage } from './pages/OfflineSyncPage';
import { RecoveryPage } from './pages/RecoveryPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  const { activePage } = useApp();

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'preparedness':
        return <PreparednessPage />;
      case 'incidents':
        return <IncidentConsolePage />;
      case 'reporting':
        return <ReportingPage />;
      case 'simulator':
        return <SimulatorPage />;
      case 'hardware':
        return <HardwareLabPage />;
      case 'sync':
        return <OfflineSyncPage />;
      case 'recovery':
        return <RecoveryPage />;
      case 'history':
        return <HistoryPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return <Layout>{renderPage()}</Layout>;
};

export default App;
