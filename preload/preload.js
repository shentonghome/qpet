'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function on(channel, cb) {
  const listener = function (event, payload) {
    cb(payload);
  };
  ipcRenderer.on(channel, listener);
  return function () {
    ipcRenderer.removeListener(channel, listener);
  };
}

contextBridge.exposeInMainWorld('qpet', {
  world:(op,args)=>ipcRenderer.invoke('qpet:world',op,args),
  onWorld:cb=>on('pet:world',cb),
  considerCall:proposal=>ipcRenderer.invoke('qpet:considerCall',proposal),
  firstFrame: () => ipcRenderer.send('qpet:first-frame'),
  bootstrap: function () {
    return ipcRenderer.invoke('qpet:bootstrap');
  },
  saveConfig: function (patch) {
    return ipcRenderer.invoke('qpet:saveConfig', patch);
  },
  setTool: function (id) {
    return ipcRenderer.invoke('qpet:setTool', id);
  },
  introduced:breed=>ipcRenderer.invoke('qpet:introduced',breed),
  markHintSeen: function () {
    return ipcRenderer.invoke('qpet:markHintSeen');
  },
  showGuide: chapter => ipcRenderer.invoke('qpet:guide',chapter),
  learn:step=>ipcRenderer.invoke('qpet:learn',step),
  exportPhoto:data=>ipcRenderer.invoke('qpet:photo',data),
  backup: password=>ipcRenderer.invoke('qpet:backup',password),
  setApiKey: function (key) {
    return ipcRenderer.invoke('qpet:setApiKey', key);
  },
  setWeatherApiKey: function (key) {
    return ipcRenderer.invoke('qpet:setWeatherApiKey', key);
  },
  weatherCredit: target=>ipcRenderer.invoke('qpet:weatherCredit',target),
  openProviderPage:(id,page)=>ipcRenderer.invoke('qpet:providerPage',id,page),
  update:op=>ipcRenderer.invoke('qpet:update',op),
  onReleaseNotice:cb=>on('qpet:update-notice',cb),
  onOpenUpdate:cb=>on('qpet:openUpdate',cb),
  onUpdate:callback=>ipcRenderer.on('qpet:update-progress',(_,value)=>callback(value)),
  locateWeather: () => ipcRenderer.invoke('qpet:locate'),
  weatherRefresh: function () {
    return ipcRenderer.invoke('qpet:weatherRefresh');
  },
  updatePet: function (info) {
    return ipcRenderer.invoke('qpet:updatePet', info);
  },
  adoptSlot: info => ipcRenderer.invoke('qpet:adoptSlot',info),
  onProgress: cb => on('pet:progress',cb),
  interact: function (id, part) {
    return ipcRenderer.invoke('qpet:interact', id, part);
  },
  invite:id=>ipcRenderer.invoke('qpet:invite',id),
  visit:(token,op,game)=>ipcRenderer.send('qpet:visit',token,op,game),
  rememberVisitor:(breed,id,outcome)=>ipcRenderer.send('qpet:visitor',breed,id,outcome),
  companionMode:mode=>ipcRenderer.send('qpet:companionMode',mode),
  auditioning:on=>ipcRenderer.send('qpet:audition',!!on),
  setChatOpen: function (open) {
    ipcRenderer.send('qpet:chatOpen', !!open);
  },
  chat: function (text) {
    return ipcRenderer.invoke('qpet:chat', text);
  },
  getState: function () {
    return ipcRenderer.invoke('qpet:state');
  },
  hide: function () {
    return ipcRenderer.invoke('qpet:hide');
  },
  undock: () => ipcRenderer.invoke('qpet:undock'),
  quit: function () {
    return ipcRenderer.invoke('qpet:quit');
  },
  log: function (msg) {
    return ipcRenderer.invoke('qpet:log', String(msg));
  },
  sendDebug: function (text) {
    ipcRenderer.send('qpet:debug', text);
  },
  setHover: function (interactive) {
    ipcRenderer.send('qpet:hover', !!interactive);
  },
  setClickThrough: function (enabled) {
    return ipcRenderer.invoke('qpet:setClickThrough', !!enabled);
  },
  openSettings: function (tab) {
    return ipcRenderer.invoke('qpet:openSettings',tab);
  },
  closeSettings: function () {
    return ipcRenderer.invoke('qpet:closeSettings');
  },
  expandWheel: (point) => ipcRenderer.invoke('qpet:expandWheel', point),
  restoreWheel: () => ipcRenderer.send('qpet:restoreWheel'),
  dragStart: function (silhouette) {
    ipcRenderer.send('qpet:dragStart',silhouette);
  },
  dragMove: function (dx, dy) {
    ipcRenderer.send('qpet:dragMove', { dx: dx, dy: dy });
  },
  dragEnd: function (cancelled = false) {
    ipcRenderer.send('qpet:dragEnd', !!cancelled);
  },
  onState: function (cb) {
    return on('pet:state', cb);
  },
  notebook:edit=>ipcRenderer.invoke('qpet:notebook',edit),
  album:edit=>ipcRenderer.invoke('qpet:album',edit),
  inbox:edit=>ipcRenderer.invoke('qpet:inbox',edit),
  onOpenPage:cb=>on('qpet:openPage',cb),
  authorizeRouter:mode=>ipcRenderer.invoke('qpet:authorizeRouter',mode),
  testLlm:probe=>ipcRenderer.invoke('qpet:testLlm',probe===true),
  onOpenBrain:cb=>on('qpet:openBrain',cb),
  usage:()=>ipcRenderer.invoke('qpet:usage'),
  tapVersion:()=>ipcRenderer.invoke('qpet:tapVersion'),
  testHome:(op,password)=>ipcRenderer.invoke('qpet:testHome',op,password),
  preview:opt=>ipcRenderer.invoke('qpet:preview',opt),
  onOpenLab:cb=>on('qpet:openLab',cb),
  onPreview: (cb) => on('pet:preview', cb),
  onAction: function (cb) {
    return on('pet:action', cb);
  },
  onConfig: function (cb) {
    return on('pet:config', cb);
  },
  onReset: function (cb) {
    return on('pet:reset', cb);
  },
  onUi: function (cb) {
    return on('pet:ui', cb);
  },
  onLlm: function (cb) {
    return on('pet:llm', cb);
  },
  onScroll: cb=>on('pet:scroll',cb),
  onTyping: function (cb) {
    return on('pet:typing', cb);
  },
  onPresence: function (cb) {
    return on('pet:presence', cb);
  }
});
