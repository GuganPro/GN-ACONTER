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
    const existingRet = payload.Return_ID
      ? returns.find(function (r) { return r.Return_ID === payload.Return_ID; })
      : null;

    if (!existingRet) {
      const priorReturnedQty = returns
        .filter(function (r) { return r.Original_Order_ID === order.Order_ID; })
        .reduce(function (sum, r) { return sum + int_(r.Return_Quantity); }, 0);

      if (priorReturnedQty + retQty > int_(order.Quantity)) {
        throw new Error('Total return quantity (' + (priorReturnedQty + retQty) + ') exceeds original order quantity (' + order.Quantity + ').');
      }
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

    const returnDate = payload.Return_Date || todayStr_();
    const returnStatus = payload.Return_Status || ((restockQty + damagedQty === retQty) ? 'Completed' : 'Pending Inspection');

    let returnId = '';
    let deltaRestock = restockQty;
    let deltaDamaged = damagedQty;
    let deltaRefund = refundAmt;

    if (existingRet) {
      returnId = existingRet.Return_ID;
      deltaRestock = restockQty - int_(existingRet.Restockable_Quantity);
      deltaDamaged = damagedQty - int_(existingRet.Damaged_Quantity);
      deltaRefund = refundAmt - num_(existingRet.Refund_Amount);

      updateRowObject_('Returns', 'Return_ID', returnId, {
        Return_Date: returnDate,
        Return_Quantity: retQty,
        Return_Reason: String(payload.Return_Reason || existingRet.Return_Reason || '').trim(),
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
        Notes: String(payload.Notes || existingRet.Notes || '').trim()
      });
    } else {
      returnId = generateId_('RET', returns, 'Return_ID');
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
    }

    const products = readSheetObjects_('Products');
    const prod = products.find(function (p) { return p.Product_ID === order.Product_ID; });
    if (prod && (deltaRestock !== 0 || deltaDamaged !== 0)) {
      const curr = Math.max(0, int_(prod.Current_Stock) + deltaRestock);
      const dmg = Math.max(0, int_(prod.Damaged_Stock) + deltaDamaged);
      const res = int_(prod.Reserved_Stock);
      updateRowObject_('Products', 'Product_ID', prod.Product_ID, {
        Current_Stock: curr,
        Damaged_Stock: dmg,
        Available_Stock: curr - res
      });

      if (deltaRestock > 0) {
        recordStockMovement_({
          Movement_Date: returnDate,
          Product_ID: prod.Product_ID,
          Product_Name: prod.Product_Name,
          Movement_Type: 'RETURN_RESTOCK',
          Reference_ID: returnId,
          Quantity_In: deltaRestock,
          Quantity_Out: 0,
          Balance_After: curr,
          Movement_Notes: 'Sellable return restored from ' + order.Order_ID
        });
      }
      if (deltaDamaged > 0) {
        recordStockMovement_({
          Movement_Date: returnDate,
          Product_ID: prod.Product_ID,
          Product_Name: prod.Product_Name,
          Movement_Type: 'RETURN_DAMAGED',
          Reference_ID: returnId,
          Quantity_In: 0,
          Quantity_Out: 0,
          Balance_After: curr,
          Movement_Notes: 'Damaged return (' + deltaDamaged + ' units) from ' + order.Order_ID + ' - NOT added to sellable stock'
        });
      }
    }

    updateRowObject_('Orders', 'Order_ID', order.Order_ID, {
      Order_Status: returnStatus === 'Pending Inspection' ? 'Return Requested' : 'Returned',
      Refund_Amount: num_(order.Refund_Amount) + deltaRefund
    });

    logAudit_('Returns', existingRet ? 'UPDATE' : 'CREATE', returnId, order.Order_ID, 'Loss: ₹' + totalReturnLoss, existingRet ? 'Return marked completed' : 'Customer return recorded', 'Success');
    return { success: true, message: 'Return ' + returnId + (existingRet ? ' updated.' : ' recorded.') + ' Total Loss: ₹' + totalReturnLoss, returnId: returnId };
  });
}
