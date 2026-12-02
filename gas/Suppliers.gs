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
