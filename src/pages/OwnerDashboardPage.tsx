import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Store,
  Flame,
  ClipboardList,
  UtensilsCrossed,
  FolderKanban,
  Layers,
  Sparkles,
  CalendarClock,
  Users,
  MessageSquareQuote,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Menu as MenuIcon,
  X,
  ExternalLink,
  Home,
  Lock,
  LogOut,
  ChefHat,
  ArrowRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMenuPulse } from '../store/MenuPulseContext';
import { LivePulseBadge, PulseLogo } from '../components/shared/PulseLogo';
import {
  DEMO_OWNER_EMAIL,
  DEMO_OWNER_PASSCODE,
  DEMO_STAFF_ACCOUNTS,
  ownerAuth,
} from '../services/ownerAuth';
import { StaffRole, StaffUser } from '../types/menuPulse';
import {
  DashboardOverview,
  OrdersManagerPanel,
} from '../components/dashboard/DashboardOverview';
import { PosTerminalPanel } from '../components/dashboard/PosTerminalPanel';
import { KitchenDisplayPanel } from '../components/dashboard/KitchenDisplayPanel';
import {
  CategoriesManagerPanel,
  MenuManagerPanel,
} from '../components/dashboard/MenuAndCategoriesManager';
import {
  FoodCombinationsPanel,
  RecommendationsManagerPanel,
} from '../components/dashboard/CombinationsAndRecsManager';
import { AnalyticsPanel } from '../components/dashboard/AnalyticsPanel';
import {
  CustomersDirectoryPanel,
  ReservationsManagerPanel,
  ReviewsManagerPanel,
  SettingsAndQrPanel,
} from '../components/dashboard/OperationsPanels';

type DashboardSection =
  | 'overview'
  | 'pos'
  | 'kitchen'
  | 'orders'
  | 'menu'
  | 'categories'
  | 'combos'
  | 'recommendations'
  | 'reservations'
  | 'customers'
  | 'reviews'
  | 'analytics'
  | 'settings';

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: StaffRole[];
}> = [
  {
    id: 'overview',
    label: 'Revenue Overview',
    icon: LayoutDashboard,
    roles: ['owner'],
  },
  {
    id: 'pos',
    label: 'POS Terminal',
    icon: Store,
    roles: ['owner', 'manager', 'cashier'],
  },
  {
    id: 'kitchen',
    label: 'Kitchen Display',
    icon: Flame,
    roles: ['owner', 'manager', 'kitchen'],
  },
  {
    id: 'orders',
    label: 'All Orders',
    icon: ClipboardList,
    roles: ['owner', 'manager', 'cashier'],
  },
  {
    id: 'menu',
    label: 'Menu Management',
    icon: UtensilsCrossed,
    roles: ['owner', 'manager', 'kitchen'],
  },
  {
    id: 'categories',
    label: 'Categories',
    icon: FolderKanban,
    roles: ['owner', 'manager'],
  },
  {
    id: 'combos',
    label: 'Food Combinations',
    icon: Layers,
    roles: ['owner', 'manager'],
  },
  {
    id: 'recommendations',
    label: 'Recommendations',
    icon: Sparkles,
    roles: ['owner', 'manager'],
  },
  {
    id: 'reservations',
    label: 'Reservations',
    icon: CalendarClock,
    roles: ['owner', 'manager', 'cashier'],
  },
  {
    id: 'customers',
    label: 'Customers',
    icon: Users,
    roles: ['owner', 'manager'],
  },
  {
    id: 'reviews',
    label: 'Reviews',
    icon: MessageSquareQuote,
    roles: ['owner', 'manager'],
  },
  {
    id: 'analytics',
    label: 'Sales & Revenue',
    icon: BarChart3,
    roles: ['owner'],
  },
  {
    id: 'settings',
    label: 'Table QRs & Settings',
    icon: Settings,
    roles: ['owner'],
  },
];

function defaultSectionForRole(role: StaffRole): DashboardSection {
  if (role === 'kitchen') return 'kitchen';
  if (role === 'cashier' || role === 'manager') return 'pos';
  return 'overview';
}

