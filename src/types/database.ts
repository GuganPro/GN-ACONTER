export interface Product {
  Product_ID: string;
  SKU: string;
  Product_Name: string;
  Brand: string;
  Category: string;
  Description: string;
  Image_URL: string;
  Unit: string;
  Default_Purchase_Price: number;
  Default_Selling_Price: number;
  Minimum_Stock: number;
  Opening_Stock: number;
  Current_Stock: number;
  Reserved_Stock: number;
  Damaged_Stock: number;
  Available_Stock: number;
  Product_Status: 'Active' | 'Inactive' | string;
  Created_Date: string;
  Notes: string;
}

export interface Supplier {
  Supplier_ID: string;
  Shop_Name: string;
  Contact_Person: string;
  Phone_Number: string;
  Email: string;
  Address: string;
  City: string;
  GSTIN: string;
  Total_Purchases: number;
  Total_Paid: number;
  Outstanding_Balance: number;
  Advance_Balance: number;
  Last_Purchase_Date: string;
  Supplier_Status: string;
  Notes: string;
}

export interface Purchase {
  Purchase_ID: string;
  Invoice_Number: string;
  Purchase_Date: string;
  Supplier_ID: string;
  Shop_Name: string;
  Subtotal: number;
  Additional_Charges: number;
  Discount: number;
  Grand_Total: number;
  Amount_Paid: number;
  Outstanding_Amount: number;
  Payment_Status: 'Paid' | 'Partial' | 'Unpaid' | string;
  Payment_Mode: string;
  Notes: string;
  Created_At: string;
}

export interface PurchaseItem {
  Purchase_Item_ID: string;
  Purchase_ID: string;
  Purchase_Date: string;
  Supplier_ID: string;
  Shop_Name: string;
  Product_ID: string;
  Product_Name: string;
  Quantity: number;
  Unit_Cost: number;
  Line_Total: number;
  Additional_Cost: number;
  Landed_Unit_Cost: number;
  Notes: string;
}

export interface SupplierPayment {
  Payment_ID: string;
  Payment_Date: string;
  Supplier_ID: string;
  Shop_Name: string;
  Purchase_ID: string;
  Payment_Amount: number;
  Payment_Mode: string;
  Transaction_Reference: string;
  Payment_Notes: string;
  Created_At: string;
}

export interface StockMovement {
  Movement_ID: string;
  Movement_Date: string;
  Product_ID: string;
  Product_Name: string;
  Movement_Type: string;
  Reference_ID: string;
  Quantity_In: number;
  Quantity_Out: number;
  Balance_After: number;
  Movement_Notes: string;
  Created_At: string;
}

export interface Order {
  Order_ID: string;
  Marketplace_Order_ID: string;
  Order_Date: string;
  Platform: 'Meesho' | 'Amazon' | 'Flipkart' | 'Direct Sales' | 'Other' | string;
  Customer_Name: string;
  Customer_Phone: string;
  Product_ID: string;
  Product_Name: string;
  Quantity: number;
  Purchase_Cost_Per_Unit: number;
  Selling_Price_Per_Unit: number;
  Gross_Sales: number;
  Platform_Fees: number;
  Forward_Shipping: number;
  Other_Deductions: number;
  Refund_Amount: number;
  Order_Status: 'Ordered' | 'Packed' | 'Shipped' | 'Delivered' | 'Cancelled' | 'Return Requested' | 'Returned' | string;
  Delivery_Date: string;
  Tracking_ID: string;
  Notes: string;
  Created_At: string;
}

export interface PackingRecord {
  Packing_ID: string;
  Packing_Date: string;
  Order_ID: string;
  Platform: string;
  Product_ID: string;
  Product_Name: string;
  Quantity: number;
  Packing_Material: string;
  Material_Quantity: number;
  Material_Unit_Cost: number;
  Total_Packing_Cost: number;
  Packing_Status: string;
  Notes: string;
  Created_At: string;
}

export interface CustomerReturn {
  Return_ID: string;
  Original_Order_ID: string;
  Marketplace_Order_ID: string;
  Platform: string;
  Product_ID: string;
  Product_Name: string;
  Return_Date: string;
  Return_Quantity: number;
  Return_Reason: string;
  Product_Condition: string;
  Forward_Shipping_Loss: number;
  Return_Shipping_Charge: number;
  Product_Cost_Loss: number;
  Other_Loss: number;
  Restockable_Quantity: number;
  Damaged_Quantity: number;
  Total_Return_Loss: number;
  Refund_Amount: number;
  Return_Status: string;
  Notes: string;
  Created_At: string;
}

