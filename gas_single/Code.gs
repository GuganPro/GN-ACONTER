// ==================== Database.gs ====================
/**
 * GN TECHNOLOGIES BUSINESS MANAGER
 * Database.gs — Google Sheets Connection, Schema, Locking & Audit Logging
 * Exact Spreadsheet ID: 1WkSsCzJ-M_io3pwMprCvoBv1QZh0Hw7a11UTCQ6RJ4M
 */

const SPREADSHEET_ID = '1WkSsCzJ-M_io3pwMprCvoBv1QZh0Hw7a11UTCQ6RJ4M';
const DRIVE_ROOT_FOLDER = 'GN_Technologies_Assets';
const TZ = 'Asia/Kolkata';

const SCHEMA = {
  Products: [
    'Product_ID', 'SKU', 'Product_Name', 'Brand', 'Category', 'Description',
    'Image_URL', 'Unit', 'Default_Purchase_Price', 'Default_Selling_Price',
    'Minimum_Stock', 'Opening_Stock', 'Current_Stock', 'Reserved_Stock',
    'Damaged_Stock', 'Available_Stock', 'Product_Status', 'Created_Date', 'Notes'
  ],
  Suppliers: [
    'Supplier_ID', 'Shop_Name', 'Contact_Person', 'Phone_Number', 'Email',
    'Address', 'City', 'GSTIN', 'Total_Purchases', 'Total_Paid',
    'Outstanding_Balance', 'Advance_Balance', 'Last_Purchase_Date',
    'Supplier_Status', 'Notes'
  ],
  Purchases: [
    'Purchase_ID', 'Invoice_Number', 'Purchase_Date', 'Supplier_ID', 'Shop_Name',
    'Subtotal', 'Additional_Charges', 'Discount', 'Grand_Total', 'Amount_Paid',
    'Outstanding_Amount', 'Payment_Status', 'Payment_Mode', 'Notes', 'Created_At'
  ],
  PurchaseItems: [
    'Purchase_Item_ID', 'Purchase_ID', 'Purchase_Date', 'Supplier_ID', 'Shop_Name',
    'Product_ID', 'Product_Name', 'Quantity', 'Unit_Cost', 'Line_Total',
    'Additional_Cost', 'Landed_Unit_Cost', 'Notes'
  ],
  SupplierPayments: [
    'Payment_ID', 'Payment_Date', 'Supplier_ID', 'Shop_Name', 'Purchase_ID',
    'Payment_Amount', 'Payment_Mode', 'Transaction_Reference', 'Payment_Notes', 'Created_At'
  ],
  StockMovements: [
    'Movement_ID', 'Movement_Date', 'Product_ID', 'Product_Name', 'Movement_Type',
    'Reference_ID', 'Quantity_In', 'Quantity_Out', 'Balance_After', 'Movement_Notes', 'Created_At'
  ],
  Orders: [
    'Order_ID', 'Marketplace_Order_ID', 'Order_Date', 'Platform', 'Customer_Name',
    'Customer_Phone', 'Product_ID', 'Product_Name', 'Quantity', 'Purchase_Cost_Per_Unit',
    'Selling_Price_Per_Unit', 'Gross_Sales', 'Platform_Fees', 'Forward_Shipping',
    'Other_Deductions', 'Refund_Amount', 'Order_Status', 'Delivery_Date',
    'Tracking_ID', 'Notes', 'Created_At'
  ],
  Packing: [
    'Packing_ID', 'Packing_Date', 'Order_ID', 'Platform', 'Product_ID',
    'Product_Name', 'Quantity', 'Packing_Material', 'Material_Quantity',
    'Material_Unit_Cost', 'Total_Packing_Cost', 'Packing_Status', 'Notes', 'Created_At'
  ],
  Returns: [
    'Return_ID', 'Original_Order_ID', 'Marketplace_Order_ID', 'Platform',
    'Product_ID', 'Product_Name', 'Return_Date', 'Return_Quantity', 'Return_Reason',
    'Product_Condition', 'Forward_Shipping_Loss', 'Return_Shipping_Charge',
    'Product_Cost_Loss', 'Other_Loss', 'Restockable_Quantity', 'Damaged_Quantity',
    'Total_Return_Loss', 'Refund_Amount', 'Return_Status', 'Notes', 'Created_At'
  ],
  Expenses: [
    'Expense_ID', 'Expense_Date', 'Category_ID', 'Expense_Category', 'Description',
    'Supplier_Shop', 'Quantity', 'Unit', 'Unit_Price', 'Total_Amount',
    'Payment_Mode', 'Receipt_URL', 'Notes', 'Created_At'
  ],
  ExpenseCategories: [
    'Category_ID', 'Category_Name', 'Description', 'Default_Status', 'Created_Date'
  ],
  Customers: [
    'Customer_ID', 'Customer_Name', 'Phone_Number', 'Email', 'Address',
    'City', 'State', 'Pincode', 'Total_Orders', 'Total_Purchases', 'Created_Date', 'Notes'
  ],
  Settlements: [
    'Settlement_ID', 'Platform', 'Settlement_Date', 'Settlement_Reference',
    'Gross_Order_Value', 'Marketplace_Fees', 'Shipping_Deductions', 'Refunds',
    'Other_Deductions', 'Net_Settlement', 'Actual_Bank_Credit', 'Difference',
    'Bank_Reference', 'Notes', 'Created_At'
  ],
  Adjustments: [
    'Adjustment_ID', 'Adjustment_Date', 'Adjustment_Type', 'Reference_ID',
    'Product_ID', 'Product_Name', 'Quantity', 'Amount', 'Reason', 'Notes', 'Created_At'
  ],
  AuditLog: [
    'Log_ID', 'Timestamp', 'User', 'Module', 'Action', 'Record_ID',
    'Old_Value', 'New_Value', 'Reason', 'Status'
  ],
  Settings: [
    'Setting_Key', 'Setting_Value', 'Description', 'Updated_At'
  ],
  MonthlyReports: [
    'Report_ID', 'Month', 'Year', 'Total_Orders', 'Total_Sales', 'Total_COGS',
    'Total_Platform_Fees', 'Total_Shipping', 'Total_Return_Loss', 'Total_Expenses',
    'Gross_Profit', 'Net_Profit', 'Total_Purchases', 'Total_Supplier_Payments',
    'Closing_Stock_Value', 'Generated_At'
  ]
};

