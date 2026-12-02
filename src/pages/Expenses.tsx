import React, { useMemo, useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Plus, Tags } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DataTable } from '../components/tables/DataTable';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { fmtINR, todayISO, fileToBase64 } from '../utils/format';
import type { Expense } from '../types/database';

export const Expenses: React.FC = () => {
  const { bundle, refreshData, notify } = useApp();
  const [catFilter, setCatFilter] = useState('');
  const [expModal, setExpModal] = useState(false);
  const [catModal, setCatModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const expenses = bundle?.expenses || [];
  const categories = bundle?.expenseCategories || [];
  const filtered = useMemo(() => (catFilter ? expenses.filter((e) => e.Expense_Category === catFilter) : expenses), [expenses, catFilter]);

  const [expDate, setExpDate] = useState(todayISO());
  const [expCat, setExpCat] = useState('');
  const [desc, setDesc] = useState('');
  const [shop, setShop] = useState('');
  const [qty, setQty] = useState(1);
  const [unit, setUnit] = useState('Pcs');
  const [unitPrice, setUnitPrice] = useState(0);
  const [totalAmt, setTotalAmt] = useState(0);
  const [payMode, setPayMode] = useState('Cash');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const openExp = () => {
    setExpDate(todayISO());
    setExpCat(categories[0]?.Category_Name || 'Packing Tape');
    setDesc('');
    setShop('');
    setQty(1);
    setUnit('Pcs');
    setUnitPrice(0);
    setTotalAmt(0);
    setReceiptFile(null);
    setExpModal(true);
  };

  const submitExp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let receiptUrl = '';
      if (receiptFile) {
        const b64 = await fileToBase64(receiptFile);
        const up = await api.uploadFileToDrive(b64, receiptFile.name, receiptFile.type, 'Receipts');
        receiptUrl = up.url;
      }
      const res = await api.saveExpense({
        Expense_Date: expDate,
        Expense_Category: expCat,
        Description: desc,
        Supplier_Shop: shop,
        Quantity: qty,
        Unit: unit,
        Unit_Price: unitPrice,
        Total_Amount: totalAmt,
        Payment_Mode: payMode,
        Receipt_URL: receiptUrl,
      });
      notify(res.message || 'Expense recorded');
      setExpModal(false);
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitCat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.saveExpenseCategory({ Category_Name: newCatName, Description: newCatDesc });
      notify(res.message || 'Category added');
      setNewCatName('');
      setNewCatDesc('');
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const cols: ColumnDef<Expense, unknown>[] = [
    { accessorKey: 'Expense_ID', header: 'ID', cell: ({ row }) => <strong>{row.original.Expense_ID}</strong> },
    { accessorKey: 'Expense_Date', header: 'Date' },
    { accessorKey: 'Expense_Category', header: 'Category', cell: ({ row }) => <Badge variant="info">{row.original.Expense_Category}</Badge> },
    { accessorKey: 'Description', header: 'Description' },
    {
      id: 'qtyPrice',
      header: 'Qty x Price',
      cell: ({ row }) => `${row.original.Quantity} ${row.original.Unit} x ${fmtINR(row.original.Unit_Price)}`,
    },
    { accessorKey: 'Total_Amount', header: 'Total', cell: ({ row }) => <strong>{fmtINR(row.original.Total_Amount)}</strong> },
    { accessorKey: 'Payment_Mode', header: 'Mode' },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c.Category_ID}>{c.Category_Name}</option>)}
        </select>
        <div className="flex gap-2">
          <button onClick={() => setCatModal(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold dark:border-slate-700">
            <Tags className="h-4 w-4" /> Categories
          </button>
          <button onClick={openExp} className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-royal-700">
            <Plus className="h-4 w-4" /> Add Expense
          </button>
        </div>
      </div>

      <DataTable data={filtered.slice().reverse()} columns={cols} searchPlaceholder="Search expense description, category..." />

      <Modal open={expModal} onClose={() => setExpModal(false)} title="Add Business Expense" footer={<><button onClick={() => setExpModal(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button form="expForm" type="submit" disabled={saving} className="rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Expense'}</button></>}>
        <form id="expForm" onSubmit={submitExp} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-xs font-semibold">Date *</label><input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Category *</label>
            <select value={expCat} onChange={(e) => setExpCat(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              {categories.map((c) => <option key={c.Category_ID}>{c.Category_Name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2"><label className="mb-1 block text-xs font-semibold">Description *</label><input value={desc} onChange={(e) => setDesc(e.target.value)} required placeholder="10 rolls packing tape" className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Shop / Vendor</label><input value={shop} onChange={(e) => setShop(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Payment Mode</label>
            <select value={payMode} onChange={(e) => setPayMode(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              <option>Cash</option><option>UPI</option><option>Bank Transfer</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Quantity</label>
            <input type="number" step="0.01" value={qty} onChange={(e) => { const q = Number(e.target.value) || 0; setQty(q); setTotalAmt(q * unitPrice); }} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div><label className="mb-1 block text-xs font-semibold">Unit</label><input value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Unit Price (₹)</label>
            <input type="number" step="0.01" value={unitPrice} onChange={(e) => { const p = Number(e.target.value) || 0; setUnitPrice(p); setTotalAmt(qty * p); }} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div><label className="mb-1 block text-xs font-semibold">Total Amount (₹) *</label><input type="number" step="0.01" value={totalAmt} onChange={(e) => setTotalAmt(Number(e.target.value) || 0)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-xs font-semibold">Receipt Image (Private Drive)</label><input type="file" accept="image/*" onChange={(e) => setReceiptFile(e.target.files?.[0] || null)} className="w-full rounded-lg border px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
        </form>
      </Modal>

      <Modal open={catModal} onClose={() => setCatModal(false)} title="Manage Expense Categories">
        <form onSubmit={submitCat} className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} required placeholder="New Category Name" className="rounded-lg border px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
          <input value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} placeholder="Description" className="rounded-lg border px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
          <button type="submit" disabled={saving} className="rounded-lg bg-royal-600 px-3 py-1.5 text-sm font-semibold text-white">Add Category</button>
        </form>
        <div className="max-h-56 overflow-auto rounded-lg border dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800"><tr><th className="p-2">ID</th><th>Category</th><th>Status</th></tr></thead>
            <tbody className="divide-y dark:divide-slate-800">
              {categories.map((c) => <tr key={c.Category_ID}><td className="p-2">{c.Category_ID}</td><td className="font-semibold">{c.Category_Name}</td><td>{c.Default_Status}</td></tr>)}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
};
