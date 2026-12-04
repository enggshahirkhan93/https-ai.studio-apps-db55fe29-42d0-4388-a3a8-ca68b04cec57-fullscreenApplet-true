import { Menu, Plus, ScanBarcode } from 'lucide-react';
import type { AppRoute } from '../types/store';

interface TopBarProps {
  route: AppRoute;
  onOpenMobileNav: () => void;
  onPrimaryAction: () => void;
}

const ROUTE_TITLES: Record<AppRoute, string> = {
  dashboard: 'Store Overview',
  pos: 'POS & Barcode Scanner',
  inventory: 'Inventory & Restock',
  ledger: 'Credit & Expense Ledger',
  reports: 'Cash Flow & Invoices',
};

export function TopBar({ route, onOpenMobileNav, onPrimaryAction }: TopBarProps) {
  const actionLabel = route === 'pos' ? 'Inventory' : 'New Sale';

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-8 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="font-display font-bold text-slate-900 whitespace-nowrap shrink-0">
            MartPulse
          </span>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <h1 className="font-medium text-slate-600 truncate">{ROUTE_TITLES[route]}</h1>
        </div>
      </div>

      <div className="shrink-0">
        <button
          type="button"
          onClick={onPrimaryAction}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          {route === 'pos' ? (
            <Plus className="h-4 w-4 shrink-0" />
          ) : (
            <ScanBarcode className="h-4 w-4 shrink-0" />
          )}
          <span>{actionLabel}</span>
        </button>
      </div>
    </header>
  );
}
