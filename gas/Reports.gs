/**
 * Reports.gs — Dashboard Metrics, P&L Calculations & Monthly Snapshots
 */

function getDateRange_(filter) {
  const now = new Date();
  const today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
  const preset = (filter && filter.preset) ? filter.preset : 'this_month';

  if (preset === 'today') return { start: today, end: today };
  if (preset === 'this_week') {
    const d = new Date(now);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    return { start: Utilities.formatDate(monday, TZ, 'yyyy-MM-dd'), end: today };
  }
  if (preset === 'last_month') {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth(), 0);
    return { start: Utilities.formatDate(first, TZ, 'yyyy-MM-dd'), end: Utilities.formatDate(last, TZ, 'yyyy-MM-dd') };
  }
  if (preset === 'custom' && filter.startDate && filter.endDate) {
    return { start: filter.startDate, end: filter.endDate };
  }
  if (preset === 'all') return { start: '1900-01-01', end: '2999-12-31' };

  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  return { start: Utilities.formatDate(firstOfMonth, TZ, 'yyyy-MM-dd'), end: today };
}

function inDateRange_(dateStr, range) {
  if (!dateStr) return false;
  const d = String(dateStr).slice(0, 10);
  return d >= range.start && d <= range.end;
}

function computeDashboard_(datasets, dateFilter) {
  const range = getDateRange_(dateFilter);
  const now = new Date();
  const thisMonthRange = getDateRange_({ preset: 'this_month' });

  const products = datasets.products || [];
  const suppliers = datasets.suppliers || [];
  const orders = datasets.orders || [];
  const returns = datasets.returns || [];
  const expenses = datasets.expenses || [];

  let totalProducts = products.filter(function (p) { return p.Product_Status !== 'Inactive'; }).length;
  let totalAvailableStock = 0;
  let totalStockPurchaseValue = 0;
  const lowStockAlerts = [];

  products.forEach(function (p) {
    if (p.Product_Status === 'Inactive') return;
    const avail = int_(p.Available_Stock);
    const curr = int_(p.Current_Stock);
    const minStock = int_(p.Minimum_Stock);
    totalAvailableStock += avail;
    totalStockPurchaseValue += curr * num_(p.Default_Purchase_Price);
    if (avail <= minStock) {
      lowStockAlerts.push({
        Product_ID: p.Product_ID, SKU: p.SKU, Product_Name: p.Product_Name,
        Available_Stock: avail, Minimum_Stock: minStock
      });
    }
  });

  const totalSupplierOutstanding = suppliers.reduce(function (s, sup) { return s + num_(sup.Outstanding_Balance); }, 0);

  const recognizedStatuses = ['Shipped', 'Delivered', 'Returned', 'Return Requested'];
  const filteredOrders = orders.filter(function (o) { return inDateRange_(o.Order_Date, range); });
  const recognizedFiltered = filteredOrders.filter(function (o) { return recognizedStatuses.indexOf(o.Order_Status) !== -1; });

  let totalSales = 0;
  const platformSales = { Meesho: 0, Amazon: 0, Flipkart: 0, 'Direct Sales': 0, Other: 0 };
  recognizedFiltered.forEach(function (o) {
    const gs = num_(o.Gross_Sales);
    totalSales += gs;
    const plat = platformSales.hasOwnProperty(o.Platform) ? o.Platform : 'Other';
    platformSales[plat] += gs;
  });

  const filteredReturns = returns.filter(function (r) { return inDateRange_(r.Return_Date, range); });
  const totalReturnLoss = filteredReturns.reduce(function (s, r) { return s + num_(r.Total_Return_Loss); }, 0);
  const filteredExpenses = expenses.filter(function (e) { return inDateRange_(e.Expense_Date, range); });
  const totalExpenses = filteredExpenses.reduce(function (s, e) { return s + num_(e.Total_Amount); }, 0);

  const monthlyOrders = orders.filter(function (o) {
    return inDateRange_(o.Order_Date, thisMonthRange) && recognizedStatuses.indexOf(o.Order_Status) !== -1;
  });
  let monthlySales = 0, monthlyCOGS = 0, monthlyFees = 0, monthlyShip = 0, monthlyOther = 0;
  monthlyOrders.forEach(function (o) {
    monthlySales += num_(o.Gross_Sales);
    monthlyCOGS += int_(o.Quantity) * num_(o.Purchase_Cost_Per_Unit);
    monthlyFees += num_(o.Platform_Fees);
    monthlyShip += num_(o.Forward_Shipping);
    monthlyOther += num_(o.Other_Deductions);
  });
  const monthlyReturnLoss = returns.filter(function (r) { return inDateRange_(r.Return_Date, thisMonthRange); })
    .reduce(function (acc, r) { return acc + num_(r.Total_Return_Loss); }, 0);
  const monthlyExpenses = expenses.filter(function (e) { return inDateRange_(e.Expense_Date, thisMonthRange); })
    .reduce(function (acc, e) { return acc + num_(e.Total_Amount); }, 0);

  const monthlyGrossProfit = monthlySales - monthlyCOGS;
  const monthlyNetProfit = monthlySales - monthlyCOGS - monthlyFees - monthlyShip - monthlyOther - monthlyReturnLoss - monthlyExpenses;

  const monthlyTrend = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = Utilities.formatDate(d, TZ, 'yyyy-MM');
    const label = Utilities.formatDate(d, TZ, 'MMM yyyy');
    let mSales = 0, mCogs = 0, mFees = 0, mShip = 0, mOther = 0, mRet = 0, mExp = 0;
    orders.forEach(function (o) {
      if (String(o.Order_Date).slice(0, 7) === ym && recognizedStatuses.indexOf(o.Order_Status) !== -1) {
        mSales += num_(o.Gross_Sales);
        mCogs += int_(o.Quantity) * num_(o.Purchase_Cost_Per_Unit);
        mFees += num_(o.Platform_Fees);
        mShip += num_(o.Forward_Shipping);
        mOther += num_(o.Other_Deductions);
      }
    });
    returns.forEach(function (r) { if (String(r.Return_Date).slice(0, 7) === ym) mRet += num_(r.Total_Return_Loss); });
    expenses.forEach(function (e) { if (String(e.Expense_Date).slice(0, 7) === ym) mExp += num_(e.Total_Amount); });
    monthlyTrend.push({
      month: label,
      revenue: num_(mSales),
      profit: num_(mSales - mCogs - mFees - mShip - mOther - mRet - mExp)
    });
  }

  const recent = [];
  orders.slice(-10).forEach(function (o) {
    recent.push({ date: o.Order_Date, type: 'Order (' + o.Platform + ')', ref: o.Order_ID, desc: o.Product_Name + ' x' + o.Quantity, amount: num_(o.Gross_Sales), status: o.Order_Status });
  });
  (datasets.purchases || []).slice(-10).forEach(function (p) {
    recent.push({ date: p.Purchase_Date, type: 'Purchase', ref: p.Purchase_ID, desc: p.Shop_Name + ' (' + p.Invoice_Number + ')', amount: num_(p.Grand_Total), status: p.Payment_Status });
  });
  expenses.slice(-10).forEach(function (e) {
    recent.push({ date: e.Expense_Date, type: 'Expense', ref: e.Expense_ID, desc: e.Expense_Category + ' - ' + e.Description, amount: num_(e.Total_Amount), status: e.Payment_Mode });
  });
  returns.slice(-10).forEach(function (r) {
    recent.push({ date: r.Return_Date, type: 'Return (' + r.Platform + ')', ref: r.Return_ID, desc: r.Product_Name + ' x' + r.Return_Quantity, amount: num_(r.Total_Return_Loss), status: r.Return_Status });
  });
  recent.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });

  return {
    range: range,
    kpis: {
      totalProducts: totalProducts,
      totalAvailableStock: totalAvailableStock,
      totalStockPurchaseValue: num_(totalStockPurchaseValue),
      totalOrders: filteredOrders.length,
      totalSales: num_(totalSales),
      monthlySales: num_(monthlySales),
      monthlyGrossProfit: num_(monthlyGrossProfit),
      monthlyNetProfit: num_(monthlyNetProfit),
      totalReturnCount: filteredReturns.length,
      totalReturnLoss: num_(totalReturnLoss),
      totalBusinessExpenses: num_(totalExpenses),
      totalSupplierOutstanding: num_(totalSupplierOutstanding)
    },
    platformSales: platformSales,
    lowStockAlerts: lowStockAlerts,
    monthlyTrend: monthlyTrend,
    recentTransactions: recent.slice(0, 12)
  };
}