function getSpreadsheet_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function setupDatabase() {
  return withLock_(function () {
    const ss = getSpreadsheet_();
    const createdTabs = [];
    const verifiedTabs = [];

    Object.keys(SCHEMA).forEach(function (sheetName) {
      const expectedHeaders = SCHEMA[sheetName];
      let sheet = ss.getSheetByName(sheetName);
      if (!sheet) {
        sheet = ss.insertSheet(sheetName);
        sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
        sheet.getRange(1, 1, 1, expectedHeaders.length).setFontWeight('bold');
        sheet.setFrozenRows(1);
        createdTabs.push(sheetName);
      } else {
        const lastCol = Math.max(sheet.getLastColumn(), 1);
        const existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
        const nonEmpty = existingHeaders.filter(function (h) { return String(h).trim() !== ''; });
        if (nonEmpty.length === 0) {
          sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
          sheet.getRange(1, 1, 1, expectedHeaders.length).setFontWeight('bold');
          sheet.setFrozenRows(1);
        } else {
          const missing = expectedHeaders.filter(function (h) { return existingHeaders.indexOf(h) === -1; });
          if (missing.length > 0) {
            const startCol = nonEmpty.length + 1;
            sheet.getRange(1, startCol, 1, missing.length).setValues([missing]);
            sheet.getRange(1, startCol, 1, missing.length).setFontWeight('bold');
          }
        }
        verifiedTabs.push(sheetName);
      }
    });

    if (readSheetObjects_('ExpenseCategories').length === 0) {
      const today = todayStr_();
      const defaults = [
        ['CAT-001', 'Packing Tape', 'Adhesive packing tapes for sealing parcels', 'Active', today],
        ['CAT-002', 'Packing Covers', 'Poly mailers and courier bags for shipping', 'Active', today],
        ['CAT-003', 'Bubble Wrap', 'Protective cushioning wrap for fragile items', 'Active', today],
        ['CAT-004', 'Cartons', 'Corrugated shipping boxes and cartons', 'Active', today],
        ['CAT-005', 'Shipping Labels', 'Thermal and adhesive labels for parcels', 'Active', today],
        ['CAT-006', 'Transport', 'Freight, courier pickup, and local transport', 'Active', today],
        ['CAT-007', 'Fuel', 'Fuel expenses for business deliveries and travel', 'Active', today],
        ['CAT-008', 'Internet', 'Broadband and mobile data charges', 'Active', today],
        ['CAT-009', 'Electricity', 'Warehouse and office electricity bills', 'Active', today],
        ['CAT-010', 'Marketing', 'Marketplace ads and promotional campaigns', 'Active', today],
        ['CAT-011', 'Office Expenses', 'Stationery, printer ink, and general supplies', 'Active', today],
        ['CAT-012', 'Other Expenses', 'Miscellaneous operational expenses', 'Active', today]
      ];
      ss.getSheetByName('ExpenseCategories').getRange(2, 1, defaults.length, defaults[0].length).setValues(defaults);
    }

    if (readSheetObjects_('Settings').length === 0) {
      const now = nowStr_();
      const defaultSettings = [
        ['APP_NAME', 'GN Technologies Business Manager', 'Application display name', now],
        ['CURRENCY', 'INR', 'Default currency code', now],
        ['CURRENCY_SYMBOL', '₹', 'Default currency symbol', now],
        ['DATE_FORMAT', 'DD-MM-YYYY', 'Standard date display format', now],
        ['TIMEZONE', 'Asia/Kolkata', 'Application timezone', now],
        ['DEFAULT_PLATFORM', 'Meesho', 'Default marketplace platform', now],
        ['LOW_STOCK_ALERT', '5', 'Minimum available stock threshold for low stock alerts', now]
      ];
      ss.getSheetByName('Settings').getRange(2, 1, defaultSettings.length, defaultSettings[0].length).setValues(defaultSettings);
    }

    logAudit_('System', 'SETUP', 'DATABASE', '', 'Verified: ' + verifiedTabs.length + ', Created: ' + createdTabs.length, 'Database initialized safely', 'Success');
    return {
      success: true,
      message: 'Database connected and verified. Verified ' + verifiedTabs.length + ' tabs, created ' + createdTabs.length + ' tabs.',
      verifiedTabs: verifiedTabs,
      createdTabs: createdTabs
    };
  });
}

function formatCellValue_(val) {
  if (val instanceof Date) return Utilities.formatDate(val, TZ, 'yyyy-MM-dd');
  return val === null || val === undefined ? '' : val;
}

function formatDateTimeValue_(val) {
  if (val instanceof Date) return Utilities.formatDate(val, TZ, 'yyyy-MM-dd HH:mm:ss');
  return val === null || val === undefined ? '' : String(val);
}

function todayStr_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}

function nowStr_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
}

function num_(v) {
  const n = Number(v);
  return isNaN(n) ? 0 : Math.round(n * 100) / 100;
}

function int_(v) {
  const n = parseInt(v, 10);
  return isNaN(n) ? 0 : n;
}

function readSheetObjects_(sheetName) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Worksheet "' + sheetName + '" not found. Run setupDatabase() first.');
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) return [];

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(function (h) { return String(h).trim(); });
  const results = [];

  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    let hasData = false;
    for (let c = 0; c < headers.length; c++) {
      if (row[c] !== '' && row[c] !== null && row[c] !== undefined) {
        hasData = true;
        break;
      }
    }
    if (!hasData) continue;

    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      if (!headers[c]) continue;
      if (headers[c] === 'Created_At' || headers[c] === 'Timestamp' || headers[c] === 'Updated_At' || headers[c] === 'Generated_At') {
        obj[headers[c]] = formatDateTimeValue_(row[c]);
      } else {
        obj[headers[c]] = formatCellValue_(row[c]);
      }
    }
    results.push(obj);
  }
  return results;
}

function findNextEmptyRow_(sheet, colCount) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 2;
  const values = sheet.getRange(1, 1, lastRow, Math.min(colCount, 3)).getValues();
  for (let r = values.length - 1; r >= 1; r--) {
    if (values[r].some(function (v) { return v !== '' && v !== null && v !== undefined; })) {
      return r + 2;
    }
  }
  return 2;
}

function appendRowObject_(sheetName, obj) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Worksheet "' + sheetName + '" not found.');
  const lastCol = Math.max(sheet.getLastColumn(), SCHEMA[sheetName].length);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); });
  const rowArr = headers.map(function (h) {
    return obj.hasOwnProperty(h) && obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
  });
  const nextRow = findNextEmptyRow_(sheet, headers.length);
  sheet.getRange(nextRow, 1, 1, rowArr.length).setValues([rowArr]);
  return nextRow;
}

function updateRowObject_(sheetName, idField, idValue, updates) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Worksheet "' + sheetName + '" not found.');
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow <= 1) throw new Error('Record "' + idValue + '" not found in ' + sheetName);

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(function (h) { return String(h).trim(); });
  const idIdx = headers.indexOf(idField);
  if (idIdx === -1) throw new Error('Column "' + idField + '" not found in ' + sheetName);

  for (let r = 1; r < values.length; r++) {
    if (String(values[r][idIdx]) === String(idValue)) {
      const updatedRow = values[r].slice();
      Object.keys(updates).forEach(function (k) {
        const colIdx = headers.indexOf(k);
        if (colIdx !== -1) updatedRow[colIdx] = updates[k];
      });
      sheet.getRange(r + 1, 1, 1, headers.length).setValues([updatedRow]);
      return true;
    }
  }
  throw new Error('Record "' + idValue + '" not found in ' + sheetName);
}

function generateId_(prefix, existingRows, idField) {
  let maxNum = 0;
  const re = new RegExp('^' + prefix + '-(\\d+)$');
  existingRows.forEach(function (row) {
    const m = String(row[idField] || '').match(re);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  });
  return prefix + '-' + String(maxNum + 1).padStart(4, '0');
}

function logAudit_(moduleName, action, recordId, oldVal, newVal, reason, status) {
  try {
    const userEmail = Session.getActiveUser().getEmail() || 'Admin';
    appendRowObject_('AuditLog', {
      Log_ID: 'LOG-' + Utilities.formatDate(new Date(), TZ, 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 900 + 100),
      Timestamp: nowStr_(),
      User: userEmail,
      Module: moduleName,
      Action: action,
      Record_ID: String(recordId || ''),
      Old_Value: typeof oldVal === 'object' ? JSON.stringify(oldVal) : String(oldVal || ''),
      New_Value: typeof newVal === 'object' ? JSON.stringify(newVal) : String(newVal || ''),
      Reason: String(reason || ''),
      Status: status || 'Success'
    });
  } catch (e) {
    console.error('AuditLog error:', e);
  }
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  const acquired = lock.tryLock(25000);
  if (!acquired) throw new Error('System is busy processing another transaction. Please retry.');
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}


// ==================== Code.gs ====================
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


// ==================== Products.gs ====================
/**
 * Products.gs — Product Catalog CRUD & Product-wise Profit/History
 */

function getProducts() {
  return { success: true, data: readSheetObjects_('Products') };
}

