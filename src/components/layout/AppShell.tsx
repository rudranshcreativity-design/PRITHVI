import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { SECTION_THEMES } from '../../lib/data/sectionThemes';

import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  ChevronDown,
  ChevronRight,
  Cpu,
  Globe2,
  Leaf,
  LogOut,
  Map as MapIcon,
  Menu,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import { findNavSection, NAV_SECTIONS } from '../../lib/data/navigation';
import { type NavSectionId, type UserRole } from '../../types/prithvi';

const SHORT_ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  disaster_authority: 'Authority',
  district_admin: 'District',
  emergency_response: 'Response',
  hospital_admin: 'Hospital',
  env_researcher: 'Researcher',
  citizen: 'Citizen',
  research_viewer: 'Viewer',
};
import { AuthModal } from '../auth/AuthModal';
import { SeverityText } from './DataBadge';

const SECTION_ICONS: Record<NavSectionId, React.ReactNode> = {
  overview: <Activity className="w-4 h-4 shrink-0" />,
  hazards: <ShieldAlert className="w-4 h-4 shrink-0" />,
  geospatial: <MapIcon className="w-4 h-4 shrink-0" />,
  math: <Cpu className="w-4 h-4 shrink-0" />,
  operations: <ShieldCheck className="w-4 h-4 shrink-0" />,
  citizen: <Users className="w-4 h-4 shrink-0" />,
  environment: <Leaf className="w-4 h-4 shrink-0" />,
  analytics: <BarChart3 className="w-4 h-4 shrink-0" />,
  admin: <Settings className="w-4 h-4 shrink-0" />,
};

