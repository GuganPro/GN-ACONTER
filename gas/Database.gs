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
