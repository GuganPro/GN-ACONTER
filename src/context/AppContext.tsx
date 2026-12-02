import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import type { AppBundle, DateFilter } from '../types/database';

interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error';
}

interface AppContextValue {
  bundle: AppBundle | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: Error | null;
  dateFilter: DateFilter;
  setDateFilter: (f: DateFilter) => void;
  refreshData: () => Promise<void>;
  notify: (message: string, type?: 'success' | 'error') => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [dateFilter, setDateFilter] = useState<DateFilter>({ preset: 'this_month' });
  const [darkMode, setDarkMode] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['appBundle', dateFilter],
    queryFn: async () => {
      const res = await api.getInitialBundle(dateFilter);
      return res.data;
    },
    retry: 1,
    staleTime: 60_000,
  });

  const refreshData = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['appBundle'] });
  }, [queryClient]);

  return (
    <AppContext.Provider
      value={{
        bundle: data,
        isLoading,
        isFetching,
        error: error as Error | null,
        dateFilter,
        setDateFilter,
        refreshData,
        notify,
        darkMode,
        toggleDarkMode: () => setDarkMode((d) => !d),
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
