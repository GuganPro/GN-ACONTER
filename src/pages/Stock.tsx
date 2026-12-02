import React, { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Sliders } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DataTable } from '../components/tables/DataTable';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { todayISO } from '../utils/format';
import type { Product, StockMovement } from '../types/database';

export const Stock: React.FC = () => {
  const { bundle, refreshData, notify } = useApp();
  const [adjModal, setAdjModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const products = bundle?.products || [];
  const movements = bundle?.stockMovements || [];

  const [prodId, setProdId] = useState('');
  const [adjType, setAdjType] = useState('Stock Addition');
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('');

  const openAdj = () => {
    if (!products.length) return notify('Add a product first.', 'error');
    setProdId(products[0].Product_ID);
    setAdjType('Stock Addition');
    setQty(1);
    setReason('');
    setAdjModal(true);
  };

  const submitAdj = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.saveStockAdjustment({
        Adjustment_Date: todayISO(),
        Product_ID: prodId,
        Adjustment_Type: adjType,
        Quantity: qty,
        Reason: reason,
      });
      notify(res.message || 'Adjustment saved');
      setAdjModal(false);
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const stockCols: ColumnDef<Product, unknown>[] = [
    { accessorKey: 'SKU', header: 'SKU', cell: ({ row }) => <strong>{row.original.SKU}</strong> },
    { accessorKey: 'Product_Name', header: 'Product' },
    { accessorKey: 'Opening_Stock', header: 'Opening' },
    { accessorKey: 'Current_Stock', header: 'Current On-Hand', cell: ({ row }) => <strong>{row.original.Current_Stock}</strong> },
    { accessorKey: 'Reserved_Stock', header: 'Reserved', cell: ({ row }) => <Badge variant="warning">{row.original.Reserved_Stock}</Badge> },
    {
      accessorKey: 'Available_Stock',
      header: 'Available',
      cell: ({ row }) => (
        <Badge variant={Number(row.original.Available_Stock) <= Number(row.original.Minimum_Stock) ? 'danger' : 'success'}>
          {row.original.Available_Stock}
        </Badge>
      ),
    },
    { accessorKey: 'Damaged_Stock', header: 'Damaged', cell: ({ row }) => <Badge variant="muted">{row.original.Damaged_Stock}</Badge> },
  ];

  const movCols: ColumnDef<StockMovement, unknown>[] = [
    { accessorKey: 'Movement_Date', header: 'Date' },
    { accessorKey: 'Product_Name', header: 'Product' },
    { accessorKey: 'Movement_Type', header: 'Type', cell: ({ row }) => <Badge variant="info">{row.original.Movement_Type}</Badge> },
    { accessorKey: 'Reference_ID', header: 'Reference' },
    { accessorKey: 'Quantity_In', header: 'In', cell: ({ row }) => <span className="font-bold text-emerald-600">{row.original.Quantity_In || '-'}</span> },
    { accessorKey: 'Quantity_Out', header: 'Out', cell: ({ row }) => <span className="font-bold text-red-600">{row.original.Quantity_Out || '-'}</span> },
    { accessorKey: 'Balance_After', header: 'Balance', cell: ({ row }) => <strong>{row.original.Balance_After}</strong> },
    { accessorKey: 'Movement_Notes', header: 'Notes' },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold">Current Stock Summary</h2>
          <button onClick={openAdj} className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-royal-700">
            <Sliders className="h-4 w-4" /> Manual Stock Adjustment
          </button>
        </div>
        <DataTable data={products} columns={stockCols} searchPlaceholder="Search product or SKU..." />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-base font-bold">Stock Movement Ledger</h2>
        <DataTable data={movements.slice().reverse()} columns={movCols} searchPlaceholder="Search movement, product, reference..." />
      </div>

      <Modal open={adjModal} onClose={() => setAdjModal(false)} title="Manual Stock Adjustment" footer={<><button onClick={() => setAdjModal(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button form="adjForm" type="submit" disabled={saving} className="rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Apply Adjustment'}</button></>}>
        <form id="adjForm" onSubmit={submitAdj} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">Product *</label>
            <select value={prodId} onChange={(e) => setProdId(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              {products.map((p) => <option key={p.Product_ID} value={p.Product_ID}>{p.Product_Name} (Avail: {p.Available_Stock})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Adjustment Type *</label>
              <select value={adjType} onChange={(e) => setAdjType(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option>Stock Addition</option><option>Stock Deduction</option><option>Damaged Write-off</option>
              </select>
            </div>
            <div><label className="mb-1 block text-xs font-semibold">Quantity *</label><input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          </div>
          <div><label className="mb-1 block text-xs font-semibold">Reason *</label><input value={reason} onChange={(e) => setReason(e.target.value)} required placeholder="Physical count / Damage" className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
        </form>
      </Modal>
    </div>
  );
};
