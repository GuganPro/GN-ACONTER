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
