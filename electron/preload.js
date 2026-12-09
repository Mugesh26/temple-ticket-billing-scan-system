const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  saveSetupConfig: (config) => ipcRenderer.invoke('save-setup-config', config),
  openSetup: () => ipcRenderer.invoke('open-setup-wizard'),
  getPrinters: () => ipcRenderer.invoke('get-printers'),
  printTicketHtml: (htmlContent, deviceName, printOptions) => ipcRenderer.invoke('print-ticket-html', htmlContent, deviceName, printOptions)
});
