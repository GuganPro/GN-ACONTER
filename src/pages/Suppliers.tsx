import React, { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, BookOpen, CreditCard } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DataTable } from '../components/tables/DataTable';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { fmtINR, todayISO } from '../utils/format';
import type { Supplier, SupplierPayment } from '../types/database';

const supSchema = z.object({
  Supplier_ID: z.string().optional(),
  Shop_Name: z.string().min(1, 'Shop name is required'),
  Contact_Person: z.string().optional(),
  Phone_Number: z.string().optional(),
  Email: z.string().optional(),
  City: z.string().optional(),
  GSTIN: z.string().optional(),
  Address: z.string().optional(),
  Notes: z.string().optional(),
});

export const Suppliers: React.FC = () => {
  const { bundle, refreshData, notify } = useApp();
  const [tab, setTab] = useState<'suppliers' | 'payments'>('suppliers');
  const [supModal, setSupModal] = useState(false);
  const [payModal, setPayModal] = useState(false);
  const [ledgerData, setLedgerData] = useState<Awaited<ReturnType<typeof api.getSupplierLedger>> | null>(null);
  const [saving, setSaving] = useState(false);

  const [paySupId, setPaySupId] = useState('');
  const [payBillId, setPayBillId] = useState('AUTO');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payMode, setPayMode] = useState('UPI');
  const [payRef, setPayRef] = useState('');
  const [allowAdv, setAllowAdv] = useState(false);
  const [payNotes, setPayNotes] = useState('');

  const suppliers = bundle?.suppliers || [];
  const payments = bundle?.supplierPayments || [];
  const purchases = bundle?.purchases || [];

  const { register, handleSubmit, reset } = useForm<z.infer<typeof supSchema>>({
    resolver: zodResolver(supSchema),
  });

  const openAddSup = () => {
    reset({ Shop_Name: '', Contact_Person: '', Phone_Number: '', Email: '', City: '', GSTIN: '', Address: '', Notes: '' });
    setSupModal(true);
  };

  const onSaveSup = async (vals: z.infer<typeof supSchema>) => {
    setSaving(true);
    try {
      const res = await api.saveSupplier(vals);
      notify(res.message || 'Supplier saved');
      setSupModal(false);
      await refreshData();
    } catch (e) {
      notify((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openLedger = async (id: string) => {
    try {
      const res = await api.getSupplierLedger(id);
      setLedgerData(res);
    } catch (e) {
      notify((e as Error).message, 'error');
    }
  };

  const openPayModal = (preselectId?: string) => {
    setPaySupId(preselectId || suppliers[0]?.Supplier_ID || '');
    setPayBillId('AUTO');
    setPayAmount('');
    setPayDate(todayISO());
    setPayRef('');
    setAllowAdv(false);
    setPayNotes('');
    setPayModal(true);
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.saveSupplierPayment({
        Supplier_ID: paySupId,
        Purchase_ID: payBillId,
        Payment_Amount: Number(payAmount),
        Payment_Date: payDate,
        Payment_Mode: payMode,
        Transaction_Reference: payRef,
        Allow_Advance: allowAdv,
        Payment_Notes: payNotes,
      });
      notify(res.message || 'Payment recorded');
      setPayModal(false);
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const supCols: ColumnDef<Supplier, unknown>[] = [
    { accessorKey: 'Supplier_ID', header: 'ID', cell: ({ row }) => <strong>{row.original.Supplier_ID}</strong> },
    {
      accessorKey: 'Shop_Name',
      header: 'Shop Name',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold">{row.original.Shop_Name}</div>
          <div className="text-xs text-slate-500">{row.original.City}</div>
        </div>
      ),
    },
    { accessorKey: 'Phone_Number', header: 'Phone' },
    { accessorKey: 'Total_Purchases', header: 'Total Purchases', cell: ({ row }) => fmtINR(row.original.Total_Purchases) },
    { accessorKey: 'Total_Paid', header: 'Paid', cell: ({ row }) => <span className="font-semibold text-emerald-600">{fmtINR(row.original.Total_Paid)}</span> },
    {
      accessorKey: 'Outstanding_Balance',
      header: 'Pending Balance',
      cell: ({ row }) => <Badge variant={Number(row.original.Outstanding_Balance) > 0 ? 'danger' : 'success'}>{fmtINR(row.original.Outstanding_Balance)}</Badge>,
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex gap-1.5">
          <button onClick={() => openLedger(row.original.Supplier_ID)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700">
            <BookOpen className="h-3.5 w-3.5" /> Ledger
          </button>
          <button onClick={() => openPayModal(row.original.Supplier_ID)} className="inline-flex items-center gap-1 rounded-lg bg-royal-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-royal-700">
            <CreditCard className="h-3.5 w-3.5" /> Pay
          </button>
        </div>
      ),
    },
  ];

  const payCols: ColumnDef<SupplierPayment, unknown>[] = [
    { accessorKey: 'Payment_ID', header: 'Payment ID', cell: ({ row }) => <strong>{row.original.Payment_ID}</strong> },
    { accessorKey: 'Payment_Date', header: 'Date' },
    { accessorKey: 'Shop_Name', header: 'Supplier' },
    { accessorKey: 'Purchase_ID', header: 'Allocated Bills' },
    { accessorKey: 'Payment_Amount', header: 'Amount', cell: ({ row }) => <strong className="text-emerald-600">{fmtINR(row.original.Payment_Amount)}</strong> },
    { accessorKey: 'Payment_Mode', header: 'Mode' },
    { accessorKey: 'Transaction_Reference', header: 'Reference' },
  ];

  const dueBills = purchases.filter((p) => p.Supplier_ID === paySupId && Number(p.Outstanding_Amount) > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button onClick={() => setTab('suppliers')} className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${tab === 'suppliers' ? 'bg-royal-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}>
            Suppliers ({suppliers.length})
          </button>
          <button onClick={() => setTab('payments')} className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${tab === 'payments' ? 'bg-royal-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}>
            Payment Ledger ({payments.length})
          </button>
        </div>

        <div className="flex gap-2">
          <button onClick={() => openPayModal()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900">
            <CreditCard className="h-4 w-4" /> Record Payment
          </button>
          <button onClick={openAddSup} className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-royal-700">
            <Plus className="h-4 w-4" /> Add Supplier
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {tab === 'suppliers' ? (
          <DataTable data={suppliers} columns={supCols} searchPlaceholder="Search shop, city, phone..." />
        ) : (
          <DataTable data={payments.slice().reverse()} columns={payCols} searchPlaceholder="Search payment, shop, reference..." />
        )}
      </div>

      <Modal open={supModal} onClose={() => setSupModal(false)} title="Add Wholesale Supplier" footer={<><button onClick={() => setSupModal(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button form="supForm" type="submit" disabled={saving} className="rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Supplier'}</button></>}>
        <form id="supForm" onSubmit={handleSubmit(onSaveSup)} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-xs font-semibold">Shop Name *</label><input {...register('Shop_Name')} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Contact Person</label><input {...register('Contact_Person')} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Phone</label><input {...register('Phone_Number')} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">City</label><input {...register('City')} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">GSTIN</label><input {...register('GSTIN')} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Email</label><input {...register('Email')} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-xs font-semibold">Address</label><input {...register('Address')} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
        </form>
      </Modal>

      <Modal open={payModal} onClose={() => setPayModal(false)} title="Record Supplier Payment" footer={<><button onClick={() => setPayModal(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button form="payForm" type="submit" disabled={saving} className="rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Record Payment'}</button></>}>
        <form id="payForm" onSubmit={submitPayment} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-xs font-semibold">Payment Date *</label><input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Supplier *</label>
            <select value={paySupId} onChange={(e) => setPaySupId(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              {suppliers.map((s) => <option key={s.Supplier_ID} value={s.Supplier_ID}>{s.Shop_Name} (Due: {fmtINR(s.Outstanding_Balance)})</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Allocate to Bill</label>
            <select value={payBillId} onChange={(e) => setPayBillId(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              <option value="AUTO">Auto-allocate (Oldest Bills First)</option>
              {dueBills.map((b) => <option key={b.Purchase_ID} value={b.Purchase_ID}>{b.Purchase_ID} ({b.Invoice_Number}) - Due: {fmtINR(b.Outstanding_Amount)}</option>)}
            </select>
          </div>
          <div><label className="mb-1 block text-xs font-semibold">Payment Amount (₹) *</label><input type="number" step="0.01" min="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Payment Mode</label>
            <select value={payMode} onChange={(e) => setPayMode(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              <option>UPI</option><option>Bank Transfer</option><option>Cash</option><option>Other</option>
            </select>
          </div>
          <div><label className="mb-1 block text-xs font-semibold">Unique Transaction Ref</label><input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="UTR / Ref No." className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div className="sm:col-span-2 flex items-center gap-2 text-xs">
            <input type="checkbox" checked={allowAdv} onChange={(e) => setAllowAdv(e.target.checked)} id="advCheck" />
            <label htmlFor="advCheck">Allow Advance Payment (if exceeding outstanding balance)</label>
          </div>
          <div className="sm:col-span-2"><label className="mb-1 block text-xs font-semibold">Notes</label><input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
        </form>
      </Modal>

      <Modal open={Boolean(ledgerData)} onClose={() => setLedgerData(null)} title={ledgerData ? `Shop Ledger: ${ledgerData.supplier.Shop_Name}` : ''} size="xl">
        {ledgerData && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border p-3 dark:border-slate-800"><div className="text-xs text-slate-500">Total Purchases</div><div className="text-lg font-bold">{fmtINR(ledgerData.supplier.Total_Purchases)}</div></div>
              <div className="rounded-lg border p-3 dark:border-slate-800"><div className="text-xs text-slate-500">Amount Paid</div><div className="text-lg font-bold text-emerald-600">{fmtINR(ledgerData.supplier.Total_Paid)}</div></div>
              <div className="rounded-lg border p-3 dark:border-slate-800"><div className="text-xs text-slate-500">Pending Balance</div><div className="text-lg font-bold text-red-600">{fmtINR(ledgerData.supplier.Outstanding_Balance)}</div></div>
            </div>
            <div className="max-h-64 overflow-auto rounded-lg border dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800"><tr><th className="p-2">Date</th><th>Type</th><th>Reference</th><th>Debit (Bill)</th><th>Credit (Paid)</th></tr></thead>
                <tbody className="divide-y dark:divide-slate-800">
                  {ledgerData.timeline.map((t, i) => (
                    <tr key={i}><td className="p-2">{t.date}</td><td>{t.type}</td><td>{t.ref}</td><td>{t.debit ? fmtINR(t.debit) : '-'}</td><td>{t.credit ? fmtINR(t.credit) : '-'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
