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
