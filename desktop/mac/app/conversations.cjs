'use strict'
const {chrome,controls,toggleMaximize,nudge}=require('./platform.cjs')
const CHAT='retro://client/chat.html'
const isToken=token=>typeof token==='string'&&/^mr-[a-f0-9]{32}$/.test(token)
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
function rosterBounds(area,width=374,height=685) {
  const left=Math.max(0,Math.floor((area.width-width)/2))
  const room=Math.max(0,area.width-width-634-30)
  const x=area.width>=width+634+42?Math.min(left,room):Math.min(left,Math.max(8,Math.floor((area.width-width-556)/2)))
  return {x:area.x+x,y:area.y+Math.max(0,Math.floor((area.height-height)/2)),width,height:Math.min(height,area.height)}
}
function chatBounds(main,area,n) {
  const gap=22
  const roomR=area.x+area.width-(main.x+main.width)-gap-8
  const roomL=main.x-area.x-gap-8
  const right=roomR>=600||roomR>=roomL
  const room=right?roomR:roomL
  const width=Math.min(area.width,room>=520?Math.min(room,634):615)
  const height=Math.min(area.height,555)
  const offset=28*(n%7)
  const x=right?main.x+main.width+gap:main.x-width-gap
  return {
    x:clamp(x+(right?offset:-offset),area.x+Math.min(8,area.width-width),area.x+area.width-width-8),
    y:clamp(main.y+36+offset,area.y+Math.min(6,area.height-height),area.y+area.height-height-8),
    width,height
  }
}
function conversations({win,screen,send,onFocus,onGone,quitting}){
  const dialogs=new Map()
  const parent=win.webContents
  function locate(token){
    if(token==='main')return win
    const chat=dialogs.get(token)
    return chat&&!chat.isDestroyed()?chat:undefined
  }
  const lastNudge=new WeakMap(),closing=new WeakMap()
  function command(token,op){
    const d=locate(token)
    if(!d||d.isDestroyed())return
    if(op==='maximize'){toggleMaximize(d);return}
    if(op==='minimize'){d.minimize();return}
    if(token==='main')return
    if(op==='nudge'){
      const now=Date.now()
      if(now-(lastNudge.get(d)||0)>1400){lastNudge.set(d,now);nudge(d,screen)}
      return
    }
    if(op==='keep'){clearTimeout(closing.get(d));closing.delete(d);return}
    if(op==='background'){d.showInactive();return}
    if(op==='show'){
      if(d.isMinimized())d.restore()
      d.show()
      d.focus()
    }
    else if(op==='close')d.destroy()
  }
  function clear(){
    for(const child of dialogs.values())if(!child.isDestroyed())child.destroy()
    dialogs.clear()
  }
  parent.setWindowOpenHandler(({url,frameName,postBody})=>{
    if(url!==CHAT||!isToken(frameName)||dialogs.has(frameName)||postBody||quitting())return {action:'deny'}
    const bounds=win.getBounds(), area=screen.getDisplayMatching(bounds).workArea
    return {action:'allow',overrideBrowserWindowOptions:{
      ...chatBounds(bounds,area,dialogs.size),show:false,...chrome,title:'Conversación',minWidth:520,minHeight:425,
      backgroundColor:'#dfeaff',
      resizable:true,movable:true,minimizable:true,maximizable:true,fullscreenable:false,
      webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,
        webviewTag:false,devTools:false,backgroundThrottling:false,spellcheck:false}
    }}
  })
  parent.on('did-create-window',(child,{frameName:token,url})=>{
    if(!isToken(token)||url!==CHAT||dialogs.has(token)){child.destroy();return}
    dialogs.set(token,child)
    controls(child,token,send)
    const wc=child.webContents
    wc.setWindowOpenHandler(()=>({action:'deny'}))
    wc.on('will-navigate',(event,dest)=>{if(dest!==CHAT)event.preventDefault()})
    wc.on('will-attach-webview',event=>event.preventDefault())
    child.on('focus',()=>{onFocus(token);send('focus',token)})
    child.on('minimize',()=>send('minimize',token))
    child.on('restore',()=>send('restore',token))
    child.on('close',event=>{
      if(quitting()||parent.isDestroyed())return
      // Stop media and release session resources before disposing of the document.
      event.preventDefault()
      if(closing.has(child))return
      send('closing',token)
      const timer=setTimeout(()=>{if(!child.isDestroyed())child.destroy()},1500)
      closing.set(child,timer)
      timer.unref()
    })
    child.once('closed',()=>{
      clearTimeout(closing.get(child))
      if(dialogs.get(token)!==child)return
      dialogs.delete(token)
      onGone(token)
      if(!quitting()&&!parent.isDestroyed())send('closed',token)
    })
  })
  return {locate,command,clear}
}
module.exports={conversations,chatBounds,isToken,rosterBounds}