function saveProduct(payload) {
  return withLock_(function () {
    if (!payload || !payload.Product_Name || !payload.SKU) {
      throw new Error('Product Name and SKU are required.');
    }
    const products = readSheetObjects_('Products');
    const isEdit = Boolean(payload.Product_ID);

    const dupSku = products.find(function (p) {
      return String(p.SKU).toLowerCase() === String(payload.SKU).trim().toLowerCase() &&
        (!isEdit || p.Product_ID !== payload.Product_ID);
    });
    if (dupSku) throw new Error('SKU "' + payload.SKU + '" already exists on ' + dupSku.Product_Name + '.');

    if (isEdit) {
      const existing = products.find(function (p) { return p.Product_ID === payload.Product_ID; });
      if (!existing) throw new Error('Product not found.');

      const updates = {
        SKU: String(payload.SKU).trim(),
        Product_Name: String(payload.Product_Name).trim(),
        Brand: String(payload.Brand || '').trim(),
        Category: String(payload.Category || 'General').trim(),
        Description: String(payload.Description || '').trim(),
        Image_URL: payload.Image_URL !== undefined ? payload.Image_URL : existing.Image_URL,
        Unit: String(payload.Unit || 'Pcs').trim(),
        Default_Purchase_Price: num_(payload.Default_Purchase_Price),
        Default_Selling_Price: num_(payload.Default_Selling_Price),
        Minimum_Stock: int_(payload.Minimum_Stock),
        Product_Status: payload.Product_Status || 'Active',
        Notes: String(payload.Notes || '').trim()
      };
      updateRowObject_('Products', 'Product_ID', payload.Product_ID, updates);
      logAudit_('Products', 'UPDATE', payload.Product_ID, existing.Product_Name, updates.Product_Name, 'Product updated', 'Success');
      return { success: true, message: 'Product updated successfully.', productId: payload.Product_ID };
    } else {
      const productId = generateId_('PRD', products, 'Product_ID');
      const openingStock = Math.max(0, int_(payload.Opening_Stock));
      const newProduct = {
        Product_ID: productId,
        SKU: String(payload.SKU).trim(),
        Product_Name: String(payload.Product_Name).trim(),
        Brand: String(payload.Brand || '').trim(),
        Category: String(payload.Category || 'General').trim(),
        Description: String(payload.Description || '').trim(),
        Image_URL: payload.Image_URL || '',
        Unit: String(payload.Unit || 'Pcs').trim(),
        Default_Purchase_Price: num_(payload.Default_Purchase_Price),
        Default_Selling_Price: num_(payload.Default_Selling_Price),
        Minimum_Stock: int_(payload.Minimum_Stock || 5),
        Opening_Stock: openingStock,
        Current_Stock: openingStock,
        Reserved_Stock: 0,
        Damaged_Stock: 0,
        Available_Stock: openingStock,
        Product_Status: payload.Product_Status || 'Active',
        Created_Date: todayStr_(),
        Notes: String(payload.Notes || '').trim()
      };
      appendRowObject_('Products', newProduct);

      if (openingStock > 0) {
        recordStockMovement_({
          Product_ID: productId,
          Product_Name: newProduct.Product_Name,
          Movement_Type: 'OPENING_STOCK',
          Reference_ID: productId,
          Quantity_In: openingStock,
          Quantity_Out: 0,
          Balance_After: openingStock,
          Movement_Notes: 'Initial opening stock'
        });
      }
      logAudit_('Products', 'CREATE', productId, '', newProduct.Product_Name, 'New product created', 'Success');
      return { success: true, message: 'Product added successfully.', productId: productId };
    }
  });
}

function getProductDetails(productId) {
  const products = readSheetObjects_('Products');
  const product = products.find(function (p) { return p.Product_ID === productId; });
  if (!product) return { success: false, message: 'Product not found.' };

  const movements = readSheetObjects_('StockMovements').filter(function (m) { return m.Product_ID === productId; });
  const purchases = readSheetObjects_('PurchaseItems').filter(function (pi) { return pi.Product_ID === productId; });
  const orders = readSheetObjects_('Orders').filter(function (o) { return o.Product_ID === productId; });
  const returns = readSheetObjects_('Returns').filter(function (r) { return r.Product_ID === productId; });

  const recognizedStatuses = ['Shipped', 'Delivered', 'Returned', 'Return Requested'];
  let totalRevenue = 0, totalCogs = 0, totalDeductions = 0, totalReturnLoss = 0;
  orders.forEach(function (o) {
    if (recognizedStatuses.indexOf(o.Order_Status) !== -1) {
      totalRevenue += num_(o.Gross_Sales);
      totalCogs += int_(o.Quantity) * num_(o.Purchase_Cost_Per_Unit);
      totalDeductions += num_(o.Platform_Fees) + num_(o.Forward_Shipping) + num_(o.Other_Deductions);
    }
  });
  returns.forEach(function (r) { totalReturnLoss += num_(r.Total_Return_Loss); });

  return {
    success: true,
    product: product,
    movements: movements.reverse(),
    purchases: purchases.reverse(),
    orders: orders.reverse(),
    returns: returns.reverse(),
    profitSummary: {
      totalRevenue: num_(totalRevenue),
      totalCogs: num_(totalCogs),
      totalDeductions: num_(totalDeductions),
      totalReturnLoss: num_(totalReturnLoss),
      netProductProfit: num_(totalRevenue - totalCogs - totalDeductions - totalReturnLoss)
    }
  };
}


// ==================== Suppliers.gs ====================
/**
 * Suppliers.gs — Wholesale Shop Management & Individual Ledgers
 */

function getSuppliers() {
  return { success: true, data: readSheetObjects_('Suppliers') };
}

function saveSupplier(payload) {
  return withLock_(function () {
    if (!payload || !payload.Shop_Name) throw new Error('Shop Name is required.');
    const suppliers = readSheetObjects_('Suppliers');
    const isEdit = Boolean(payload.Supplier_ID);

    if (isEdit) {
      const existing = suppliers.find(function (s) { return s.Supplier_ID === payload.Supplier_ID; });
      if (!existing) throw new Error('Supplier not found.');
      const updates = {
        Shop_Name: String(payload.Shop_Name).trim(),
        Contact_Person: String(payload.Contact_Person || '').trim(),
        Phone_Number: String(payload.Phone_Number || '').trim(),
        Email: String(payload.Email || '').trim(),
        Address: String(payload.Address || '').trim(),
        City: String(payload.City || '').trim(),
        GSTIN: String(payload.GSTIN || '').trim(),
        Supplier_Status: payload.Supplier_Status || 'Active',
        Notes: String(payload.Notes || '').trim()
      };
      updateRowObject_('Suppliers', 'Supplier_ID', payload.Supplier_ID, updates);
      logAudit_('Suppliers', 'UPDATE', payload.Supplier_ID, existing.Shop_Name, updates.Shop_Name, 'Supplier updated', 'Success');
      return { success: true, message: 'Supplier updated successfully.', supplierId: payload.Supplier_ID };
    } else {
      const supplierId = generateId_('SUP', suppliers, 'Supplier_ID');
      const newSup = {
        Supplier_ID: supplierId,
        Shop_Name: String(payload.Shop_Name).trim(),
        Contact_Person: String(payload.Contact_Person || '').trim(),
        Phone_Number: String(payload.Phone_Number || '').trim(),
        Email: String(payload.Email || '').trim(),
        Address: String(payload.Address || '').trim(),
        City: String(payload.City || '').trim(),
        GSTIN: String(payload.GSTIN || '').trim(),
        Total_Purchases: 0,
        Total_Paid: 0,
        Outstanding_Balance: 0,
        Advance_Balance: 0,
        Last_Purchase_Date: '',
        Supplier_Status: payload.Supplier_Status || 'Active',
        Notes: String(payload.Notes || '').trim()
      };
      appendRowObject_('Suppliers', newSup);
      logAudit_('Suppliers', 'CREATE', supplierId, '', newSup.Shop_Name, 'New supplier added', 'Success');
      return { success: true, message: 'Supplier added successfully.', supplierId: supplierId };
    }
  });
}

function getSupplierLedger(supplierId) {
  const suppliers = readSheetObjects_('Suppliers');
  const supplier = suppliers.find(function (s) { return s.Supplier_ID === supplierId; });
  if (!supplier) return { success: false, message: 'Supplier not found.' };

  const purchases = readSheetObjects_('Purchases').filter(function (p) { return p.Supplier_ID === supplierId; });
  const purchaseItems = readSheetObjects_('PurchaseItems').filter(function (pi) { return pi.Supplier_ID === supplierId; });
  const payments = readSheetObjects_('SupplierPayments').filter(function (pm) { return pm.Supplier_ID === supplierId; });

  const timeline = [];
  purchases.forEach(function (p) {
    timeline.push({
      date: p.Purchase_Date,
      type: 'Purchase Bill',
      ref: p.Purchase_ID + ' (' + p.Invoice_Number + ')',
      debit: num_(p.Grand_Total),
      credit: 0,
      notes: p.Notes
    });
  });
  payments.forEach(function (pm) {
    timeline.push({
      date: pm.Payment_Date,
      type: 'Payment (' + pm.Payment_Mode + ')',
      ref: pm.Payment_ID + (pm.Transaction_Reference ? ' / ' + pm.Transaction_Reference : ''),
      debit: 0,
      credit: num_(pm.Payment_Amount),
      notes: pm.Payment_Notes
    });
  });
  timeline.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });

  return {
    success: true,
    supplier: supplier,
    purchases: purchases.reverse(),
    purchaseItems: purchaseItems.reverse(),
    payments: payments.reverse(),
    timeline: timeline
  };
}