export function OwnerDashboardPage() {
  const { state, refreshState } = useMenuPulse();
  const [authUser, setAuthUser] = useState<StaffUser | null>(() =>
    ownerAuth.isAuthenticated() ? ownerAuth.getUser() : null
  );
  const [loginEmail, setLoginEmail] = useState(DEMO_OWNER_EMAIL);
  const [loginPasscode, setLoginPasscode] = useState('');
  const [loginError, setLoginError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [activeSection, setActiveSection] = useState<DashboardSection>(() =>
    authUser ? defaultSectionForRole(authUser.role) : 'overview'
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    document.title = authUser
      ? `${state.restaurant.name} POS & Dashboard | MenuPulse`
      : `Staff Sign In — ${state.restaurant.name} | MenuPulse`;
  }, [authUser, state.restaurant.name]);

  const visibleNavItems = useMemo(() => {
    if (!authUser) return [];
    return NAV_ITEMS.filter((item) => item.roles.includes(authUser.role));
  }, [authUser]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    const res = await ownerAuth.login(loginEmail, loginPasscode);
    setSigningIn(false);
    if (!res.ok || !res.user) {
      setLoginError(res.error || 'Invalid credentials.');
      return;
    }
    setLoginError('');
    setAuthUser(res.user);
    setActiveSection(defaultSectionForRole(res.user.role));
    await refreshState();
  };

  const handleSignOut = () => {
    ownerAuth.logout();
    setAuthUser(null);
    setLoginPasscode('');
  };

  if (!authUser) {
    return (
      <div className="min-h-screen bg-[#F8F6F0] text-[#252824] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-[#FFFDF8] border border-[#203D32]/15 p-6 sm:p-8 shadow-xl">
          <div className="flex items-center justify-between">
            <PulseLogo />
            <span className="rounded-full bg-[#E5ECE0] text-[#203D32] px-3 py-1 text-[11px] font-semibold">
              Staff & Owner Portal
            </span>
          </div>

          <h1 className="font-editorial text-2xl font-semibold text-[#203D32] mt-6">
            Sign In to Restaurant POS
          </h1>
          <p className="text-sm text-[#5C635A] mt-1">
            Role-based access for Owners, Managers, Cashiers, and Kitchen Staff
            at {state.restaurant.name}.
          </p>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {DEMO_STAFF_ACCOUNTS.map((acc) => (
              <button
                key={acc.role}
                type="button"
                onClick={() => {
                  setLoginEmail(acc.email);
                  setLoginPasscode(acc.passcode);
                }}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  loginEmail === acc.email
                    ? 'bg-[#203D32] text-[#F2D98C]'
                    : 'bg-[#F8F6F0] text-[#5C635A] border border-[#203D32]/12'
                }`}
              >
                {acc.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSignIn} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                Staff Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                Passcode{' '}
                <span className="font-mono text-[#5C635A]">
                  (Demo: {DEMO_OWNER_PASSCODE})
                </span>
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={loginPasscode}
                  onChange={(e) => setLoginPasscode(e.target.value)}
                  placeholder="Enter passcode"
                  className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
                />
                <Lock className="h-4 w-4 text-[#5C635A] absolute right-3.5 top-3" />
              </div>
            </div>

            {loginError && (
              <p className="text-xs font-medium text-[#DC5D2B]">{loginError}</p>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#203D32] text-[#F8F6F0] py-3 text-sm font-semibold hover:bg-[#2D5244] transition-colors disabled:opacity-60"
            >
              <ChefHat className="h-4 w-4 text-[#F2D98C]" />
              {signingIn ? 'Verifying...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#203D32]/10 flex items-center justify-between text-xs text-[#5C635A]">
            <Link to="/" className="hover:text-[#203D32] font-medium">
              ← Back to MenuPulse
            </Link>
            <button
              type="button"
              onClick={() => setLoginPasscode(DEMO_OWNER_PASSCODE)}
              className="font-semibold text-[#F47745] hover:underline"
            >
              Fill Demo Passcode
            </button>
          </div>
        </div>
      </div>
    );
  }

  const newOrdersCount = state.orders.filter((o) => o.status === 'new').length;
  const activeKotCount = state.kitchenTickets.filter(
    (kt) => kt.status !== 'served'
  ).length;

  const renderContent = () => {
    switch (activeSection) {
      case 'overview':
        return authUser.role === 'owner' ? (
          <DashboardOverview
            onNavigateTab={(tab) => setActiveSection(tab as DashboardSection)}
          />
        ) : (
          <PosTerminalPanel />
        );
      case 'pos':
        return <PosTerminalPanel />;
      case 'kitchen':
        return <KitchenDisplayPanel />;
      case 'orders':
        return <OrdersManagerPanel />;
      case 'menu':
        return <MenuManagerPanel />;
      case 'categories':
        return <CategoriesManagerPanel />;
      case 'combos':
        return <FoodCombinationsPanel />;
      case 'recommendations':
        return <RecommendationsManagerPanel />;
      case 'reservations':
        return <ReservationsManagerPanel />;
      case 'customers':
        return <CustomersDirectoryPanel />;
      case 'reviews':
        return <ReviewsManagerPanel />;
      case 'analytics':
        return authUser.role === 'owner' ? (
          <AnalyticsPanel />
        ) : (
          <PosTerminalPanel />
        );
      case 'settings':
        return <SettingsAndQrPanel />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#252824] flex overflow-x-hidden">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#203D32] text-[#F8F6F0] border-r border-[#203D32] transition-all duration-200 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#F8F6F0]/10">
          <Link to="/" className="overflow-hidden">
            <PulseLogo dark compact={sidebarCollapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="h-8 w-8 rounded-lg hover:bg-[#F8F6F0]/10 flex items-center justify-center text-[#B8C6A4]"
            aria-label={
              sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
            }
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const badgeCount =
              item.id === 'pos'
                ? newOrdersCount
                : item.id === 'kitchen'
                ? activeKotCount
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#F47745] text-[#FFFDF8]'
                    : 'text-[#D4DFC7] hover:bg-[#F8F6F0]/10 hover:text-[#F8F6F0]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && (
                    <span className="truncate">{item.label}</span>
                  )}
                </span>
                {!sidebarCollapsed && badgeCount > 0 && (
                  <span className="rounded-full bg-[#F2D98C] text-[#203D32] font-mono text-[10px] font-bold px-2 py-0.5">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-[#F8F6F0]/10 space-y-1">
          {!sidebarCollapsed && (
            <div className="px-3 py-1.5 rounded-xl bg-[#F8F6F0]/10 text-xs flex items-center justify-between gap-2">
              <span className="font-semibold text-[#FFFDF8] truncate">
                {authUser.name}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-[#F2D98C] shrink-0">
                {authUser.role}
              </span>
            </div>
          )}
          <Link
            to="/menu"
            className="w-full flex items-center gap-2.5 rounded-xl bg-[#F8F6F0]/10 px-3 py-2 text-xs font-semibold text-[#F2D98C] hover:bg-[#F8F6F0]/15"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Preview Digital Menu</span>}
          </Link>
          <div className="flex items-center gap-1">
            <Link
              to="/"
              className="flex-1 flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs text-[#D4DFC7] hover:bg-[#F8F6F0]/10 hover:text-[#F8F6F0]"
            >
              <Home className="h-3.5 w-3.5 shrink-0" />
              {!sidebarCollapsed && <span>Home</span>}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex-1 flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs text-[#F2D98C] hover:bg-[#F8F6F0]/10"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              {!sidebarCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-[90] flex">
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-[#252824]/45"
          />
          <aside className="relative z-10 w-68 bg-[#203D32] text-[#F8F6F0] h-full flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#F8F6F0]/10">
              <PulseLogo dark />
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="h-8 w-8 rounded-lg text-[#B8C6A4] flex items-center justify-center"
                aria-label="Close sidebar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-[#F47745] text-[#FFFDF8]'
                        : 'text-[#B8C6A4] hover:bg-[#F8F6F0]/10'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-[#FFFDF8]/90 backdrop-blur-md border-b border-[#203D32]/10 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden h-9 w-9 rounded-xl border border-[#203D32]/15 flex items-center justify-center text-[#203D32]"
              aria-label="Open menu"
            >
              <MenuIcon className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2.5">
              <span className="font-editorial text-base sm:text-lg font-semibold text-[#203D32] truncate">
                {state.restaurant.name}
              </span>
              <span className="hidden sm:inline-flex">
                <LivePulseBadge label={`Live POS · ${authUser.role}`} />
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-flex items-center rounded-full bg-[#F8F6F0] border border-[#203D32]/12 px-3 py-1 text-xs font-medium text-[#5C635A]">
              {authUser.name} · <span className="ml-1 uppercase text-[#203D32] font-semibold">{authUser.role}</span>
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="lg:hidden inline-flex items-center gap-1 rounded-full border border-[#203D32]/15 px-2.5 py-1.5 text-xs font-semibold text-[#203D32]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
