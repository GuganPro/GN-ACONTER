/**
 * Code.gs — Web App Entry Point, Drive Uploads & Initial Bundle API
 */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('GN Technologies Business Manager')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');
}

/**
 * JSON API endpoint for Netlify / external proxy (server-to-server)
 */
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action;
    const args = Array.isArray(body.args) ? body.args : [];

    const ALLOWED_ACTIONS = {
      setupDatabase: setupDatabase,
      getInitialBundle: getInitialBundle,
      getDashboardData: getDashboardData,
      uploadFileToDrive: uploadFileToDrive,
      getProducts: getProducts,
      saveProduct: saveProduct,
      getProductDetails: getProductDetails,
      getSuppliers: getSuppliers,
      saveSupplier: saveSupplier,
      getSupplierLedger: getSupplierLedger,
      saveSupplierPayment: saveSupplierPayment,
      getPurchases: getPurchases,
      savePurchase: savePurchase,
      saveStockAdjustment: saveStockAdjustment,
      saveOrder: saveOrder,
      updateOrderStatus: updateOrderStatus,
      savePacking: savePacking,
      updatePackingStatus: updatePackingStatus,
      saveReturn: saveReturn,
      saveExpenseCategory: saveExpenseCategory,
      saveExpense: saveExpense,
      saveSettlement: saveSettlement,
      getProfitAndLossReport: getProfitAndLossReport,
      saveMonthlyReportSnapshot: saveMonthlyReportSnapshot,
      getAuditLogs: getAuditLogs,
      saveSettings: saveSettings
    };

    if (!action || !ALLOWED_ACTIONS[action]) {
      return ContentService.createTextOutput(
        JSON.stringify({ success: false, message: 'Unknown or disallowed action: ' + action })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const result = ALLOWED_ACTIONS[action].apply(null, args);
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ success: false, message: err.message || String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function getOrCreateDriveFolder_(subFolderName) {
  const rootFolders = DriveApp.getFoldersByName(DRIVE_ROOT_FOLDER);
  const root = rootFolders.hasNext() ? rootFolders.next() : DriveApp.createFolder(DRIVE_ROOT_FOLDER);
  if (!subFolderName) return root;
  const subs = root.getFoldersByName(subFolderName);
  return subs.hasNext() ? subs.next() : root.createFolder(subFolderName);
}

function uploadFileToDrive(base64Data, fileName, mimeType, folderType) {
  try {
    if (!base64Data || !fileName) throw new Error('Invalid file data.');
    const cleanBase64 = base64Data.indexOf(',') !== -1 ? base64Data.split(',')[1] : base64Data;
    const decoded = Utilities.base64Decode(cleanBase64);
    const blob = Utilities.newBlob(decoded, mimeType || 'image/png', fileName);
    const folder = getOrCreateDriveFolder_(folderType || 'General');
    const file = folder.createFile(blob);
    return {
      success: true,
      fileId: file.getId(),
      url: 'https://drive.google.com/uc?export=view&id=' + file.getId(),
      webViewUrl: file.getUrl()
    };
  } catch (err) {
    return { success: false, message: 'Drive upload failed: ' + err.message };
  }
}

function getInitialBundle(dateFilter) {
  try {
    const products = readSheetObjects_('Products');
    const suppliers = readSheetObjects_('Suppliers');
    const purchases = readSheetObjects_('Purchases');
    const purchaseItems = readSheetObjects_('PurchaseItems');
    const supplierPayments = readSheetObjects_('SupplierPayments');
    const stockMovements = readSheetObjects_('StockMovements');
    const orders = readSheetObjects_('Orders');
    const packing = readSheetObjects_('Packing');
    const returns = readSheetObjects_('Returns');
    const expenses = readSheetObjects_('Expenses');
    const expenseCategories = readSheetObjects_('ExpenseCategories');
    const customers = readSheetObjects_('Customers');
    const settlements = readSheetObjects_('Settlements');
    const adjustments = readSheetObjects_('Adjustments');
    const settings = readSheetObjects_('Settings');
    const monthlyReports = readSheetObjects_('MonthlyReports');

    const dashboard = computeDashboard_(
      { products: products, suppliers: suppliers, orders: orders, returns: returns, expenses: expenses, purchases: purchases },
      dateFilter || { preset: 'this_month' }
    );

    return {
      success: true,
      data: {
        products: products,
        suppliers: suppliers,
        purchases: purchases,
        purchaseItems: purchaseItems,
        supplierPayments: supplierPayments,
        stockMovements: stockMovements,
        orders: orders,
        packing: packing,
        returns: returns,
        expenses: expenses,
        expenseCategories: expenseCategories,
        customers: customers,
        settlements: settlements,
        adjustments: adjustments,
        settings: settings,
        monthlyReports: monthlyReports,
        dashboard: dashboard
      }
    };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function getDashboardData(dateFilter) {
  return getInitialBundle(dateFilter);
}