// ==================== Purchases.gs ====================
/**
 * Purchases.gs — Multi-item Stock Purchase Invoices & Landed Cost
 */

function getPurchases() {
  return { success: true, data: readSheetObjects_('Purchases') };
}

function savePurchase(payload) {
  return withLock_(function () {
    if (!payload || !payload.Supplier_ID) throw new Error('Supplier is required.');
    if (!payload.items || !payload.items.length) throw new Error('At least one product line item is required.');

    const suppliers = readSheetObjects_('Suppliers');
    const supplier = suppliers.find(function (s) { return s.Supplier_ID === payload.Supplier_ID; });
    if (!supplier) throw new Error('Selected supplier not found.');

    const products = readSheetObjects_('Products');
    const purchases = readSheetObjects_('Purchases');
    const purchaseItems = readSheetObjects_('PurchaseItems');

    if (payload.Invoice_Number) {
      const dupInv = purchases.find(function (p) {
        return p.Supplier_ID === payload.Supplier_ID &&
          String(p.Invoice_Number).trim().toLowerCase() === String(payload.Invoice_Number).trim().toLowerCase();
      });
      if (dupInv) {
        throw new Error('Invoice "' + payload.Invoice_Number + '" already recorded for ' + supplier.Shop_Name + ' (' + dupInv.Purchase_ID + ').');
      }
    }

    const purchaseDate = payload.Purchase_Date || todayStr_();
    const additionalCharges = num_(payload.Additional_Charges);
    const discount = num_(payload.Discount);
    const amountPaid = Math.max(0, num_(payload.Amount_Paid));

    let subtotal = 0;
    const validatedItems = payload.items.map(function (item) {
      const prod = products.find(function (p) { return p.Product_ID === item.Product_ID; });
      if (!prod) throw new Error('Product ID "' + item.Product_ID + '" not found.');
      const qty = int_(item.Quantity);
      const unitCost = num_(item.Unit_Cost);
      if (qty <= 0) throw new Error('Quantity must be greater than 0 for ' + prod.Product_Name);
      if (unitCost < 0) throw new Error('Unit cost cannot be negative for ' + prod.Product_Name);
      const lineTotal = num_(qty * unitCost);
      subtotal += lineTotal;
      return { prod: prod, qty: qty, unitCost: unitCost, lineTotal: lineTotal, notes: item.Notes || '' };
    });

    subtotal = num_(subtotal);
    const grandTotal = num_(subtotal + additionalCharges - discount);
    if (grandTotal < 0) throw new Error('Grand Total cannot be negative.');
    if (amountPaid > grandTotal) throw new Error('Amount Paid cannot exceed Grand Total. Use Supplier Payments for advance.');

    const outstanding = num_(grandTotal - amountPaid);
    const paymentStatus = amountPaid <= 0 ? 'Unpaid' : (outstanding <= 0 ? 'Paid' : 'Partial');
    const purchaseId = generateId_('PUR', purchases, 'Purchase_ID');
    const now = nowStr_();

    const purchaseRow = {
      Purchase_ID: purchaseId,
      Invoice_Number: String(payload.Invoice_Number || purchaseId).trim(),
      Purchase_Date: purchaseDate,
      Supplier_ID: supplier.Supplier_ID,
      Shop_Name: supplier.Shop_Name,
      Subtotal: subtotal,
      Additional_Charges: additionalCharges,
      Discount: discount,
      Grand_Total: grandTotal,
      Amount_Paid: amountPaid,
      Outstanding_Amount: outstanding,
      Payment_Status: paymentStatus,
      Payment_Mode: payload.Payment_Mode || 'Cash',
      Notes: String(payload.Notes || '').trim(),
      Created_At: now
    };
    appendRowObject_('Purchases', purchaseRow);

    let nextItemSeq = purchaseItems.length + 1;
    validatedItems.forEach(function (vi) {
      const shareRatio = subtotal > 0 ? (vi.lineTotal / subtotal) : (1 / validatedItems.length);
      const allocatedAddCost = num_(additionalCharges * shareRatio);
      const landedUnitCost = vi.qty > 0 ? num_((vi.lineTotal + allocatedAddCost) / vi.qty) : vi.unitCost;
      const itemId = 'PI-' + String(nextItemSeq++).padStart(5, '0');

      appendRowObject_('PurchaseItems', {
        Purchase_Item_ID: itemId,
        Purchase_ID: purchaseId,
        Purchase_Date: purchaseDate,
        Supplier_ID: supplier.Supplier_ID,
        Shop_Name: supplier.Shop_Name,
        Product_ID: vi.prod.Product_ID,
        Product_Name: vi.prod.Product_Name,
        Quantity: vi.qty,
        Unit_Cost: vi.unitCost,
        Line_Total: vi.lineTotal,
        Additional_Cost: allocatedAddCost,
        Landed_Unit_Cost: landedUnitCost,
        Notes: vi.notes
      });

      const newCurrent = int_(vi.prod.Current_Stock) + vi.qty;
      const newReserved = int_(vi.prod.Reserved_Stock);
      const newAvailable = newCurrent - newReserved;
      vi.prod.Current_Stock = newCurrent;
      vi.prod.Available_Stock = newAvailable;

      updateRowObject_('Products', 'Product_ID', vi.prod.Product_ID, {
        Current_Stock: newCurrent,
        Available_Stock: newAvailable,
        Default_Purchase_Price: vi.unitCost
      });

      recordStockMovement_({
        Movement_Date: purchaseDate,
        Product_ID: vi.prod.Product_ID,
        Product_Name: vi.prod.Product_Name,
        Movement_Type: 'PURCHASE',
        Reference_ID: purchaseId,
        Quantity_In: vi.qty,
        Quantity_Out: 0,
        Balance_After: newCurrent,
        Movement_Notes: 'Purchased from ' + supplier.Shop_Name + ' (Inv: ' + purchaseRow.Invoice_Number + ')'
      });
    });

    if (amountPaid > 0) {
      const payments = readSheetObjects_('SupplierPayments');
      const paymentId = generateId_('PAY', payments, 'Payment_ID');
      appendRowObject_('SupplierPayments', {
        Payment_ID: paymentId,
        Payment_Date: purchaseDate,
        Supplier_ID: supplier.Supplier_ID,
        Shop_Name: supplier.Shop_Name,
        Purchase_ID: purchaseId,
        Payment_Amount: amountPaid,
        Payment_Mode: payload.Payment_Mode || 'Cash',
        Transaction_Reference: payload.Transaction_Reference || purchaseRow.Invoice_Number,
        Payment_Notes: 'Initial payment with purchase ' + purchaseId,
        Created_At: now
      });
    }

    updateRowObject_('Suppliers', 'Supplier_ID', supplier.Supplier_ID, {
      Total_Purchases: num_(supplier.Total_Purchases) + grandTotal,
      Total_Paid: num_(supplier.Total_Paid) + amountPaid,
      Outstanding_Balance: num_(supplier.Outstanding_Balance) + outstanding,
      Last_Purchase_Date: purchaseDate
    });

    logAudit_('Purchases', 'CREATE', purchaseId, '', 'Grand Total: ₹' + grandTotal, 'Purchase from ' + supplier.Shop_Name, 'Success');
    return { success: true, message: 'Purchase ' + purchaseId + ' saved and stock updated.', purchaseId: purchaseId };
  });
}


// ==================== Stock.gs ====================
/**
 * Stock.gs — Stock Ledger Movements & Manual Adjustments
 */

function recordStockMovement_(mv) {
  const existing = readSheetObjects_('StockMovements');
  const movementId = generateId_('MOV', existing, 'Movement_ID');
  appendRowObject_('StockMovements', {
    Movement_ID: movementId,
    Movement_Date: mv.Movement_Date || todayStr_(),
    Product_ID: mv.Product_ID,
    Product_Name: mv.Product_Name,
    Movement_Type: mv.Movement_Type,
    Reference_ID: mv.Reference_ID || '',
    Quantity_In: int_(mv.Quantity_In),
    Quantity_Out: int_(mv.Quantity_Out),
    Balance_After: int_(mv.Balance_After),
    Movement_Notes: mv.Movement_Notes || '',
    Created_At: nowStr_()
  });
  return movementId;
}

