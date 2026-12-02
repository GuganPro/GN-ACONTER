import React, { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DataTable } from '../components/tables/DataTable';
import { Modal } from '../components/common/Modal';
import { fmtINR, todayISO } from '../utils/format';
import type { Settlement } from '../types/database';

export const Settlements: React.FC = () => {
  const { bundle, refreshData, notify } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [platform, setPlatform] = useState('Meesho');
  const [date, setDate] = useState(todayISO());
  const [ref, setRef] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [gross, setGross] = useState(0);
  const [fees, setFees] = useState(0);
  const [ship, setShip] = useState(0);
  const [refunds, setRefunds] = useState(0);
  const [other, setOther] = useState(0);
  const [bankCredit, setBankCredit] = useState(0);

  const settlements = bundle?.settlements || [];

  const submitSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.saveSettlement({
        Platform: platform,
        Settlement_Date: date,
        Settlement_Reference: ref,
        Bank_Reference: bankRef,
        Gross_Order_Value: gross,
        Marketplace_Fees: fees,
        Shipping_Deductions: ship,
        Refunds: refunds,
        Other_Deductions: other,
        Actual_Bank_Credit: bankCredit,
      });
      notify(res.message || 'Settlement saved');
      setModalOpen(false);
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const cols: ColumnDef<Settlement, unknown>[] = [
    { accessorKey: 'Settlement_ID', header: 'ID', cell: ({ row }) => <strong>{row.original.Settlement_ID}</strong> },
    { accessorKey: 'Platform', header: 'Platform' },
    { accessorKey: 'Settlement_Date', header: 'Date' },
    { accessorKey: 'Settlement_Reference', header: 'Ref' },
    { accessorKey: 'Gross_Order_Value', header: 'Gross', cell: ({ row }) => fmtINR(row.original.Gross_Order_Value) },
    { accessorKey: 'Net_Settlement', header: 'Net Calc', cell: ({ row }) => fmtINR(row.original.Net_Settlement) },
    { accessorKey: 'Actual_Bank_Credit', header: 'Bank Credit', cell: ({ row }) => <strong>{fmtINR(row.original.Actual_Bank_Credit)}</strong> },
    {
      accessorKey: 'Difference',
      header: 'Diff',
      cell: ({ row }) => (
        <span className={Number(row.original.Difference) === 0 ? 'text-emerald-600' : 'text-red-600'}>
          {fmtINR(row.original.Difference)}
        </span>
      ),
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold">Marketplace Bank Settlements</h2>
        <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-royal-700">
          <Plus className="h-4 w-4" /> Record Settlement
        </button>
      </div>
      <DataTable data={settlements.slice().reverse()} columns={cols} searchPlaceholder="Search platform, settlement ref..." />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Marketplace Settlement" size="lg" footer={<><button onClick={() => setModalOpen(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button form="setForm" type="submit" disabled={saving} className="rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Settlement'}</button></>}>
        <form id="setForm" onSubmit={submitSettlement} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-xs font-semibold">Platform *</label><select value={platform} onChange={(e) => setPlatform(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"><option>Meesho</option><option>Amazon</option><option>Flipkart</option></select></div>
          <div><label className="mb-1 block text-xs font-semibold">Settlement Date *</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Settlement Reference *</label><input value={ref} onChange={(e) => setRef(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Bank Reference</label><input value={bankRef} onChange={(e) => setBankRef(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Gross Order Value (₹)</label><input type="number" step="0.01" value={gross} onChange={(e) => setGross(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Marketplace Fees (₹)</label><input type="number" step="0.01" value={fees} onChange={(e) => setFees(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Shipping Deductions (₹)</label><input type="number" step="0.01" value={ship} onChange={(e) => setShip(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Refunds (₹)</label><input type="number" step="0.01" value={refunds} onChange={(e) => setRefunds(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Other Deductions (₹)</label><input type="number" step="0.01" value={other} onChange={(e) => setOther(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Actual Bank Credit (₹) *</label><input type="number" step="0.01" value={bankCredit} onChange={(e) => setBankCredit(Number(e.target.value) || 0)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
        </form>
      </Modal>
    </div>
  );
};
