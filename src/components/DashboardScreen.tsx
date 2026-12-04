import { ArrowRight, PackagePlus } from 'lucide-react';
import { computeDailyCashFlow, formatCurrency, isLowStock } from '../lib/martpulse';
import type {
  AppRoute,
  LedgerTab,
  Product,
  ReportsTab,
  SaleInvoice,
  StoreState,
} from '../types/store';

interface DashboardScreenProps {
  store: StoreState;
  onNavigate: (
    route: AppRoute,
    options?: { alertsOnly?: boolean; ledgerTab?: LedgerTab; reportsTab?: ReportsTab }
  ) => void;
  onQuickRestock: (product: Product) => void;
  onInspectInvoice: (invoice: SaleInvoice) => void;
}

export function DashboardScreen({
  store,
  onNavigate,
  onQuickRestock,
  onInspectInvoice,
}: DashboardScreenProps) {
  const cashFlow = computeDailyCashFlow(store, 'today');
  const lowStockProducts = store.products.filter((p) => isLowStock(p));
  const totalReceivables = store.customers.reduce((sum, c) => sum + c.creditBalance, 0);
  const recentInvoices = store.invoices.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {store.storeName}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Daily shift summary, checkout activity, and stock alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('reports', { reportsTab: 'cash_flow' })}
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Cash Flow Statement
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ledger', { ledgerTab: 'credit' })}
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Customer Credit
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ledger', { ledgerTab: 'expenses' })}
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Log Expense
          </button>
        </div>
      </div>

      {/* 4-column KPI strip */}
      <section
        aria-label="Key store metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Today&apos;s Gross Sales</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(cashFlow.totalGrossSales)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {cashFlow.invoiceCount} invoices · Profit {formatCurrency(cashFlow.grossProfit)}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Expected Cash in Drawer</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(cashFlow.netDrawerCash)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Cash sales {formatCurrency(cashFlow.cashSales)} · Float{' '}
            {formatCurrency(cashFlow.openingFloat)}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Open Customer Credit</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(totalReceivables)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {store.customers.filter((c) => c.creditBalance > 0).length} active accounts
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Low Stock Alerts</div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              lowStockProducts.length > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {lowStockProducts.length}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
            <span>{lowStockProducts.length > 0 ? 'Attention needed' : 'All stocked'}</span>
            <button
              type="button"
              onClick={() => onNavigate('inventory', { alertsOnly: true })}
              className="font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
            >
              Review stock
            </button>
          </div>
        </div>
      </section>

      {/* Two-column operational workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Recent Sales Invoices
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('reports', { reportsTab: 'invoices' })}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
            >
              <span>All invoices</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-500">No invoices recorded yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('pos')}
                className="mt-3 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800"
              >
                Ring Up First Sale
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">Invoice</th>
                    <th className="py-2.5 px-4">Customer</th>
                    <th className="py-2.5 px-4">Method</th>
                    <th className="py-2.5 px-4 text-right">Items</th>
                    <th className="py-2.5 px-5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-5 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onInspectInvoice(inv)}
                          className="text-teal-700 hover:underline"
                        >
                          {inv.invoiceNumber}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-slate-700 truncate max-w-[180px]">
                        {inv.customerName}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-600 capitalize whitespace-nowrap">
                        {inv.paymentMethod === 'credit' ? 'Store Credit' : inv.paymentMethod}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {inv.itemCount}
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-medium text-slate-900 tabular-nums">
                        {formatCurrency(inv.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Reorder Watchlist
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('inventory', { alertsOnly: true })}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
            >
              View alerts
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-emerald-700">Nominal stock levels</p>
              <p className="text-xs text-slate-500 mt-1">
                All catalog SKUs are above reorder thresholds.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lowStockProducts.slice(0, 6).map((product) => (
                <li
                  key={product.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {product.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      <span className="font-mono">{product.sku}</span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          product.stockQuantity === 0
                            ? 'text-red-700 font-medium'
                            : 'text-amber-700 font-medium'
                        }
                      >
                        {product.stockQuantity} {product.unit} left
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>Min {product.reorderThreshold}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickRestock(product)}
                    aria-label={`Restock ${product.name}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0 whitespace-nowrap"
                  >
                    <PackagePlus className="h-3.5 w-3.5" />
                    <span>Restock</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
