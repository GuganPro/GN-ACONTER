import React, { useMemo, useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Eye, Pencil } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DataTable } from '../components/tables/DataTable';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { fmtINR, fileToBase64 } from '../utils/format';
import type { Product } from '../types/database';

const productSchema = z.object({
  Product_ID: z.string().optional(),
  SKU: z.string().min(1, 'SKU is required'),
  Product_Name: z.string().min(1, 'Product name is required'),
  Brand: z.string().optional(),
  Category: z.string().min(1, 'Category is required'),
  Unit: z.string().min(1),
  Default_Purchase_Price: z.coerce.number().min(0),
  Default_Selling_Price: z.coerce.number().min(0),
  Minimum_Stock: z.coerce.number().int().min(0),
  Opening_Stock: z.coerce.number().int().min(0).optional(),
  Product_Status: z.string(),
  Description: z.string().optional(),
  Notes: z.string().optional(),
  Image_URL: z.string().optional(),
});

type ProductFormValues = z.infer<typeof productSchema>;

export const Products: React.FC = () => {
  const { bundle, refreshData, notify } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [catFilter, setCatFilter] = useState('');
  const [detailData, setDetailData] = useState<Awaited<ReturnType<typeof api.getProductDetails>> | null>(null);

  const products = bundle?.products || [];
  const categories = useMemo(() => [...new Set(products.map((p) => p.Category).filter(Boolean))].sort(), [products]);
  const filtered = useMemo(() => (catFilter ? products.filter((p) => p.Category === catFilter) : products), [products, catFilter]);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
  });

  const openAdd = () => {
    setEditing(null);
    setImageFile(null);
    reset({
      SKU: '', Product_Name: '', Brand: '', Category: 'General', Unit: 'Pcs',
      Default_Purchase_Price: 0, Default_Selling_Price: 0, Minimum_Stock: 5, Opening_Stock: 0,
      Product_Status: 'Active', Description: '', Notes: '', Image_URL: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setImageFile(null);
    reset(p);
    setModalOpen(true);
  };

  const onSubmit = async (vals: ProductFormValues) => {
    setSaving(true);
    try {
      let imgUrl = vals.Image_URL || '';
      if (imageFile) {
        const b64 = await fileToBase64(imageFile);
        const up = await api.uploadFileToDrive(b64, imageFile.name, imageFile.type, 'Products');
        imgUrl = up.url;
      }
      const res = await api.saveProduct({ ...vals, Image_URL: imgUrl });
      notify(res.message || 'Product saved');
      setModalOpen(false);
      await refreshData();
    } catch (e) {
      notify((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (productId: string) => {
    try {
      const res = await api.getProductDetails(productId);
      setDetailData(res);
    } catch (e) {
      notify((e as Error).message, 'error');
    }
  };

  const columns: ColumnDef<Product, unknown>[] = [
    {
      accessorKey: 'SKU',
      header: 'SKU / ID',
      cell: ({ row }) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">{row.original.Product_ID}</div>
          <div className="text-xs text-slate-500">{row.original.SKU}</div>
        </div>
      ),
    },
    {
      accessorKey: 'Product_Name',
      header: 'Product',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold">{row.original.Product_Name}</div>
          <div className="text-xs text-slate-500">{row.original.Brand}</div>
        </div>
      ),
    },
    { accessorKey: 'Category', header: 'Category' },
    {
      accessorKey: 'Default_Purchase_Price',
      header: 'Cost ₹',
      cell: ({ row }) => fmtINR(row.original.Default_Purchase_Price),
    },
    {
      accessorKey: 'Default_Selling_Price',
      header: 'Selling ₹',
      cell: ({ row }) => fmtINR(row.original.Default_Selling_Price),
    },
    {
      accessorKey: 'Available_Stock',
      header: 'Available',
      cell: ({ row }) => (
        <Badge variant={Number(row.original.Available_Stock) <= Number(row.original.Minimum_Stock) ? 'danger' : 'success'}>
          {row.original.Available_Stock} {row.original.Unit}
        </Badge>
      ),
    },
    {
      accessorKey: 'Product_Status',
      header: 'Status',
      cell: ({ row }) => <Badge variant={row.original.Product_Status === 'Active' ? 'info' : 'muted'}>{row.original.Product_Status}</Badge>,
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => openDetails(row.original.Product_ID)} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800" title="View Details">
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => openEdit(row.original)} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800" title="Edit">
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <button onClick={openAdd} className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-royal-700">
          <Plus className="h-4 w-4" /> Add Product
        </button>
      </div>

      <DataTable data={filtered} columns={columns} searchPlaceholder="Search SKU, product, brand..." />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.Product_Name}` : 'Add New Product'}
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold dark:border-slate-700">Cancel</button>
            <button form="prodForm" type="submit" disabled={saving} className="rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-royal-700 disabled:opacity-50">
              {saving ? 'Saving...' : 'Save Product'}
            </button>
          </>
        }
      >
        <form id="prodForm" onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">SKU *</label>
            <input {...register('SKU')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            {errors.SKU && <p className="mt-1 text-xs text-red-600">{errors.SKU.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Product Name *</label>
            <input {...register('Product_Name')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            {errors.Product_Name && <p className="mt-1 text-xs text-red-600">{errors.Product_Name.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Brand</label>
            <input {...register('Brand')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Category *</label>
            <input {...register('Category')} list="prod-cat-list" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            <datalist id="prod-cat-list">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Unit</label>
            <input {...register('Unit')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Status</label>
            <select {...register('Product_Status')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Default Purchase Price (₹)</label>
            <input type="number" step="0.01" {...register('Default_Purchase_Price')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Default Selling Price (₹)</label>
            <input type="number" step="0.01" {...register('Default_Selling_Price')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Minimum Stock Alert</label>
            <input type="number" {...register('Minimum_Stock')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          {!editing && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Opening Stock</label>
              <input type="number" {...register('Opening_Stock')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            </div>
          )}
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Product Image (Private Google Drive)</label>
            <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] || null)} className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Description</label>
            <textarea {...register('Description')} rows={2} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detailData)} onClose={() => setDetailData(null)} title={detailData ? `${detailData.product.Product_Name} (${detailData.product.Product_ID})` : ''} size="xl">
        {detailData && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border p-3 dark:border-slate-800"><div className="text-xs text-slate-500">Current</div><div className="text-lg font-bold">{detailData.product.Current_Stock}</div></div>
              <div className="rounded-lg border p-3 dark:border-slate-800"><div className="text-xs text-slate-500">Reserved</div><div className="text-lg font-bold">{detailData.product.Reserved_Stock}</div></div>
              <div className="rounded-lg border p-3 dark:border-slate-800"><div className="text-xs text-slate-500">Available</div><div className="text-lg font-bold">{detailData.product.Available_Stock}</div></div>
              <div className="rounded-lg border p-3 dark:border-slate-800"><div className="text-xs text-slate-500">Net Profit</div><div className={`text-lg font-bold ${detailData.profitSummary.netProductProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{fmtINR(detailData.profitSummary.netProductProfit)}</div></div>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Revenue: {fmtINR(detailData.profitSummary.totalRevenue)} | COGS: {fmtINR(detailData.profitSummary.totalCogs)} | Fees/Ship: {fmtINR(detailData.profitSummary.totalDeductions)} | Return Loss: {fmtINR(detailData.profitSummary.totalReturnLoss)}
            </div>
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase text-slate-500">Stock History ({detailData.movements.length})</h4>
              <div className="max-h-44 overflow-auto rounded-lg border dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800"><tr><th className="p-2">Date</th><th>Type</th><th>Ref</th><th>In</th><th>Out</th><th>Bal</th></tr></thead>
                  <tbody className="divide-y dark:divide-slate-800">
                    {detailData.movements.map((m) => (
                      <tr key={m.Movement_ID}><td className="p-2">{m.Movement_Date}</td><td>{m.Movement_Type}</td><td>{m.Reference_ID}</td><td>{m.Quantity_In}</td><td>{m.Quantity_Out}</td><td>{m.Balance_After}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