function saveStockAdjustment(payload) {
  return withLock_(function () {
    if (!payload || !payload.Product_ID || !payload.Adjustment_Type) {
      throw new Error('Product and Adjustment Type are required.');
    }
    const qty = int_(payload.Quantity);
    if (qty <= 0) throw new Error('Adjustment quantity must be greater than 0.');

    const products = readSheetObjects_('Products');
    const prod = products.find(function (p) { return p.Product_ID === payload.Product_ID; });
    if (!prod) throw new Error('Product not found.');

    const adjustments = readSheetObjects_('Adjustments');
    const adjId = generateId_('ADJ', adjustments, 'Adjustment_ID');
    const adjDate = payload.Adjustment_Date || todayStr_();

    let curr = int_(prod.Current_Stock);
    const res = int_(prod.Reserved_Stock);
    let dmg = int_(prod.Damaged_Stock);
    let mvType = 'ADJUSTMENT_IN';
    let qIn = 0, qOut = 0;

    if (payload.Adjustment_Type === 'Stock Addition') {
      curr += qty;
      qIn = qty;
      mvType = 'ADJUSTMENT_IN';
    } else if (payload.Adjustment_Type === 'Stock Deduction') {
      if (curr - res < qty) throw new Error('Cannot deduct more than available stock (' + (curr - res) + ').');
      curr -= qty;
      qOut = qty;
      mvType = 'ADJUSTMENT_OUT';
    } else if (payload.Adjustment_Type === 'Damaged Write-off') {
      if (curr - res < qty) throw new Error('Cannot mark more than available stock as damaged.');
      curr -= qty;
      dmg += qty;
      qOut = qty;
      mvType = 'ADJUSTMENT_DAMAGED';
    } else {
      throw new Error('Invalid Adjustment Type.');
    }

    updateRowObject_('Products', 'Product_ID', prod.Product_ID, {
      Current_Stock: curr,
      Damaged_Stock: dmg,
      Available_Stock: curr - res
    });

    appendRowObject_('Adjustments', {
      Adjustment_ID: adjId,
      Adjustment_Date: adjDate,
      Adjustment_Type: payload.Adjustment_Type,
      Reference_ID: payload.Reference_ID || adjId,
      Product_ID: prod.Product_ID,
      Product_Name: prod.Product_Name,
      Quantity: qty,
      Amount: num_(qty * num_(prod.Default_Purchase_Price)),
      Reason: String(payload.Reason || '').trim(),
      Notes: String(payload.Notes || '').trim(),
      Created_At: nowStr_()
    });

    recordStockMovement_({
      Movement_Date: adjDate,
      Product_ID: prod.Product_ID,
      Product_Name: prod.Product_Name,
      Movement_Type: mvType,
      Reference_ID: adjId,
      Quantity_In: qIn,
      Quantity_Out: qOut,
      Balance_After: curr,
      Movement_Notes: payload.Adjustment_Type + ': ' + (payload.Reason || 'Manual adjustment')
    });

    logAudit_('Adjustments', 'CREATE', adjId, 'Stock: ' + prod.Current_Stock, 'Stock: ' + curr, payload.Reason || 'Manual adjustment', 'Success');
    return { success: true, message: 'Stock adjustment ' + adjId + ' saved.', adjustmentId: adjId };
  });
}


// ==================== Orders.gs ====================
/**
 * Orders.gs — Platform-wise Order Management & Stock Allocation
 */

function saveOrder(payload) {
  return withLock_(function () {
    if (!payload || !payload.Platform || !payload.Product_ID) {
      throw new Error('Platform and Product are required.');
    }
    const qty = int_(payload.Quantity);
    if (qty <= 0) throw new Error('Order quantity must be greater than 0.');

    const products = readSheetObjects_('Products');
    const prod = products.find(function (p) { return p.Product_ID === payload.Product_ID; });
    if (!prod) throw new Error('Product not found.');

    const orders = readSheetObjects_('Orders');
    const isEdit = Boolean(payload.Order_ID);

    if (isEdit) {
      const existing = orders.find(function (o) { return o.Order_ID === payload.Order_ID; });
      if (!existing) throw new Error('Order not found.');
      const sellPrice = num_(payload.Selling_Price_Per_Unit !== undefined ? payload.Selling_Price_Per_Unit : existing.Selling_Price_Per_Unit);
      const grossSales = num_(int_(existing.Quantity) * sellPrice);
      const updates = {
        Marketplace_Order_ID: String(payload.Marketplace_Order_ID || existing.Marketplace_Order_ID).trim(),
        Customer_Name: String(payload.Customer_Name || '').trim(),
        Customer_Phone: String(payload.Customer_Phone || '').trim(),
        Selling_Price_Per_Unit: sellPrice,
        Gross_Sales: grossSales,
        Platform_Fees: num_(payload.Platform_Fees),
        Forward_Shipping: num_(payload.Forward_Shipping),
        Other_Deductions: num_(payload.Other_Deductions),
        Tracking_ID: String(payload.Tracking_ID || '').trim(),
        Notes: String(payload.Notes || '').trim()
      };
      updateRowObject_('Orders', 'Order_ID', existing.Order_ID, updates);
      logAudit_('Orders', 'UPDATE', existing.Order_ID, '', 'Updated financials/details', 'Order edited', 'Success');
      return { success: true, message: 'Order ' + existing.Order_ID + ' updated.', orderId: existing.Order_ID };
    }

    const available = int_(prod.Available_Stock);
    if (available < qty) {
      throw new Error('Insufficient available stock for "' + prod.Product_Name + '". Available: ' + available + ', Requested: ' + qty);
    }

    if (payload.Marketplace_Order_ID) {
      const dup = orders.find(function (o) {
        return String(o.Marketplace_Order_ID).trim().toLowerCase() === String(payload.Marketplace_Order_ID).trim().toLowerCase() &&
          o.Platform === payload.Platform && o.Order_Status !== 'Cancelled';
      });
      if (dup) throw new Error('Marketplace Order ID "' + payload.Marketplace_Order_ID + '" already exists on ' + payload.Platform + ' (' + dup.Order_ID + ').');
    }

    const orderId = generateId_('ORD', orders, 'Order_ID');
    const orderDate = payload.Order_Date || todayStr_();
    const costPerUnit = num_(payload.Purchase_Cost_Per_Unit !== undefined && payload.Purchase_Cost_Per_Unit !== '' ? payload.Purchase_Cost_Per_Unit : prod.Default_Purchase_Price);
    const sellPrice = num_(payload.Selling_Price_Per_Unit !== undefined && payload.Selling_Price_Per_Unit !== '' ? payload.Selling_Price_Per_Unit : prod.Default_Selling_Price);
    const grossSales = num_(qty * sellPrice);

    const newOrder = {
      Order_ID: orderId,
      Marketplace_Order_ID: String(payload.Marketplace_Order_ID || orderId).trim(),
      Order_Date: orderDate,
      Platform: payload.Platform,
      Customer_Name: String(payload.Customer_Name || '').trim(),
      Customer_Phone: String(payload.Customer_Phone || '').trim(),
      Product_ID: prod.Product_ID,
      Product_Name: prod.Product_Name,
      Quantity: qty,
      Purchase_Cost_Per_Unit: costPerUnit,
      Selling_Price_Per_Unit: sellPrice,
      Gross_Sales: grossSales,
      Platform_Fees: num_(payload.Platform_Fees),
      Forward_Shipping: num_(payload.Forward_Shipping),
      Other_Deductions: num_(payload.Other_Deductions),
      Refund_Amount: 0,
      Order_Status: 'Ordered',
      Delivery_Date: '',
      Tracking_ID: String(payload.Tracking_ID || '').trim(),
      Notes: String(payload.Notes || '').trim(),
      Created_At: nowStr_()
    };
    appendRowObject_('Orders', newOrder);

    const newReserved = int_(prod.Reserved_Stock) + qty;
    const newAvailable = int_(prod.Current_Stock) - newReserved;
    updateRowObject_('Products', 'Product_ID', prod.Product_ID, {
      Reserved_Stock: newReserved,
      Available_Stock: newAvailable
    });

    recordStockMovement_({
      Movement_Date: orderDate,
      Product_ID: prod.Product_ID,
      Product_Name: prod.Product_Name,
      Movement_Type: 'ORDER_RESERVED',
      Reference_ID: orderId,
      Quantity_In: 0,
      Quantity_Out: 0,
      Balance_After: int_(prod.Current_Stock),
      Movement_Notes: 'Reserved ' + qty + ' units for ' + payload.Platform + ' order ' + orderId
    });

    if (newOrder.Customer_Name || newOrder.Customer_Phone) {
      upsertCustomer_(newOrder.Customer_Name, newOrder.Customer_Phone, grossSales);
    }

    logAudit_('Orders', 'CREATE', orderId, '', newOrder.Platform + ' ₹' + grossSales, 'Order created & stock reserved', 'Success');
    return { success: true, message: 'Order ' + orderId + ' created and ' + qty + ' units reserved.', orderId: orderId };
  });
}

