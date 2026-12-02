# GN Technologies Business Manager – Full-Stack Build & Deployment Guide

## 1. Architecture Overview
- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS + React Router (`HashRouter`) + TanStack Query + TanStack Table + Recharts + React Hook Form + Zod + Lucide Icons
- **Backend**: Modular Google Apps Script (`gas/*.gs`) connected to Spreadsheet ID `1WkSsCzJ-M_io3pwMprCvoBv1QZh0Hw7a11UTCQ6RJ4M`
- **Packaging**: `vite-plugin-singlefile` + `scripts/build-gas.mjs` compiles the entire React app into `gas/Index.html` so `Code.gs`'s `doGet()` serves the production React app directly from Google Apps Script HTML Service.

## 2. Development & Production Build Commands
```bash
# Install dependencies
npm install

# Build TypeScript + Vite production bundle + package gas/Index.html
npm run build

# Run automated backend logic verification across all 14 .gs modules
npm run test:backend
```

## 3. Deploying to Google Apps Script (Connected to Your Google Sheet)
1. Open your Google Sheet:  
   `https://docs.google.com/spreadsheets/d/1WkSsCzJ-M_io3pwMprCvoBv1QZh0Hw7a11UTCQ6RJ4M/edit`
2. Click **Extensions → Apps Script**.
3. Upload/create all files from the `gas/` directory:
   - **Script files (`.gs`)**: `Code.gs`, `Database.gs`, `Products.gs`, `Suppliers.gs`, `Purchases.gs`, `Stock.gs`, `Orders.gs`, `Packing.gs`, `Returns.gs`, `Expenses.gs`, `Payments.gs`, `Settlements.gs`, `Reports.gs`, `Settings.gs`
   - **HTML file**: `Index` (paste contents of `gas/Index.html`)
   - **Manifest**: `appsscript.json` (enable **Project Settings → Show "appsscript.json" manifest file in editor**)
   *(Tip: You can also use `npx @google/clasp push` inside `gas/` if you have `clasp` logged in.)*
4. Save all files (`Ctrl+S`).
5. In the top toolbar, select **`setupDatabase`** (from `Database.gs`) and click **Run** to verify all 17 tabs and approve Google Sheets + Drive permissions.
6. Click **Deploy → New deployment → Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Only myself`
7. Open the generated **`https://script.google.com/macros/s/.../exec`** Web App URL.
