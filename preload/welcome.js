'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('intro', { adopt: (info) => ipcRenderer.invoke('qpet:adopt', info) });
