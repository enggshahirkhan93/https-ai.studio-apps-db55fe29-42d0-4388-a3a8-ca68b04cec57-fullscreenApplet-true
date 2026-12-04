import { X } from 'lucide-react';
import { formatCurrency } from '../lib/martpulse';
import type { SaleInvoice } from '../types/store';

interface InvoiceModalProps {
  invoice: SaleInvoice | null;
  onClose: () => void;
}

export function InvoiceModal({ invoice, onClose }: InvoiceModalProps) {
  if (!invoice) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-receipt-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 id="invoice-receipt-title" className="font-display text-base font-semibold text-slate-900">
              Receipt {invoice.invoiceNumber}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {new Date(invoice.createdAt).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close receipt modal"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Customer: {invoice.customerName}</span>
            <span className="capitalize font-medium">
              {invoice.paymentMethod === 'credit' ? 'Store Credit' : invoice.paymentMethod}
            </span>
          </div>

          <div className="border-t border-b border-slate-200 py-3 space-y-2.5">
            {invoice.items.map((line) => (
              <div key={line.productId} className="flex items-start justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900">{line.productName}</div>
                  <div className="text-xs font-mono text-slate-500 tabular-nums">
                    {line.quantity} × {formatCurrency(line.unitPrice)}
                  </div>
                </div>
                <div className="font-mono font-medium text-slate-900 tabular-nums shrink-0">
                  {formatCurrency(line.lineTotal)}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-base font-semibold text-slate-900">
            <span>Total Paid</span>
            <span className="font-mono text-lg tabular-nums">
              {formatCurrency(invoice.subtotal)}
            </span>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