class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-[#0B1120] border border-rose-500/40 rounded-lg m-6 text-slate-200">
          <h2 className="text-lg font-semibold text-rose-400">Module error intercepted</h2>
          <p className="text-sm text-slate-400 mt-1">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-4 px-4 py-2 text-xs font-medium rounded-md bg-sky-600 text-white hover:bg-sky-500"
          >
            Recover Module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeRoute,
    setActiveRoute,
    alerts,
    approveOrAckAlert,
    globalSearch,
    setGlobalSearch,
    user,
    accountProfile,
    userRole,
    dbStatus,
    setAuthModalOpen,
    setAiAssistantOpen,
    enterPortal,
    signOutAccount,
  } = usePrithvi();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<NavSectionId, boolean>>({
    overview: false,
    hazards: false,
    geospatial: false,
    math: false,
    operations: false,
    citizen: false,
    environment: false,
    analytics: false,
    admin: false,
  });
  const [clock, setClock] = useState('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setClock(
        now.toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      );
    };
    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, []);

  const currentNav = useMemo(() => findNavSection(activeRoute), [activeRoute]);
  const activeTheme = SECTION_THEMES[currentNav.section.id];
  const [prevThemeId, setPrevThemeId] = useState<NavSectionId | null>(null);
  const lastThemeIdRef = useRef<NavSectionId>(activeTheme.id);

  useEffect(() => {
    if (lastThemeIdRef.current !== activeTheme.id) {
      setPrevThemeId(lastThemeIdRef.current);
      lastThemeIdRef.current = activeTheme.id;
      const timer = setTimeout(() => setPrevThemeId(null), 700);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [activeTheme.id]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [activeRoute]);

  const unackCount = alerts.filter((a) => a.status === 'Active' || a.status === 'Awaiting Approval').length;

  const toggleSection = (id: NavSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleNavClick = (routeId: typeof activeRoute) => {
    setActiveRoute(routeId);
    setMobileMenuOpen(false);
  };

  const filteredSearchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const results: { sectionTitle: string; label: string; id: typeof activeRoute }[] = [];
    for (const sec of NAV_SECTIONS) {
      for (const item of sec.items) {
        if (item.label.toLowerCase().includes(q) || sec.title.toLowerCase().includes(q)) {
          results.push({ sectionTitle: sec.title, label: item.label, id: item.id });
        }
      }
    }
    return results.slice(0, 8);
  }, [globalSearch]);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#060B16]/88 backdrop-blur-md border-r border-white/10">
      {/* Brand mark */}
      <div className="px-4 py-4 border-b border-[#1E2B44] flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('command-centre')}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/35 flex items-center justify-center text-sky-400 shrink-0">
            <Globe2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-wide text-slate-50 leading-none">
              PRITHVI
            </div>
            <div className="text-[11px] text-slate-400 truncate mt-1">
              Resilience Intelligence
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav sections */}
      <nav aria-label="Primary modules" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
        {NAV_SECTIONS.map((sec) => {
          const isOpen = openSections[sec.id];
          const containsActive = currentNav.section.id === sec.id;
          return (
            <div key={sec.id} className="mb-1">
              <button
                type="button"
                onClick={() => toggleSection(sec.id)}
                aria-expanded={isOpen}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors border ${
                  containsActive
                    ? 'bg-sky-500/12 border-sky-400/30 text-sky-100'
                    : 'border-transparent text-slate-300 hover:text-slate-50 hover:bg-[#111A2E]/80'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={containsActive ? 'text-sky-400' : 'text-slate-400'}>{SECTION_ICONS[sec.id]}</span>
                  <span className="truncate">{sec.title}</span>
                  {containsActive && !isOpen && (
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" aria-hidden="true" />
                  )}
                </span>
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
              </button>
              {isOpen && (
                <div className="mt-0.5 ml-3 pl-2.5 border-l border-[#1E2B44] space-y-0.5">
                  {sec.items.map((item) => {
                    const active = activeRoute === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors truncate ${
                          active
                            ? `${activeTheme.accentBg} ${activeTheme.accentText} font-semibold border ${activeTheme.accentBorder}`
                            : 'text-slate-300/80 hover:text-white hover:bg-white/6 border border-transparent'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Portal switch & safety disclaimer */}
      <div className="p-3 border-t border-[#1E2B44] text-[11px] text-slate-400 leading-snug shrink-0 space-y-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => enterPortal('citizen')}
            className="flex-1 py-1.5 px-2 rounded-md border border-[#1E2B44] bg-[#0B1120] hover:border-amber-400/50 text-[11px] text-amber-200 font-medium transition-colors truncate"
          >
            Citizen View
          </button>
          <button
            type="button"
            onClick={signOutAccount}
            aria-label="Sign out"
            className="inline-flex items-center gap-1 py-1.5 px-2.5 rounded-md border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-[11px] text-rose-200 font-medium transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
        <div>
          <div className="text-slate-300 font-medium">Demo Prototype · Cuttack</div>
          <div className="mt-0.5 text-[10px]">
            Follow official disaster alerts first (112 / 108).
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen flex bg-[#050912] text-slate-100">
      {/* Active + outgoing Odisha backdrop only (max 2 GPU layers instead of 9) */}
      <div
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden no-print"
        style={{ contain: 'strict' }}
        aria-hidden="true"
      >
        {prevThemeId && prevThemeId !== activeTheme.id && (
          <div className="absolute inset-0 opacity-0 transition-opacity duration-700 ease-out">
            <img
              src={SECTION_THEMES[prevThemeId].backdrop}
              alt=""
              decoding="async"
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover object-center ${SECTION_THEMES[prevThemeId].opacityClass}`}
            />
            <div className="absolute inset-0" style={{ background: SECTION_THEMES[prevThemeId].scrim }} />
          </div>
        )}
        <div className="absolute inset-0 opacity-100 transition-opacity duration-700 ease-out">
          <img
            src={activeTheme.backdrop}
            alt=""
            decoding="async"
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover object-center ${activeTheme.opacityClass}`}
          />
          <div className="absolute inset-0" style={{ background: activeTheme.scrim }} />
        </div>
      </div>

      {/* Desktop persistent sidebar */}
      <aside className="relative z-20 hidden lg:block w-[256px] shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[272px] max-w-[85vw] h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main area */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        {/* Top operational bar */}
        <header className="sticky top-0 z-30 h-14 bg-[#060B16]/85 backdrop-blur-md border-b border-white/10 px-3 sm:px-5 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-md border border-[#1E2B44] text-slate-300 hover:bg-[#111A2E]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="truncate">{currentNav.section.title}</span>
              <span aria-hidden="true">/</span>
              <span className="text-slate-100 font-medium truncate">{currentNav.item.label}</span>
            </div>
            <span className="sm:hidden text-sm font-semibold text-slate-50 truncate">
              {currentNav.item.label}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Global module search */}
            <div className="relative hidden md:block">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Jump to module..."
                aria-label="Search modules"
                className="w-44 xl:w-56 bg-[#060A13] border border-[#1E2B44] rounded-md pl-8 pr-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
              {filteredSearchMatches.length > 0 && (
                <div className="absolute right-0 mt-1.5 w-64 bg-[#0B1120] border border-[#1E2B44] rounded-lg shadow-xl overflow-hidden z-40">
                  {filteredSearchMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setActiveRoute(m.id);
                        setGlobalSearch('');
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-[#111A2E] border-b last:border-b-0 border-[#1E2B44]"
                    >
                      <div className="text-slate-100 font-medium">{m.label}</div>
                      <div className="text-[11px] text-slate-400">{m.sectionTitle}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>



            {/* AI Assistant trigger */}
            <button
              type="button"
              onClick={() => setAiAssistantOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-sky-500/15 border border-sky-500/40 hover:bg-sky-500/25 text-xs font-medium text-sky-200 whitespace-nowrap shrink-0 transition-colors"
            >
              <Bot className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">AI Assistant</span>
            </button>

            {/* Clock & sync state */}
            <div className="hidden xl:flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
              <span>{clock}</span>
              <span aria-hidden="true">·</span>
              <span className={dbStatus === 'connected' ? 'text-emerald-400' : 'text-amber-300'}>
                {dbStatus === 'connected' ? 'Cloud Sync' : 'Demo Mode'}
              </span>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={`Open alerts (${unackCount} active)`}
                className="relative p-1.5 rounded-md border border-[#1E2B44] text-slate-300 hover:bg-[#111A2E] hover:text-slate-100"
              >
                <Bell className="w-4 h-4" />
                {unackCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-[10px] font-mono font-semibold text-white flex items-center justify-center">
                    {unackCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-[#0B1120] border border-[#1E2B44] rounded-lg shadow-2xl z-50">
                  <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#1E2B44]">
                    <span className="text-xs font-semibold text-slate-100">Active Alerts</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        setActiveRoute('public-alerts');
                      }}
                      className="text-[11px] text-sky-400 hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#1E2B44]">
                    {alerts.slice(0, 5).map((al) => (
                      <div key={al.id} className="p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <SeverityText severity={al.severity} />
                          <span className="text-[10px] font-mono text-slate-500">{al.status}</span>
                        </div>
                        <div className="font-medium text-slate-100">{al.title}</div>
                        <div className="text-[11px] text-slate-400">{al.regionName}</div>
                        {al.status === 'Active' && (
                          <button
                            type="button"
                            onClick={() => approveOrAckAlert(al.id, 'Acknowledged')}
                            className="mt-1 text-[11px] text-sky-400 hover:text-sky-300 font-medium"
                          >
                            Acknowledge
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Auth / Role button */}
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#1E2B44] bg-[#0B1120] hover:bg-[#111A2E] text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline max-w-[130px] truncate">
                {accountProfile?.fullName || user?.displayName || SHORT_ROLE_LABELS[userRole]}
              </span>
            </button>

            {/* Sign Out button */}
            <button
              type="button"
              onClick={signOutAccount}
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 whitespace-nowrap shrink-0 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sign Out</span>
            </button>
          </div>
        </header>

        {/* Page viewport */}
        <main className="flex-1 p-4 sm:p-6 pb-20 max-w-[1600px] w-full mx-auto">
          <div key={activeRoute} className="animate-fade-up">
            <ErrorBoundary>{children}</ErrorBoundary>
          </div>
        </main>
      </div>

      <AuthModal />
    </div>
  );
}
