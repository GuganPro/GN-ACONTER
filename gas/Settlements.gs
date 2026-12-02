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