function getProfitAndLossReport(dateFilter) {
  const range = getDateRange_(dateFilter || { preset: 'this_month' });
  const orders = readSheetObjects_('Orders').filter(function (o) { return inDateRange_(o.Order_Date, range); });
  const returns = readSheetObjects_('Returns').filter(function (r) { return inDateRange_(r.Return_Date, range); });
  const expenses = readSheetObjects_('Expenses').filter(function (e) { return inDateRange_(e.Expense_Date, range); });
  const settlements = readSheetObjects_('Settlements').filter(function (s) { return inDateRange_(s.Settlement_Date, range); });
  const packing = readSheetObjects_('Packing').filter(function (pk) { return inDateRange_(pk.Packing_Date, range); });

  const recognizedStatuses = ['Shipped', 'Delivered', 'Returned', 'Return Requested'];
  const recognizedOrders = orders.filter(function (o) { return recognizedStatuses.indexOf(o.Order_Status) !== -1; });
  const pendingOrders = orders.filter(function (o) { return o.Order_Status === 'Ordered' || o.Order_Status === 'Packed'; });
  const cancelledOrders = orders.filter(function (o) { return o.Order_Status === 'Cancelled'; });

  let recognizedRevenue = 0, cogs = 0, platformFees = 0, shippingCharges = 0, otherDeductions = 0;
  recognizedOrders.forEach(function (o) {
    recognizedRevenue += num_(o.Gross_Sales);
    cogs += int_(o.Quantity) * num_(o.Purchase_Cost_Per_Unit);
    platformFees += num_(o.Platform_Fees);
    shippingCharges += num_(o.Forward_Shipping);
    otherDeductions += num_(o.Other_Deductions);
  });

  const returnLosses = returns.reduce(function (s, r) { return s + num_(r.Total_Return_Loss); }, 0);
  const operatingExpenses = expenses.reduce(function (s, e) { return s + num_(e.Total_Amount); }, 0);
  const packingCostInfo = packing.reduce(function (s, pk) { return s + num_(pk.Total_Packing_Cost); }, 0);
  const actualBankSettlements = settlements.reduce(function (s, st) { return s + num_(st.Actual_Bank_Credit); }, 0);

  return {
    success: true,
    range: range,
    summary: {
      recognizedOrderCount: recognizedOrders.length,
      pendingOrderCount: pendingOrders.length,
      pendingOrderValue: num_(pendingOrders.reduce(function (s, o) { return s + num_(o.Gross_Sales); }, 0)),
      cancelledOrderCount: cancelledOrders.length,
      cancelledOrderValue: num_(cancelledOrders.reduce(function (s, o) { return s + num_(o.Gross_Sales); }, 0)),
      recognizedRevenue: num_(recognizedRevenue),
      cogs: num_(cogs),
      grossProfit: num_(recognizedRevenue - cogs),
      platformFees: num_(platformFees),
      shippingCharges: num_(shippingCharges),
      otherDeductions: num_(otherDeductions),
      returnLosses: num_(returnLosses),
      operatingExpenses: num_(operatingExpenses),
      netOperatingProfit: num_(recognizedRevenue - cogs - platformFees - shippingCharges - otherDeductions - returnLosses - operatingExpenses),
      packingCostInfo: num_(packingCostInfo),
      actualBankSettlements: num_(actualBankSettlements)
    }
  };
}

