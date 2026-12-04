import type {
  CartItem,
  CashFlowPeriod,
  CreditPayment,
  Customer,
  DailyCashFlowStatement,
  Expense,
  PaymentMethod,
  Product,
  RestockOrder,
  SaleInvoice,
  SaleLineItem,
  StoreState,
} from '../types/store';

export interface OperationResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function normalizeOptionalText(value?: string): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function generateInvoiceNumber(
  existingInvoices: Pick<SaleInvoice, 'invoiceNumber'>[],
  now: Date = new Date()
): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const prefix = `MP-${year}${month}${day}-`;

  let maxSeq = 0;
  for (const inv of existingInvoices) {
    if (inv.invoiceNumber.startsWith(prefix)) {
      const suffix = inv.invoiceNumber.slice(prefix.length);
      const parsed = Number.parseInt(suffix, 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function isLowStock(product: Pick<Product, 'stockQuantity' | 'reorderThreshold'>): boolean {
  return product.stockQuantity <= product.reorderThreshold;
}

export function calculateCartSummary(
  cart: CartItem[],
  products: Product[]
): {
  lines: Array<{ item: CartItem; product: Product; lineTotal: number }>;
  subtotal: number;
  totalCost: number;
  itemCount: number;
} {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const lines: Array<{ item: CartItem; product: Product; lineTotal: number }> = [];
  let subtotal = 0;
  let totalCost = 0;
  let itemCount = 0;

  for (const item of cart) {
    const product = productMap.get(item.productId);
    if (!product || item.quantity <= 0) continue;
    const lineTotal = roundCurrency(product.price * item.quantity);
    const lineCost = roundCurrency(product.costPrice * item.quantity);
    lines.push({ item, product, lineTotal });
    subtotal = roundCurrency(subtotal + lineTotal);
    totalCost = roundCurrency(totalCost + lineCost);
    itemCount += item.quantity;
  }

  return { lines, subtotal, totalCost, itemCount };
}

export interface CompleteSaleInput {
  cart: CartItem[];
  paymentMethod: PaymentMethod;
  customerId?: string;
  now?: Date;
}

export function completeSaleState(
  state: StoreState,
  input: CompleteSaleInput
): OperationResult<{ nextState: StoreState; invoice: SaleInvoice }> {
  const now = input.now ?? new Date();
  if (input.cart.length === 0) {
    return { ok: false, error: 'Add at least one item to complete a sale.' };
  }

  const productMap = new Map(state.products.map((p) => [p.id, p]));
  const saleItems: SaleLineItem[] = [];
  let subtotal = 0;
  let totalCost = 0;
  let itemCount = 0;

  for (const cartLine of input.cart) {
    if (!Number.isInteger(cartLine.quantity) || cartLine.quantity <= 0) {
      return { ok: false, error: 'Item quantity must be a whole number greater than zero.' };
    }
    const product = productMap.get(cartLine.productId);
    if (!product) {
      return { ok: false, error: 'One or more cart items are no longer in the catalog.' };
    }
    if (cartLine.quantity > product.stockQuantity) {
      return {
        ok: false,
        error: `Insufficient stock for ${product.name} (${product.stockQuantity} ${product.unit} available).`,
      };
    }

    const lineTotal = roundCurrency(product.price * cartLine.quantity);
    const lineCost = roundCurrency(product.costPrice * cartLine.quantity);
    saleItems.push({
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      quantity: cartLine.quantity,
      unitPrice: product.price,
      unitCost: product.costPrice,
      lineTotal,
    });
    subtotal = roundCurrency(subtotal + lineTotal);
    totalCost = roundCurrency(totalCost + lineCost);
    itemCount += cartLine.quantity;
  }

  let selectedCustomer: Customer | undefined;
  if (input.customerId) {
    selectedCustomer = state.customers.find((c) => c.id === input.customerId);
    if (!selectedCustomer) {
      return { ok: false, error: 'Selected customer account could not be found.' };
    }
  }

  if (input.paymentMethod === 'credit' && !selectedCustomer) {
    return { ok: false, error: 'Select a customer account to issue store credit.' };
  }

  const deductions = new Map<string, number>();
  for (const line of saleItems) {
    deductions.set(line.productId, (deductions.get(line.productId) ?? 0) + line.quantity);
  }

  const timestamp = now.toISOString();
  const nextProducts = state.products.map((product) => {
    const qty = deductions.get(product.id);
    if (!qty) return product;
    return {
      ...product,
      stockQuantity: product.stockQuantity - qty,
      updatedAt: timestamp,
    };
  });

  const nextCustomers = state.customers.map((customer) => {
    if (!selectedCustomer || customer.id !== selectedCustomer.id) return customer;
    if (input.paymentMethod === 'credit') {
      return {
        ...customer,
        creditBalance: roundCurrency(customer.creditBalance + subtotal),
        totalPurchases: roundCurrency(customer.totalPurchases + subtotal),
        updatedAt: timestamp,
      };
    }
    return {
      ...customer,
      totalPurchases: roundCurrency(customer.totalPurchases + subtotal),
      totalPaid: roundCurrency(customer.totalPaid + subtotal),
      updatedAt: timestamp,
    };
  });

  const invoice: SaleInvoice = {
    id: `inv-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
    invoiceNumber: generateInvoiceNumber(state.invoices, now),
    createdAt: timestamp,
    paymentMethod: input.paymentMethod,
    customerId: selectedCustomer?.id,
    customerName: selectedCustomer ? selectedCustomer.name : 'Walk-in Customer',
    items: saleItems,
    subtotal,
    totalCost,
    itemCount,
  };

  return {
    ok: true,
    data: {
      invoice,
      nextState: {
        ...state,
        products: nextProducts,
        customers: nextCustomers,
        invoices: [invoice, ...state.invoices],
      },
    },
  };
}

export interface UpsertProductInput {
  id?: string;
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
  now?: Date;
}

export function upsertProductState(
  state: StoreState,
  input: UpsertProductInput
): OperationResult<{ nextState: StoreState; product: Product }> {
  const name = input.name.trim();
  const sku = input.sku.trim().toUpperCase();
  const barcode = input.barcode.trim();
  const category = input.category.trim();
  const unit = input.unit.trim() || 'pcs';

  if (!name) return { ok: false, error: 'Product name is required.' };
  if (!sku) return { ok: false, error: 'SKU is required.' };
  if (!barcode) return { ok: false, error: 'Barcode is required.' };
  if (!category) return { ok: false, error: 'Category is required.' };
  if (!Number.isFinite(input.price) || input.price <= 0) {
    return { ok: false, error: 'Selling price must be greater than $0.00.' };
  }
  if (!Number.isFinite(input.costPrice) || input.costPrice < 0) {
    return { ok: false, error: 'Cost price cannot be negative.' };
  }
  if (!Number.isInteger(input.stockQuantity) || input.stockQuantity < 0) {
    return { ok: false, error: 'Stock quantity must be a non-negative whole number.' };
  }
  if (!Number.isInteger(input.reorderThreshold) || input.reorderThreshold < 0) {
    return { ok: false, error: 'Reorder threshold must be a non-negative whole number.' };
  }

  const duplicateBarcode = state.products.find(
    (p) => p.barcode === barcode && p.id !== input.id
  );
  if (duplicateBarcode) {
    return {
      ok: false,
      error: `Barcode ${barcode} is already assigned to ${duplicateBarcode.name}.`,
    };
  }

  const now = (input.now ?? new Date()).toISOString();
  const supplierName = normalizeOptionalText(input.supplierName);

  if (input.id) {
    const existing = state.products.find((p) => p.id === input.id);
    if (!existing) return { ok: false, error: 'Product not found.' };

    const updated: Product = {
      id: existing.id,
      name,
      sku,
      barcode,
      category,
      price: roundCurrency(input.price),
      costPrice: roundCurrency(input.costPrice),
      stockQuantity: input.stockQuantity,
      reorderThreshold: input.reorderThreshold,
      unit,
      supplierName,
      updatedAt: now,
    };

    return {
      ok: true,
      data: {
        product: updated,
        nextState: {
          ...state,
          products: state.products.map((p) => (p.id === updated.id ? updated : p)),
        },
      },
    };
  }

  const created: Product = {
    id: `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    sku,
    barcode,
    category,
    price: roundCurrency(input.price),
    costPrice: roundCurrency(input.costPrice),
    stockQuantity: input.stockQuantity,
    reorderThreshold: input.reorderThreshold,
    unit,
    supplierName,
    updatedAt: now,
  };

  return {
    ok: true,
    data: {
      product: created,
      nextState: {
        ...state,
        products: [created, ...state.products],
      },
    },
  };
}

export function receiveRestockState(
  state: StoreState,
  input: { productId: string; quantityAdded: number; note?: string; now?: Date }
): OperationResult<{ nextState: StoreState; order: RestockOrder }> {
  if (!Number.isInteger(input.quantityAdded) || input.quantityAdded <= 0) {
    return { ok: false, error: 'Restock quantity must be a whole number greater than zero.' };
  }

  const product = state.products.find((p) => p.id === input.productId);
  if (!product) {
    return { ok: false, error: 'Product could not be found.' };
  }

  const now = (input.now ?? new Date()).toISOString();
  const order: RestockOrder = {
    id: `rst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    quantityAdded: input.quantityAdded,
    unitCost: product.costPrice,
    totalCost: roundCurrency(product.costPrice * input.quantityAdded),
    supplierName: product.supplierName,
    note: normalizeOptionalText(input.note),
    createdAt: now,
  };

  return {
    ok: true,
    data: {
      order,
      nextState: {
        ...state,
        products: state.products.map((p) =>
          p.id === product.id
            ? {
                ...p,
                stockQuantity: p.stockQuantity + input.quantityAdded,
                updatedAt: now,
              }
            : p
        ),
        restockOrders: [order, ...state.restockOrders],
      },
    },
  };
}

export interface UpsertCustomerInput {
  id?: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  now?: Date;
}

export function upsertCustomerState(
  state: StoreState,
  input: UpsertCustomerInput
): OperationResult<{ nextState: StoreState; customer: Customer }> {
  const name = input.name.trim();
  const phone = input.phone.trim();
  if (!name) return { ok: false, error: 'Customer name is required.' };
  if (!phone) return { ok: false, error: 'Phone number is required.' };

  const now = (input.now ?? new Date()).toISOString();
  const email = normalizeOptionalText(input.email);
  const notes = normalizeOptionalText(input.notes);

  if (input.id) {
    const existing = state.customers.find((c) => c.id === input.id);
    if (!existing) return { ok: false, error: 'Customer not found.' };

    const updated: Customer = {
      ...existing,
      name,
      phone,
      email,
      notes,
      updatedAt: now,
    };

    return {
      ok: true,
      data: {
        customer: updated,
        nextState: {
          ...state,
          customers: state.customers.map((c) => (c.id === updated.id ? updated : c)),
        },
      },
    };
  }

  const created: Customer = {
    id: `cus-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    phone,
    email,
    notes,
    creditBalance: 0,
    totalPurchases: 0,
    totalPaid: 0,
    updatedAt: now,
  };

  return {
    ok: true,
    data: {
      customer: created,
      nextState: {
        ...state,
        customers: [created, ...state.customers],
      },
    },
  };
}

export function recordCustomerPaymentState(
  state: StoreState,
  input: {
    customerId: string;
    amount: number;
    method: 'cash' | 'card';
    note?: string;
    now?: Date;
  }
): OperationResult<{ nextState: StoreState; payment: CreditPayment }> {
  const customer = state.customers.find((c) => c.id === input.customerId);
  if (!customer) return { ok: false, error: 'Customer account not found.' };

  const amount = roundCurrency(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Payment amount must be greater than $0.00.' };
  }
  if (amount > customer.creditBalance) {
    return {
      ok: false,
      error: `Payment exceeds outstanding balance of ${formatCurrency(customer.creditBalance)}.`,
    };
  }

  const now = (input.now ?? new Date()).toISOString();
  const payment: CreditPayment = {
    id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    customerId: customer.id,
    customerName: customer.name,
    amount,
    method: input.method,
    note: normalizeOptionalText(input.note),
    createdAt: now,
  };

  return {
    ok: true,
    data: {
      payment,
      nextState: {
        ...state,
        customers: state.customers.map((c) =>
          c.id === customer.id
            ? {
                ...c,
                creditBalance: roundCurrency(c.creditBalance - amount),
                totalPaid: roundCurrency(c.totalPaid + amount),
                updatedAt: now,
              }
            : c
        ),
        creditPayments: [payment, ...state.creditPayments],
      },
    },
  };
}

export interface UpsertExpenseInput {
  id?: string;
  title: string;
  category: string;
  amount: number;
  vendor?: string;
  note?: string;
  now?: Date;
}

export function upsertExpenseState(
  state: StoreState,
  input: UpsertExpenseInput
): OperationResult<{ nextState: StoreState; expense: Expense }> {
  const title = input.title.trim();
  const category = input.category.trim();
  const amount = roundCurrency(input.amount);

  if (!title) return { ok: false, error: 'Expense title is required.' };
  if (!category) return { ok: false, error: 'Expense category is required.' };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Expense amount must be greater than $0.00.' };
  }

  const now = (input.now ?? new Date()).toISOString();
  const vendor = normalizeOptionalText(input.vendor);
  const note = normalizeOptionalText(input.note);

  if (input.id) {
    const existing = state.expenses.find((e) => e.id === input.id);
    if (!existing) return { ok: false, error: 'Expense record not found.' };

    const updated: Expense = {
      ...existing,
      title,
      category,
      amount,
      vendor,
      note,
    };

    return {
      ok: true,
      data: {
        expense: updated,
        nextState: {
          ...state,
          expenses: state.expenses.map((e) => (e.id === updated.id ? updated : e)),
        },
      },
    };
  }

  const created: Expense = {
    id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    category,
    amount,
    vendor,
    note,
    createdAt: now,
  };

  return {
    ok: true,
    data: {
      expense: created,
      nextState: {
        ...state,
        expenses: [created, ...state.expenses],
      },
    },
  };
}

function isInPeriod(isoDate: string, period: CashFlowPeriod, referenceDate: Date): boolean {
  if (period === 'all') return true;
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return false;

  const startOfRefDay = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (period === 'today') {
    const endOfRefDay = new Date(startOfRefDay);
    endOfRefDay.setDate(endOfRefDay.getDate() + 1);
    return target >= startOfRefDay && target < endOfRefDay;
  }

  const sevenDaysAgo = new Date(startOfRefDay);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const endOfRefDay = new Date(startOfRefDay);
  endOfRefDay.setDate(endOfRefDay.getDate() + 1);
  return target >= sevenDaysAgo && target < endOfRefDay;
}

export function computeDailyCashFlow(
  state: StoreState,
  period: CashFlowPeriod,
  referenceDate: Date = new Date()
): DailyCashFlowStatement {
  let cashSales = 0;
  let cardSales = 0;
  let creditSales = 0;
  let cogs = 0;
  let invoiceCount = 0;

  for (const inv of state.invoices) {
    if (!isInPeriod(inv.createdAt, period, referenceDate)) continue;
    invoiceCount += 1;
    cogs = roundCurrency(cogs + inv.totalCost);
    if (inv.paymentMethod === 'cash') {
      cashSales = roundCurrency(cashSales + inv.subtotal);
    } else if (inv.paymentMethod === 'card') {
      cardSales = roundCurrency(cardSales + inv.subtotal);
    } else {
      creditSales = roundCurrency(creditSales + inv.subtotal);
    }
  }

  let cashCreditCollections = 0;
  let totalCreditCollections = 0;
  for (const payment of state.creditPayments) {
    if (!isInPeriod(payment.createdAt, period, referenceDate)) continue;
    totalCreditCollections = roundCurrency(totalCreditCollections + payment.amount);
    if (payment.method === 'cash') {
      cashCreditCollections = roundCurrency(cashCreditCollections + payment.amount);
    }
  }

  let operatingExpenses = 0;
  for (const exp of state.expenses) {
    if (!isInPeriod(exp.createdAt, period, referenceDate)) continue;
    operatingExpenses = roundCurrency(operatingExpenses + exp.amount);
  }

  const totalGrossSales = roundCurrency(cashSales + cardSales + creditSales);
  const grossProfit = roundCurrency(totalGrossSales - cogs);
  const netDrawerCash = roundCurrency(
    state.openingFloat + cashSales + cashCreditCollections - operatingExpenses
  );

  return {
    period,
    openingFloat: state.openingFloat,
    cashSales,
    cardSales,
    creditSales,
    totalGrossSales,
    creditCollections: totalCreditCollections,
    operatingExpenses,
    cogs,
    grossProfit,
    netDrawerCash,
    invoiceCount,
  };
}

export function buildInvoicesCsv(invoices: SaleInvoice[]): string {
  const header = [
    'Invoice Number',
    'Date',
    'Customer',
    'Payment Method',
    'Items',
    'Subtotal',
    'COGS',
  ].join(',');

  const rows = invoices.map((inv) => {
    const safeCustomer = `"${inv.customerName.replace(/"/g, '""')}"`;
    return [
      inv.invoiceNumber,
      inv.createdAt,
      safeCustomer,
      inv.paymentMethod.toUpperCase(),
      inv.itemCount,
      inv.subtotal.toFixed(2),
      inv.totalCost.toFixed(2),
    ].join(',');
  });

  return [header, ...rows].join('\n');
}
