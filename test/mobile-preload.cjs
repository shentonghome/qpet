'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const methods=['environment','load','store','background','floatPet','openApp','beginDrag','dragBy','endDrag','undock','notice','trackGravity','chooseBackup','takeBackup','restore'];
contextBridge.exposeInMainWorld('QPetHost',Object.fromEntries(methods.map(name=>[
  name,(...args)=>ipcRenderer.sendSync('test:mobile',name,...args)
])));
