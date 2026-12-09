import React, { useMemo, useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Plus, Download } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DataTable } from '../components/tables/DataTable';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { fmtINR, todayISO } from '../utils/format';
import { exportToCsv } from '../utils/export';
import type { Order } from '../types/database';

export const Orders: React.FC = () => {
  const { bundle, refreshData, notify } = useApp();
  const [platFilter, setPlatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const products = bundle?.products || [];
  const orders = bundle?.orders || [];

  const filtered = useMemo(() => {
    return orders.filter((o) => (!platFilter || o.Platform === platFilter) && (!statusFilter || o.Order_Status === statusFilter));
  }, [orders, platFilter, statusFilter]);

  const [orderDate, setOrderDate] = useState(todayISO());
  const [platform, setPlatform] = useState('Meesho');
  const [mktOrderId, setMktOrderId] = useState('');
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState(1);
  const [sellPrice, setSellPrice] = useState(0);
  const [costPrice, setCostPrice] = useState(0);
  const [fees, setFees] = useState(0);
  const [shipping, setShipping] = useState(0);
  const [otherDed, setOtherDed] = useState(0);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [trackingId, setTrackingId] = useState('');

  const openAdd = () => {
    const activeProds = products.filter((p) => p.Product_Status !== 'Inactive');
    if (!activeProds.length) return notify('Add an active product first.', 'error');
    const first = activeProds[0];
    setOrderDate(todayISO());
    setPlatform('Meesho');
    setMktOrderId('');
    setProductId(first.Product_ID);
    setQty(1);
    setSellPrice(Number(first.Default_Selling_Price) || 0);
    setCostPrice(Number(first.Default_Purchase_Price) || 0);
    setFees(0);
    setShipping(0);
    setOtherDed(0);
    setCustName('');
    setCustPhone('');
    setTrackingId('');
    setModalOpen(true);
  };

  const handleProdChange = (id: string) => {
    setProductId(id);
    const p = products.find((x) => x.Product_ID === id);
    if (p) {
      setSellPrice(Number(p.Default_Selling_Price) || 0);
      setCostPrice(Number(p.Default_Purchase_Price) || 0);
    }
  };

  const submitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.saveOrder({
        Order_Date: orderDate,
        Platform: platform,
        Marketplace_Order_ID: mktOrderId,
        Product_ID: productId,
        Quantity: qty,
        Selling_Price_Per_Unit: sellPrice,
        Purchase_Cost_Per_Unit: costPrice,
        Platform_Fees: fees,
        Forward_Shipping: shipping,
        Other_Deductions: otherDed,
        Customer_Name: custName,
        Customer_Phone: custPhone,
        Tracking_ID: trackingId,
      });
      notify(res.message || 'Order created');
      setModalOpen(false);
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    try {
      const res = await api.updateOrderStatus(orderId, newStatus);
      notify(res.message || 'Status updated');
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const cols: ColumnDef<Order, unknown>[] = [
    {
      accessorKey: 'Order_ID',
      header: 'Order ID',
      cell: ({ row }) => (
        <div>
          <div className="font-bold">{row.original.Order_ID}</div>
          <div className="text-xs text-slate-500">{row.original.Marketplace_Order_ID}</div>
          {row.original.Tracking_ID && <div className="text-xs text-sky-600 dark:text-sky-400">AWB: {row.original.Tracking_ID}</div>}
        </div>
      ),
    },
    { accessorKey: 'Order_Date', header: 'Date' },
    { accessorKey: 'Platform', header: 'Platform', cell: ({ row }) => <Badge variant="info">{row.original.Platform}</Badge> },
    { accessorKey: 'Product_Name', header: 'Product' },
    { accessorKey: 'Quantity', header: 'Qty' },
    { accessorKey: 'Gross_Sales', header: 'Gross Sales', cell: ({ row }) => <strong>{fmtINR(row.original.Gross_Sales)}</strong> },
    {
      id: 'profit',
      header: 'Est. Profit',
      cell: ({ row }) => {
        const o = row.original;
        const profit = Number(o.Gross_Sales) - Number(o.Quantity) * Number(o.Purchase_Cost_Per_Unit) - Number(o.Platform_Fees) - Number(o.Forward_Shipping) - Number(o.Other_Deductions);
        return <span className={`font-bold ${profit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{fmtINR(profit)}</span>;
      },
    },
    {
      accessorKey: 'Order_Status',
      header: 'Status',
      cell: ({ row }) => {
        const s = row.original.Order_Status;
        const v = s === 'Delivered' ? 'success' : s === 'Cancelled' || s === 'Returned' ? 'danger' : 'info';
        return <Badge variant={v}>{s}</Badge>;
      },
    },
    {
      id: 'update',
      header: 'Update Status',
      cell: ({ row }) => (
        <select
          value={row.original.Order_Status}
          onChange={(e) => handleStatusChange(row.original.Order_ID, e.target.value)}
          className="rounded-lg border border-slate-200 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          {['Ordered', 'Packed', 'Shipped', 'Delivered', 'Cancelled'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
          {(row.original.Order_Status === 'Returned' || row.original.Order_Status === 'Return Requested') && (
            <option value={row.original.Order_Status}>{row.original.Order_Status}</option>
          )}
        </select>
      ),
    },
  ];

  const estGross = qty * sellPrice;
  const estProfit = estGross - qty * costPrice - fees - shipping - otherDed;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <select value={platFilter} onChange={(e) => setPlatFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
            <option value="">All Platforms</option>
            <option>Meesho</option><option>Amazon</option><option>Flipkart</option><option>Direct Sales</option><option>Other</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
            <option value="">All Statuses</option>
            <option>Ordered</option><option>Packed</option><option>Shipped</option><option>Delivered</option><option>Cancelled</option><option>Return Requested</option><option>Returned</option>
          </select>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => exportToCsv('GN_Orders.csv', ['Order_ID', 'Order_Date', 'Platform', 'Product_Name', 'Quantity', 'Gross_Sales', 'Order_Status'], filtered.map((o) => [o.Order_ID, o.Order_Date, o.Platform, o.Product_Name, o.Quantity, o.Gross_Sales, o.Order_Status]))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold dark:border-slate-700"
          >
            <Download className="h-4 w-4" /> CSV
          </button>
          <button onClick={openAdd} className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-royal-700">
            <Plus className="h-4 w-4" /> Add Order
          </button>
        </div>
      </div>

      <DataTable data={filtered.slice().reverse()} columns={cols} searchPlaceholder="Search order ID, marketplace ID, product..." />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create New Order" size="lg" footer={<><button onClick={() => setModalOpen(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button form="ordForm" type="submit" disabled={saving} className="rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Order & Reserve Stock'}</button></>}>
        <form id="ordForm" onSubmit={submitOrder} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-xs font-semibold">Order Date *</label><input type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Platform *</label>
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              <option>Meesho</option><option>Amazon</option><option>Flipkart</option><option>Direct Sales</option><option>Other</option>
            </select>
          </div>
          <div><label className="mb-1 block text-xs font-semibold">Marketplace Order ID</label><input value={mktOrderId} onChange={(e) => setMktOrderId(e.target.value)} placeholder="MSH-12345" className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Barcode / Tracking ID (AWB)</label><input value={trackingId} onChange={(e) => setTrackingId(e.target.value)} placeholder="Scan or enter barcode/AWB" className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Product *</label>
            <select value={productId} onChange={(e) => handleProdChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              {products.filter((p) => p.Product_Status !== 'Inactive').map((p) => (
                <option key={p.Product_ID} value={p.Product_ID}>{p.Product_Name} (Avail: {p.Available_Stock})</option>
              ))}
            </select>
          </div>
          <div><label className="mb-1 block text-xs font-semibold">Quantity *</label><input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value) || 1)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Selling Price / Unit (₹) *</label><input type="number" step="0.01" value={sellPrice} onChange={(e) => setSellPrice(Number(e.target.value) || 0)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Purchase Cost / Unit (₹)</label><input type="number" step="0.01" value={costPrice} onChange={(e) => setCostPrice(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Platform Fees (₹)</label><input type="number" step="0.01" value={fees} onChange={(e) => setFees(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Forward Shipping (₹)</label><input type="number" step="0.01" value={shipping} onChange={(e) => setShipping(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Other Deductions (₹)</label><input type="number" step="0.01" value={otherDed} onChange={(e) => setOtherDed(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Customer Name</label><input value={custName} onChange={(e) => setCustName(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div><label className="mb-1 block text-xs font-semibold">Customer Phone</label><input value={custPhone} onChange={(e) => setCustPhone(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
          <div className="sm:col-span-2 rounded-xl bg-royal-50 p-3 text-sm dark:bg-royal-600/20">
            Gross Sales: <strong>{fmtINR(estGross)}</strong> | Estimated Net Profit: <strong className={estProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}>{fmtINR(estProfit)}</strong>
          </div>
        </form>
      </Modal>
    </div>
  );
};
