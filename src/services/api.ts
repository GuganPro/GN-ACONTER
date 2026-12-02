import { callGas, ApiResponse } from './googleSheets';
import type {
  AppBundle,
  AuditLogEntry,
  DateFilter,
  Product,
  PurchaseItem,
  Purchase,
  Supplier,
  SupplierPayment,
  StockMovement,
  Order,
  CustomerReturn,
} from '../types/database';

export const api = {
  setupDatabase: () => callGas<ApiResponse>('setupDatabase'),

  getInitialBundle: (filter?: DateFilter) =>
    callGas<{ success: boolean; data: AppBundle }>('getInitialBundle', filter),

  uploadFileToDrive: (base64Data: string, fileName: string, mimeType: string, folderType: string) =>
    callGas<{ success: boolean; fileId: string; url: string; webViewUrl: string }>(
      'uploadFileToDrive',
      base64Data,
      fileName,
      mimeType,
      folderType
    ),

  // Products
  saveProduct: (payload: Partial<Product>) => callGas<ApiResponse>('saveProduct', payload),
  getProductDetails: (productId: string) =>
    callGas<{
      success: boolean;
      product: Product;
      movements: StockMovement[];
      purchases: PurchaseItem[];
      orders: Order[];
      returns: CustomerReturn[];
      profitSummary: {
        totalRevenue: number;
        totalCogs: number;
        totalDeductions: number;
        totalReturnLoss: number;
        netProductProfit: number;
      };
    }>('getProductDetails', productId),

  // Suppliers & Payments
  saveSupplier: (payload: Partial<Supplier>) => callGas<ApiResponse>('saveSupplier', payload),
  getSupplierLedger: (supplierId: string) =>
    callGas<{
      success: boolean;
      supplier: Supplier;
      purchases: Purchase[];
      purchaseItems: PurchaseItem[];
      payments: SupplierPayment[];
      timeline: Array<{ date: string; type: string; ref: string; debit: number; credit: number; notes: string }>;
    }>('getSupplierLedger', supplierId),
  saveSupplierPayment: (payload: Record<string, unknown>) => callGas<ApiResponse>('saveSupplierPayment', payload),

  // Purchases & Stock
  savePurchase: (payload: Record<string, unknown>) => callGas<ApiResponse>('savePurchase', payload),
  saveStockAdjustment: (payload: Record<string, unknown>) => callGas<ApiResponse>('saveStockAdjustment', payload),

  // Orders, Packing & Returns
  saveOrder: (payload: Record<string, unknown>) => callGas<ApiResponse>('saveOrder', payload),
  updateOrderStatus: (orderId: string, newStatus: string, extra?: Record<string, unknown>) =>
    callGas<ApiResponse>('updateOrderStatus', orderId, newStatus, extra || {}),
  savePacking: (payload: Record<string, unknown>) => callGas<ApiResponse>('savePacking', payload),
  saveReturn: (payload: Record<string, unknown>) => callGas<ApiResponse>('saveReturn', payload),

  // Expenses & Categories
  saveExpense: (payload: Record<string, unknown>) => callGas<ApiResponse>('saveExpense', payload),
  saveExpenseCategory: (payload: Record<string, unknown>) => callGas<ApiResponse>('saveExpenseCategory', payload),

  // Settlements, Reports & Settings
  saveSettlement: (payload: Record<string, unknown>) => callGas<ApiResponse>('saveSettlement', payload),
  saveMonthlyReportSnapshot: (month: number, year: number) =>
    callGas<ApiResponse>('saveMonthlyReportSnapshot', month, year),
  getAuditLogs: () => callGas<{ success: boolean; logs: AuditLogEntry[] }>('getAuditLogs'),
  saveSettings: (settingsList: Array<{ Setting_Key: string; Setting_Value: string }>) =>
    callGas<ApiResponse>('saveSettings', settingsList),
};
