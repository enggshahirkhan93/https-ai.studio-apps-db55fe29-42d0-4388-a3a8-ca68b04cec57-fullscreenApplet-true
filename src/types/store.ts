export type AppRoute = 'dashboard' | 'pos' | 'inventory' | 'ledger' | 'reports';

export type LedgerTab = 'credit' | 'expenses';
export type ReportsTab = 'cash_flow' | 'invoices';
export type CashFlowPeriod = 'today' | '7d' | 'all';
export type PaymentMethod = 'cash' | 'card' | 'credit';

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  price: number;
  costPrice: number;
  stockQuantity: number;
  reorderThreshold: number;
  unit: string;
  supplierName?: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface SaleLineItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
}

export interface SaleInvoice {
  id: string;
  invoiceNumber: string;
  createdAt: string;
  paymentMethod: PaymentMethod;
  customerId?: string;
  customerName: string;
  items: SaleLineItem[];
  subtotal: number;
  totalCost: number;
  itemCount: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  creditBalance: number;
  totalPurchases: number;
  totalPaid: number;
  updatedAt: string;
}

export interface CreditPayment {
  id: string;
  customerId: string;
  customerName: string;
  amount: number;
  method: 'cash' | 'card';
  note?: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  title: string;
  category: string;
  amount: number;
  vendor?: string;
  note?: string;
  createdAt: string;
}

export interface RestockOrder {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  quantityAdded: number;
  unitCost: number;
  totalCost: number;
  supplierName?: string;
  note?: string;
  createdAt: string;
}

export interface DailyCashFlowStatement {
  period: CashFlowPeriod;
  openingFloat: number;
  cashSales: number;
  cardSales: number;
  creditSales: number;
  totalGrossSales: number;
  creditCollections: number;
  operatingExpenses: number;
  cogs: number;
  grossProfit: number;
  netDrawerCash: number;
  invoiceCount: number;
}

export interface StoreState {
  storeName: string;
  openingFloat: number;
  products: Product[];
  customers: Customer[];
  invoices: SaleInvoice[];
  creditPayments: CreditPayment[];
  expenses: Expense[];
  restockOrders: RestockOrder[];
}
