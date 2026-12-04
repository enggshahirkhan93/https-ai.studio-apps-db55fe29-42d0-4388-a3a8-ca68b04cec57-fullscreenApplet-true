import { Camera, CameraOff, Minus, Plus, ScanBarcode, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { calculateCartSummary, formatCurrency, type OperationResult } from '../lib/martpulse';
import type {
  CartItem,
  Customer,
  PaymentMethod,
  Product,
  SaleInvoice,
} from '../types/store';

interface ScannerPosScreenProps {
  products: Product[];
  customers: Customer[];
  cart: CartItem[];
  onAddToCart: (productId: string, delta?: number) => OperationResult<void>;
  onSetCartQuantity: (productId: string, quantity: number) => OperationResult<void>;
  onClearCart: () => void;
  onCompleteSale: (input: {
    paymentMethod: PaymentMethod;
    customerId?: string;
  }) => OperationResult<SaleInvoice>;
  onInspectInvoice: (invoice: SaleInvoice) => void;
}

export function ScannerPosScreen({
  products,
  customers,
  cart,
  onAddToCart,
  onSetCartQuantity,
  onClearCart,
  onCompleteSale,
  onInspectInvoice,
}: ScannerPosScreenProps) {
  const [barcodeQuery, setBarcodeQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [customerId, setCustomerId] = useState<string>('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMessage, setCameraMessage] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [lastInvoice, setLastInvoice] = useState<SaleInvoice | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, products, searchQuery]);

  const cartSummary = useMemo(() => calculateCartSummary(cart, products), [cart, products]);

  // Camera hardware stream lifecycle: cleanly stops all MediaStream tracks on close or unmount
  useEffect(() => {
    if (!cameraOpen) {
      setCameraMessage(null);
      return;
    }

    let cancelled = false;
    let activeStream: MediaStream | null = null;
    let scanTimer: number | null = null;

    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraMessage('Camera API unavailable in this browser. Use barcode input or quick scan.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        activeStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraMessage('Camera active. Point at a barcode or use manual barcode entry.');

        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts?: { formats?: string[] }) => {
              detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
            };
          }
        ).BarcodeDetector;

        if (BarcodeDetectorCtor) {
          const detector = new BarcodeDetectorCtor({
            formats: ['ean_13', 'ean_8', 'upc_a', 'code_128'],
          });
          scanTimer = window.setInterval(async () => {
            if (cancelled || !videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              const firstCode = codes[0]?.rawValue?.trim();
              if (firstCode) {
                const match = products.find(
                  (p) => p.barcode === firstCode || p.sku.toLowerCase() === firstCode.toLowerCase()
                );
                if (match) {
                  const res = onAddToCart(match.id, 1);
                  if (!res.ok) setFeedbackError(res.error ?? null);
                  else setFeedbackError(null);
                }
              }
            } catch {
              // Ignore transient frame decode failures
            }
          }, 800);
        }
      } catch {
        if (!cancelled) {
          setCameraMessage(
            'Camera access blocked or not detected. Enter barcode numbers directly above.'
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (scanTimer !== null) {
        window.clearInterval(scanTimer);
      }
      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [cameraOpen, onAddToCart, products]);

  const handleBarcodeSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const code = barcodeQuery.trim();
    if (!code) {
      setFeedbackError('Enter or scan a barcode or SKU first.');
      return;
    }

    const match = products.find(
      (p) =>
        p.barcode.toLowerCase() === code.toLowerCase() ||
        p.sku.toLowerCase() === code.toLowerCase()
    );

    if (!match) {
      setFeedbackError(`No product found matching barcode or SKU "${code}".`);
      return;
    }

    const result = onAddToCart(match.id, 1);
    if (!result.ok) {
      setFeedbackError(result.error ?? 'Could not add item.');
      return;
    }
    setFeedbackError(null);
    setLastInvoice(null);
    setBarcodeQuery('');
  };

  const handleCheckout = () => {
    const result = onCompleteSale({
      paymentMethod,
      customerId: customerId || undefined,
    });
    if (!result.ok || !result.data) {
      setFeedbackError(result.error ?? 'Unable to complete sale.');
      return;
    }
    setFeedbackError(null);
    setLastInvoice(result.data);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Barcode Scanner & Catalog */}
      <section className="xl:col-span-7 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <form onSubmit={handleBarcodeSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <label htmlFor="pos-barcode-input" className="sr-only">
                Scan or enter barcode or SKU
              </label>
              <ScanBarcode className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="pos-barcode-input"
                type="text"
                value={barcodeQuery}
                onChange={(e) => setBarcodeQuery(e.target.value)}
                placeholder="Barcode or SKU (e.g. 890101)"
                className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Add Barcode
            </button>

            <button
              type="button"
              onClick={() => setCameraOpen((prev) => !prev)}
              aria-pressed={cameraOpen}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                cameraOpen
                  ? 'border-teal-700 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cameraOpen ? (
                <>
                  <CameraOff className="h-4 w-4 shrink-0" />
                  <span>Close Camera</span>
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4 shrink-0" />
                  <span>Camera Scanner</span>
                </>
              )}
            </button>
          </form>

          {cameraOpen && (
            <div
              data-testid="camera-scanner-panel"
              className="border border-slate-200 rounded-lg bg-slate-950 text-slate-100 p-3 space-y-2"
            >
              <div className="relative h-44 w-full rounded bg-slate-900 overflow-hidden flex items-center justify-center">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-slate-950/80 px-3 py-1.5 text-xs text-slate-200">
                  {cameraMessage ?? 'Initializing camera scanner...'}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <div className="relative flex-1">
              <label htmlFor="pos-catalog-search" className="sr-only">
                Search catalog
              </label>
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="pos-catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter items by name, SKU, or barcode..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm font-medium text-slate-700">No matching catalog items</p>
            <p className="text-xs text-slate-500 mt-1">
              Clear your search filter or check another category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredProducts.map((product) => {
              const inCartQty = cart.find((c) => c.productId === product.id)?.quantity ?? 0;
              const outOfStock = product.stockQuantity <= 0;
              const lowStock =
                product.stockQuantity > 0 && product.stockQuantity <= product.reorderThreshold;

              return (
                <div
                  key={product.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono">{product.sku}</span>
                      <span>{product.category}</span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-slate-900 leading-snug">
                      {product.name}
                    </h3>
                    <div className="mt-2 flex items-baseline justify-between gap-2">
                      <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(product.price)}
                      </span>
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          outOfStock
                            ? 'text-red-700'
                            : lowStock
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {outOfStock
                          ? 'Out of stock'
                          : `${product.stockQuantity} ${product.unit} left`}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => {
                      const res = onAddToCart(product.id, 1);
                      if (!res.ok) setFeedbackError(res.error ?? null);
                      else {
                        setFeedbackError(null);
                        setLastInvoice(null);
                      }
                    }}
                    aria-label={`Add ${product.name} to cart`}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      outOfStock
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200'
                    }`}
                  >
                    {inCartQty > 0 ? `Add Another (${inCartQty} in cart)` : 'Add to Cart'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Checkout Cart */}
      <aside className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden xl:sticky xl:top-6">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Current Checkout
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {cartSummary.itemCount} {cartSummary.itemCount === 1 ? 'item' : 'items'}
            </p>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onClearCart();
                setFeedbackError(null);
              }}
              className="text-xs font-medium text-slate-500 hover:text-red-700 transition-colors whitespace-nowrap"
            >
              Clear Cart
            </button>
          )}
        </div>

        <div className="p-5 space-y-5">
          {lastInvoice && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-emerald-900">
                  Sale Completed · {lastInvoice.invoiceNumber}
                </p>
                <p className="text-xs text-emerald-800 mt-0.5 tabular-nums">
                  {formatCurrency(lastInvoice.subtotal)} ({lastInvoice.paymentMethod})
                </p>
              </div>
              <button
                type="button"
                onClick={() => onInspectInvoice(lastInvoice)}
                className="px-3 py-1.5 rounded-md bg-white border border-emerald-300 text-xs font-medium text-emerald-900 hover:bg-emerald-100 whitespace-nowrap shrink-0"
              >
                View Receipt
              </button>
            </div>
          )}

          {feedbackError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800"
            >
              {feedbackError}
            </div>
          )}

          {cartSummary.lines.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm font-medium text-slate-600">Cart is empty</p>
              <p className="text-xs text-slate-500 mt-1">
                Scan a barcode or select products from the catalog.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
              {cartSummary.lines.map(({ item, product, lineTotal }) => (
                <li key={product.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {product.name}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {formatCurrency(product.price)} × {item.quantity}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${product.name}`}
                      onClick={() => {
                        onAddToCart(product.id, -1);
                        setFeedbackError(null);
                      }}
                      className="h-8 w-8 rounded-md border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${product.name}`}
                      onClick={() => {
                        const res = onAddToCart(product.id, 1);
                        if (!res.ok) setFeedbackError(res.error ?? null);
                        else setFeedbackError(null);
                      }}
                      className="h-8 w-8 rounded-md border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${product.name}`}
                      onClick={() => {
                        onSetCartQuantity(product.id, 0);
                        setFeedbackError(null);
                      }}
                      className="h-8 w-8 rounded-md flex items-center justify-center text-slate-400 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="w-20 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                    {formatCurrency(lineTotal)}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Customer & Payment Method */}
          <div className="space-y-4 border-t border-slate-200 pt-4">
            <div>
              <label
                htmlFor="pos-customer-select"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Customer Account
              </label>
              <select
                id="pos-customer-select"
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  setFeedbackError(null);
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Credit: {formatCurrency(c.creditBalance)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                Payment Method
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'cash', label: 'Cash' },
                    { id: 'card', label: 'Card' },
                    { id: 'credit', label: 'Store Credit' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(option.id);
                      setFeedbackError(null);
                    }}
                    className={`py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      paymentMethod === option.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Totals & Primary Action */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Estimated Margin</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(Math.max(0, cartSummary.subtotal - cartSummary.totalCost))}
              </span>
            </div>
            <div className="flex items-center justify-between text-base font-semibold text-slate-900">
              <span>Total Due</span>
              <span className="font-mono text-xl tabular-nums">
                {formatCurrency(cartSummary.subtotal)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="w-full py-3 px-4 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              Complete Sale
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
