import React from 'react';

type Variant = 'success' | 'warning' | 'danger' | 'info' | 'muted';

const CLASSES: Record<Variant, string> = {
  success: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  warning: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  danger: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  info: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  muted: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export const Badge: React.FC<{ variant?: Variant; children: React.ReactNode }> = ({ variant = 'muted', children }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${CLASSES[variant]}`}>
    {children}
  </span>
);
