'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const methods=['mediaPlayers','takeCare','carePreferences','careNotices','modelRequest','authorizeRouter','modelConfig','saveModel','modelHistory','environment','load','store','commitHome','enterAdmin','leaveAdmin','loadAdmin','storeAdmin','background','floatPet','openApp','resizePet','closePet','beginDragAt','beginDrag','dragBy','endDrag','undock','notice','trackGravity','gardenTouch','update','queryWeather','locateWeather','exportPhoto','chooseBackup','takeBackup','restore'];
contextBridge.exposeInMainWorld('QPetHost',Object.fromEntries(methods.map(name=>[
  name,(...args)=>ipcRenderer.sendSync('test:mobile',name,...args)
])));
