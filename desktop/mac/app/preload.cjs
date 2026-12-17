'use strict'
const {contextBridge, ipcRenderer}=require('electron')
if(location.href==='retro://client/index.html'){
  contextBridge.exposeInMainWorld('retro',{
    sync:info=>ipcRenderer.send('state',info),
    hide:()=>ipcRenderer.send('hide-window'),
    onAction:fn=>{ipcRenderer.on('act',(_evt,action,value)=>fn(action,value))},
    desktop:{
      windows:process.platform==='win32'||(process.platform==='linux'&&process.argv.includes('--mr-win-controls')),
      choose:()=>ipcRenderer.send('choose-contact'),
      alwaysTop:(token,enabled)=>ipcRenderer.invoke('window-always-top',token,enabled),
      chat:(token,command)=>ipcRenderer.send('chat-command',token,command),
      event:fn=>{ipcRenderer.on('chat-event',(_evt,command,token)=>fn(command,token))},
      notify:info=>ipcRenderer.send('notice-show',info),
      dismiss:id=>ipcRenderer.send('notice-close',id),
      menus:(token,groups)=>ipcRenderer.send('menu-register',token,groups),
      popup:(token,group,labels,x,y)=>ipcRenderer.invoke('menu-popup',token,group,labels,x,y),
      pick:fn=>{ipcRenderer.on('menu-select',(_evt,token,group,i,label)=>fn(token,group,i,label))}
    }
  })
}
