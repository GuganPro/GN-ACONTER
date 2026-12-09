import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, ScanLine } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fmtINR } from '../utils/format';
import { SkeletonLoader } from '../components/common/SkeletonLoader';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { ReturnScannerModal } from '../components/common/ReturnScannerModal';
import { RevenueProfitChart, PlatformSalesChart } from '../components/charts/DashboardCharts';
import type { DateFilter } from '../types/database';

type KpiKey =
  | 'products'
  | 'stock'
  | 'stockValue'
  | 'orders'
  | 'sales'
  | 'monthlySales'
  | 'monthlyGross'
  | 'monthlyNet'
  | 'returns'
  | 'returnLoss'
  | 'expenses'
  | 'supplierDue';

export const Dashboard: React.FC = () => {
  const { bundle, isLoading, dateFilter, setDateFilter, refreshData, notify } = useApp();
  const navigate = useNavigate();
  const [customStart, setCustomStart] = useState(dateFilter.startDate || '');
  const [customEnd, setCustomEnd] = useState(dateFilter.endDate || '');
  const [activeKpi, setActiveKpi] = useState<KpiKey | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  if (isLoading && !bundle) return <SkeletonLoader />;
  const d = bundle?.dashboard;
  if (!d) return <div className="rounded-xl bg-white p-8 text-center text-slate-500 dark:bg-slate-900">No dashboard data available.</div>;

  const k = d.kpis;
  const kpiCards: Array<{ key: KpiKey; label: string; val: string; sub: string; tone?: 'pos' | 'neg'; route: string }> = [
    { key: 'products', label: 'Total Products', val: String(k.totalProducts), sub: 'Active catalog SKUs', route: '/products' },
    { key: 'stock', label: 'Available Stock', val: `${k.totalAvailableStock} units`, sub: 'Sellable on-hand', route: '/stock' },
    { key: 'stockValue', label: 'Stock Purchase Value', val: fmtINR(k.totalStockPurchaseValue), sub: 'Inventory at cost', route: '/stock' },
    { key: 'orders', label: 'Filtered Orders', val: String(k.totalOrders), sub: `${d.range.start} to ${d.range.end}`, route: '/orders' },
    { key: 'sales', label: 'Recognized Sales', val: fmtINR(k.totalSales), sub: 'Dispatched orders', route: '/orders' },
    { key: 'monthlySales', label: 'Monthly Sales', val: fmtINR(k.monthlySales), sub: 'Current month', route: '/orders' },
    { key: 'monthlyGross', label: 'Monthly Gross Profit', val: fmtINR(k.monthlyGrossProfit), sub: 'Sales minus COGS', tone: k.monthlyGrossProfit >= 0 ? 'pos' : 'neg', route: '/reports' },
    { key: 'monthlyNet', label: 'Monthly Net Profit', val: fmtINR(k.monthlyNetProfit), sub: 'After fees, returns & expenses', tone: k.monthlyNetProfit >= 0 ? 'pos' : 'neg', route: '/reports' },
    { key: 'returns', label: 'Return Count', val: String(k.totalReturnCount), sub: 'Filtered period', route: '/returns' },
    { key: 'returnLoss', label: 'Total Return Loss', val: fmtINR(k.totalReturnLoss), sub: 'Product + shipping losses', tone: 'neg', route: '/returns' },
    { key: 'expenses', label: 'Business Expenses', val: fmtINR(k.totalBusinessExpenses), sub: 'Filtered period', route: '/expenses' },
    { key: 'supplierDue', label: 'Supplier Outstanding', val: fmtINR(k.totalSupplierOutstanding), sub: 'Total payable balance', tone: k.totalSupplierOutstanding > 0 ? 'neg' : undefined, route: '/suppliers' },
  ];

  const products = bundle?.products || [];
  const activeProducts = products.filter((p) => p.Product_Status !== 'Inactive');
  const orders = bundle?.orders || [];
  const returns = bundle?.returns || [];
  const expenses = bundle?.expenses || [];
  const suppliers = bundle?.suppliers || [];

  const inRange = (dt: string) => Boolean(dt) && dt.slice(0, 10) >= d.range.start && dt.slice(0, 10) <= d.range.end;
  const recStatuses = ['Shipped', 'Delivered', 'Returned', 'Return Requested'];
  const filteredOrders = orders.filter((o) => inRange(o.Order_Date));
  const recFilteredOrders = filteredOrders.filter((o) => recStatuses.includes(o.Order_Status));
  const nowYm = new Date().toISOString().slice(0, 7);
  const monthlyRecOrders = orders.filter((o) => String(o.Order_Date).slice(0, 7) === nowYm && recStatuses.includes(o.Order_Status));
  const filteredReturns = returns.filter((r) => inRange(r.Return_Date));
  const filteredExpenses = expenses.filter((e) => inRange(e.Expense_Date));

  const selectedCard = kpiCards.find((c) => c.key === activeKpi);

  const renderModalContent = () => {
    if (!activeKpi) return null;

    if (activeKpi === 'products') {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
              <tr><th className="p-2.5">SKU</th><th>Product Name</th><th>Category</th><th>Cost ₹</th><th>Sell ₹</th><th>Available</th></tr>
            </thead>
            <tbody className="divide-y dark:divide-slate-800">
              {activeProducts.map((p) => (
                <tr key={p.Product_ID}>
                  <td className="p-2.5 font-semibold">{p.SKU}</td>
                  <td className="font-medium">{p.Product_Name}</td>
                  <td>{p.Category}</td>
                  <td>{fmtINR(p.Default_Purchase_Price)}</td>
                  <td>{fmtINR(p.Default_Selling_Price)}</td>
                  <td><Badge variant={Number(p.Available_Stock) <= Number(p.Minimum_Stock) ? 'danger' : 'success'}>{p.Available_Stock} {p.Unit}</Badge></td>
                </tr>
              ))}
              {activeProducts.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-400">No active products found.</td></tr>}
            </tbody>
          </table>
        </div>
      );
    }

    if (activeKpi === 'stock' || activeKpi === 'stockValue') {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
              <tr><th className="p-2.5">SKU</th><th>Product Name</th><th>On-Hand</th><th>Reserved</th><th>Available</th><th>Damaged</th><th>Stock Value</th></tr>
            </thead>
            <tbody className="divide-y dark:divide-slate-800">
              {activeProducts.map((p) => (
                <tr key={p.Product_ID}>
                  <td className="p-2.5 font-semibold">{p.SKU}</td>
                  <td className="font-medium">{p.Product_Name}</td>
                  <td>{p.Current_Stock}</td>
                  <td><Badge variant="warning">{p.Reserved_Stock}</Badge></td>
                  <td><Badge variant={Number(p.Available_Stock) <= Number(p.Minimum_Stock) ? 'danger' : 'success'}>{p.Available_Stock} {p.Unit}</Badge></td>
                  <td><Badge variant="muted">{p.Damaged_Stock}</Badge></td>
                  <td className="font-bold">{fmtINR(Number(p.Current_Stock) * Number(p.Default_Purchase_Price))}</td>
                </tr>
              ))}
              {activeProducts.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-slate-400">No products in stock.</td></tr>}
            </tbody>
          </table>
        </div>
      );
    }

    if (activeKpi === 'orders' || activeKpi === 'sales' || activeKpi === 'monthlySales' || activeKpi === 'monthlyGross') {
      const list = activeKpi === 'orders' ? filteredOrders : activeKpi === 'sales' ? recFilteredOrders : monthlyRecOrders;
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
              <tr><th className="p-2.5">Order ID</th><th>Date</th><th>Platform</th><th>Product</th><th>Qty</th><th>Sales</th><th>COGS</th><th>Status</th></tr>
            </thead>
            <tbody className="divide-y dark:divide-slate-800">
              {list.slice().reverse().map((o) => (
                <tr key={o.Order_ID}>
                  <td className="p-2.5 font-semibold">{o.Order_ID}</td>
                  <td>{o.Order_Date}</td>
                  <td><Badge variant="info">{o.Platform}</Badge></td>
                  <td>{o.Product_Name}</td>
                  <td>{o.Quantity}</td>
                  <td className="font-bold">{fmtINR(o.Gross_Sales)}</td>
                  <td>{fmtINR(Number(o.Quantity) * Number(o.Purchase_Cost_Per_Unit))}</td>
                  <td><Badge variant={o.Order_Status === 'Delivered' ? 'success' : o.Order_Status === 'Cancelled' ? 'danger' : 'info'}>{o.Order_Status}</Badge></td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-slate-400">No orders in this period.</td></tr>}
            </tbody>
          </table>
        </div>
      );
    }

    if (activeKpi === 'monthlyNet') {
      const rev = monthlyRecOrders.reduce((s, o) => s + Number(o.Gross_Sales), 0);
      const cogs = monthlyRecOrders.reduce((s, o) => s + Number(o.Quantity) * Number(o.Purchase_Cost_Per_Unit), 0);
      const fees = monthlyRecOrders.reduce((s, o) => s + Number(o.Platform_Fees), 0);
      const ship = monthlyRecOrders.reduce((s, o) => s + Number(o.Forward_Shipping), 0);
      const oth = monthlyRecOrders.reduce((s, o) => s + Number(o.Other_Deductions), 0);
      const retLoss = returns.filter((r) => String(r.Return_Date).slice(0, 7) === nowYm).reduce((s, r) => s + Number(r.Total_Return_Loss), 0);
      const exp = expenses.filter((e) => String(e.Expense_Date).slice(0, 7) === nowYm).reduce((s, e) => s + Number(e.Total_Amount), 0);
      const rows = [
        ['Recognized Monthly Sales', fmtINR(rev)],
        ['Less: Cost of Goods Sold (COGS)', fmtINR(-cogs)],
        ['Monthly Gross Profit', fmtINR(rev - cogs)],
        ['Less: Platform Fees', fmtINR(-fees)],
        ['Less: Forward Shipping', fmtINR(-ship)],
        ['Less: Other Deductions', fmtINR(-oth)],
        ['Less: Monthly Return Losses', fmtINR(-retLoss)],
        ['Less: Monthly Operating Expenses', fmtINR(-exp)],
        ['Monthly Net Operating Profit', fmtINR(rev - cogs - fees - ship - oth - retLoss - exp)],
      ];
      return (
        <table className="w-full text-left text-sm">
          <tbody className="divide-y dark:divide-slate-800">
            {rows.map(([label, val], idx) => (
              <tr key={label} className={idx === 2 || idx === 8 ? 'bg-slate-50 font-bold dark:bg-slate-800/60' : ''}>
                <td className="p-2.5">{label}</td>
                <td className="p-2.5 text-right">{val}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    }

    if (activeKpi === 'returns' || activeKpi === 'returnLoss') {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
              <tr><th className="p-2.5">Return ID</th><th>Order ID</th><th>Date</th><th>Product</th><th>Restocked</th><th>Damaged</th><th>Total Loss</th></tr>
            </thead>
            <tbody className="divide-y dark:divide-slate-800">
              {filteredReturns.map((r) => (
                <tr key={r.Return_ID}>
                  <td className="p-2.5 font-semibold">{r.Return_ID}</td>
                  <td>{r.Original_Order_ID}</td>
                  <td>{r.Return_Date}</td>
                  <td>{r.Product_Name}</td>
                  <td><Badge variant="success">{r.Restockable_Quantity}</Badge></td>
                  <td><Badge variant="danger">{r.Damaged_Quantity}</Badge></td>
                  <td className="font-bold text-red-600">{fmtINR(r.Total_Return_Loss)}</td>
                </tr>
              ))}
              {filteredReturns.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-slate-400">No returns in this period.</td></tr>}
            </tbody>
          </table>
        </div>
      );
    }

    if (activeKpi === 'expenses') {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
              <tr><th className="p-2.5">ID</th><th>Date</th><th>Category</th><th>Description</th><th>Qty x Price</th><th>Total</th></tr>
            </thead>
            <tbody className="divide-y dark:divide-slate-800">
              {filteredExpenses.map((e) => (
                <tr key={e.Expense_ID}>
                  <td className="p-2.5 font-semibold">{e.Expense_ID}</td>
                  <td>{e.Expense_Date}</td>
                  <td><Badge variant="info">{e.Expense_Category}</Badge></td>
                  <td>{e.Description}</td>
                  <td>{e.Quantity} {e.Unit} x {fmtINR(e.Unit_Price)}</td>
                  <td className="font-bold">{fmtINR(e.Total_Amount)}</td>
                </tr>
              ))}
              {filteredExpenses.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-400">No expenses in this period.</td></tr>}
            </tbody>
          </table>
        </div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="border-b bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
            <tr><th className="p-2.5">Supplier ID</th><th>Shop Name</th><th>Total Purchases</th><th>Paid</th><th>Pending Balance</th></tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {suppliers.map((s) => (
              <tr key={s.Supplier_ID}>
                <td className="p-2.5 font-semibold">{s.Supplier_ID}</td>
                <td className="font-medium">{s.Shop_Name}</td>
                <td>{fmtINR(s.Total_Purchases)}</td>
                <td className="text-emerald-600">{fmtINR(s.Total_Paid)}</td>
                <td><Badge variant={Number(s.Outstanding_Balance) > 0 ? 'danger' : 'success'}>{fmtINR(s.Outstanding_Balance)}</Badge></td>
              </tr>
            ))}
            {suppliers.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No suppliers added yet.</td></tr>}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={dateFilter.preset}
          onChange={(e) => {
            const preset = e.target.value as DateFilter['preset'];
            if (preset !== 'custom') setDateFilter({ preset });
            else setDateFilter({ preset: 'custom', startDate: customStart, endDate: customEnd });
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="today">Today</option>
          <option value="this_week">This Week</option>
          <option value="this_month">This Month</option>
          <option value="last_month">Last Month</option>
          <option value="all">All Time</option>
          <option value="custom">Custom Range</option>
        </select>
        {dateFilter.preset === 'custom' && (
          <>
            <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900" />
            <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900" />
            <button
              onClick={() => setDateFilter({ preset: 'custom', startDate: customStart, endDate: customEnd })}
              className="rounded-lg bg-royal-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-royal-700"
            >
              Apply
            </button>
          </>
        )}
        </div>
        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          title="Scan Return Barcode (RTO / Customer Return)"
          aria-label="Scan Return Barcode"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-royal-600 shadow-sm transition hover:border-royal-500 hover:bg-royal-50 dark:border-slate-700 dark:bg-slate-900 dark:text-royal-400 dark:hover:bg-slate-800"
        >
          <ScanLine className="h-5 w-5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
        {kpiCards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setActiveKpi(c.key)}
            className="group rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-all hover:border-royal-500 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-royal-500 sm:p-4"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400 sm:text-xs">{c.label}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-colors group-hover:text-royal-600" />
            </div>
            <div className={`mt-1 truncate text-base font-extrabold sm:text-xl ${c.tone === 'pos' ? 'text-emerald-600' : c.tone === 'neg' ? 'text-red-600' : 'text-slate-900 dark:text-white'}`}>
              {c.val}
            </div>
            <div className="mt-1 truncate text-[10px] text-slate-400 sm:text-xs">{c.sub}</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Monthly Revenue & Net Profit (6 Months)</h3>
          <RevenueProfitChart data={d.monthlyTrend} />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Platform-wise Recognized Sales</h3>
          <PlatformSalesChart platformSales={d.platformSales} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Low Stock Alerts</h3>
            <Badge variant={d.lowStockAlerts.length > 0 ? 'danger' : 'success'}>{d.lowStockAlerts.length}</Badge>
          </div>
          {d.lowStockAlerts.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">All products are above minimum stock levels.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead><tr className="border-b text-slate-500"><th className="py-2">SKU</th><th>Product</th><th>Avail</th><th>Min</th></tr></thead>
                <tbody className="divide-y dark:divide-slate-800">
                  {d.lowStockAlerts.map((a) => (
                    <tr key={a.Product_ID}>
                      <td className="py-2 font-semibold">{a.SKU}</td>
                      <td>{a.Product_Name}</td>
                      <td><Badge variant="danger">{a.Available_Stock}</Badge></td>
                      <td>{a.Minimum_Stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Recent Transactions</h3>
          {d.recentTransactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">No transactions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead><tr className="border-b text-slate-500"><th className="py-2">Date</th><th>Type</th><th>Description</th><th>Amount</th></tr></thead>
                <tbody className="divide-y dark:divide-slate-800">
                  {d.recentTransactions.map((t, idx) => (
                    <tr key={idx}>
                      <td className="py-2">{t.date}</td>
                      <td><Badge variant="info">{t.type}</Badge></td>
                      <td>{t.desc}</td>
                      <td className="font-bold">{fmtINR(t.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(activeKpi)}
        onClose={() => setActiveKpi(null)}
        title={selectedCard ? `${selectedCard.label} — Detailed Breakdown` : 'Details'}
        size="xl"
        footer={
          <>
            <button onClick={() => setActiveKpi(null)} className="rounded-lg border px-4 py-2 text-sm dark:border-slate-700">
              Close
            </button>
            {selectedCard && (
              <button
                onClick={() => {
                  const dest = selectedCard.route;
                  setActiveKpi(null);
                  navigate(dest);
                }}
                className="rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-royal-700"
              >
                Open Full Page
              </button>
            )}
          </>
        }
      >
        {renderModalContent()}
      </Modal>
      <ReturnScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        orders={orders}
        returns={returns}
        onSaved={refreshData}
        notify={notify}
        defaultReturnType="RTO Return"
        autoStartCamera={true}
      />
    </div>
  );
};