function updateOrderStatus(orderId, newStatus, extra) {
  return withLock_(function () {
    const orders = readSheetObjects_('Orders');
    const order = orders.find(function (o) { return o.Order_ID === orderId; });
    if (!order) throw new Error('Order not found.');

    const oldStatus = order.Order_Status;
    if (oldStatus === newStatus) return { success: true, message: 'Status is already ' + newStatus };

    const products = readSheetObjects_('Products');
    const prod = products.find(function (p) { return p.Product_ID === order.Product_ID; });
    if (!prod) throw new Error('Linked product not found.');

    const qty = int_(order.Quantity);
    const movements = readSheetObjects_('StockMovements');
    const alreadyShipped = movements.some(function (m) { return m.Reference_ID === orderId && m.Movement_Type === 'ORDER_SHIPPED'; });
    const alreadyReleased = movements.some(function (m) { return m.Reference_ID === orderId && m.Movement_Type === 'ORDER_CANCELLED_RELEASE'; });

    let curr = int_(prod.Current_Stock);
    let res = int_(prod.Reserved_Stock);

    if (newStatus === 'Shipped' || newStatus === 'Delivered') {
      if (!alreadyShipped) {
        curr = Math.max(0, curr - qty);
        res = Math.max(0, res - qty);
        updateRowObject_('Products', 'Product_ID', prod.Product_ID, {
          Current_Stock: curr,
          Reserved_Stock: res,
          Available_Stock: curr - res
        });
        recordStockMovement_({
          Movement_Date: todayStr_(),
          Product_ID: prod.Product_ID,
          Product_Name: prod.Product_Name,
          Movement_Type: 'ORDER_SHIPPED',
          Reference_ID: orderId,
          Quantity_In: 0,
          Quantity_Out: qty,
          Balance_After: curr,
          Movement_Notes: 'Dispatched ' + order.Platform + ' order ' + orderId
        });
      }
      readSheetObjects_('Packing').filter(function (pk) { return pk.Order_ID === orderId; }).forEach(function (pk) {
        updateRowObject_('Packing', 'Packing_ID', pk.Packing_ID, { Packing_Status: 'Dispatched' });
      });
    } else if (newStatus === 'Cancelled') {
      if (!alreadyReleased) {
        if (alreadyShipped) curr += qty;
        else res = Math.max(0, res - qty);
        updateRowObject_('Products', 'Product_ID', prod.Product_ID, {
          Current_Stock: curr,
          Reserved_Stock: res,
          Available_Stock: curr - res
        });
        recordStockMovement_({
          Movement_Date: todayStr_(),
          Product_ID: prod.Product_ID,
          Product_Name: prod.Product_Name,
          Movement_Type: 'ORDER_CANCELLED_RELEASE',
          Reference_ID: orderId,
          Quantity_In: alreadyShipped ? qty : 0,
          Quantity_Out: 0,
          Balance_After: curr,
          Movement_Notes: 'Order cancelled (' + oldStatus + ' -> Cancelled)'
        });
      }
    }

    const updates = { Order_Status: newStatus };
    if (newStatus === 'Delivered') updates.Delivery_Date = (extra && extra.Delivery_Date) || todayStr_();
    if (extra && extra.Tracking_ID) updates.Tracking_ID = extra.Tracking_ID;

    updateRowObject_('Orders', 'Order_ID', orderId, updates);
    logAudit_('Orders', 'STATUS_CHANGE', orderId, oldStatus, newStatus, 'Order status updated', 'Success');
    return { success: true, message: 'Order ' + orderId + ' updated to ' + newStatus + '.' };
  });
}

function upsertCustomer_(name, phone, orderAmount) {
  const customers = readSheetObjects_('Customers');
  const existing = customers.find(function (c) {
    return (phone && String(c.Phone_Number).trim() === String(phone).trim()) ||
      (!phone && name && String(c.Customer_Name).toLowerCase() === String(name).toLowerCase());
  });
  if (existing) {
    updateRowObject_('Customers', 'Customer_ID', existing.Customer_ID, {
      Total_Orders: int_(existing.Total_Orders) + 1,
      Total_Purchases: num_(existing.Total_Purchases) + num_(orderAmount)
    });
  } else {
    const custId = generateId_('CUS', customers, 'Customer_ID');
    appendRowObject_('Customers', {
      Customer_ID: custId,
      Customer_Name: name || 'Walk-in / Marketplace Customer',
      Phone_Number: phone || '',
      Email: '', Address: '', City: '', State: '', Pincode: '',
      Total_Orders: 1,
      Total_Purchases: num_(orderAmount),
      Created_Date: todayStr_(),
      Notes: 'Auto-created from order'
    });
  }
}


// ==================== Packing.gs ====================
/**
 * Packing.gs — Packing Queue & Dispatch Readiness
 */

function savePacking(payload) {
  return withLock_(function () {
    if (!payload || !payload.Order_ID) throw new Error('Order ID is required.');
    const orders = readSheetObjects_('Orders');
    const order = orders.find(function (o) { return o.Order_ID === payload.Order_ID; });
    if (!order) throw new Error('Order not found.');
    if (order.Order_Status === 'Cancelled' || order.Order_Status === 'Returned') {
      throw new Error('Cannot pack a ' + order.Order_Status + ' order.');
    }

    const packings = readSheetObjects_('Packing');
    const existingPack = packings.find(function (pk) { return pk.Order_ID === order.Order_ID; });
    if (existingPack) throw new Error('Order ' + order.Order_ID + ' already has packing record ' + existingPack.Packing_ID + '.');

    const matQty = num_(payload.Material_Quantity || 1);
    const matCost = num_(payload.Material_Unit_Cost || 0);
    const totalPackingCost = num_(matQty * matCost);
    const packingId = generateId_('PKG', packings, 'Packing_ID');

    appendRowObject_('Packing', {
      Packing_ID: packingId,
      Packing_Date: payload.Packing_Date || todayStr_(),
      Order_ID: order.Order_ID,
      Platform: order.Platform,
      Product_ID: order.Product_ID,
      Product_Name: order.Product_Name,
      Quantity: int_(order.Quantity),
      Packing_Material: String(payload.Packing_Material || 'Poly Mailer + Tape').trim(),
      Material_Quantity: matQty,
      Material_Unit_Cost: matCost,
      Total_Packing_Cost: totalPackingCost,
      Packing_Status: payload.Packing_Status || 'Ready for Dispatch',
      Notes: String(payload.Notes || '').trim(),
      Created_At: nowStr_()
    });

    if (order.Order_Status === 'Ordered') {
      updateRowObject_('Orders', 'Order_ID', order.Order_ID, { Order_Status: 'Packed' });
    }
    logAudit_('Packing', 'CREATE', packingId, order.Order_Status, 'Packed', 'Order packed (' + (payload.Packing_Material || '') + ')', 'Success');
    return { success: true, message: 'Packing ' + packingId + ' recorded for order ' + order.Order_ID + '.', packingId: packingId };
  });
}

function updatePackingStatus(packingId, newStatus) {
  return withLock_(function () {
    updateRowObject_('Packing', 'Packing_ID', packingId, { Packing_Status: newStatus });
    return { success: true, message: 'Packing status updated to ' + newStatus };
  });
}


// ==================== Returns.gs ====================
/**
 * Returns.gs — Customer Returns, Losses & Sellable Stock Restoration
 */

