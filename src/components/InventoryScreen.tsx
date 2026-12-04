import { AlertTriangle, Edit3, PackagePlus, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCurrency, isLowStock, type OperationResult } from '../lib/martpulse';
import type { Product, RestockOrder } from '../types/store';

interface InventoryScreenProps {
  products: Product[];
  restockOrders: RestockOrder[];
  alertsOnly: boolean;
  onToggleAlertsOnly: (next: boolean) => void;
  onUpsertProduct: (input: {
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
  }) => OperationResult<Product>;
  onReceiveRestock: (input: {
    productId: string;
    quantityAdded: number;
    note?: string;
  }) => OperationResult<RestockOrder>;
  externalRestockTarget: Product | null;
  onClearExternalRestockTarget: () => void;
}

export function InventoryScreen({
  products,
  restockOrders,
  alertsOnly,
  onToggleAlertsOnly,
  onUpsertProduct,
  onReceiveRestock,
  externalRestockTarget,
  onClearExternalRestockTarget,
}: InventoryScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('Pantry');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('');
  const [reorderThreshold, setReorderThreshold] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [supplierName, setSupplierName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Restock modal state
  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState('12');
  const [restockNote, setRestockNote] = useState('');
  const [restockError, setRestockError] = useState<string | null>(null);

  const activeRestockProduct = restockTarget ?? externalRestockTarget;

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  const lowStockCount = useMemo(
    () => products.filter((p) => isLowStock(p)).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (alertsOnly && !isLowStock(p)) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        (p.supplierName ?? '').toLowerCase().includes(q)
      );
    });
  }, [alertsOnly, categoryFilter, products, searchQuery]);

  const openNewProductModal = () => {
    setEditingProductId(undefined);
    setName('');
    setSku('');
    setBarcode('');
    setCategory('Pantry');
    setPrice('');
    setCostPrice('');
    setStockQuantity('0');
    setReorderThreshold('5');
    setUnit('pcs');
    setSupplierName('');
    setFormError(null);
    setProductModalOpen(true);
  };

  const openEditProductModal = (product: Product) => {
    setEditingProductId(product.id);
    setName(product.name);
    setSku(product.sku);
    setBarcode(product.barcode);
    setCategory(product.category);
    setPrice(String(product.price));
    setCostPrice(String(product.costPrice));
    setStockQuantity(String(product.stockQuantity));
    setReorderThreshold(String(product.reorderThreshold));
    setUnit(product.unit);
    setSupplierName(product.supplierName ?? '');
    setFormError(null);
    setProductModalOpen(true);
  };

  const handleSaveProduct = (event: React.FormEvent) => {
    event.preventDefault();
    const res = onUpsertProduct({
      id: editingProductId,
      name,
      sku,
      barcode,
      category,
      price: Number(price),
      costPrice: Number(costPrice),
      stockQuantity: Number(stockQuantity),
      reorderThreshold: Number(reorderThreshold),
      unit,
      supplierName,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Unable to save product.');
      return;
    }
    setProductModalOpen(false);
  };

  const closeRestockModal = () => {
    setRestockTarget(null);
    onClearExternalRestockTarget();
    setRestockError(null);
    setRestockNote('');
  };

  const handleConfirmRestock = (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeRestockProduct) return;
    const res = onReceiveRestock({
      productId: activeRestockProduct.id,
      quantityAdded: Number(restockQty),
      note: restockNote,
    });
    if (!res.ok) {
      setRestockError(res.error ?? 'Could not record restock.');
      return;
    }
    closeRestockModal();
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="inventory-search" className="sr-only">
              Search inventory
            </label>
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="inventory-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, SKU, barcode, supplier..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onToggleAlertsOnly(!alertsOnly)}
            aria-pressed={alertsOnly}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              alertsOnly
                ? 'border-amber-600 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Low Stock Only ({lowStockCount})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={openNewProductModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Product Catalog Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">No products match this view</p>
            <p className="text-xs text-slate-500 mt-1">
              {alertsOnly
                ? 'All products are currently above their reorder threshold.'
                : 'Adjust your search or add a new SKU to the catalog.'}
            </p>
            {alertsOnly && (
              <button
                type="button"
                onClick={() => onToggleAlertsOnly(false)}
                className="mt-3 px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Show All Inventory
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Product &amp; Supplier</th>
                  <th className="py-3 px-4">SKU / Barcode</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Cost</th>
                  <th className="py-3 px-4 text-right">Price</th>
                  <th className="py-3 px-4 text-right">Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredProducts.map((product) => {
                  const out = product.stockQuantity === 0;
                  const low = !out && isLowStock(product);

                  return (
                    <tr key={product.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-5">
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Supplier: {product.supplierName ?? '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        <div>{product.sku}</div>
                        <div className="text-slate-400">{product.barcode}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {product.category}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {formatCurrency(product.costPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 tabular-nums">
                        {formatCurrency(product.price)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap">
                        {product.stockQuantity} {product.unit} / min {product.reorderThreshold}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        {out ? (
                          <span className="text-red-700">Out of Stock</span>
                        ) : low ? (
                          <span className="text-amber-700">Low Stock</span>
                        ) : (
                          <span className="text-emerald-700">In Stock</span>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setRestockTarget(product);
                              setRestockQty('12');
                              setRestockError(null);
                            }}
                            aria-label={`Receive restock for ${product.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <PackagePlus className="h-3.5 w-3.5" />
                            <span>Restock</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditProductModal(product)}
                            aria-label={`Edit ${product.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Restock History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Recent Restock Receipts
          </h3>
        </div>
        {restockOrders.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No restock receipts recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Product</th>
                  <th className="py-2.5 px-4">Supplier</th>
                  <th className="py-2.5 px-4">Note</th>
                  <th className="py-2.5 px-4 text-right">Qty Added</th>
                  <th className="py-2.5 px-5 text-right">Total Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {restockOrders.slice(0, 8).map((order) => (
                  <tr key={order.id}>
                    <td className="py-2.5 px-5 font-medium text-slate-900">
                      {order.productName}{' '}
                      <span className="font-mono text-slate-400">({order.sku})</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{order.supplierName ?? '—'}</td>
                    <td className="py-2.5 px-4 text-slate-500">{order.note ?? '—'}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-medium text-emerald-700 tabular-nums">
                      +{order.quantityAdded}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono text-slate-900 tabular-nums">
                      {formatCurrency(order.totalCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 id="product-modal-title" className="font-display text-base font-semibold text-slate-900">
                {editingProductId ? 'Edit Product' : 'Add Product'}
              </h3>
              <button
                type="button"
                aria-label="Close product modal"
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-5 space-y-4">
              {formError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="prd-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Product Name
                </label>
                <input
                  id="prd-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prd-sku" className="block text-xs font-medium text-slate-700 mb-1">
                    SKU
                  </label>
                  <input
                    id="prd-sku"
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="prd-barcode" className="block text-xs font-medium text-slate-700 mb-1">
                    Barcode
                  </label>
                  <input
                    id="prd-barcode"
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prd-category" className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <input
                    id="prd-category"
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="prd-unit" className="block text-xs font-medium text-slate-700 mb-1">
                    Unit
                  </label>
                  <input
                    id="prd-unit"
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="pcs, btl, bag..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="prd-cost" className="block text-xs font-medium text-slate-700 mb-1">
                    Cost ($)
                  </label>
                  <input
                    id="prd-cost"
                    type="number"
                    step="0.01"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="prd-price" className="block text-xs font-medium text-slate-700 mb-1">
                    Price ($)
                  </label>
                  <input
                    id="prd-price"
                    type="number"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="prd-stock" className="block text-xs font-medium text-slate-700 mb-1">
                    Stock
                  </label>
                  <input
                    id="prd-stock"
                    type="number"
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="prd-threshold" className="block text-xs font-medium text-slate-700 mb-1">
                    Min Alert
                  </label>
                  <input
                    id="prd-threshold"
                    type="number"
                    value={reorderThreshold}
                    onChange={(e) => setReorderThreshold(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prd-supplier" className="block text-xs font-medium text-slate-700 mb-1">
                  Supplier Name (optional)
                </label>
                <input
                  id="prd-supplier"
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Leave blank to clear"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receive Restock Modal */}
      {activeRestockProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restock-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 id="restock-modal-title" className="font-display text-base font-semibold text-slate-900">
                Receive Restock
              </h3>
              <button
                type="button"
                aria-label="Close restock modal"
                onClick={closeRestockModal}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRestock} className="p-5 space-y-4">
              <div className="text-sm font-medium text-slate-900">
                {activeRestockProduct.name}
                <span className="block text-xs font-normal text-slate-500 mt-0.5 tabular-nums">
                  Current stock: {activeRestockProduct.stockQuantity} {activeRestockProduct.unit} · Unit cost{' '}
                  {formatCurrency(activeRestockProduct.costPrice)}
                </span>
              </div>

              {restockError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                  {restockError}
                </div>
              )}

              <div>
                <label htmlFor="rst-qty" className="block text-xs font-medium text-slate-700 mb-1">
                  Quantity Received ({activeRestockProduct.unit})
                </label>
                <input
                  id="rst-qty"
                  type="number"
                  min={1}
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label htmlFor="rst-note" className="block text-xs font-medium text-slate-700 mb-1">
                  Delivery Note (optional)
                </label>
                <input
                  id="rst-note"
                  type="text"
                  value={restockNote}
                  onChange={(e) => setRestockNote(e.target.value)}
                  placeholder="PO number or delivery reference"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeRestockModal}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800"
                >
                  Confirm Restock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
