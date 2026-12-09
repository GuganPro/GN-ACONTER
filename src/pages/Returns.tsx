import React, { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Plus, ScanLine } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DataTable } from '../components/tables/DataTable';
import { Modal } from '../components/common/Modal';
import { ReturnScannerModal } from '../components/common/ReturnScannerModal';
import { Badge } from '../components/common/Badge';
import { fmtINR, todayISO } from '../utils/format';
import type { CustomerReturn } from '../types/database';

export const Returns: React.FC = () => {
  const { bundle, refreshData, notify } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const orders = (bundle?.orders || []).filter((o) => o.Order_Status !== 'Cancelled');
  const returns = bundle?.returns || [];

  const [retDate, setRetDate] = useState(todayISO());
  const [orderId, setOrderId] = useState('');
  const [retQty, setRetQty] = useState(1);
  const [condition, setCondition] = useState('Sealed and sellable');
  const [restockQty, setRestockQty] = useState(1);
  const [damagedQty, setDamagedQty] = useState(0);
  const [prodLoss, setProdLoss] = useState(0);
  const [fwdLoss, setFwdLoss] = useState(0);
  const [revShip, setRevShip] = useState(0);
  const [otherLoss, setOtherLoss] = useState(0);
  const [reason, setReason] = useState('');

  const openModal = () => {
    if (!orders.length) return notify('No eligible orders for return.', 'error');
    const first = orders[0];
    setRetDate(todayISO());
    setOrderId(first.Order_ID);
    setRetQty(1);
    setRestockQty(1);
    setDamagedQty(0);
    setProdLoss(0);
    setFwdLoss(Number(first.Forward_Shipping) || 0);
    setRevShip(0);
    setOtherLoss(0);
    setReason('');
    setModalOpen(true);
  };

  const totalLoss = prodLoss + fwdLoss + revShip + otherLoss;

  const submitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.saveReturn({
        Return_Date: retDate,
        Original_Order_ID: orderId,
        Return_Quantity: retQty,
        Product_Condition: condition,
        Restockable_Quantity: restockQty,
        Damaged_Quantity: damagedQty,
        Product_Cost_Loss: prodLoss,
        Forward_Shipping_Loss: fwdLoss,
        Return_Shipping_Charge: revShip,
        Other_Loss: otherLoss,
        Return_Reason: reason,
      });
      notify(res.message || 'Return recorded');
      setModalOpen(false);
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const cols: ColumnDef<CustomerReturn, unknown>[] = [
    { accessorKey: 'Return_ID', header: 'Return ID', cell: ({ row }) => <strong>{row.original.Return_ID}</strong> },
    { accessorKey: 'Original_Order_ID', header: 'Order ID' },
    { accessorKey: 'Return_Date', header: 'Date' },
    { accessorKey: 'Platform', header: 'Platform' },
    { accessorKey: 'Product_Name', header: 'Product' },
    {
      id: 'returnType',
      header: 'Type',
      cell: ({ row }) => {
        const txt = `${row.original.Return_Reason || ''} ${row.original.Notes || ''}`.toLowerCase();
        if (txt.includes('rto')) return <Badge variant="warning">RTO Return</Badge>;
        if (txt.includes('customer')) return <Badge variant="info">Customer Return</Badge>;
        return <Badge variant="muted">Return</Badge>;
      },
    },
    { accessorKey: 'Return_Quantity', header: 'Qty' },
    { accessorKey: 'Product_Condition', header: 'Condition' },
    { accessorKey: 'Restockable_Quantity', header: 'Restocked', cell: ({ row }) => <Badge variant="success">{row.original.Restockable_Quantity}</Badge> },
    { accessorKey: 'Damaged_Quantity', header: 'Damaged', cell: ({ row }) => <Badge variant="danger">{row.original.Damaged_Quantity}</Badge> },
    { accessorKey: 'Total_Return_Loss', header: 'Total Loss', cell: ({ row }) => <strong className="text-red-600">{fmtINR(row.original.Total_Return_Loss)}</strong> },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">Customer Returns & Losses</h2>
        <div className="flex gap-2">
          <button onClick={() => setScannerOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
            <ScanLine className="h-4 w-4" /> Scan Return Barcode
          </button>
          <button onClick={openModal} className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-royal-700">
            <Plus className="h-4 w-4" /> Record Return
          </button>
        </div>
      </div>
      <DataTable data={returns.slice().reverse()} columns={cols} searchPlaceholder="Search return ID, order, product..." />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Customer Return" size="lg" footer={<><button onClick={() => setModalOpen(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button form="retForm" type="submit" disabled={saving} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Return & Update Stock'}</button></>}>
        <form id="retForm" onSubmit={submitReturn} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-xs font-semibold">Return Date *</label><input type="date" value={retDate} onChange={(e) => setRetDate(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Original Order *</label>
            <select value={orderId} onChange={(e) => setOrderId(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              {orders.map((o) => <option key={o.Order_ID} value={o.Order_ID}>{o.Order_ID} - {o.Platform} - {o.Product_Name} (Qty: {o.Quantity})</option>)}
            </select>
          </div>
          <div><label className="mb-1 block text-xs font-semibold">Return Qty *</label><input type="number" min={1} value={retQty} onChange={(e) => setRetQty(Number(e.target.value) || 1)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Product Condition</label>
            <select value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              <option>Sealed and sellable</option><option>Opened but working</option><option>Damaged</option>
              <option>Wrong product received</option><option>Missing parts</option><option>Needs inspection</option>
            </select>
          </div>
          <div><label className="mb-1 block text-xs font-semibold">Restockable Qty (Sellable)</label><input type="number" min={0} value={restockQty} onChange={(e) => setRestockQty(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Damaged Qty (Non-sellable)</label><input type="number" min={0} value={damagedQty} onChange={(e) => setDamagedQty(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Product Cost Loss (₹)</label><input type="number" step="0.01" value={prodLoss} onChange={(e) => setProdLoss(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Forward Shipping Loss (₹)</label><input type="number" step="0.01" value={fwdLoss} onChange={(e) => setFwdLoss(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Return Shipping Charge (₹)</label><input type="number" step="0.01" value={revShip} onChange={(e) => setRevShip(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Other Loss (₹)</label><input type="number" step="0.01" value={otherLoss} onChange={(e) => setOtherLoss(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-xs font-semibold">Reason</label><input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div className="sm:col-span-2 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700 dark:bg-red-950/50 dark:text-red-300">
            Total Return Loss: {fmtINR(totalLoss)}
          </div>
        </form>
      </Modal>

      <ReturnScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        orders={bundle?.orders || []}
        returns={returns}
        onSaved={refreshData}
        notify={notify}
      />
    </div>
  );
};
