const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  platform: () => ipcRenderer.invoke('platform:info'),

  scheme: {
    builtin: () => ipcRenderer.invoke('scheme:builtin'),
    load: (file) => ipcRenderer.invoke('scheme:load', file),
    save: (file, data) => ipcRenderer.invoke('scheme:save', file, data),
    create: () => ipcRenderer.invoke('scheme:new'),
    export: (data) => ipcRenderer.invoke('scheme:export', data),
    import: () => ipcRenderer.invoke('scheme:import'),
  },

  assets: {
    wallpapers: () => ipcRenderer.invoke('assets:wallpapers'),
    icons: () => ipcRenderer.invoke('assets:icons'),
    upload: (kind) => ipcRenderer.invoke('assets:upload', kind),
    resolve: (ref) => ipcRenderer.invoke('asset:resolve', ref),
  },

  apply: {
    run: (data) => ipcRenderer.invoke('apply:run', data),
    restore: (removeFolders) => ipcRenderer.invoke('apply:restore', removeFolders),
    state: () => ipcRenderer.invoke('apply:state'),
  },
});
