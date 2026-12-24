'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('intro', {
  adopt: info=>ipcRenderer.invoke('qpet:adopt',info),
  chooseBackup: ()=>ipcRenderer.invoke('qpet:import','choose'),
  unlockBackup: password=>ipcRenderer.invoke('qpet:import','unlock',password),
  cancelRestore: ()=>ipcRenderer.invoke('qpet:import','cancel'),
  restore: ()=>ipcRenderer.invoke('qpet:import','restore')
});
