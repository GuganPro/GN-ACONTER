/**
 * Orders.gs — Platform-wise Order Management & Stock Allocation
 */

function saveOrder(payload) {
  return withLock_(function () {
    if (!payload || !payload.Platform || !payload.Product_ID) {
      throw new Error('Platform and Product are required.');
    }
    const qty = int_(payload.Quantity);
    if (qty <= 0) throw new Error('Order quantity must be greater than 0.');

    const products = readSheetObjects_('Products');
    const prod = products.find(function (p) { return p.Product_ID === payload.Product_ID; });
    if (!prod) throw new Error('Product not found.');

    const orders = readSheetObjects_('Orders');
    const isEdit = Boolean(payload.Order_ID);

    if (isEdit) {
      const existing = orders.find(function (o) { return o.Order_ID === payload.Order_ID; });
      if (!existing) throw new Error('Order not found.');
      const sellPrice = num_(payload.Selling_Price_Per_Unit !== undefined ? payload.Selling_Price_Per_Unit : existing.Selling_Price_Per_Unit);
      const grossSales = num_(int_(existing.Quantity) * sellPrice);
      const updates = {
        Marketplace_Order_ID: String(payload.Marketplace_Order_ID || existing.Marketplace_Order_ID).trim(),
        Customer_Name: String(payload.Customer_Name || '').trim(),
        Customer_Phone: String(payload.Customer_Phone || '').trim(),
        Selling_Price_Per_Unit: sellPrice,
        Gross_Sales: grossSales,
        Platform_Fees: num_(payload.Platform_Fees),
        Forward_Shipping: num_(payload.Forward_Shipping),
        Other_Deductions: num_(payload.Other_Deductions),
        Tracking_ID: String(payload.Tracking_ID || '').trim(),
        Notes: String(payload.Notes || '').trim()
      };
      updateRowObject_('Orders', 'Order_ID', existing.Order_ID, updates);
      logAudit_('Orders', 'UPDATE', existing.Order_ID, '', 'Updated financials/details', 'Order edited', 'Success');
      return { success: true, message: 'Order ' + existing.Order_ID + ' updated.', orderId: existing.Order_ID };
    }

    const available = int_(prod.Available_Stock);
    if (available < qty) {
      throw new Error('Insufficient available stock for "' + prod.Product_Name + '". Available: ' + available + ', Requested: ' + qty);
    }

    if (payload.Marketplace_Order_ID) {
      const dup = orders.find(function (o) {
        return String(o.Marketplace_Order_ID).trim().toLowerCase() === String(payload.Marketplace_Order_ID).trim().toLowerCase() &&
          o.Platform === payload.Platform && o.Order_Status !== 'Cancelled';
      });
      if (dup) throw new Error('Marketplace Order ID "' + payload.Marketplace_Order_ID + '" already exists on ' + payload.Platform + ' (' + dup.Order_ID + ').');
    }

    const orderId = generateId_('ORD', orders, 'Order_ID');
    const orderDate = payload.Order_Date || todayStr_();
    const costPerUnit = num_(payload.Purchase_Cost_Per_Unit !== undefined && payload.Purchase_Cost_Per_Unit !== '' ? payload.Purchase_Cost_Per_Unit : prod.Default_Purchase_Price);
    const sellPrice = num_(payload.Selling_Price_Per_Unit !== undefined && payload.Selling_Price_Per_Unit !== '' ? payload.Selling_Price_Per_Unit : prod.Default_Selling_Price);
    const grossSales = num_(qty * sellPrice);

    const newOrder = {
      Order_ID: orderId,
      Marketplace_Order_ID: String(payload.Marketplace_Order_ID || orderId).trim(),
      Order_Date: orderDate,
      Platform: payload.Platform,
      Customer_Name: String(payload.Customer_Name || '').trim(),
      Customer_Phone: String(payload.Customer_Phone || '').trim(),
      Product_ID: prod.Product_ID,
      Product_Name: prod.Product_Name,
      Quantity: qty,
      Purchase_Cost_Per_Unit: costPerUnit,
      Selling_Price_Per_Unit: sellPrice,
      Gross_Sales: grossSales,
      Platform_Fees: num_(payload.Platform_Fees),
      Forward_Shipping: num_(payload.Forward_Shipping),
      Other_Deductions: num_(payload.Other_Deductions),
      Refund_Amount: 0,
      Order_Status: 'Ordered',
      Delivery_Date: '',
      Tracking_ID: String(payload.Tracking_ID || '').trim(),
      Notes: String(payload.Notes || '').trim(),
      Created_At: nowStr_()
    };
    appendRowObject_('Orders', newOrder);

    const newReserved = int_(prod.Reserved_Stock) + qty;
    const newAvailable = int_(prod.Current_Stock) - newReserved;
    updateRowObject_('Products', 'Product_ID', prod.Product_ID, {
      Reserved_Stock: newReserved,
      Available_Stock: newAvailable
    });

    recordStockMovement_({
      Movement_Date: orderDate,
      Product_ID: prod.Product_ID,
      Product_Name: prod.Product_Name,
      Movement_Type: 'ORDER_RESERVED',
      Reference_ID: orderId,
      Quantity_In: 0,
      Quantity_Out: 0,
      Balance_After: int_(prod.Current_Stock),
      Movement_Notes: 'Reserved ' + qty + ' units for ' + payload.Platform + ' order ' + orderId
    });

    if (newOrder.Customer_Name || newOrder.Customer_Phone) {
      upsertCustomer_(newOrder.Customer_Name, newOrder.Customer_Phone, grossSales);
    }

    logAudit_('Orders', 'CREATE', orderId, '', newOrder.Platform + ' ₹' + grossSales, 'Order created & stock reserved', 'Success');
    return { success: true, message: 'Order ' + orderId + ' created and ' + qty + ' units reserved.', orderId: orderId };
  });
}

