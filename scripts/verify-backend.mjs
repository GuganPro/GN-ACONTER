import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';

const gsFiles = [
  'Database.gs', 'Code.gs', 'Products.gs', 'Suppliers.gs', 'Purchases.gs',
  'Stock.gs', 'Orders.gs', 'Packing.gs', 'Returns.gs', 'Expenses.gs',
  'Payments.gs', 'Settlements.gs', 'Reports.gs', 'Settings.gs'
];

function makeSheet(name, headers, initialRows = []) {
  const data = [headers.slice(), ...initialRows];
  return {
    name,
    data,
    getLastRow() { return this.data.length; },
    getLastColumn() { return this.data[0].length; },
    getRange(r, c, numRows = 1, numCols = 1) {
      const sheet = this;
      return {
        getValues() {
          const out = [];
          for (let i = 0; i < numRows; i++) {
            const row = sheet.data[r - 1 + i] || [];
            const slice = [];
            for (let j = 0; j < numCols; j++) {
              slice.push(row[c - 1 + j] !== undefined ? row[c - 1 + j] : '');
            }
            out.push(slice);
          }
          return out;
        },
        setValues(vals) {
          for (let i = 0; i < vals.length; i++) {
            const rIdx = r - 1 + i;
            if (!sheet.data[rIdx]) sheet.data[rIdx] = [];
            for (let j = 0; j < vals[i].length; j++) {
              sheet.data[rIdx][c - 1 + j] = vals[i][j];
            }
          }
        },
        setFontWeight() {}
      };
    },
    setFrozenRows() {}
  };
}

const sheetsMap = {
  Products: makeSheet('Products', ["Product_ID","SKU","Product_Name","Brand","Category","Description","Image_URL","Unit","Default_Purchase_Price","Default_Selling_Price","Minimum_Stock","Opening_Stock","Current_Stock","Reserved_Stock","Damaged_Stock","Available_Stock","Product_Status","Created_Date","Notes"]),
  Suppliers: makeSheet('Suppliers', ["Supplier_ID","Shop_Name","Contact_Person","Phone_Number","Email","Address","City","GSTIN","Total_Purchases","Total_Paid","Outstanding_Balance","Advance_Balance","Last_Purchase_Date","Supplier_Status","Notes"]),
  Purchases: makeSheet('Purchases', ["Purchase_ID","Invoice_Number","Purchase_Date","Supplier_ID","Shop_Name","Subtotal","Additional_Charges","Discount","Grand_Total","Amount_Paid","Outstanding_Amount","Payment_Status","Payment_Mode","Notes","Created_At"]),
  PurchaseItems: makeSheet('PurchaseItems', ["Purchase_Item_ID","Purchase_ID","Purchase_Date","Supplier_ID","Shop_Name","Product_ID","Product_Name","Quantity","Unit_Cost","Line_Total","Additional_Cost","Landed_Unit_Cost","Notes"]),
  SupplierPayments: makeSheet('SupplierPayments', ["Payment_ID","Payment_Date","Supplier_ID","Shop_Name","Purchase_ID","Payment_Amount","Payment_Mode","Transaction_Reference","Payment_Notes","Created_At"]),
  StockMovements: makeSheet('StockMovements', ["Movement_ID","Movement_Date","Product_ID","Product_Name","Movement_Type","Reference_ID","Quantity_In","Quantity_Out","Balance_After","Movement_Notes","Created_At"]),
  Orders: makeSheet('Orders', ["Order_ID","Marketplace_Order_ID","Order_Date","Platform","Customer_Name","Customer_Phone","Product_ID","Product_Name","Quantity","Purchase_Cost_Per_Unit","Selling_Price_Per_Unit","Gross_Sales","Platform_Fees","Forward_Shipping","Other_Deductions","Refund_Amount","Order_Status","Delivery_Date","Tracking_ID","Notes","Created_At"]),
  Packing: makeSheet('Packing', ["Packing_ID","Packing_Date","Order_ID","Platform","Product_ID","Product_Name","Quantity","Packing_Material","Material_Quantity","Material_Unit_Cost","Total_Packing_Cost","Packing_Status","Notes","Created_At"]),
  Returns: makeSheet('Returns', ["Return_ID","Original_Order_ID","Marketplace_Order_ID","Platform","Product_ID","Product_Name","Return_Date","Return_Quantity","Return_Reason","Product_Condition","Forward_Shipping_Loss","Return_Shipping_Charge","Product_Cost_Loss","Other_Loss","Restockable_Quantity","Damaged_Quantity","Total_Return_Loss","Refund_Amount","Return_Status","Notes","Created_At"]),
  Expenses: makeSheet('Expenses', ["Expense_ID","Expense_Date","Category_ID","Expense_Category","Description","Supplier_Shop","Quantity","Unit","Unit_Price","Total_Amount","Payment_Mode","Receipt_URL","Notes","Created_At"]),
  ExpenseCategories: makeSheet('ExpenseCategories', ["Category_ID","Category_Name","Description","Default_Status","Created_Date"], [["CAT-001","Packing Tape","Tape","Active","2026-12-01"]]),
  Customers: makeSheet('Customers', ["Customer_ID","Customer_Name","Phone_Number","Email","Address","City","State","Pincode","Total_Orders","Total_Purchases","Created_Date","Notes"]),
  Settlements: makeSheet('Settlements', ["Settlement_ID","Platform","Settlement_Date","Settlement_Reference","Gross_Order_Value","Marketplace_Fees","Shipping_Deductions","Refunds","Other_Deductions","Net_Settlement","Actual_Bank_Credit","Difference","Bank_Reference","Notes","Created_At"]),
  Adjustments: makeSheet('Adjustments', ["Adjustment_ID","Adjustment_Date","Adjustment_Type","Reference_ID","Product_ID","Product_Name","Quantity","Amount","Reason","Notes","Created_At"]),
  AuditLog: makeSheet('AuditLog', ["Log_ID","Timestamp","User","Module","Action","Record_ID","Old_Value","New_Value","Reason","Status"]),
  Settings: makeSheet('Settings', ["Setting_Key","Setting_Value","Description","Updated_At"], [["APP_NAME","GN Technologies Business Manager","Name","2026-12-01"]]),
  MonthlyReports: makeSheet('MonthlyReports', ["Report_ID","Month","Year","Total_Orders","Total_Sales","Total_COGS","Total_Platform_Fees","Total_Shipping","Total_Return_Loss","Total_Expenses","Gross_Profit","Net_Profit","Total_Purchases","Total_Supplier_Payments","Closing_Stock_Value","Generated_At"])
};