export interface Expense {
  Expense_ID: string;
  Expense_Date: string;
  Category_ID: string;
  Expense_Category: string;
  Description: string;
  Supplier_Shop: string;
  Quantity: number;
  Unit: string;
  Unit_Price: number;
  Total_Amount: number;
  Payment_Mode: string;
  Receipt_URL: string;
  Notes: string;
  Created_At: string;
}

export interface ExpenseCategory {
  Category_ID: string;
  Category_Name: string;
  Description: string;
  Default_Status: string;
  Created_Date: string;
}

export interface Customer {
  Customer_ID: string;
  Customer_Name: string;
  Phone_Number: string;
  Email: string;
  Address: string;
  City: string;
  State: string;
  Pincode: string;
  Total_Orders: number;
  Total_Purchases: number;
  Created_Date: string;
  Notes: string;
}

export interface Settlement {
  Settlement_ID: string;
  Platform: string;
  Settlement_Date: string;
  Settlement_Reference: string;
  Gross_Order_Value: number;
  Marketplace_Fees: number;
  Shipping_Deductions: number;
  Refunds: number;
  Other_Deductions: number;
  Net_Settlement: number;
  Actual_Bank_Credit: number;
  Difference: number;
  Bank_Reference: string;
  Notes: string;
  Created_At: string;
}

export interface Adjustment {
  Adjustment_ID: string;
  Adjustment_Date: string;
  Adjustment_Type: string;
  Reference_ID: string;
  Product_ID: string;
  Product_Name: string;
  Quantity: number;
  Amount: number;
  Reason: string;
  Notes: string;
  Created_At: string;
}

export interface AuditLogEntry {
  Log_ID: string;
  Timestamp: string;
  User: string;
  Module: string;
  Action: string;
  Record_ID: string;
  Old_Value: string;
  New_Value: string;
  Reason: string;
  Status: string;
}

export interface SettingItem {
  Setting_Key: string;
  Setting_Value: string;
  Description: string;
  Updated_At: string;
}

export interface MonthlyReport {
  Report_ID: string;
  Month: number;
  Year: number;
  Total_Orders: number;
  Total_Sales: number;
  Total_COGS: number;
  Total_Platform_Fees: number;
  Total_Shipping: number;
  Total_Return_Loss: number;
  Total_Expenses: number;
  Gross_Profit: number;
  Net_Profit: number;
  Total_Purchases: number;
  Total_Supplier_Payments: number;
  Closing_Stock_Value: number;
  Generated_At: string;
}

export interface DateFilter {
  preset: 'today' | 'this_week' | 'this_month' | 'last_month' | 'all' | 'custom';
  startDate?: string;
  endDate?: string;
}

export interface DashboardData {
  range: { start: string; end: string };
  kpis: {
    totalProducts: number;
    totalAvailableStock: number;
    totalStockPurchaseValue: number;
    totalOrders: number;
    totalSales: number;
    monthlySales: number;
    monthlyGrossProfit: number;
    monthlyNetProfit: number;
    totalReturnCount: number;
    totalReturnLoss: number;
    totalBusinessExpenses: number;
    totalSupplierOutstanding: number;
  };
  platformSales: Record<string, number>;
  lowStockAlerts: Array<{
    Product_ID: string;
    SKU: string;
    Product_Name: string;
    Available_Stock: number;
    Minimum_Stock: number;
  }>;
  monthlyTrend: Array<{ month: string; revenue: number; profit: number }>;
  recentTransactions: Array<{
    date: string;
    type: string;
    ref: string;
    desc: string;
    amount: number;
    status: string;
  }>;
}

export interface AppBundle {
  products: Product[];
  suppliers: Supplier[];
  purchases: Purchase[];
  purchaseItems: PurchaseItem[];
  supplierPayments: SupplierPayment[];
  stockMovements: StockMovement[];
  orders: Order[];
  packing: PackingRecord[];
  returns: CustomerReturn[];
  expenses: Expense[];
  expenseCategories: ExpenseCategory[];
  customers: Customer[];
  settlements: Settlement[];
  adjustments: Adjustment[];
  settings: SettingItem[];
  monthlyReports: MonthlyReport[];
  dashboard: DashboardData;
}