function updateOrderStatus(orderId, newStatus, extra) {
  return withLock_(function () {
    const orders = readSheetObjects_('Orders');
    const order = orders.find(function (o) { return o.Order_ID === orderId; });
    if (!order) throw new Error('Order not found.');

    const oldStatus = order.Order_Status;
    if (oldStatus === newStatus) return { success: true, message: 'Status is already ' + newStatus };

    const products = readSheetObjects_('Products');
    const prod = products.find(function (p) { return p.Product_ID === order.Product_ID; });
    if (!prod) throw new Error('Linked product not found.');

    const qty = int_(order.Quantity);
    const movements = readSheetObjects_('StockMovements');
    const alreadyShipped = movements.some(function (m) { return m.Reference_ID === orderId && m.Movement_Type === 'ORDER_SHIPPED'; });
    const alreadyReleased = movements.some(function (m) { return m.Reference_ID === orderId && m.Movement_Type === 'ORDER_CANCELLED_RELEASE'; });

    let curr = int_(prod.Current_Stock);
    let res = int_(prod.Reserved_Stock);

    if (newStatus === 'Shipped' || newStatus === 'Delivered') {
      if (!alreadyShipped) {
        curr = Math.max(0, curr - qty);
        res = Math.max(0, res - qty);
        updateRowObject_('Products', 'Product_ID', prod.Product_ID, {
          Current_Stock: curr,
          Reserved_Stock: res,
          Available_Stock: curr - res
        });
        recordStockMovement_({
          Movement_Date: todayStr_(),
          Product_ID: prod.Product_ID,
          Product_Name: prod.Product_Name,
          Movement_Type: 'ORDER_SHIPPED',
          Reference_ID: orderId,
          Quantity_In: 0,
          Quantity_Out: qty,
          Balance_After: curr,
          Movement_Notes: 'Dispatched ' + order.Platform + ' order ' + orderId
        });
      }
      readSheetObjects_('Packing').filter(function (pk) { return pk.Order_ID === orderId; }).forEach(function (pk) {
        updateRowObject_('Packing', 'Packing_ID', pk.Packing_ID, { Packing_Status: 'Dispatched' });
      });
    } else if (newStatus === 'Cancelled') {
      if (!alreadyReleased) {
        if (alreadyShipped) curr += qty;
        else res = Math.max(0, res - qty);
        updateRowObject_('Products', 'Product_ID', prod.Product_ID, {
          Current_Stock: curr,
          Reserved_Stock: res,
          Available_Stock: curr - res
        });
        recordStockMovement_({
          Movement_Date: todayStr_(),
          Product_ID: prod.Product_ID,
          Product_Name: prod.Product_Name,
          Movement_Type: 'ORDER_CANCELLED_RELEASE',
          Reference_ID: orderId,
          Quantity_In: alreadyShipped ? qty : 0,
          Quantity_Out: 0,
          Balance_After: curr,
          Movement_Notes: 'Order cancelled (' + oldStatus + ' -> Cancelled)'
        });
      }
    }

    const updates = { Order_Status: newStatus };
    if (newStatus === 'Delivered') updates.Delivery_Date = (extra && extra.Delivery_Date) || todayStr_();
    if (extra && extra.Tracking_ID) updates.Tracking_ID = extra.Tracking_ID;

    updateRowObject_('Orders', 'Order_ID', orderId, updates);
    logAudit_('Orders', 'STATUS_CHANGE', orderId, oldStatus, newStatus, 'Order status updated', 'Success');
    return { success: true, message: 'Order ' + orderId + ' updated to ' + newStatus + '.' };
  });
}

function upsertCustomer_(name, phone, orderAmount) {
  const customers = readSheetObjects_('Customers');
  const existing = customers.find(function (c) {
    return (phone && String(c.Phone_Number).trim() === String(phone).trim()) ||
      (!phone && name && String(c.Customer_Name).toLowerCase() === String(name).toLowerCase());
  });
  if (existing) {
    updateRowObject_('Customers', 'Customer_ID', existing.Customer_ID, {
      Total_Orders: int_(existing.Total_Orders) + 1,
      Total_Purchases: num_(existing.Total_Purchases) + num_(orderAmount)
    });
  } else {
    const custId = generateId_('CUS', customers, 'Customer_ID');
    appendRowObject_('Customers', {
      Customer_ID: custId,
      Customer_Name: name || 'Walk-in / Marketplace Customer',
      Phone_Number: phone || '',
      Email: '', Address: '', City: '', State: '', Pincode: '',
      Total_Orders: 1,
      Total_Purchases: num_(orderAmount),
      Created_Date: todayStr_(),
      Notes: 'Auto-created from order'
    });
  }
}
