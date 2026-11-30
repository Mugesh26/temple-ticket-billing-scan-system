const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  saveSetupConfig: (config) => ipcRenderer.invoke('save-setup-config', config),
  getPrinters: () => ipcRenderer.invoke('get-printers'),
  printTicketHtml: (htmlContent, deviceName) => ipcRenderer.invoke('print-ticket-html', htmlContent, deviceName)
});