function saveMonthlyReportSnapshot(monthNum, yearNum) {
  return withLock_(function () {
    const m = int_(monthNum);
    const y = int_(yearNum);
    if (m < 1 || m > 12 || y < 2020) throw new Error('Invalid month/year.');
    const ym = y + '-' + String(m).padStart(2, '0');
    const pnl = getProfitAndLossReport({ preset: 'custom', startDate: ym + '-01', endDate: ym + '-31' }).summary;
    const purchases = readSheetObjects_('Purchases').filter(function (p) { return String(p.Purchase_Date).slice(0, 7) === ym; });
    const payments = readSheetObjects_('SupplierPayments').filter(function (pm) { return String(pm.Payment_Date).slice(0, 7) === ym; });
    const products = readSheetObjects_('Products');

    const totalPurchases = purchases.reduce(function (s, p) { return s + num_(p.Grand_Total); }, 0);
    const totalPayments = payments.reduce(function (s, pm) { return s + num_(pm.Payment_Amount); }, 0);
    const closingStockValue = products.reduce(function (s, pr) { return s + (int_(pr.Current_Stock) * num_(pr.Default_Purchase_Price)); }, 0);

    const reports = readSheetObjects_('MonthlyReports');
    const reportId = generateId_('RPT', reports, 'Report_ID');
    appendRowObject_('MonthlyReports', {
      Report_ID: reportId,
      Month: m,
      Year: y,
      Total_Orders: pnl.recognizedOrderCount,
      Total_Sales: pnl.recognizedRevenue,
      Total_COGS: pnl.cogs,
      Total_Platform_Fees: pnl.platformFees,
      Total_Shipping: pnl.shippingCharges,
      Total_Return_Loss: pnl.returnLosses,
      Total_Expenses: pnl.operatingExpenses,
      Gross_Profit: pnl.grossProfit,
      Net_Profit: pnl.netOperatingProfit,
      Total_Purchases: num_(totalPurchases),
      Total_Supplier_Payments: num_(totalPayments),
      Closing_Stock_Value: num_(closingStockValue),
      Generated_At: nowStr_()
    });

    return { success: true, message: 'Monthly report ' + reportId + ' saved.', reportId: reportId };
  });
}
