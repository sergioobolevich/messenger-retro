'use strict'
// Modern Times MSN · Messenger Retro — Hecho por Sergio Obolevich · https://sergio.obolevich.dev
const {app,BrowserWindow,Menu,Tray,session,protocol,ipcMain,nativeImage,screen,powerMonitor,systemPreferences}=require('electron')
const path=require('node:path')
const fs=require('node:fs')
const {transport}=require('./transport.cjs')
const {translated,localizeMenu}=require('./native-i18n.cjs')
const {protocolHandler}=require('./protocol.cjs')
app.setName('Messenger Retro')
app.setAboutPanelOptions({applicationName:'Messenger Retro',applicationVersion:app.getVersion(),credits:'Hecho por Sergio Obolevich · https://sergio.obolevich.dev',website:'https://sergio.obolevich.dev',authors:['Sergio Obolevich']})
const {windows,chrome,additionalArguments,controls,states,attention,feedLayout}=require('./platform.cjs')
if(process.platform==='win32')app.setAppUserModelId('dev.obolevich.retro.messenger')
protocol.registerSchemesAsPrivileged([{scheme:'retro',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}])
const entry='retro://client/index.html'
const {conversations,rosterBounds}=require('./conversations.cjs')
const {menus,unreadRows,unreadItem}=require('./menus.cjs')
const {createToasts}=require('./toasts.cjs')
let win,tray,relay,chats,notices,navigation,showFeed,attentionFor,quitting=false
const compactWidth=374
let state={status:'offline',unread:0,signed:false,pendingList:[],locale:'es'}

