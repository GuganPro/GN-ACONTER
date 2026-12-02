/**
 * Expenses.gs — Business Expenses & Custom Expense Categories
 */

function saveExpenseCategory(payload) {
  return withLock_(function () {
    if (!payload || !payload.Category_Name) throw new Error('Category Name is required.');
    const cats = readSheetObjects_('ExpenseCategories');
    if (payload.Category_ID) {
      updateRowObject_('ExpenseCategories', 'Category_ID', payload.Category_ID, {
        Category_Name: String(payload.Category_Name).trim(),
        Description: String(payload.Description || '').trim(),
        Default_Status: payload.Default_Status || 'Active'
      });
      return { success: true, message: 'Category updated.' };
    } else {
      const dup = cats.find(function (c) { return String(c.Category_Name).toLowerCase() === String(payload.Category_Name).trim().toLowerCase(); });
      if (dup) throw new Error('Category "' + payload.Category_Name + '" already exists.');
      const catId = generateId_('CAT', cats, 'Category_ID');
      appendRowObject_('ExpenseCategories', {
        Category_ID: catId,
        Category_Name: String(payload.Category_Name).trim(),
        Description: String(payload.Description || '').trim(),
        Default_Status: payload.Default_Status || 'Active',
        Created_Date: todayStr_()
      });
      return { success: true, message: 'Category "' + payload.Category_Name + '" added.', categoryId: catId };
    }
  });
}

function saveExpense(payload) {
  return withLock_(function () {
    if (!payload || !payload.Expense_Category || !payload.Description) {
      throw new Error('Expense Category and Description are required.');
    }
    const qty = num_(payload.Quantity || 1);
    const unitPrice = num_(payload.Unit_Price);
    const totalAmount = payload.Total_Amount !== undefined && payload.Total_Amount !== '' ? num_(payload.Total_Amount) : num_(qty * unitPrice);
    if (totalAmount <= 0) throw new Error('Total Amount must be greater than 0.');

    const expenses = readSheetObjects_('Expenses');
    const expenseId = generateId_('EXP', expenses, 'Expense_ID');
    const cats = readSheetObjects_('ExpenseCategories');
    const cat = cats.find(function (c) { return c.Category_Name === payload.Expense_Category || c.Category_ID === payload.Category_ID; });

    appendRowObject_('Expenses', {
      Expense_ID: expenseId,
      Expense_Date: payload.Expense_Date || todayStr_(),
      Category_ID: cat ? cat.Category_ID : (payload.Category_ID || ''),
      Expense_Category: cat ? cat.Category_Name : payload.Expense_Category,
      Description: String(payload.Description).trim(),
      Supplier_Shop: String(payload.Supplier_Shop || '').trim(),
      Quantity: qty,
      Unit: String(payload.Unit || 'Pcs').trim(),
      Unit_Price: unitPrice,
      Total_Amount: totalAmount,
      Payment_Mode: payload.Payment_Mode || 'Cash',
      Receipt_URL: payload.Receipt_URL || '',
      Notes: String(payload.Notes || '').trim(),
      Created_At: nowStr_()
    });

    logAudit_('Expenses', 'CREATE', expenseId, '', '₹' + totalAmount + ' (' + payload.Expense_Category + ')', payload.Description, 'Success');
    return { success: true, message: 'Expense ' + expenseId + ' (₹' + totalAmount + ') recorded.', expenseId: expenseId };
  });
}
