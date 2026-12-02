import fs from 'node:fs';
import path from 'node:path';

const gsOrder = [
  'Database.gs',
  'Code.gs',
  'Products.gs',
  'Suppliers.gs',
  'Purchases.gs',
  'Stock.gs',
  'Orders.gs',
  'Packing.gs',
  'Returns.gs',
  'Expenses.gs',
  'Payments.gs',
  'Settlements.gs',
  'Reports.gs',
  'Settings.gs',
];

const outDir = path.resolve('gas_single');
fs.mkdirSync(outDir, { recursive: true });

const combined = gsOrder
  .map((f) => `// ==================== ${f} ====================\n` + fs.readFileSync(path.join('gas', f), 'utf8'))
  .join('\n\n');

fs.writeFileSync(path.join(outDir, 'Code.gs'), combined, 'utf8');
fs.copyFileSync(path.join('gas', 'Index.html'), path.join(outDir, 'Index.html'));
fs.copyFileSync(path.join('gas', 'appsscript.json'), path.join(outDir, 'appsscript.json'));

console.log('Created 2-file bundle in gas_single/: Code.gs + Index.html');
