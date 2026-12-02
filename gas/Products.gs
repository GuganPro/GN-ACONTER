/**
 * Products.gs — Product Catalog CRUD & Product-wise Profit/History
 */

function getProducts() {
  return { success: true, data: readSheetObjects_('Products') };
}

function saveProduct(payload) {
  return withLock_(function () {
    if (!payload || !payload.Product_Name || !payload.SKU) {
      throw new Error('Product Name and SKU are required.');
    }
    const products = readSheetObjects_('Products');
    const isEdit = Boolean(payload.Product_ID);

    const dupSku = products.find(function (p) {
      return String(p.SKU).toLowerCase() === String(payload.SKU).trim().toLowerCase() &&
        (!isEdit || p.Product_ID !== payload.Product_ID);
    });
    if (dupSku) throw new Error('SKU "' + payload.SKU + '" already exists on ' + dupSku.Product_Name + '.');

    if (isEdit) {
      const existing = products.find(function (p) { return p.Product_ID === payload.Product_ID; });
      if (!existing) throw new Error('Product not found.');

      const updates = {
        SKU: String(payload.SKU).trim(),
        Product_Name: String(payload.Product_Name).trim(),
        Brand: String(payload.Brand || '').trim(),
        Category: String(payload.Category || 'General').trim(),
        Description: String(payload.Description || '').trim(),
        Image_URL: payload.Image_URL !== undefined ? payload.Image_URL : existing.Image_URL,
        Unit: String(payload.Unit || 'Pcs').trim(),
        Default_Purchase_Price: num_(payload.Default_Purchase_Price),
        Default_Selling_Price: num_(payload.Default_Selling_Price),
        Minimum_Stock: int_(payload.Minimum_Stock),
        Product_Status: payload.Product_Status || 'Active',
        Notes: String(payload.Notes || '').trim()
      };
      updateRowObject_('Products', 'Product_ID', payload.Product_ID, updates);
      logAudit_('Products', 'UPDATE', payload.Product_ID, existing.Product_Name, updates.Product_Name, 'Product updated', 'Success');
      return { success: true, message: 'Product updated successfully.', productId: payload.Product_ID };
    } else {
      const productId = generateId_('PRD', products, 'Product_ID');
      const openingStock = Math.max(0, int_(payload.Opening_Stock));
      const newProduct = {
        Product_ID: productId,
        SKU: String(payload.SKU).trim(),
        Product_Name: String(payload.Product_Name).trim(),
        Brand: String(payload.Brand || '').trim(),
        Category: String(payload.Category || 'General').trim(),
        Description: String(payload.Description || '').trim(),
        Image_URL: payload.Image_URL || '',
        Unit: String(payload.Unit || 'Pcs').trim(),
        Default_Purchase_Price: num_(payload.Default_Purchase_Price),
        Default_Selling_Price: num_(payload.Default_Selling_Price),
        Minimum_Stock: int_(payload.Minimum_Stock || 5),
        Opening_Stock: openingStock,
        Current_Stock: openingStock,
        Reserved_Stock: 0,
        Damaged_Stock: 0,
        Available_Stock: openingStock,
        Product_Status: payload.Product_Status || 'Active',
        Created_Date: todayStr_(),
        Notes: String(payload.Notes || '').trim()
      };
      appendRowObject_('Products', newProduct);

      if (openingStock > 0) {
        recordStockMovement_({
          Product_ID: productId,
          Product_Name: newProduct.Product_Name,
          Movement_Type: 'OPENING_STOCK',
          Reference_ID: productId,
          Quantity_In: openingStock,
          Quantity_Out: 0,
          Balance_After: openingStock,
          Movement_Notes: 'Initial opening stock'
        });
      }
      logAudit_('Products', 'CREATE', productId, '', newProduct.Product_Name, 'New product created', 'Success');
      return { success: true, message: 'Product added successfully.', productId: productId };
    }
  });
}

function getProductDetails(productId) {
  const products = readSheetObjects_('Products');
  const product = products.find(function (p) { return p.Product_ID === productId; });
  if (!product) return { success: false, message: 'Product not found.' };

  const movements = readSheetObjects_('StockMovements').filter(function (m) { return m.Product_ID === productId; });
  const purchases = readSheetObjects_('PurchaseItems').filter(function (pi) { return pi.Product_ID === productId; });
  const orders = readSheetObjects_('Orders').filter(function (o) { return o.Product_ID === productId; });
  const returns = readSheetObjects_('Returns').filter(function (r) { return r.Product_ID === productId; });

  const recognizedStatuses = ['Shipped', 'Delivered', 'Returned', 'Return Requested'];
  let totalRevenue = 0, totalCogs = 0, totalDeductions = 0, totalReturnLoss = 0;
  orders.forEach(function (o) {
    if (recognizedStatuses.indexOf(o.Order_Status) !== -1) {
      totalRevenue += num_(o.Gross_Sales);
      totalCogs += int_(o.Quantity) * num_(o.Purchase_Cost_Per_Unit);
      totalDeductions += num_(o.Platform_Fees) + num_(o.Forward_Shipping) + num_(o.Other_Deductions);
    }
  });
  returns.forEach(function (r) { totalReturnLoss += num_(r.Total_Return_Loss); });

  return {
    success: true,
    product: product,
    movements: movements.reverse(),
    purchases: purchases.reverse(),
    orders: orders.reverse(),
    returns: returns.reverse(),
    profitSummary: {
      totalRevenue: num_(totalRevenue),
      totalCogs: num_(totalCogs),
      totalDeductions: num_(totalDeductions),
      totalReturnLoss: num_(totalReturnLoss),
      netProductProfit: num_(totalRevenue - totalCogs - totalDeductions - totalReturnLoss)
    }
  };
}
