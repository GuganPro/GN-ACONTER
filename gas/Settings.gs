/**
 * Settings.gs — Application Settings & Audit Log Retrieval
 */

function getAuditLogs() {
  try {
    const logs = readSheetObjects_('AuditLog');
    return { success: true, logs: logs.slice(-200).reverse() };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function saveSettings(settingsList) {
  return withLock_(function () {
    const existing = readSheetObjects_('Settings');
    const now = nowStr_();
    settingsList.forEach(function (item) {
      const found = existing.find(function (s) { return s.Setting_Key === item.Setting_Key; });
      if (found) {
        updateRowObject_('Settings', 'Setting_Key', item.Setting_Key, {
          Setting_Value: item.Setting_Value,
          Updated_At: now
        });
      } else {
        appendRowObject_('Settings', {
          Setting_Key: item.Setting_Key,
          Setting_Value: item.Setting_Value,
          Description: item.Description || '',
          Updated_At: now
        });
      }
    });
    logAudit_('Settings', 'UPDATE', 'APP_SETTINGS', '', JSON.stringify(settingsList), 'Settings updated', 'Success');
    return { success: true, message: 'Settings saved successfully.' };
  });
}
