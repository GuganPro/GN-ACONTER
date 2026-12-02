import React, { useMemo, useState } from 'react';
import { FileDown, Save } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { exportToCsv, exportToExcel, exportToPdf } from '../utils/export';

export const Reports: React.FC = () => {
  const { bundle, notify } = useApp();
  const [reportType, setReportType] = useState('pnl');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const report = useMemo(() => {
    const sDate = startDate || '1900-01-01';
    const eDate = endDate || '2999-12-31';
    const inRange = (d: string) => Boolean(d) && d.slice(0, 10) >= sDate && d.slice(0, 10) <= eDate;

    const orders = (bundle?.orders || []).filter((o) => inRange(o.Order_Date));
    const recStatuses = ['Shipped', 'Delivered', 'Returned', 'Return Requested'];
    const recOrders = orders.filter((o) => recStatuses.includes(o.Order_Status));
    const returns = (bundle?.returns || []).filter((r) => inRange(r.Return_Date));
    const expenses = (bundle?.expenses || []).filter((e) => inRange(e.Expense_Date));

    let title = 'Report';
    let columns: string[] = [];
    let rows: Array<Array<string | number>> = [];

    if (reportType === 'pnl') {
      title = 'Profit & Loss Statement';
      const rev = recOrders.reduce((s, o) => s + Number(o.Gross_Sales), 0);
      const cogs = recOrders.reduce((s, o) => s + Number(o.Quantity) * Number(o.Purchase_Cost_Per_Unit), 0);
      const fees = recOrders.reduce((s, o) => s + Number(o.Platform_Fees), 0);
      const ship = recOrders.reduce((s, o) => s + Number(o.Forward_Shipping), 0);
      const oth = recOrders.reduce((s, o) => s + Number(o.Other_Deductions), 0);
      const retLoss = returns.reduce((s, r) => s + Number(r.Total_Return_Loss), 0);
      const exp = expenses.reduce((s, e) => s + Number(e.Total_Amount), 0);
      const bankSet = (bundle?.settlements || []).filter((st) => inRange(st.Settlement_Date)).reduce((s, st) => s + Number(st.Actual_Bank_Credit), 0);
      const pendingVal = orders.filter((o) => o.Order_Status === 'Ordered' || o.Order_Status === 'Packed').reduce((s, o) => s + Number(o.Gross_Sales), 0);
      const cancelVal = orders.filter((o) => o.Order_Status === 'Cancelled').reduce((s, o) => s + Number(o.Gross_Sales), 0);

      columns = ['Line Item', 'Amount (INR)', 'Accounting Explanation'];
      rows = [
        ['Recognized Sales Revenue', rev.toFixed(2), `${recOrders.length} dispatched orders`],
        ['Less: Cost of Goods Sold (COGS)', (-cogs).toFixed(2), 'Purchase cost of recognized orders'],
        ['Gross Profit', (rev - cogs).toFixed(2), 'Recognized Revenue - COGS'],
        ['Less: Platform Fees', (-fees).toFixed(2), 'Marketplace commissions'],
        ['Less: Forward Shipping', (-ship).toFixed(2), 'Forward shipping charges'],
        ['Less: Other Deductions', (-oth).toFixed(2), 'Other marketplace deductions'],
        ['Less: Return Losses', (-retLoss).toFixed(2), `${returns.length} customer returns`],
        ['Less: Operating Expenses', (-exp).toFixed(2), `${expenses.length} expense entries`],
        ['Net Operating Profit', (rev - cogs - fees - ship - oth - retLoss - exp).toFixed(2), 'Accrual-basis net profit'],
        ['Actual Marketplace Bank Settlements', bankSet.toFixed(2), 'Tracked separately from sales revenue'],
        ['Pending Orders (Excluded)', pendingVal.toFixed(2), 'Ordered/Packed orders not yet recognized'],
        ['Cancelled Orders (Excluded)', cancelVal.toFixed(2), 'Tracked separately'],
      ];
    } else if (reportType === 'platform_sales') {
      title = 'Platform-wise Sales Report';
      const map: Record<string, { orders: number; sales: number; fees: number; ship: number }> = {};
      recOrders.forEach((o) => {
        if (!map[o.Platform]) map[o.Platform] = { orders: 0, sales: 0, fees: 0, ship: 0 };
        map[o.Platform].orders += 1;
        map[o.Platform].sales += Number(o.Gross_Sales);
        map[o.Platform].fees += Number(o.Platform_Fees);
        map[o.Platform].ship += Number(o.Forward_Shipping);
      });
      columns = ['Platform', 'Orders', 'Gross Sales (₹)', 'Fees (₹)', 'Shipping (₹)'];
      rows = Object.entries(map).map(([k, v]) => [k, v.orders, v.sales.toFixed(2), v.fees.toFixed(2), v.ship.toFixed(2)]);
    } else if (reportType === 'product_sales') {
      title = 'Product-wise Sales & Profit';
      const map: Record<string, { qty: number; sales: number; cogs: number; ded: number }> = {};
      recOrders.forEach((o) => {
        if (!map[o.Product_Name]) map[o.Product_Name] = { qty: 0, sales: 0, cogs: 0, ded: 0 };
        map[o.Product_Name].qty += Number(o.Quantity);
        map[o.Product_Name].sales += Number(o.Gross_Sales);
        map[o.Product_Name].cogs += Number(o.Quantity) * Number(o.Purchase_Cost_Per_Unit);
        map[o.Product_Name].ded += Number(o.Platform_Fees) + Number(o.Forward_Shipping) + Number(o.Other_Deductions);
      });
      columns = ['Product', 'Units', 'Sales (₹)', 'COGS (₹)', 'Deductions (₹)', 'Net Profit (₹)'];
      rows = Object.entries(map).map(([k, v]) => [k, v.qty, v.sales.toFixed(2), v.cogs.toFixed(2), v.ded.toFixed(2), (v.sales - v.cogs - v.ded).toFixed(2)]);
    } else if (reportType === 'supplier_outstanding') {
      title = 'Supplier Outstanding Report';
      columns = ['Supplier ID', 'Shop Name', 'Total Purchases (₹)', 'Paid (₹)', 'Outstanding (₹)'];
      rows = (bundle?.suppliers || []).map((s) => [s.Supplier_ID, s.Shop_Name, s.Total_Purchases, s.Total_Paid, s.Outstanding_Balance]);
    } else if (reportType === 'stock_report') {
      title = 'Stock Valuation Report';
      columns = ['SKU', 'Product', 'Current', 'Reserved', 'Available', 'Damaged', 'Value (₹)'];
      rows = (bundle?.products || []).map((p) => [p.SKU, p.Product_Name, p.Current_Stock, p.Reserved_Stock, p.Available_Stock, p.Damaged_Stock, (Number(p.Current_Stock) * Number(p.Default_Purchase_Price)).toFixed(2)]);
    } else if (reportType === 'expense_report') {
      title = 'Category-wise Expense Report';
      const map: Record<string, number> = {};
      expenses.forEach((e) => { map[e.Expense_Category] = (map[e.Expense_Category] || 0) + Number(e.Total_Amount); });
      columns = ['Category', 'Total Amount (₹)'];
      rows = Object.entries(map).map(([k, v]) => [k, v.toFixed(2)]);
    }

    return { title, columns, rows };
  }, [bundle, reportType, startDate, endDate]);

  const saveMonthSnapshot = async () => {
    const now = new Date();
    try {
      const res = await api.saveMonthlyReportSnapshot(now.getMonth() + 1, now.getFullYear());
      notify(res.message || 'Snapshot saved');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-800">
            <option value="pnl">Profit & Loss Statement</option>
            <option value="platform_sales">Platform-wise Sales Report</option>
            <option value="product_sales">Product-wise Sales & Profit</option>
            <option value="supplier_outstanding">Supplier Outstanding Report</option>
            <option value="stock_report">Stock Valuation Report</option>
            <option value="expense_report">Category-wise Expense Report</option>
          </select>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => exportToCsv(report.title, report.columns, report.rows)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold dark:border-slate-700"><FileDown className="h-3.5 w-3.5" /> CSV</button>
          <button onClick={() => exportToExcel(report.title, report.columns, report.rows)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold dark:border-slate-700"><FileDown className="h-3.5 w-3.5" /> Excel</button>
          <button onClick={() => exportToPdf(report.title, report.columns, report.rows)} className="inline-flex items-center gap-1 rounded-lg bg-royal-600 px-3 py-1.5 text-xs font-semibold text-white"><FileDown className="h-3.5 w-3.5" /> PDF</button>
          <button onClick={saveMonthSnapshot} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"><Save className="h-3.5 w-3.5" /> Save Month</button>
        </div>
      </div>

      <h3 className="mb-3 text-base font-bold">{report.title}</h3>
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500 dark:bg-slate-800">
            <tr>{report.columns.map((c) => <th key={c} className="px-3.5 py-2.5">{c}</th>)}</tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {report.rows.map((r, i) => (
              <tr key={i}>{r.map((cell, j) => <td key={j} className="px-3.5 py-2.5">{cell}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