function saveReturn(payload) {
  return withLock_(function () {
    if (!payload || !payload.Original_Order_ID) throw new Error('Original Order ID is required.');
    const orders = readSheetObjects_('Orders');
    const order = orders.find(function (o) { return o.Order_ID === payload.Original_Order_ID; });
    if (!order) throw new Error('Original order not found.');

    const retQty = int_(payload.Return_Quantity);
    if (retQty <= 0) throw new Error('Return quantity must be greater than 0.');

    const returns = readSheetObjects_('Returns');
    const priorReturnedQty = returns
      .filter(function (r) { return r.Original_Order_ID === order.Order_ID; })
      .reduce(function (sum, r) { return sum + int_(r.Return_Quantity); }, 0);

    if (priorReturnedQty + retQty > int_(order.Quantity)) {
      throw new Error('Total return quantity (' + (priorReturnedQty + retQty) + ') exceeds original order quantity (' + order.Quantity + ').');
    }

    const restockQty = Math.max(0, int_(payload.Restockable_Quantity));
    const damagedQty = Math.max(0, int_(payload.Damaged_Quantity));
    if (restockQty + damagedQty > retQty) {
      throw new Error('Restockable + Damaged quantity cannot exceed Return Quantity (' + retQty + ').');
    }

    const fwdLoss = num_(payload.Forward_Shipping_Loss);
    const retShipCharge = num_(payload.Return_Shipping_Charge);
    const prodCostLoss = num_(payload.Product_Cost_Loss);
    const otherLoss = num_(payload.Other_Loss);
    const totalReturnLoss = num_(prodCostLoss + fwdLoss + retShipCharge + otherLoss);
    const refundAmt = num_(payload.Refund_Amount);

    const returnId = generateId_('RET', returns, 'Return_ID');
    const returnDate = payload.Return_Date || todayStr_();
    const returnStatus = payload.Return_Status || ((restockQty + damagedQty === retQty) ? 'Completed' : 'Pending Inspection');

    appendRowObject_('Returns', {
      Return_ID: returnId,
      Original_Order_ID: order.Order_ID,
      Marketplace_Order_ID: order.Marketplace_Order_ID,
      Platform: order.Platform,
      Product_ID: order.Product_ID,
      Product_Name: order.Product_Name,
      Return_Date: returnDate,
      Return_Quantity: retQty,
      Return_Reason: String(payload.Return_Reason || '').trim(),
      Product_Condition: String(payload.Product_Condition || 'Needs inspection').trim(),
      Forward_Shipping_Loss: fwdLoss,
      Return_Shipping_Charge: retShipCharge,
      Product_Cost_Loss: prodCostLoss,
      Other_Loss: otherLoss,
      Restockable_Quantity: restockQty,
      Damaged_Quantity: damagedQty,
      Total_Return_Loss: totalReturnLoss,
      Refund_Amount: refundAmt,
      Return_Status: returnStatus,
      Notes: String(payload.Notes || '').trim(),
      Created_At: nowStr_()
    });

    const products = readSheetObjects_('Products');
    const prod = products.find(function (p) { return p.Product_ID === order.Product_ID; });
    if (prod) {
      const curr = int_(prod.Current_Stock) + restockQty;
      const dmg = int_(prod.Damaged_Stock) + damagedQty;
      const res = int_(prod.Reserved_Stock);
      updateRowObject_('Products', 'Product_ID', prod.Product_ID, {
        Current_Stock: curr,
        Damaged_Stock: dmg,
        Available_Stock: curr - res
      });

      if (restockQty > 0) {
        recordStockMovement_({
          Movement_Date: returnDate,
          Product_ID: prod.Product_ID,
          Product_Name: prod.Product_Name,
          Movement_Type: 'RETURN_RESTOCK',
          Reference_ID: returnId,
          Quantity_In: restockQty,
          Quantity_Out: 0,
          Balance_After: curr,
          Movement_Notes: 'Sellable return restored from ' + order.Order_ID
        });
      }
      if (damagedQty > 0) {
        recordStockMovement_({
          Movement_Date: returnDate,
          Product_ID: prod.Product_ID,
          Product_Name: prod.Product_Name,
          Movement_Type: 'RETURN_DAMAGED',
          Reference_ID: returnId,
          Quantity_In: 0,
          Quantity_Out: 0,
          Balance_After: curr,
          Movement_Notes: 'Damaged return (' + damagedQty + ' units) from ' + order.Order_ID + ' - NOT added to sellable stock'
        });
      }
    }

    updateRowObject_('Orders', 'Order_ID', order.Order_ID, {
      Order_Status: returnStatus === 'Pending Inspection' ? 'Return Requested' : 'Returned',
      Refund_Amount: num_(order.Refund_Amount) + refundAmt
    });

    logAudit_('Returns', 'CREATE', returnId, order.Order_ID, 'Loss: ₹' + totalReturnLoss, 'Customer return recorded', 'Success');
    return { success: true, message: 'Return ' + returnId + ' recorded. Total Loss: ₹' + totalReturnLoss, returnId: returnId };
  });
}


// ==================== Expenses.gs ====================
/**
 * Expenses.gs — Business Expenses & Custom Expense Categories
 */

function saveExpenseCategory(payload) {
  return withLock_(function () {
    if (!payload || !payload.Category_Name) throw new Error('Category Name is required.');
    const cats = readSheetObjects_('ExpenseCategories');
    if (payload.Category_ID) {
      updateRowObject_('ExpenseCategories', 'Category_ID', payload.Category_ID, {
        Category_Name: String(payload.Category_Name).trim(),
        Description: String(payload.Description || '').trim(),
        Default_Status: payload.Default_Status || 'Active'
      });
      return { success: true, message: 'Category updated.' };
    } else {
      const dup = cats.find(function (c) { return String(c.Category_Name).toLowerCase() === String(payload.Category_Name).trim().toLowerCase(); });
      if (dup) throw new Error('Category "' + payload.Category_Name + '" already exists.');
      const catId = generateId_('CAT', cats, 'Category_ID');
      appendRowObject_('ExpenseCategories', {
        Category_ID: catId,
        Category_Name: String(payload.Category_Name).trim(),
        Description: String(payload.Description || '').trim(),
        Default_Status: payload.Default_Status || 'Active',
        Created_Date: todayStr_()
      });
      return { success: true, message: 'Category "' + payload.Category_Name + '" added.', categoryId: catId };
    }
  });
}

function saveExpense(payload) {
  return withLock_(function () {
    if (!payload || !payload.Expense_Category || !payload.Description) {
      throw new Error('Expense Category and Description are required.');
    }
    const qty = num_(payload.Quantity || 1);
    const unitPrice = num_(payload.Unit_Price);
    const totalAmount = payload.Total_Amount !== undefined && payload.Total_Amount !== '' ? num_(payload.Total_Amount) : num_(qty * unitPrice);
    if (totalAmount <= 0) throw new Error('Total Amount must be greater than 0.');

    const expenses = readSheetObjects_('Expenses');
    const expenseId = generateId_('EXP', expenses, 'Expense_ID');
    const cats = readSheetObjects_('ExpenseCategories');
    const cat = cats.find(function (c) { return c.Category_Name === payload.Expense_Category || c.Category_ID === payload.Category_ID; });

    appendRowObject_('Expenses', {
      Expense_ID: expenseId,
      Expense_Date: payload.Expense_Date || todayStr_(),
      Category_ID: cat ? cat.Category_ID : (payload.Category_ID || ''),
      Expense_Category: cat ? cat.Category_Name : payload.Expense_Category,
      Description: String(payload.Description).trim(),
      Supplier_Shop: String(payload.Supplier_Shop || '').trim(),
      Quantity: qty,
      Unit: String(payload.Unit || 'Pcs').trim(),
      Unit_Price: unitPrice,
      Total_Amount: totalAmount,
      Payment_Mode: payload.Payment_Mode || 'Cash',
      Receipt_URL: payload.Receipt_URL || '',
      Notes: String(payload.Notes || '').trim(),
      Created_At: nowStr_()
    });

    logAudit_('Expenses', 'CREATE', expenseId, '', '₹' + totalAmount + ' (' + payload.Expense_Category + ')', payload.Description, 'Success');
    return { success: true, message: 'Expense ' + expenseId + ' (₹' + totalAmount + ') recorded.', expenseId: expenseId };
  });
}


// ==================== Payments.gs ====================
/**
 * Payments.gs — Supplier Payment Ledger & Bill Allocation
 */

