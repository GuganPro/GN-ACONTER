import React, { useState } from 'react';
import { Database, Save, History } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import type { AuditLogEntry } from '../types/database';

export const Settings: React.FC = () => {
  const { bundle, refreshData, notify } = useApp();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [saving, setSaving] = useState(false);

  const settings = bundle?.settings || [];
  const [values, setValues] = useState<Record<string, string>>({});

  const saveAllSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = settings.map((s) => ({
        Setting_Key: s.Setting_Key,
        Setting_Value: values[s.Setting_Key] !== undefined ? values[s.Setting_Key] : s.Setting_Value,
      }));
      const res = await api.saveSettings(payload);
      notify(res.message || 'Settings saved');
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const runSetup = async () => {
    try {
      const res = await api.setupDatabase();
      notify(res.message || 'Database verified');
      await refreshData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const loadLogs = async () => {
    try {
      const res = await api.getAuditLogs();
      setLogs(res.logs || []);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-base font-bold">Application Settings</h2>
          <form onSubmit={saveAllSettings} className="space-y-3">
            {settings.map((s) => (
              <div key={s.Setting_Key}>
                <label className="mb-1 block text-xs font-semibold text-slate-500">{s.Setting_Key}</label>
                <input
                  value={values[s.Setting_Key] !== undefined ? values[s.Setting_Key] : s.Setting_Value}
                  onChange={(e) => setValues({ ...values, [s.Setting_Key]: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            ))}
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-4 py-2 text-sm font-semibold text-white">
              <Save className="h-4 w-4" /> Save Settings
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-2 text-base font-bold">Google Sheets Database</h2>
          <p className="mb-4 text-sm text-slate-500">
            Verify all 17 worksheets and headers in Spreadsheet <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">1WkSsCzJ-M_io3pwMprCvoBv1QZh0Hw7a11UTCQ6RJ4M</code> without overwriting existing records.
          </p>
          <button onClick={runSetup} className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800">
            <Database className="h-4 w-4" /> Verify & Setup Database
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold">Audit History</h2>
          <button onClick={loadLogs} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
            <History className="h-3.5 w-3.5" /> Load Logs
          </button>
        </div>
        {logs.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">Click "Load Logs" to inspect recent audit entries.</p>
        ) : (
          <div className="max-h-80 overflow-auto rounded-xl border dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800"><tr><th className="p-2.5">Timestamp</th><th>Module</th><th>Action</th><th>Record ID</th><th>Details</th></tr></thead>
              <tbody className="divide-y dark:divide-slate-800">
                {logs.map((l) => (
                  <tr key={l.Log_ID}><td className="p-2.5">{l.Timestamp}</td><td>{l.Module}</td><td>{l.Action}</td><td>{l.Record_ID}</td><td>{l.Reason}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
