import { useCallback, useEffect, useState } from 'react';
import {
  completeSaleState,
  type CompleteSaleInput,
  type OperationResult,
  recordCustomerPaymentState,
  receiveRestockState,
  upsertCustomerState,
  type UpsertCustomerInput,
  upsertExpenseState,
  type UpsertExpenseInput,
  upsertProductState,
  type UpsertProductInput,
} from '../lib/martpulse';
import { createSeedStoreState } from '../lib/seedData';
import type {
  AppRoute,
  CartItem,
  CreditPayment,
  Customer,
  Expense,
  LedgerTab,
  Product,
  ReportsTab,
  RestockOrder,
  SaleInvoice,
  StoreState,
} from '../types/store';

const STORAGE_KEY = 'martpulse_store_v1';

function loadInitialStoreState(): StoreState {
  if (typeof window === 'undefined') {
    return createSeedStoreState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSeedStoreState();
    }
    const parsed = JSON.parse(raw) as StoreState;
    if (
      parsed &&
      Array.isArray(parsed.products) &&
      Array.isArray(parsed.customers) &&
      Array.isArray(parsed.invoices) &&
      Array.isArray(parsed.expenses)
    ) {
      return parsed;
    }
  } catch {
    // Fallback to deterministic seed state if stored data is malformed
  }
  return createSeedStoreState();
}

export function useMartPulseStore() {
  const [store, setStore] = useState<StoreState>(() => loadInitialStoreState());
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [inventoryAlertsOnly, setInventoryAlertsOnly] = useState(false);
  const [ledgerTab, setLedgerTab] = useState<LedgerTab>('credit');
  const [reportsTab, setReportsTab] = useState<ReportsTab>('cash_flow');
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota issues in restricted environments
    }
  }, [store]);

  const navigate = useCallback(
    (
      nextRoute: AppRoute,
      options?: {
        alertsOnly?: boolean;
        ledgerTab?: LedgerTab;
        reportsTab?: ReportsTab;
      }
    ) => {
      setRoute(nextRoute);
      if (nextRoute === 'inventory') {
        setInventoryAlertsOnly(Boolean(options?.alertsOnly));
      }
      if (nextRoute === 'ledger' && options?.ledgerTab) {
        setLedgerTab(options.ledgerTab);
      }
      if (nextRoute === 'reports' && options?.reportsTab) {
        setReportsTab(options.reportsTab);
      }
    },
    []
  );

  const addToCart = useCallback(
    (productId: string, delta = 1): OperationResult<void> => {
      const product = store.products.find((p) => p.id === productId);
      if (!product) {
        return { ok: false, error: 'Product not found in catalog.' };
      }
      const currentQty = cart.find((c) => c.productId === productId)?.quantity ?? 0;
      const nextQty = currentQty + delta;

      if (nextQty <= 0) {
        setCart((prev) => prev.filter((item) => item.productId !== productId));
        return { ok: true };
      }
      if (nextQty > product.stockQuantity) {
        return {
          ok: false,
          error: `Only ${product.stockQuantity} ${product.unit} of ${product.name} left in stock.`,
        };
      }

      setCart((prev) => {
        const exists = prev.some((item) => item.productId === productId);
        if (exists) {
          return prev.map((item) =>
            item.productId === productId ? { ...item, quantity: nextQty } : item
          );
        }
        return [...prev, { productId, quantity: nextQty }];
      });
      return { ok: true };
    },
    [cart, store.products]
  );

  const setCartQuantity = useCallback(
    (productId: string, quantity: number): OperationResult<void> => {
      const product = store.products.find((p) => p.id === productId);
      if (!product) return { ok: false, error: 'Product not found.' };
      if (quantity <= 0) {
        setCart((prev) => prev.filter((item) => item.productId !== productId));
        return { ok: true };
      }
      if (quantity > product.stockQuantity) {
        return {
          ok: false,
          error: `Only ${product.stockQuantity} ${product.unit} available.`,
        };
      }
      setCart((prev) =>
        prev.map((item) => (item.productId === productId ? { ...item, quantity } : item))
      );
      return { ok: true };
    },
    [store.products]
  );

  const clearCart = useCallback(() => setCart([]), []);

  const completeSale = useCallback(
    (input: Omit<CompleteSaleInput, 'cart'>): OperationResult<SaleInvoice> => {
      const result = completeSaleState(store, { ...input, cart });
      if (!result.ok || !result.data) {
        return { ok: false, error: result.error };
      }
      setStore(result.data.nextState);
      setCart([]);
      return { ok: true, data: result.data.invoice };
    },
    [cart, store]
  );

  const upsertProduct = useCallback(
    (input: UpsertProductInput): OperationResult<Product> => {
      const result = upsertProductState(store, input);
      if (!result.ok || !result.data) {
        return { ok: false, error: result.error };
      }
      setStore(result.data.nextState);
      return { ok: true, data: result.data.product };
    },
    [store]
  );

  const receiveRestock = useCallback(
    (input: {
      productId: string;
      quantityAdded: number;
      note?: string;
    }): OperationResult<RestockOrder> => {
      const result = receiveRestockState(store, input);
      if (!result.ok || !result.data) {
        return { ok: false, error: result.error };
      }
      setStore(result.data.nextState);
      return { ok: true, data: result.data.order };
    },
    [store]
  );

  const upsertCustomer = useCallback(
    (input: UpsertCustomerInput): OperationResult<Customer> => {
      const result = upsertCustomerState(store, input);
      if (!result.ok || !result.data) {
        return { ok: false, error: result.error };
      }
      setStore(result.data.nextState);
      return { ok: true, data: result.data.customer };
    },
    [store]
  );

  const recordCustomerPayment = useCallback(
    (input: {
      customerId: string;
      amount: number;
      method: 'cash' | 'card';
      note?: string;
    }): OperationResult<CreditPayment> => {
      const result = recordCustomerPaymentState(store, input);
      if (!result.ok || !result.data) {
        return { ok: false, error: result.error };
      }
      setStore(result.data.nextState);
      return { ok: true, data: result.data.payment };
    },
    [store]
  );

  const upsertExpense = useCallback(
    (input: UpsertExpenseInput): OperationResult<Expense> => {
      const result = upsertExpenseState(store, input);
      if (!result.ok || !result.data) {
        return { ok: false, error: result.error };
      }
      setStore(result.data.nextState);
      return { ok: true, data: result.data.expense };
    },
    [store]
  );

  const updateOpeningFloat = useCallback((amount: number) => {
    if (!Number.isFinite(amount) || amount < 0) return;
    setStore((prev) => ({
      ...prev,
      openingFloat: Math.round((amount + Number.EPSILON) * 100) / 100,
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createSeedStoreState();
    setStore(fresh);
    setCart([]);
  }, []);

  return {
    store,
    route,
    navigate,
    inventoryAlertsOnly,
    setInventoryAlertsOnly,
    ledgerTab,
    setLedgerTab,
    reportsTab,
    setReportsTab,
    cart,
    addToCart,
    setCartQuantity,
    clearCart,
    completeSale,
    upsertProduct,
    receiveRestock,
    upsertCustomer,
    recordCustomerPayment,
    upsertExpense,
    updateOpeningFloat,
    resetDemoData,
  };
}
