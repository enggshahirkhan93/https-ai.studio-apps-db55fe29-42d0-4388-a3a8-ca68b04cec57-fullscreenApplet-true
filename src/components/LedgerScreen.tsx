import { DollarSign, Edit3, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCurrency, type OperationResult } from '../lib/martpulse';
import type { CreditPayment, Customer, Expense, LedgerTab } from '../types/store';

interface LedgerScreenProps {
  activeTab: LedgerTab;
  onSelectTab: (tab: LedgerTab) => void;
  customers: Customer[];
  creditPayments: CreditPayment[];
  expenses: Expense[];
  onUpsertCustomer: (input: {
    id?: string;
    name: string;
    phone: string;
    email?: string;
    notes?: string;
  }) => OperationResult<Customer>;
  onRecordPayment: (input: {
    customerId: string;
    amount: number;
    method: 'cash' | 'card';
    note?: string;
  }) => OperationResult<CreditPayment>;
  onUpsertExpense: (input: {
    id?: string;
    title: string;
    category: string;
    amount: number;
    vendor?: string;
    note?: string;
  }) => OperationResult<Expense>;
}

export function LedgerScreen({
  activeTab,
  onSelectTab,
  customers,
  creditPayments,
  expenses,
  onUpsertCustomer,
  onRecordPayment,
  onUpsertExpense,
}: LedgerScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Customer modal
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | undefined>(undefined);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custNotes, setCustNotes] = useState('');
  const [custError, setCustError] = useState<string | null>(null);

  // Payment modal
  const [paymentCustomer, setPaymentCustomer] = useState<Customer | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Expense modal
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | undefined>(undefined);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState('Store Supplies');
  const [expAmount, setExpAmount] = useState('');
  const [expVendor, setExpVendor] = useState('');
  const [expNote, setExpNote] = useState('');
  const [expError, setExpError] = useState<string | null>(null);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return expenses;
    return expenses.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.vendor ?? '').toLowerCase().includes(q)
    );
  }, [expenses, searchQuery]);

  const totalReceivables = customers.reduce((sum, c) => sum + c.creditBalance, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  const openNewCustomer = () => {
    setEditingCustomerId(undefined);
    setCustName('');
    setCustPhone('');
    setCustEmail('');
    setCustNotes('');
    setCustError(null);
    setCustomerModalOpen(true);
  };

  const openEditCustomer = (customer: Customer) => {
    setEditingCustomerId(customer.id);
    setCustName(customer.name);
    setCustPhone(customer.phone);
    setCustEmail(customer.email ?? '');
    setCustNotes(customer.notes ?? '');
    setCustError(null);
    setCustomerModalOpen(true);
  };

  const handleSaveCustomer = (event: React.FormEvent) => {
    event.preventDefault();
    const res = onUpsertCustomer({
      id: editingCustomerId,
      name: custName,
      phone: custPhone,
      email: custEmail,
      notes: custNotes,
    });
    if (!res.ok) {
      setCustError(res.error ?? 'Unable to save customer.');
      return;
    }
    setCustomerModalOpen(false);
  };

  const openRecordPayment = (customer: Customer) => {
    setPaymentCustomer(customer);
    setPaymentAmount(customer.creditBalance.toFixed(2));
    setPaymentMethod('cash');
    setPaymentNote('');
    setPaymentError(null);
  };

  const handleSavePayment = (event: React.FormEvent) => {
    event.preventDefault();
    if (!paymentCustomer) return;
    const res = onRecordPayment({
      customerId: paymentCustomer.id,
      amount: Number(paymentAmount),
      method: paymentMethod,
      note: paymentNote,
    });
    if (!res.ok) {
      setPaymentError(res.error ?? 'Unable to record payment.');
      return;
    }
    setPaymentCustomer(null);
  };

  const openNewExpense = () => {
    setEditingExpenseId(undefined);
    setExpTitle('');
    setExpCategory('Store Supplies');
    setExpAmount('');
    setExpVendor('');
    setExpNote('');
    setExpError(null);
    setExpenseModalOpen(true);
  };

  const openEditExpense = (expense: Expense) => {
    setEditingExpenseId(expense.id);
    setExpTitle(expense.title);
    setExpCategory(expense.category);
    setExpAmount(String(expense.amount));
    setExpVendor(expense.vendor ?? '');
    setExpNote(expense.note ?? '');
    setExpError(null);
    setExpenseModalOpen(true);
  };

  const handleSaveExpense = (event: React.FormEvent) => {
    event.preventDefault();
    const res = onUpsertExpense({
      id: editingExpenseId,
      title: expTitle,
      category: expCategory,
      amount: Number(expAmount),
      vendor: expVendor,
      note: expNote,
    });
    if (!res.ok) {
      setExpError(res.error ?? 'Unable to save expense.');
      return;
    }
    setExpenseModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Ledger sections"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'credit'}
            onClick={() => onSelectTab('credit')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'credit'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Customer Credit
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'expenses'}
            onClick={() => onSelectTab('expenses')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'expenses'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Operating Expenses
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative min-w-[260px]">
            <label htmlFor="ledger-search" className="sr-only">
              Search ledger
            </label>
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="ledger-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'credit'
                  ? 'Search name or phone...'
                  : 'Search title or vendor...'
              }
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </div>

          {activeTab === 'credit' ? (
            <button
              type="button"
              onClick={openNewCustomer}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Customer</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openNewExpense}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Log Expense</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'credit' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-4">
              <div className="text-xs font-medium text-slate-500">Outstanding Receivables</div>
              <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {formatCurrency(totalReceivables)}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs font-medium text-slate-500">Credit Accounts</div>
              <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {customers.length}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs font-medium text-slate-500">Recent Collections</div>
              <div className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
                {formatCurrency(creditPayments.reduce((sum, p) => sum + p.amount, 0))}
              </div>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredCustomers.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-700">No customers found</p>
                <p className="text-xs text-slate-500 mt-1">
                  Adjust your search query or add a new customer account.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-3 px-5">Customer</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">Notes</th>
                      <th className="py-3 px-4 text-right">Purchases</th>
                      <th className="py-3 px-4 text-right">Paid</th>
                      <th className="py-3 px-4 text-right">Balance Due</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredCustomers.map((customer) => (
                      <tr key={customer.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-5 font-medium text-slate-900">
                          {customer.name}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div className="font-mono">{customer.phone}</div>
                          <div>{customer.email ?? '—'}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 max-w-[220px] truncate">
                          {customer.notes ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {formatCurrency(customer.totalPurchases)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {formatCurrency(customer.totalPaid)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                            customer.creditBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatCurrency(customer.creditBalance)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={customer.creditBalance <= 0}
                              onClick={() => openRecordPayment(customer)}
                              aria-label={`Record payment for ${customer.name}`}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium ${
                                customer.creditBalance > 0
                                  ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                                  : 'border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              <DollarSign className="h-3.5 w-3.5" />
                              <span>Pay</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditCustomer(customer)}
                              aria-label={`Edit ${customer.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Payment History */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Credit Payment History
              </h3>
            </div>
            {creditPayments.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">No credit settlements recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-5">Customer</th>
                      <th className="py-2.5 px-4">Method</th>
                      <th className="py-2.5 px-4">Note</th>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {creditPayments.slice(0, 10).map((pay) => (
                      <tr key={pay.id}>
                        <td className="py-2.5 px-5 font-medium text-slate-900">
                          {pay.customerName}
                        </td>
                        <td className="py-2.5 px-4 capitalize text-slate-600">{pay.method}</td>
                        <td className="py-2.5 px-4 text-slate-500">{pay.note ?? '—'}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-500">
                          {new Date(pay.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                          +{formatCurrency(pay.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Total Logged Operating Expenses
            </span>
            <span className="font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {formatCurrency(totalExpenses)}
            </span>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredExpenses.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-700">No expenses logged</p>
                <p className="text-xs text-slate-500 mt-1">
                  Record cash drawer payouts or store bills to keep daily cash flow accurate.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-3 px-5">Expense</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Vendor</th>
                      <th className="py-3 px-4">Note</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredExpenses.map((expense) => (
                      <tr key={expense.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-5 font-medium text-slate-900">{expense.title}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">{expense.category}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {expense.vendor ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 max-w-[200px] truncate">
                          {expense.note ?? '—'}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-500">
                          {new Date(expense.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-red-700 tabular-nums">
                          -{formatCurrency(expense.amount)}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => openEditExpense(expense)}
                            aria-label={`Edit expense ${expense.title}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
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

      {/* Add / Edit Customer Modal */}
      {customerModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 id="customer-modal-title" className="font-display text-base font-semibold text-slate-900">
                {editingCustomerId ? 'Edit Customer' : 'Add Customer'}
              </h3>
              <button
                type="button"
                aria-label="Close customer modal"
                onClick={() => setCustomerModalOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="p-5 space-y-4">
              {custError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                  {custError}
                </div>
              )}

              <div>
                <label htmlFor="cus-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  id="cus-name"
                  type="text"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label htmlFor="cus-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  id="cus-phone"
                  type="text"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label htmlFor="cus-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Email (optional)
                </label>
                <input
                  id="cus-email"
                  type="email"
                  value={custEmail}
                  onChange={(e) => setCustEmail(e.target.value)}
                  placeholder="Leave blank to clear"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label htmlFor="cus-notes" className="block text-xs font-medium text-slate-700 mb-1">
                  Account Notes (optional)
                </label>
                <input
                  id="cus-notes"
                  type="text"
                  value={custNotes}
                  onChange={(e) => setCustNotes(e.target.value)}
                  placeholder="Leave blank to clear"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCustomerModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentCustomer && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 id="payment-modal-title" className="font-display text-base font-semibold text-slate-900">
                Record Credit Payment
              </h3>
              <button
                type="button"
                aria-label="Close payment modal"
                onClick={() => setPaymentCustomer(null)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="p-5 space-y-4">
              <div className="text-sm font-medium text-slate-900">
                {paymentCustomer.name}
                <span className="block text-xs font-normal text-slate-500 mt-0.5 tabular-nums">
                  Current balance due: {formatCurrency(paymentCustomer.creditBalance)}
                </span>
              </div>

              {paymentError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                  {paymentError}
                </div>
              )}

              <div>
                <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Amount ($)
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1">Method</span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                  {(['cash', 'card'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`py-1.5 rounded-md text-xs font-medium capitalize ${
                        paymentMethod === m
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="pay-note" className="block text-xs font-medium text-slate-700 mb-1">
                  Note (optional)
                </label>
                <input
                  id="pay-note"
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="Receipt reference"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentCustomer(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Expense Modal */}
      {expenseModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 id="expense-modal-title" className="font-display text-base font-semibold text-slate-900">
                {editingExpenseId ? 'Edit Expense' : 'Log Expense'}
              </h3>
              <button
                type="button"
                aria-label="Close expense modal"
                onClick={() => setExpenseModalOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-5 space-y-4">
              {expError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                  {expError}
                </div>
              )}

              <div>
                <label htmlFor="exp-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Expense Title
                </label>
                <input
                  id="exp-title"
                  type="text"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="exp-cat" className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    id="exp-cat"
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  >
                    <option value="Store Supplies">Store Supplies</option>
                    <option value="POS & Packaging">POS &amp; Packaging</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Utilities">Utilities</option>
                    <option value="Delivery & Courier">Delivery &amp; Courier</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="exp-amount" className="block text-xs font-medium text-slate-700 mb-1">
                    Amount ($)
                  </label>
                  <input
                    id="exp-amount"
                    type="number"
                    step="0.01"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="exp-vendor" className="block text-xs font-medium text-slate-700 mb-1">
                  Vendor (optional)
                </label>
                <input
                  id="exp-vendor"
                  type="text"
                  value={expVendor}
                  onChange={(e) => setExpVendor(e.target.value)}
                  placeholder="Leave blank to clear"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label htmlFor="exp-note" className="block text-xs font-medium text-slate-700 mb-1">
                  Note (optional)
                </label>
                <input
                  id="exp-note"
                  type="text"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  placeholder="Leave blank to clear"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