const idle=require('./idle.cjs').idlePresence(
  ()=>powerMonitor.getSystemIdleTime(),
  value=>{
    if(!quitting&&win&&!win.isDestroyed()&&!win.webContents.isDestroyed())run('idle',value)
  },
)
function show(){
  if(!win||win.isDestroyed())return
  if(win.isMinimized())win.restore()
  win.show()
  win.focus()
}
function run(action,value=''){
  if(!['presence','read','open','idle'].includes(action)||value==='main')show()
  win.webContents.send('act',action,value)
}
function refreshMenu(){
  if(quitting||!navigation)return
  const labels=states(state.modern)
  const color=state.status==='online'?'online':['busy','phone'].includes(state.status)?'busy':['invisible','offline'].includes(state.status)?'tray-offline':'tray-away'
  const icon=nativeImage.createFromPath(path.join(__dirname,'ui/assets/extra',color+'.png')).resize({height:16})
  if(!tray){
    tray=new Tray(icon)
    if(windows)tray.on('double-click',show)
  }
  else tray.setImage(icon)
  const unreadTitle=state.unread?' · '+state.unread+(state.unread===1?' conversación':' conversaciones')+' sin leer':''
  tray.setToolTip('Messenger Retro · '+translated(labels[state.status]||'Sin sesión',state.locale)+(state.locale==='en'&&state.unread?' · '+state.unread+(state.unread===1?' unread conversation':' unread conversations'):unreadTitle&&state.locale==='es'?unreadTitle:''))
  const actions=[
    {label:'Abrir Messenger',click:show},
    unreadItem(state.pendingList,state.unread,id=>{
      if(!state.signed||!state.unread||quitting)return
      if(!id||state.pendingList.some(row=>row.id===id))run('read',id)
    }),
    {label:'Enviar un mensaje…',enabled:state.signed,accelerator:'CmdOrCtrl+N',click:()=>run('choose')},
    {label:'Mi estado',enabled:state.signed,submenu:Object.entries(labels).map(([value,label])=>({label,type:'radio',checked:value===state.status,click:()=>run('presence',value)}))},
    {type:'separator'},
    {label:'Opciones…',accelerator:'CmdOrCtrl+,',click:()=>run('options')},
    {label:'Cerrar sesión',enabled:state.signed,click:()=>run('logout')},
  ]
  const quit={label:'Salir de Messenger Retro',role:'quit'}
  tray.setContextMenu(Menu.buildFromTemplate(localizeMenu([...actions,{type:'separator'},quit],state.locale)))
  if(windows)return
  Menu.setApplicationMenu(Menu.buildFromTemplate(localizeMenu([
    {label:'Messenger Retro',submenu:[{label:'Acerca de Messenger Retro',role:'about'},{type:'separator'},...actions,{type:'separator'},{role:'hide',label:'Ocultar Messenger Retro'},quit]},
    ...navigation.bar(),
    {label:'Ventana',submenu:[{role:'minimize',label:'Minimizar'},{role:'close',label:'Cerrar ventana'}]}
  ],state.locale)))
}
function trusted(e){
  return win&&!win.isDestroyed()&&e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&e.senderFrame.url===entry
}
ipcMain.on('choose-contact',e=>{if(trusted(e)&&state.signed)run('choose')})
ipcMain.on('hide-window',e=>{if(trusted(e))win.hide()})
ipcMain.on('chat-command',(e,token,op)=>{if(trusted(e))chats.command(token,op)})
ipcMain.on('notice-show',(e,data)=>{if(trusted(e)&&state.signed)notices.show(data)})
ipcMain.on('notice-close',(e,id)=>{if(trusted(e))notices.close(id)})
ipcMain.on('menu-register',(e,token,items)=>{if(trusted(e))navigation.register(token,items)})
ipcMain.handle('menu-popup',(e,...args)=>trusted(e)&&navigation.popup(...args))
ipcMain.handle('window-always-top',(e,token,enabled)=>{
  if(!trusted(e)||typeof token!=='string'||!/^main$|^mr-[a-f0-9]{32}$/.test(token)||typeof enabled!=='boolean')return false
  const target=token==='main'?win:chats?.locate(token)
  if(!target||target.isDestroyed())return false
  target.setAlwaysOnTop(enabled,'floating')
  return target.isAlwaysOnTop()===enabled
})
ipcMain.on('state',(e,next)=>{
  if(!trusted(e)||!next||typeof next.signed!=='boolean'||!Number.isSafeInteger(next.unread)||next.unread<0)return
  const modern=next.modern===true
  const status=next.signed&&Object.hasOwn(states(modern),next.status)?next.status:'offline'
  const prev=state
  const unread=next.signed?Math.min(next.unread,999):0
  const pendingList=unreadRows(next.pendingList,unread,windows)
  const locale=next.locale==='es'||next.locale==='en'?next.locale:prev.locale
  state={signed:next.signed,unread,status,modern,pendingList,locale}
  idle.sync({...state,idleMinutes:next.idleMinutes,automatic:next.automatic})
  showFeed(next.signed&&modern&&next.news===true)
  attentionFor(state.signed&&state.unread?next.pending:[])
  if(state.unread!==prev.unread)app.dock?.setBadge(state.unread?String(state.unread):'')
  if(!state.signed&&prev.signed){notices.close();chats.clear();if(!quitting)show()}
  if(prev.locale!==locale||prev.modern!==modern||prev.status!==state.status||prev.signed!==state.signed||prev.unread!==state.unread||JSON.stringify(prev.pendingList)!==JSON.stringify(state.pendingList))refreshMenu()
})
function configuredRelay(){
  try{
    const file=path.join(app.getPath('userData'),'servers.json')
    const host=process.env.RETRO_PHONE_SERVER || (fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')).phoneHost:'')
    return transport(host)
  }catch{return transport()}
}
async function launch(){
  if(windows)Menu.setApplicationMenu(null)
  try {state.locale=app.getLocale().toLowerCase().startsWith('es')?'es':'en'}catch{}
  relay=configuredRelay()
  protocol.handle('retro',protocolHandler(relay))
  const ses=session.defaultSession
  ses.setPermissionCheckHandler((contents,permission,origin)=>contents===win?.webContents&&origin==='retro://client'&&['media','notifications'].includes(permission))
  ses.setPermissionRequestHandler(async(contents,permission,callback,details)=>{
    if(contents!==win?.webContents||contents.getURL()!==entry||details.isMainFrame===false)return callback(false)
    if(permission==='notifications')return callback(true)
    if(permission!=='media'||!details.mediaTypes?.length)return callback(false)
    try{
      for(const type of details.mediaTypes){
        if(!['audio','video'].includes(type))return callback(false)
        if(process.platform==='darwin'&&!await systemPreferences.askForMediaAccess(type==='audio'?'microphone':'camera'))return callback(false)
      }
      callback(true)
    }catch{callback(false)}
  })
  const area=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
  win=new BrowserWindow({title:'Messenger Retro',...rosterBounds(area,compactWidth),minWidth:345,maxWidth:4096,minHeight:535,maxHeight:4096,show:false,fullscreenable:false,
    ...chrome,backgroundColor:'#dfeaff',
    webPreferences:{additionalArguments,preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,webviewTag:false,devTools:!app.isPackaged,backgroundThrottling:false,spellcheck:false}})
  win.webContents.on('will-navigate',e=>e.preventDefault())
  const send=(event,token)=>{if(!quitting&&!win.isDestroyed())win.webContents.send('chat-event',event,token)}
  controls(win,'main',send)
  showFeed=feedLayout(win,screen)
  chats=conversations({win,screen,quitting:()=>quitting,send,
    onFocus:token=>{if(!quitting)navigation.focus(token)},onGone:token=>{if(!quitting)navigation.forget(token)}})
  attentionFor=attention(chats.locate)
  navigation=menus({Menu,locate:chats.locate,rebuild:refreshMenu,
    select:(...args)=>win.webContents.send('menu-select',...args)})
  win.on('focus',()=>{if(!quitting){navigation.focus('main');send('focus','main')}})
  notices=createToasts({BrowserWindow,screen,ipcMain,onAction:run})
  win.webContents.on('will-attach-webview',e=>e.preventDefault())
  win.webContents.on('render-process-gone',()=>{
    if(quitting)return
    idle.stop()
    attentionFor([])
    notices.close()
    state={signed:false,status:'offline',unread:0,pendingList:[],locale:state.locale}
    app.dock?.setBadge('')
    chats.clear()
    navigation.forget('main')
    refreshMenu()
    void relay.logout()
    win.loadURL(entry)
  })
  win.on('close',e=>{if(!quitting){e.preventDefault();win.hide()}})
  win.once('ready-to-show',show)
  refreshMenu()
  await win.loadURL(entry)
}
app.on('before-quit',e=>{
  if(quitting)return
  quitting=true
  idle.stop()
  attentionFor?.([])
  notices?.dispose()
  chats?.clear()
  if(relay?.hasSession()){
    e.preventDefault()
    Promise.race([relay.logout(),new Promise(resolve=>setTimeout(resolve,1500))]).finally(()=>app.quit())
  }
})
if(!app.requestSingleInstanceLock())app.quit()
else{
  app.on('second-instance',show)
  app.on('activate',show)
  app.whenReady().then(launch).catch(()=>{app.quit()})
}
