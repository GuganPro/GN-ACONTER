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
