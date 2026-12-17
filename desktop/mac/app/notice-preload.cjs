'use strict'
const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('retroNotice', {
  receive(onData, onLeave) {
    ipcRenderer.on('notice:data', (_event, info) => onData(info))
    ipcRenderer.on('notice:leave', () => onLeave())
  },
  command(action) {
    if (['painted','open','options','pause','resume','dismiss'].includes(action))
      ipcRenderer.send('notice:command', action)
  }
})
