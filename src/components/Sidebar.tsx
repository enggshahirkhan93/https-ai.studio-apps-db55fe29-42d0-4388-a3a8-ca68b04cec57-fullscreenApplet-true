import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  Package,
  RotateCcw,
  ScanBarcode,
  X,
} from 'lucide-react';
import type { AppRoute } from '../types/store';

interface SidebarProps {
  activeRoute: AppRoute;
  lowStockCount: number;
  cartItemCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (route: AppRoute) => void;
  onResetDemo: () => void;
}

const NAV_ITEMS: Array<{
  route: AppRoute;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'pos', label: 'POS & Scanner', icon: ScanBarcode },
  { route: 'inventory', label: 'Inventory', icon: Package },
  { route: 'ledger', label: 'Ledger', icon: BookOpen },
  { route: 'reports', label: 'Reports', icon: BarChart3 },
];

export function Sidebar({
  activeRoute,
  lowStockCount,
  cartItemCount,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onResetDemo,
}: SidebarProps) {
  const handleSelect = (route: AppRoute) => {
    onNavigate(route);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200 px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 pb-6">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            MartPulse
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Main Navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeRoute === item.route;
            const countText =
              item.route === 'inventory' && lowStockCount > 0
                ? String(lowStockCount)
                : item.route === 'pos' && cartItemCount > 0
                ? String(cartItemCount)
                : null;

            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleSelect(item.route)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {countText !== null && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      item.route === 'inventory'
                        ? 'text-amber-700 font-semibold'
                        : 'text-teal-700 font-semibold'
                    }`}
                  >
                    {countText}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={onResetDemo}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>Reset Demo Data</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Dismiss navigation overlay"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/40"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
