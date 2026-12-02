import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Package, Store, FileText, Warehouse, ShoppingCart,
  Box, RotateCcw, Receipt, Landmark, PieChart, Settings, Menu, X,
  RefreshCw, Moon, Sun, AlertTriangle, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ToastContainer } from '../common/ToastContainer';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/suppliers', label: 'Suppliers & Payments', icon: Store },
  { to: '/purchases', label: 'Purchases', icon: FileText },
  { to: '/stock', label: 'Stock Ledger', icon: Warehouse },
  { to: '/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/packing', label: 'Packing', icon: Box },
  { to: '/returns', label: 'Customer Returns', icon: RotateCcw },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/settlements', label: 'Settlements', icon: Landmark },
  { to: '/reports', label: 'Reports & P&L', icon: PieChart },
  { to: '/settings', label: 'Settings & Audit', icon: Settings },
];

export const AppLayout: React.FC = () => {
  const { error, isFetching, refreshData, darkMode, toggleDarkMode } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  const currentTitle = NAV_ITEMS.find((n) => n.to === location.pathname)?.label || 'GN Technologies';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <ToastContainer />

      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-navy-900 text-slate-200 transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-royal-500 to-blue-400 text-sm font-extrabold text-white">
              GN
            </div>
            {!collapsed && (
              <div className="truncate">
                <div className="text-sm font-bold tracking-wide text-white">GN TECHNOLOGIES</div>
                <div className="text-[11px] text-slate-400">Business Manager</div>
              </div>
            )}
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 md:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-royal-600 text-white shadow-md shadow-royal-600/30'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden items-center justify-center border-t border-white/10 py-3 text-slate-400 hover:bg-white/5 hover:text-white md:flex"
          title="Collapse sidebar"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </aside>

      {/* Main Content */}
      <div className={`flex flex-1 flex-col min-w-0 transition-all duration-200 ${collapsed ? 'md:ml-20' : 'md:ml-64'}`}>
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 dark:border-slate-700 dark:text-slate-200 md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">{currentTitle}</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleDarkMode}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Toggle Dark Mode"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={() => refreshData()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Sync Sheet
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6">
          {error && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  <strong>Database Connection Error:</strong> {error.message}
                </span>
              </div>
              <button
                onClick={() => refreshData()}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                Retry
              </button>
            </div>
          )}

          <Outlet />
        </main>
      </div>
    </div>
  );
};
