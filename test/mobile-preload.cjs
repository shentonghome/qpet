'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const methods=['environment','load','store','background','floatPet','openApp','resizePet','closePet','beginDrag','dragBy','endDrag','undock','notice','trackGravity','update','queryWeather','locateWeather','chooseBackup','takeBackup','restore'];
contextBridge.exposeInMainWorld('QPetHost',Object.fromEntries(methods.map(name=>[
  name,(...args)=>ipcRenderer.sendSync('test:mobile',name,...args)
])));
