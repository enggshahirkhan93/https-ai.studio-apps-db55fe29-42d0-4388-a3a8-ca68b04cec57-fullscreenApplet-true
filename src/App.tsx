import { useMemo, useState } from 'react';
import { DashboardScreen } from './components/DashboardScreen';
import { InventoryScreen } from './components/InventoryScreen';
import { InvoiceModal } from './components/InvoiceModal';
import { LedgerScreen } from './components/LedgerScreen';
import { ReportsScreen } from './components/ReportsScreen';
import { ScannerPosScreen } from './components/ScannerPosScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { useMartPulseStore } from './hooks/useMartPulseStore';
import { isLowStock } from './lib/martpulse';
import type { Product, SaleInvoice } from './types/store';

export default function App() {
  const {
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
  } = useMartPulseStore();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [inspectedInvoice, setInspectedInvoice] = useState<SaleInvoice | null>(null);
  const [quickRestockTarget, setQuickRestockTarget] = useState<Product | null>(null);

  const lowStockCount = useMemo(
    () => store.products.filter((p) => isLowStock(p)).length,
    [store.products]
  );

  const cartItemCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const handleTopBarAction = () => {
    if (route === 'pos') {
      navigate('inventory');
    } else {
      navigate('pos');
    }
  };

  const handleQuickRestock = (product: Product) => {
    navigate('inventory', { alertsOnly: true });
    setQuickRestockTarget(product);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeRoute={route}
        lowStockCount={lowStockCount}
        cartItemCount={cartItemCount}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onNavigate={(nextRoute) => navigate(nextRoute)}
        onResetDemo={resetDemoData}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          route={route}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onPrimaryAction={handleTopBarAction}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {route === 'dashboard' && (
            <DashboardScreen
              store={store}
              onNavigate={navigate}
              onQuickRestock={handleQuickRestock}
              onInspectInvoice={setInspectedInvoice}
            />
          )}

          {route === 'pos' && (
            <ScannerPosScreen
              products={store.products}
              customers={store.customers}
              cart={cart}
              onAddToCart={addToCart}
              onSetCartQuantity={setCartQuantity}
              onClearCart={clearCart}
              onCompleteSale={completeSale}
              onInspectInvoice={setInspectedInvoice}
            />
          )}

          {route === 'inventory' && (
            <InventoryScreen
              products={store.products}
              restockOrders={store.restockOrders}
              alertsOnly={inventoryAlertsOnly}
              onToggleAlertsOnly={setInventoryAlertsOnly}
              onUpsertProduct={upsertProduct}
              onReceiveRestock={receiveRestock}
              externalRestockTarget={quickRestockTarget}
              onClearExternalRestockTarget={() => setQuickRestockTarget(null)}
            />
          )}

          {route === 'ledger' && (
            <LedgerScreen
              activeTab={ledgerTab}
              onSelectTab={setLedgerTab}
              customers={store.customers}
              creditPayments={store.creditPayments}
              expenses={store.expenses}
              onUpsertCustomer={upsertCustomer}
              onRecordPayment={recordCustomerPayment}
              onUpsertExpense={upsertExpense}
            />
          )}

          {route === 'reports' && (
            <ReportsScreen
              store={store}
              activeTab={reportsTab}
              onSelectTab={setReportsTab}
              onUpdateOpeningFloat={updateOpeningFloat}
              onInspectInvoice={setInspectedInvoice}
            />
          )}
        </main>
      </div>

      <InvoiceModal
        invoice={inspectedInvoice}
        onClose={() => setInspectedInvoice(null)}
      />
    </div>
  );
}
