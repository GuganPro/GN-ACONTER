import React, { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DataTable } from '../components/tables/DataTable';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { fmtINR, todayISO } from '../utils/format';
import type { Purchase } from '../types/database';

interface LineItem {
  Product_ID: string;
  Quantity: number;
  Unit_Cost: number;
}

export const Purchases: React.FC = () => {
  const { bundle, refreshData, notify } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const suppliers = bundle?.suppliers || [];
  const products = bundle?.products || [];
  const purchases = bundle?.purchases || [];

  const [purchaseDate, setPurchaseDate] = useState(todayISO());
  const [supplierId, setSupplierId] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [addCharges, setAddCharges] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [amountPaid, setAmountPaid] = useState(0);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<LineItem[]>([]);

  const [addingShop, setAddingShop] = useState(false);
  const [savingShop, setSavingShop] = useState(false);
  const [newShopName, setNewShopName] = useState('');
  const [newShopPhone, setNewShopPhone] = useState('');
  const [newShopCity, setNewShopCity] = useState('');

  const openModal = () => {
    if (!products.length) {
      notify('Add at least one Product first.', 'error');
      return;
    }
    setPurchaseDate(todayISO());
    setSupplierId(suppliers[0]?.Supplier_ID || '');
    setAddingShop(suppliers.length === 0);
    setNewShopName('');
    setNewShopPhone('');
    setNewShopCity('');
    setInvoiceNo('');
    setAddCharges(0);
    setDiscount(0);
    setAmountPaid(0);
    setNotes('');
    setLines([{ Product_ID: products[0].Product_ID, Quantity: 1, Unit_Cost: Number(products[0].Default_Purchase_Price) || 0 }]);
    setModalOpen(true);
  };

  const handleQuickAddShop = async () => {
    if (!newShopName.trim()) {
      notify('Shop name is required.', 'error');
      return;
    }
    setSavingShop(true);
    try {
      const res = await api.saveSupplier({
        Shop_Name: newShopName.trim(),
        Phone_Number: newShopPhone.trim(),
        City: newShopCity.trim(),
      });
      await refreshData();
      if (typeof res.supplierId === 'string' && res.supplierId) {
        setSupplierId(res.supplierId);
      }
      setNewShopName('');
      setNewShopPhone('');
      setNewShopCity('');
      setAddingShop(false);
      notify(res.message || 'Shop added and selected');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingShop(false);
    }
  };

  const subtotal = lines.reduce((s, l) => s + l.Quantity * l.Unit_Cost, 0);
  const grandTotal = subtotal + Number(addCharges) - Number(discount);
  const remaining = Math.max(0, grandTotal - Number(amountPaid));

  const submitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      notify('Please select or add a Shop first.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await api.savePurchase({
        Purchase_Date: purchaseDate,
        Supplier_ID: supplierId,
        Invoice_Number: invoiceNo,
        Payment_Mode: paymentMode,
        Additional_Charges: addCharges,
        Discount: discount,
        Amount_Paid: amountPaid,
        Notes: notes,
        items: lines,
      });
      notify(res.message || 'Purchase saved');
      setModalOpen(false);
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const cols: ColumnDef<Purchase, unknown>[] = [
    { accessorKey: 'Purchase_ID', header: 'ID', cell: ({ row }) => <strong>{row.original.Purchase_ID}</strong> },
    { accessorKey: 'Purchase_Date', header: 'Date' },
    { accessorKey: 'Invoice_Number', header: 'Invoice' },
    { accessorKey: 'Shop_Name', header: 'Supplier' },
    { accessorKey: 'Grand_Total', header: 'Grand Total', cell: ({ row }) => <strong>{fmtINR(row.original.Grand_Total)}</strong> },
    { accessorKey: 'Amount_Paid', header: 'Paid', cell: ({ row }) => fmtINR(row.original.Amount_Paid) },
    { accessorKey: 'Outstanding_Amount', header: 'Due', cell: ({ row }) => fmtINR(row.original.Outstanding_Amount) },
    {
      accessorKey: 'Payment_Status',
      header: 'Status',
      cell: ({ row }) => (
        <Badge variant={row.original.Payment_Status === 'Paid' ? 'success' : row.original.Payment_Status === 'Partial' ? 'warning' : 'danger'}>
          {row.original.Payment_Status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold">Stock Purchase Invoices</h2>
        <button onClick={openModal} className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-royal-700">
          <Plus className="h-4 w-4" /> New Purchase
        </button>
      </div>

      <DataTable data={purchases.slice().reverse()} columns={cols} searchPlaceholder="Search invoice, supplier..." />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Stock Purchase"
        size="lg"
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
            <button form="purForm" type="submit" disabled={saving} className="rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white">
              {saving ? 'Saving...' : 'Save Purchase & Add Stock'}
            </button>
          </>
        }
      >
        <form id="purForm" onSubmit={submitPurchase} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-xs font-semibold">Purchase Date *</label><input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-semibold">Shop / Supplier *</label>
                <button
                  type="button"
                  onClick={() => setAddingShop((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-royal-600 hover:underline dark:text-royal-400"
                >
                  <Plus className="h-3.5 w-3.5" /> {addingShop ? 'Close' : 'Add Shop'}
                </button>
              </div>
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                {!suppliers.length && <option value="">-- Add a shop below --</option>}
                {suppliers.map((s) => <option key={s.Supplier_ID} value={s.Supplier_ID}>{s.Shop_Name}{s.City ? ` (${s.City})` : ''}</option>)}
              </select>
            </div>
            {addingShop && (
              <div className="sm:col-span-2 rounded-xl border border-royal-200 bg-royal-50/50 p-3 dark:border-royal-800 dark:bg-royal-900/20">
                <div className="mb-2 text-xs font-bold text-royal-700 dark:text-royal-300">Quick Add Regular Shop</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    value={newShopName}
                    onChange={(e) => setNewShopName(e.target.value)}
                    placeholder="Shop Name *"
                    className="rounded-lg border px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    value={newShopPhone}
                    onChange={(e) => setNewShopPhone(e.target.value)}
                    placeholder="Phone Number"
                    className="rounded-lg border px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    value={newShopCity}
                    onChange={(e) => setNewShopCity(e.target.value)}
                    placeholder="City"
                    className="rounded-lg border px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingShop(false)}
                    className="rounded-lg border px-3 py-1 text-xs font-medium dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingShop}
                    onClick={handleQuickAddShop}
                    className="rounded-lg bg-royal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-royal-700 disabled:opacity-60"
                  >
                    {savingShop ? 'Saving...' : 'Save & Select Shop'}
                  </button>
                </div>
              </div>
            )}
            <div><label className="mb-1 block text-xs font-semibold">Invoice Number *</label><input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} required placeholder="INV-001" className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Payment Mode</label>
              <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option>UPI</option><option>Bank Transfer</option><option>Cash</option><option>Credit</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-500">Products</span>
              <button
                type="button"
                onClick={() => setLines([...lines, { Product_ID: products[0].Product_ID, Quantity: 1, Unit_Cost: Number(products[0].Default_Purchase_Price) || 0 }])}
                className="rounded-lg border px-2.5 py-1 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
              >
                + Add Line
              </button>
            </div>
            {lines.map((l, idx) => (
              <div key={idx} className="grid grid-cols-12 items-center gap-2">
                <select
                  value={l.Product_ID}
                  onChange={(e) => {
                    const prod = products.find((p) => p.Product_ID === e.target.value);
                    const next = [...lines];
                    next[idx] = { ...l, Product_ID: e.target.value, Unit_Cost: Number(prod?.Default_Purchase_Price) || 0 };
                    setLines(next);
                  }}
                  className="col-span-5 rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {products.map((p) => <option key={p.Product_ID} value={p.Product_ID}>{p.Product_Name}</option>)}
                </select>
                <input
                  type="number"
                  min={1}
                  value={l.Quantity}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].Quantity = Number(e.target.value) || 1;
                    setLines(next);
                  }}
                  className="col-span-2 rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  type="number"
                  step="0.01"
                  value={l.Unit_Cost}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].Unit_Cost = Number(e.target.value) || 0;
                    setLines(next);
                  }}
                  className="col-span-2 rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <div className="col-span-2 text-right text-xs font-bold">{fmtINR(l.Quantity * l.Unit_Cost)}</div>
                <button type="button" onClick={() => lines.length > 1 && setLines(lines.filter((_, i) => i !== idx))} className="col-span-1 text-red-500">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div><label className="mb-1 block text-xs font-semibold">Add. Charges (₹)</label><input type="number" step="0.01" value={addCharges} onChange={(e) => setAddCharges(Number(e.target.value))} className="w-full rounded-lg border px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
            <div><label className="mb-1 block text-xs font-semibold">Discount (₹)</label><input type="number" step="0.01" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="w-full rounded-lg border px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
            <div><label className="mb-1 block text-xs font-semibold">Amount Paid (₹)</label><input type="number" step="0.01" value={amountPaid} onChange={(e) => setAmountPaid(Number(e.target.value))} className="w-full rounded-lg border px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
            <div><label className="mb-1 block text-xs font-semibold">Notes</label><input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          </div>

          <div className="rounded-xl bg-royal-50 p-3 text-sm dark:bg-royal-600/20">
            Subtotal: <strong>{fmtINR(subtotal)}</strong> | Grand Total: <strong>{fmtINR(grandTotal)}</strong> | Remaining: <strong className="text-red-600">{fmtINR(remaining)}</strong>
          </div>
        </form>
      </Modal>
    </div>
  );
};