function saveSupplierPayment(payload) {
  return withLock_(function () {
    if (!payload || !payload.Supplier_ID) throw new Error('Supplier is required.');
    const amount = num_(payload.Payment_Amount);
    if (amount <= 0) throw new Error('Payment amount must be greater than 0.');

    const suppliers = readSheetObjects_('Suppliers');
    const supplier = suppliers.find(function (s) { return s.Supplier_ID === payload.Supplier_ID; });
    if (!supplier) throw new Error('Supplier not found.');

    const payments = readSheetObjects_('SupplierPayments');
    const paymentDate = payload.Payment_Date || todayStr_();
    const txRef = String(payload.Transaction_Reference || '').trim();

    if (txRef) {
      const dupRef = payments.find(function (p) {
        return p.Supplier_ID === supplier.Supplier_ID &&
          String(p.Transaction_Reference).trim().toLowerCase() === txRef.toLowerCase();
      });
      if (dupRef) {
        throw new Error('Duplicate payment blocked: Transaction reference "' + txRef + '" already exists (' + dupRef.Payment_ID + ').');
      }
    }

    const currentOutstanding = num_(supplier.Outstanding_Balance);
    const allowAdvance = Boolean(payload.Allow_Advance);

    if (amount > currentOutstanding && !allowAdvance) {
      throw new Error('Payment (₹' + amount + ') exceeds supplier outstanding balance (₹' + currentOutstanding + '). Enable Advance Payment if intended.');
    }

    const purchases = readSheetObjects_('Purchases').filter(function (p) {
      return p.Supplier_ID === supplier.Supplier_ID && num_(p.Outstanding_Amount) > 0;
    });

    let remainingToAllocate = amount;
    let allocatedPurchaseId = payload.Purchase_ID || '';

    if (allocatedPurchaseId && allocatedPurchaseId !== 'AUTO') {
      const targetPur = purchases.find(function (p) { return p.Purchase_ID === allocatedPurchaseId; });
      if (!targetPur) throw new Error('Selected purchase bill has no outstanding balance.');
      if (amount > num_(targetPur.Outstanding_Amount) && !allowAdvance) {
        throw new Error('Payment exceeds selected bill outstanding (₹' + targetPur.Outstanding_Amount + ').');
      }
      const applyAmt = Math.min(remainingToAllocate, num_(targetPur.Outstanding_Amount));
      const newPaid = num_(targetPur.Amount_Paid) + applyAmt;
      const newOut = num_(targetPur.Outstanding_Amount) - applyAmt;
      updateRowObject_('Purchases', 'Purchase_ID', targetPur.Purchase_ID, {
        Amount_Paid: newPaid,
        Outstanding_Amount: newOut,
        Payment_Status: newOut <= 0 ? 'Paid' : 'Partial'
      });
    } else {
      purchases.sort(function (a, b) { return String(a.Purchase_Date).localeCompare(String(b.Purchase_Date)); });
      const touchedIds = [];
      for (let i = 0; i < purchases.length && remainingToAllocate > 0; i++) {
        const pur = purchases[i];
        const billOut = num_(pur.Outstanding_Amount);
        const applyAmt = Math.min(remainingToAllocate, billOut);
        const newPaid = num_(pur.Amount_Paid) + applyAmt;
        const newOut = num_(billOut - applyAmt);
        updateRowObject_('Purchases', 'Purchase_ID', pur.Purchase_ID, {
          Amount_Paid: newPaid,
          Outstanding_Amount: newOut,
          Payment_Status: newOut <= 0 ? 'Paid' : 'Partial'
        });
        remainingToAllocate = num_(remainingToAllocate - applyAmt);
        touchedIds.push(pur.Purchase_ID);
      }
      allocatedPurchaseId = touchedIds.join(', ') || 'ADVANCE';
    }

    const paymentId = generateId_('PAY', payments, 'Payment_ID');
    appendRowObject_('SupplierPayments', {
      Payment_ID: paymentId,
      Payment_Date: paymentDate,
      Supplier_ID: supplier.Supplier_ID,
      Shop_Name: supplier.Shop_Name,
      Purchase_ID: allocatedPurchaseId,
      Payment_Amount: amount,
      Payment_Mode: payload.Payment_Mode || 'UPI',
      Transaction_Reference: txRef || paymentId,
      Payment_Notes: String(payload.Payment_Notes || '').trim(),
      Created_At: nowStr_()
    });

    const newSupplierPaid = num_(supplier.Total_Paid) + amount;
    const newSupplierOut = Math.max(0, num_(currentOutstanding - amount));
    const newAdvance = num_(supplier.Advance_Balance) + (amount > currentOutstanding ? num_(amount - currentOutstanding) : 0);

    updateRowObject_('Suppliers', 'Supplier_ID', supplier.Supplier_ID, {
      Total_Paid: newSupplierPaid,
      Outstanding_Balance: newSupplierOut,
      Advance_Balance: newAdvance
    });

    logAudit_('SupplierPayments', 'CREATE', paymentId, 'Out: ₹' + currentOutstanding, 'Paid: ₹' + amount + ', New Out: ₹' + newSupplierOut, 'Supplier payment recorded', 'Success');
    return { success: true, message: 'Payment ' + paymentId + ' recorded. Remaining balance: ₹' + newSupplierOut, paymentId: paymentId };
  });
}


// ==================== Settlements.gs ====================
/**
 * Settlements.gs — Marketplace Bank Settlement Reconciliation
 */

function saveSettlement(payload) {
  return withLock_(function () {
    if (!payload || !payload.Platform || !payload.Settlement_Reference) {
      throw new Error('Platform and Settlement Reference are required.');
    }
    const settlements = readSheetObjects_('Settlements');
    const dup = settlements.find(function (s) {
      return String(s.Settlement_Reference).trim().toLowerCase() === String(payload.Settlement_Reference).trim().toLowerCase() &&
        s.Platform === payload.Platform;
    });
    if (dup) throw new Error('Settlement reference "' + payload.Settlement_Reference + '" already exists for ' + payload.Platform + '.');

    const gross = num_(payload.Gross_Order_Value);
    const fees = num_(payload.Marketplace_Fees);
    const ship = num_(payload.Shipping_Deductions);
    const refunds = num_(payload.Refunds);
    const other = num_(payload.Other_Deductions);
    const netSettlement = num_(gross - fees - ship - refunds - other);
    const bankCredit = num_(payload.Actual_Bank_Credit);
    const diff = num_(bankCredit - netSettlement);

    const settlementId = generateId_('SET', settlements, 'Settlement_ID');
    appendRowObject_('Settlements', {
      Settlement_ID: settlementId,
      Platform: payload.Platform,
      Settlement_Date: payload.Settlement_Date || todayStr_(),
      Settlement_Reference: String(payload.Settlement_Reference).trim(),
      Gross_Order_Value: gross,
      Marketplace_Fees: fees,
      Shipping_Deductions: ship,
      Refunds: refunds,
      Other_Deductions: other,
      Net_Settlement: netSettlement,
      Actual_Bank_Credit: bankCredit,
      Difference: diff,
      Bank_Reference: String(payload.Bank_Reference || '').trim(),
      Notes: String(payload.Notes || '').trim(),
      Created_At: nowStr_()
    });

    logAudit_('Settlements', 'CREATE', settlementId, '', payload.Platform + ' Bank Credit: ₹' + bankCredit, 'Settlement recorded', 'Success');
    return { success: true, message: 'Settlement ' + settlementId + ' saved.', settlementId: settlementId };
  });
}


// ==================== Reports.gs ====================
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


// ==================== Settings.gs ====================
/**
 * Settings.gs — Application Settings & Audit Log Retrieval
 */

function getAuditLogs() {
  try {
    const logs = readSheetObjects_('AuditLog');
    return { success: true, logs: logs.slice(-200).reverse() };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function saveSettings(settingsList) {
  return withLock_(function () {
    const existing = readSheetObjects_('Settings');
    const now = nowStr_();
    settingsList.forEach(function (item) {
      const found = existing.find(function (s) { return s.Setting_Key === item.Setting_Key; });
      if (found) {
        updateRowObject_('Settings', 'Setting_Key', item.Setting_Key, {
          Setting_Value: item.Setting_Value,
          Updated_At: now
        });
      } else {
        appendRowObject_('Settings', {
          Setting_Key: item.Setting_Key,
          Setting_Value: item.Setting_Value,
          Description: item.Description || '',
          Updated_At: now
        });
      }
    });
    logAudit_('Settings', 'UPDATE', 'APP_SETTINGS', '', JSON.stringify(settingsList), 'Settings updated', 'Success');
    return { success: true, message: 'Settings saved successfully.' };
  });
}
