import { Download, FileText, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildInvoicesCsv,
  computeDailyCashFlow,
  formatCurrency,
} from '../lib/martpulse';
import type {
  CashFlowPeriod,
  PaymentMethod,
  ReportsTab,
  SaleInvoice,
  StoreState,
} from '../types/store';

interface ReportsScreenProps {
  store: StoreState;
  activeTab: ReportsTab;
  onSelectTab: (tab: ReportsTab) => void;
  onUpdateOpeningFloat: (amount: number) => void;
  onInspectInvoice: (invoice: SaleInvoice) => void;
}

export function ReportsScreen({
  store,
  activeTab,
  onSelectTab,
  onUpdateOpeningFloat,
  onInspectInvoice,
}: ReportsScreenProps) {
  const [period, setPeriod] = useState<CashFlowPeriod>('today');
  const [floatInput, setFloatInput] = useState(String(store.openingFloat));
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');

  const statement = useMemo(
    () => computeDailyCashFlow(store, period),
    [period, store]
  );

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return store.invoices.filter((inv) => {
      if (methodFilter !== 'all' && inv.paymentMethod !== methodFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q)
      );
    });
  }, [invoiceSearch, methodFilter, store.invoices]);

  const handleExportCsv = () => {
    const csv = buildInvoicesCsv(filteredInvoices);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `martpulse-invoices-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFloatBlur = () => {
    const parsed = Number(floatInput);
    if (Number.isFinite(parsed) && parsed >= 0) {
      onUpdateOpeningFloat(parsed);
    } else {
      setFloatInput(String(store.openingFloat));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Report views"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cash_flow'}
            onClick={() => onSelectTab('cash_flow')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'cash_flow'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cash Flow Statement
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'invoices'}
            onClick={() => onSelectTab('invoices')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'invoices'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Invoices ({store.invoices.length})
          </button>
        </div>

        {activeTab === 'cash_flow' ? (
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg self-start">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: '7d', label: 'Last 7 Days' },
                { id: 'all', label: 'All Time' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  period === opt.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap self-start"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        )}
      </div>

      {activeTab === 'cash_flow' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Daily Cash Flow Statement
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {statement.invoiceCount} sales invoices in selected window
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="opening-float-input" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                  Opening Float ($)
                </label>
                <input
                  id="opening-float-input"
                  type="number"
                  step="0.01"
                  value={floatInput}
                  onChange={(e) => setFloatInput(e.target.value)}
                  onBlur={handleFloatBlur}
                  className="w-24 px-2.5 py-1.5 text-right font-mono text-xs border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-100 text-sm">
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Opening Register Float</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatCurrency(statement.openingFloat)}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Cash Sales Collected</span>
                <span className="font-mono font-medium text-emerald-700 tabular-nums">
                  +{formatCurrency(statement.cashSales)}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Card Terminal Sales</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatCurrency(statement.cardSales)}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Store Credit Issued</span>
                <span className="font-mono font-medium text-amber-700 tabular-nums">
                  {formatCurrency(statement.creditSales)}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Customer Credit Payments Received</span>
                <span className="font-mono font-medium text-emerald-700 tabular-nums">
                  +{formatCurrency(statement.creditCollections)}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Operating Expenses Paid</span>
                <span className="font-mono font-medium text-red-700 tabular-nums">
                  -{formatCurrency(statement.operatingExpenses)}
                </span>
              </div>
              <div className="px-5 py-4 bg-slate-50 flex items-center justify-between">
                <span className="font-semibold text-slate-900">Net Expected Cash in Drawer</span>
                <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {formatCurrency(statement.netDrawerCash)}
                </span>
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Margin Summary
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Total Gross Sales</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(statement.totalGrossSales)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Cost of Goods Sold</span>
                <span className="font-mono text-slate-700 tabular-nums">
                  {formatCurrency(statement.cogs)}
                </span>
              </div>
              <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
                <span className="font-medium text-slate-900">Gross Profit</span>
                <span className="font-mono font-semibold text-teal-800 tabular-nums">
                  {formatCurrency(statement.grossProfit)}
                </span>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-md">
              <label htmlFor="invoice-search" className="sr-only">
                Search invoices
              </label>
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="invoice-search"
                type="search"
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
                placeholder="Search invoice # or customer..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg self-start">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'cash', label: 'Cash' },
                  { id: 'card', label: 'Card' },
                  { id: 'credit', label: 'Store Credit' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethodFilter(m.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                    methodFilter === m.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredInvoices.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-700">No invoices found</p>
                <p className="text-xs text-slate-500 mt-1">
                  Try another search or payment method filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-3 px-5">Invoice Number</th>
                      <th className="py-3 px-4">Date &amp; Time</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Method</th>
                      <th className="py-3 px-4 text-right">Items</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-5 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {new Date(inv.createdAt).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-slate-700">{inv.customerName}</td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-600 capitalize whitespace-nowrap">
                          {inv.paymentMethod === 'credit' ? 'Store Credit' : inv.paymentMethod}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {inv.itemCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(inv.subtotal)}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => onInspectInvoice(inv)}
                            aria-label={`View receipt ${inv.invoiceNumber}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Receipt</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