const sandbox = {
  console,
  SpreadsheetApp: {
    openById(id) {
      assert.strictEqual(id, '1WkSsCzJ-M_io3pwMprCvoBv1QZh0Hw7a11UTCQ6RJ4M');
      return {
        getSheetByName: (n) => sheetsMap[n] || null,
        insertSheet: (n) => { sheetsMap[n] = makeSheet(n, []); return sheetsMap[n]; }
      };
    }
  },
  LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
  Utilities: {
    formatDate(d, tz, fmt) {
      const iso = d.toISOString();
      if (fmt === 'yyyy-MM-dd') return iso.slice(0, 10);
      if (fmt === 'yyyy-MM') return iso.slice(0, 7);
      if (fmt === 'MMM yyyy') return 'Dec 2026';
      return iso.slice(0, 19).replace('T', ' ');
    }
  },
  Session: { getActiveUser: () => ({ getEmail: () => 'admin@gntech.in' }) }
};

vm.createContext(sandbox);
for (const f of gsFiles) {
  vm.runInContext(fs.readFileSync(path.join('gas', f), 'utf8'), sandbox);
}

const setup = sandbox.setupDatabase();
assert.strictEqual(setup.success, true);
assert.strictEqual(setup.verifiedTabs.length, 17);

const prod = sandbox.saveProduct({ SKU: 'GN-101', Product_Name: 'Earbuds', Category: 'Electronics', Default_Purchase_Price: 150, Default_Selling_Price: 399, Opening_Stock: 10 });
const sup = sandbox.saveSupplier({ Shop_Name: 'ABC Wholesale' });
sandbox.savePurchase({ Supplier_ID: sup.supplierId, Invoice_Number: 'INV-1', Additional_Charges: 100, Amount_Paid: 1000, items: [{ Product_ID: prod.productId, Quantity: 20, Unit_Cost: 150 }] });
sandbox.saveSupplierPayment({ Supplier_ID: sup.supplierId, Payment_Amount: 1100, Transaction_Reference: 'UTR-1' });
assert.strictEqual(sandbox.readSheetObjects_('Suppliers')[0].Outstanding_Balance, 1000);

const ord = sandbox.saveOrder({ Platform: 'Meesho', Product_ID: prod.productId, Quantity: 5, Selling_Price_Per_Unit: 399, Platform_Fees: 40, Forward_Shipping: 60 });
sandbox.savePacking({ Order_ID: ord.orderId, Packing_Material: 'Poly Mailer', Material_Quantity: 1, Material_Unit_Cost: 5 });
sandbox.updateOrderStatus(ord.orderId, 'Shipped', {});
sandbox.updateOrderStatus(ord.orderId, 'Delivered', {});
assert.strictEqual(sandbox.readSheetObjects_('Products')[0].Current_Stock, 25);

sandbox.saveReturn({ Original_Order_ID: ord.orderId, Return_Quantity: 2, Restockable_Quantity: 1, Damaged_Quantity: 1, Product_Cost_Loss: 150, Forward_Shipping_Loss: 60, Return_Shipping_Charge: 50 });
assert.strictEqual(sandbox.readSheetObjects_('Products')[0].Current_Stock, 26);
assert.strictEqual(sandbox.readSheetObjects_('Products')[0].Damaged_Stock, 1);

sandbox.saveExpense({ Expense_Category: 'Packing Tape', Description: 'Tape', Quantity: 10, Unit: 'rolls', Unit_Price: 30 });
const pnl = sandbox.getProfitAndLossReport({ preset: 'all' }).summary;
assert.strictEqual(pnl.recognizedRevenue, 1995);
assert.strictEqual(pnl.netOperatingProfit, 585);

console.log('ALL 14 MODULAR GAS FILES VERIFIED SUCCESSFULLY! Net Profit:', pnl.netOperatingProfit);
