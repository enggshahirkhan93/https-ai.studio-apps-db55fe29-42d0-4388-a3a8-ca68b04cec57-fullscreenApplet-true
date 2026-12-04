import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInvoicesCsv,
  completeSaleState,
  computeDailyCashFlow,
  generateInvoiceNumber,
  recordCustomerPaymentState,
  receiveRestockState,
  upsertCustomerState,
  upsertExpenseState,
  upsertProductState,
} from './martpulse';
import { createSeedStoreState } from './seedData';

test('generateInvoiceNumber produces sequential collision-free IDs per day', () => {
  const fixedDate = new Date('2026-12-03T10:00:00Z');
  const existing = [
    { invoiceNumber: 'MP-20261203-0001' },
    { invoiceNumber: 'MP-20261203-0009' },
    { invoiceNumber: 'MP-20261202-0042' },
  ];
  assert.equal(generateInvoiceNumber(existing, fixedDate), 'MP-20261203-0010');
});

test('completeSaleState deducts inventory, records invoice, and updates credit balance', () => {
  const seed = createSeedStoreState(new Date('2026-12-03T14:00:00Z'));
  const milkBefore = seed.products.find((p) => p.id === 'prd-1')!;
  const elenaBefore = seed.customers.find((c) => c.id === 'cus-1')!;

  const res = completeSaleState(seed, {
    cart: [{ productId: 'prd-1', quantity: 2 }],
    paymentMethod: 'credit',
    customerId: 'cus-1',
    now: new Date('2026-12-03T14:30:00Z'),
  });

  assert.equal(res.ok, true);
  assert.ok(res.data);

  const milkAfter = res.data.nextState.products.find((p) => p.id === 'prd-1')!;
  const elenaAfter = res.data.nextState.customers.find((c) => c.id === 'cus-1')!;

  assert.equal(milkAfter.stockQuantity, milkBefore.stockQuantity - 2);
  assert.equal(elenaAfter.creditBalance, Number((elenaBefore.creditBalance + 10.98).toFixed(2)));
  assert.equal(res.data.invoice.subtotal, 10.98);
});

test('completeSaleState rejects store credit without customer and over-stock quantities', () => {
  const seed = createSeedStoreState(new Date('2026-12-03T14:00:00Z'));

  const missingCustomer = completeSaleState(seed, {
    cart: [{ productId: 'prd-1', quantity: 1 }],
    paymentMethod: 'credit',
  });
  assert.equal(missingCustomer.ok, false);
  assert.match(missingCustomer.error ?? '', /customer/i);

  const overStock = completeSaleState(seed, {
    cart: [{ productId: 'prd-2', quantity: 99 }],
    paymentMethod: 'cash',
  });
  assert.equal(overStock.ok, false);
  assert.match(overStock.error ?? '', /insufficient stock/i);
});

test('upsertProductState, upsertCustomerState, and upsertExpenseState clear optional fields when emptied', () => {
  const seed = createSeedStoreState(new Date('2026-12-03T14:00:00Z'));

  const pRes = upsertProductState(seed, {
    id: 'prd-1',
    name: 'Organic Whole Milk (1 Gal)',
    sku: 'DRY-101',
    barcode: '890101',
    category: 'Dairy',
    price: 5.49,
    costPrice: 3.6,
    stockQuantity: 24,
    reorderThreshold: 8,
    unit: 'btl',
    supplierName: '   ',
  });
  assert.equal(pRes.ok, true);
  assert.equal(
    pRes.data!.nextState.products.find((p) => p.id === 'prd-1')!.supplierName,
    undefined
  );

  const cRes = upsertCustomerState(seed, {
    id: 'cus-1',
    name: 'Elena Rostova',
    phone: '(555) 234-8810',
    email: '',
    notes: '  ',
  });
  assert.equal(cRes.ok, true);
  const updatedCustomer = cRes.data!.nextState.customers.find((c) => c.id === 'cus-1')!;
  assert.equal(updatedCustomer.email, undefined);
  assert.equal(updatedCustomer.notes, undefined);

  const eRes = upsertExpenseState(seed, {
    id: 'exp-seed-1',
    title: 'Morning Ice & Cold-Pack Delivery',
    category: 'Store Supplies',
    amount: 24.5,
    vendor: '',
    note: '',
  });
  assert.equal(eRes.ok, true);
  const updatedExpense = eRes.data!.nextState.expenses.find((e) => e.id === 'exp-seed-1')!;
  assert.equal(updatedExpense.vendor, undefined);
  assert.equal(updatedExpense.note, undefined);
});

test('receiveRestockState increments stock and recordCustomerPaymentState reduces balance', () => {
  const seed = createSeedStoreState(new Date('2026-12-03T14:00:00Z'));
  const sourdoughBefore = seed.products.find((p) => p.id === 'prd-2')!;
  const restockRes = receiveRestockState(seed, {
    productId: 'prd-2',
    quantityAdded: 12,
    note: 'Afternoon delivery',
  });
  assert.equal(restockRes.ok, true);
  assert.equal(
    restockRes.data!.nextState.products.find((p) => p.id === 'prd-2')!.stockQuantity,
    sourdoughBefore.stockQuantity + 12
  );

  const payRes = recordCustomerPaymentState(restockRes.data!.nextState, {
    customerId: 'cus-1',
    amount: 20.0,
    method: 'cash',
  });
  assert.equal(payRes.ok, true);
  assert.equal(
    payRes.data!.nextState.customers.find((c) => c.id === 'cus-1')!.creditBalance,
    44.5
  );
});

test('computeDailyCashFlow calculates drawer cash and sales breakdown accurately', () => {
  const ref = new Date('2026-12-03T16:00:00Z');
  const seed = createSeedStoreState(ref);
  const statement = computeDailyCashFlow(seed, 'today', ref);

  // Today's seed: openingFloat=250, cashSales=17.23, cardSales=26.35, creditSales=37.48,
  // cash creditCollection=40.00, operatingExpenses=24.50
  assert.equal(statement.cashSales, 17.23);
  assert.equal(statement.cardSales, 26.35);
  assert.equal(statement.creditSales, 37.48);
  assert.equal(statement.creditCollections, 40.0);
  assert.equal(statement.operatingExpenses, 24.5);
  assert.equal(statement.netDrawerCash, 282.73);

  const justAfterMidnight = new Date(2026, 11, 4, 0, 5, 0);
  const midnightSeed = createSeedStoreState(justAfterMidnight);
  const midnightStatement = computeDailyCashFlow(midnightSeed, 'today', justAfterMidnight);
  assert.equal(midnightStatement.invoiceCount, 3);
  assert.equal(midnightStatement.totalGrossSales, 81.06);
});

test('buildInvoicesCsv formats CSV with escaping', () => {
  const seed = createSeedStoreState(new Date('2026-12-03T16:00:00Z'));
  const csv = buildInvoicesCsv(seed.invoices.slice(0, 1));
  assert.match(csv, /Invoice Number,Date,Customer/);
  assert.match(csv, /"Walk-in Customer"/);
});
