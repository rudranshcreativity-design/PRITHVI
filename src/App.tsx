/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense } from 'react';
import { Bot, Loader2, X } from 'lucide-react';
import { PrithviProvider, usePrithvi } from './context/PrithviContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { LoginPage } from './components/auth/LoginPage';
import { FloatingSosWidget } from './components/emergency/FloatingSosWidget';
import { EmergencyCallOverlay } from './components/emergency/EmergencyCallOverlay';
import { IAmLostPanel } from './components/emergency/IAmLostPanel';

const AppShell = lazy(() =>
  import('./components/layout/AppShell').then((m) => ({ default: m.AppShell }))
);
const CitizenPortalView = lazy(() =>
  import('./components/views/CitizenPortalView').then((m) => ({ default: m.CitizenPortalView }))
);
const AiAssistantDrawer = lazy(() =>
  import('./components/assistant/AiAssistantDrawer').then((m) => ({ default: m.AiAssistantDrawer }))
);
const CommandCentreView = lazy(() =>
  import('./components/views/CommandCentreView').then((m) => ({ default: m.CommandCentreView }))
);
const HazardIntelligenceView = lazy(() =>
  import('./components/views/HazardIntelligenceView').then((m) => ({ default: m.HazardIntelligenceView }))
);
const CascadingHazardView = lazy(() =>
  import('./components/views/CascadingHazardView').then((m) => ({ default: m.CascadingHazardView }))
);
const GeospatialView = lazy(() =>
  import('./components/views/GeospatialView').then((m) => ({ default: m.GeospatialView }))
);
const PmieMathView = lazy(() =>
  import('./components/views/PmieMathView').then((m) => ({ default: m.PmieMathView }))
);
const OperationsView = lazy(() =>
  import('./components/views/OperationsView').then((m) => ({ default: m.OperationsView }))
);
const SelfHealingView = lazy(() =>
  import('./components/views/SelfHealingView').then((m) => ({ default: m.SelfHealingView }))
);
const CitizenIntelligenceView = lazy(() =>
  import('./components/views/CitizenIntelligenceView').then((m) => ({ default: m.CitizenIntelligenceView }))
);
const EnvironmentView = lazy(() =>
  import('./components/views/EnvironmentView').then((m) => ({ default: m.EnvironmentView }))
);
const AnalyticsView = lazy(() =>
  import('./components/views/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const AdminView = lazy(() =>
  import('./components/views/AdminView').then((m) => ({ default: m.AdminView }))
);

function RouteFallback() {
  return (
    <div className="min-h-[280px] flex items-center justify-center">
      <div className="inline-flex items-center gap-2.5 text-xs text-slate-300 prithvi-panel px-4 py-2.5 rounded-xl">
        <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
        Loading module…
      </div>
    </div>
  );
}

function FullScreenFallback() {
  return (
    <div className="min-h-screen bg-[#060A13] flex items-center justify-center">
      <div className="inline-flex items-center gap-2.5 text-xs text-slate-200 prithvi-panel px-5 py-3 rounded-xl">
        <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
        Opening PRITHVI…
      </div>
    </div>
  );
}

function PrithviRouter() {
  const { activeRoute } = usePrithvi();

  switch (activeRoute) {
    // A. Overview
    case 'command-centre':
    case 'global-overview':
    case 'situation-intel':
      return <CommandCentreView mode={activeRoute} />;

    // B. Hazard Intelligence
    case 'multi-hazard':
    case 'weather-climate':
    case 'flood-intel':
    case 'cyclone-intel':
    case 'earthquake-intel':
    case 'landslide-intel':
    case 'fire-heatwave':
    case 'pollution-intel':
      return <HazardIntelligenceView mode={activeRoute} />;
    case 'cascading-hazards':
      return <CascadingHazardView />;

    // C. Geospatial Intelligence
    case 'live-gis':
    case 'vulnerability-map':
    case 'critical-infra':
    case 'population-exposure':
    case 'risk-heatmaps':
    case 'digital-twin-4d':
      return <GeospatialView mode={activeRoute} />;

    // D. Mathematical Intelligence
    case 'pmie-dashboard':
    case 'bayesian-fusion':
    case 'kalman-filter':
    case 'physics-pde':
    case 'monte-carlo':
    case 'graph-analytics':
    case 'uncertainty-analysis':
      return <PmieMathView mode={activeRoute} />;

    // E. Resilience Operations
    case 'emergency-response':
    case 'ambulance-router':
    case 'evacuation-planner':
    case 'hospital-coord':
    case 'shelter-mgmt':
    case 'infra-monitoring':
      return <OperationsView mode={activeRoute} />;
    case 'self-healing':
      return <SelfHealingView />;

    // F. Citizen Intelligence
    case 'citizen-reports':
    case 'community-risk':
    case 'report-verification':
    case 'public-alerts':
      return <CitizenIntelligenceView mode={activeRoute} />;

    // G. Environment
    case 'air-quality':
    case 'water-quality':
    case 'biodiversity':
    case 'land-forest':
    case 'climate-risk':
    case 'waste-pollution':
      return <EnvironmentView mode={activeRoute} />;

    // H. Analytics
    case 'risk-forecasting':
    case 'resilience-index':
    case 'statistical-analysis':
    case 'simulation-lab':
    case 'research-reports':
      return <AnalyticsView mode={activeRoute} />;

    // I. Administration
    case 'user-management':
    case 'data-management':
    case 'sensor-management':
    case 'alert-config':
    case 'audit-logs':
    case 'system-health':
    case 'settings':
      return <AdminView mode={activeRoute} />;

    default:
      return <CommandCentreView mode="command-centre" />;
  }
}

function ToastHost() {
  const { toasts, dismissToast } = usePrithvi();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-36 md:bottom-20 right-5 z-[60] flex flex-col gap-2 max-w-sm no-print" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-xs shadow-xl ${
            t.tone === 'success'
              ? 'bg-[#0B1120]/95 border-emerald-500/45 text-emerald-200'
              : t.tone === 'warning'
                ? 'bg-[#0B1120]/95 border-amber-500/45 text-amber-200'
                : t.tone === 'error'
                  ? 'bg-[#0B1120]/95 border-rose-500/45 text-rose-200'
                  : 'bg-[#0B1120]/95 border-sky-500/45 text-slate-200'
          }`}
        >
          <span>{t.title}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-100 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

function PrithviRoot() {
  const { portalMode, activeRoute, aiAssistantOpen, setAiAssistantOpen, setActiveRoute } = usePrithvi();

  if (portalMode === 'login') {
    return (
      <ErrorBoundary fallbackTitle="Unable to load login screen">
        <LoginPage />
        <ErrorBoundary compact fallbackTitle="SOS widget error">
          <FloatingSosWidget />
        </ErrorBoundary>
        <ErrorBoundary compact fallbackTitle="Emergency alert error">
          <EmergencyCallOverlay />
        </ErrorBoundary>
        <ErrorBoundary compact fallbackTitle="I Am Lost error">
          <IAmLostPanel />
        </ErrorBoundary>
        <ToastHost />
      </ErrorBoundary>
    );
  }

  return (
    <>
      <Suspense fallback={<FullScreenFallback />}>
        {portalMode === 'citizen' ? (
          <ErrorBoundary fallbackTitle="Citizen Safety Portal encountered an error">
            <CitizenPortalView />
          </ErrorBoundary>
        ) : (
          <ErrorBoundary fallbackTitle="Command Centre encountered an error">
            <AppShell>
              <ErrorBoundary
                key={activeRoute}
                fallbackTitle="This dashboard module hit a display error"
                onReset={() => setActiveRoute('command-centre')}
              >
                <Suspense fallback={<RouteFallback />}>
                  <PrithviRouter />
                </Suspense>
              </ErrorBoundary>
            </AppShell>
          </ErrorBoundary>
        )}
      </Suspense>

      {aiAssistantOpen && (
        <ErrorBoundary compact fallbackTitle="AI Assistant temporarily unavailable" onReset={() => setAiAssistantOpen(false)}>
          <Suspense fallback={null}>
            <AiAssistantDrawer
              open={aiAssistantOpen}
              onClose={() => setAiAssistantOpen(false)}
              portalMode={portalMode}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {!aiAssistantOpen && (
        <button
          type="button"
          onClick={() => setAiAssistantOpen(true)}
          aria-label="Open PRITHVI AI Assistant"
          className={`fixed right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-[0_10px_28px_rgba(14,165,233,0.4)] border border-sky-400/50 transition-transform hover:scale-[1.03] active:scale-[0.98] no-print ${
            portalMode === 'citizen' ? 'bottom-20 md:bottom-5' : 'bottom-5'
          }`}
        >
          <Bot className="w-4 h-4" />
          <span>Ask PRITHVI AI</span>
        </button>
      )}
      <ErrorBoundary compact fallbackTitle="SOS widget error">
        <FloatingSosWidget />
      </ErrorBoundary>
      <ErrorBoundary compact fallbackTitle="Emergency alert error">
        <EmergencyCallOverlay />
      </ErrorBoundary>
      <ErrorBoundary compact fallbackTitle="I Am Lost error">
        <IAmLostPanel />
      </ErrorBoundary>
      <ToastHost />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary fallbackTitle="PRITHVI encountered an unexpected error">
      <PrithviProvider>
        <PrithviRoot />
      </PrithviProvider>
    </ErrorBoundary>
  );
}
