import React, { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Box } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DataTable } from '../components/tables/DataTable';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { fmtINR, todayISO } from '../utils/format';
import type { Order, PackingRecord } from '../types/database';

export const Packing: React.FC = () => {
  const { bundle, refreshData, notify } = useApp();
  const [packOrder, setPackOrder] = useState<Order | null>(null);
  const [saving, setSaving] = useState(false);

  const [packDate, setPackDate] = useState(todayISO());
  const [material, setMaterial] = useState('Poly Mailer + Tape');
  const [matQty, setMatQty] = useState(1);
  const [matCost, setMatCost] = useState(5);
  const [status, setStatus] = useState('Ready for Dispatch');
  const [notes, setNotes] = useState('');

  const pendingOrders = (bundle?.orders || []).filter((o) => o.Order_Status === 'Ordered');
  const history = bundle?.packing || [];

  const submitPacking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packOrder) return;
    setSaving(true);
    try {
      const res = await api.savePacking({
        Order_ID: packOrder.Order_ID,
        Packing_Date: packDate,
        Packing_Material: material,
        Material_Quantity: matQty,
        Material_Unit_Cost: matCost,
        Packing_Status: status,
        Notes: notes,
      });
      notify(res.message || 'Order packed');
      setPackOrder(null);
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const pendingCols: ColumnDef<Order, unknown>[] = [
    { accessorKey: 'Order_ID', header: 'Order ID', cell: ({ row }) => <strong>{row.original.Order_ID}</strong> },
    { accessorKey: 'Order_Date', header: 'Date' },
    { accessorKey: 'Platform', header: 'Platform', cell: ({ row }) => <Badge variant="info">{row.original.Platform}</Badge> },
    { accessorKey: 'Product_Name', header: 'Product' },
    { accessorKey: 'Quantity', header: 'Qty' },
    {
      id: 'act',
      header: 'Action',
      cell: ({ row }) => (
        <button
          onClick={() => {
            setPackDate(todayISO());
            setPackOrder(row.original);
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-royal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-royal-700"
        >
          <Box className="h-3.5 w-3.5" /> Pack Order
        </button>
      ),
    },
  ];

  const histCols: ColumnDef<PackingRecord, unknown>[] = [
    { accessorKey: 'Packing_ID', header: 'Packing ID', cell: ({ row }) => <strong>{row.original.Packing_ID}</strong> },
    { accessorKey: 'Packing_Date', header: 'Date' },
    { accessorKey: 'Order_ID', header: 'Order ID' },
    { accessorKey: 'Platform', header: 'Platform' },
    { accessorKey: 'Product_Name', header: 'Product' },
    { accessorKey: 'Packing_Material', header: 'Material' },
    { accessorKey: 'Total_Packing_Cost', header: 'Cost', cell: ({ row }) => fmtINR(row.original.Total_Packing_Cost) },
    { accessorKey: 'Packing_Status', header: 'Status', cell: ({ row }) => <Badge variant="info">{row.original.Packing_Status}</Badge> },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-base font-bold">Pending Packing Queue ({pendingOrders.length})</h2>
        <DataTable data={pendingOrders} columns={pendingCols} emptyMessage="No orders waiting to be packed." />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-base font-bold">Packing History & Shipping-Ready</h2>
        <DataTable data={history.slice().reverse()} columns={histCols} />
      </div>

      <Modal open={Boolean(packOrder)} onClose={() => setPackOrder(null)} title={packOrder ? `Pack Order ${packOrder.Order_ID}` : ''} footer={<><button onClick={() => setPackOrder(null)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button form="pkgForm" type="submit" disabled={saving} className="rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Confirm Packed'}</button></>}>
        <form id="pkgForm" onSubmit={submitPacking} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-xs font-semibold">Packing Date *</label><input type="date" value={packDate} onChange={(e) => setPackDate(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Packing Material *</label><input value={material} onChange={(e) => setMaterial(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Material Qty</label><input type="number" step="0.1" value={matQty} onChange={(e) => setMatQty(Number(e.target.value))} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Unit Cost (₹)</label><input type="number" step="0.01" value={matCost} onChange={(e) => setMatCost(Number(e.target.value))} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              <option>Ready for Dispatch</option><option>Packed</option>
            </select>
          </div>
          <div><label className="mb-1 block text-xs font-semibold">Packed By / Notes</label><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Admin" className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
        </form>
      </Modal>
    </div>
  );
};
