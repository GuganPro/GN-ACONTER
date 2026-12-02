/**
 * Packing.gs — Packing Queue & Dispatch Readiness
 */

function savePacking(payload) {
  return withLock_(function () {
    if (!payload || !payload.Order_ID) throw new Error('Order ID is required.');
    const orders = readSheetObjects_('Orders');
    const order = orders.find(function (o) { return o.Order_ID === payload.Order_ID; });
    if (!order) throw new Error('Order not found.');
    if (order.Order_Status === 'Cancelled' || order.Order_Status === 'Returned') {
      throw new Error('Cannot pack a ' + order.Order_Status + ' order.');
    }

    const packings = readSheetObjects_('Packing');
    const existingPack = packings.find(function (pk) { return pk.Order_ID === order.Order_ID; });
    if (existingPack) throw new Error('Order ' + order.Order_ID + ' already has packing record ' + existingPack.Packing_ID + '.');

    const matQty = num_(payload.Material_Quantity || 1);
    const matCost = num_(payload.Material_Unit_Cost || 0);
    const totalPackingCost = num_(matQty * matCost);
    const packingId = generateId_('PKG', packings, 'Packing_ID');

    appendRowObject_('Packing', {
      Packing_ID: packingId,
      Packing_Date: payload.Packing_Date || todayStr_(),
      Order_ID: order.Order_ID,
      Platform: order.Platform,
      Product_ID: order.Product_ID,
      Product_Name: order.Product_Name,
      Quantity: int_(order.Quantity),
      Packing_Material: String(payload.Packing_Material || 'Poly Mailer + Tape').trim(),
      Material_Quantity: matQty,
      Material_Unit_Cost: matCost,
      Total_Packing_Cost: totalPackingCost,
      Packing_Status: payload.Packing_Status || 'Ready for Dispatch',
      Notes: String(payload.Notes || '').trim(),
      Created_At: nowStr_()
    });

    if (order.Order_Status === 'Ordered') {
      updateRowObject_('Orders', 'Order_ID', order.Order_ID, { Order_Status: 'Packed' });
    }
    logAudit_('Packing', 'CREATE', packingId, order.Order_Status, 'Packed', 'Order packed (' + (payload.Packing_Material || '') + ')', 'Success');
    return { success: true, message: 'Packing ' + packingId + ' recorded for order ' + order.Order_ID + '.', packingId: packingId };
  });
}

function updatePackingStatus(packingId, newStatus) {
  return withLock_(function () {
    updateRowObject_('Packing', 'Packing_ID', packingId, { Packing_Status: newStatus });
    return { success: true, message: 'Packing status updated to ' + newStatus };
  });
}
