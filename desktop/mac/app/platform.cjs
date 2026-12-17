'use strict'
const path=require('node:path')
// Linux uses the CI harness for the two platform paths. No installed client reads runtime flags.
const windows=process.platform==='win32'||(process.platform==='linux'&&process.argv.includes('--retro-win-ui'))
const additionalArguments=windows?['--mr-win-controls']:[]
const chrome=windows?{frame:false,thickFrame:true,autoHideMenuBar:true,icon:path.join(__dirname,'Messenger.ico')}:
  {frame:true,titleBarStyle:'hidden',trafficLightPosition:{x:12,y:8}}
const legacy={online:'En línea',busy:'Ocupado',away:'Ausente',brb:'Vuelvo enseguida',phone:'Al teléfono',lunch:'Salí a comer',invisible:'Aparecer como desconectado'}
const modern={online:'Disponible',busy:'Ocupado',away:'Ausente',invisible:'Desconectado'}
const states=compact=>compact?modern:legacy
function controls(win,token,send) {
  if(!windows)return
  win.setMenu(null)
  win.on('maximize',()=>send('maximized',token))
  win.on('unmaximize',()=>send('unmaximized',token))
}
function toggleMaximize(w){
  if(w.isMaximized())w.unmaximize()
  else w.maximize()
}
// Only the contact window follows the width of the Live 2011 / 2012 activity feed.
function feedLayout(win,screen) {
  let normal,expanded=false
  return active=>{
    if(active===expanded)return
    expanded=active
    if(win.isDestroyed()||win.isMaximized())return
    const bounds=win.getBounds()
    const area=screen.getDisplayMatching(bounds).workArea
    if(active)normal=bounds
    if(!normal)return
    const width=Math.min(area.width,active?Math.max(760,bounds.width):normal.width)
    const x=Math.min(area.x+area.width-width,Math.max(area.x,active?bounds.x:normal.x))
    win.setBounds({...bounds,x,width})
    if(!active)normal=undefined
  }
}
// A background chat can ask for attention but must never regain focus by itself.
function attention(locate,enabled=windows){
  // A chat can remain unread after gaining focus, for example when scrolled up.
  // Focus and visibility can change without another renderer state update.
  const observed=new Map()
  const events=['focus','blur','minimize','restore','show','hide']
  function observe(w){
    let flashing=false
    function refresh(){
      if(w.isDestroyed())return
      const on=w.isMinimized()||(w.isVisible()&&!w.isFocused())
      if(on===flashing)return
      flashing=on
      w.flashFrame(on)
    }
    function stop(){
      if(!observed.delete(w))return
      for(const event of events)w.off?.(event,refresh)
      w.off?.('closed',stop)
      if(flashing&&!w.isDestroyed())w.flashFrame(false)
    }
    for(const event of events)w.on?.(event,refresh)
    w.on?.('closed',stop)
    observed.set(w,{refresh,stop})
  }
  return tokens=>{
    if(!enabled)return
    const next=new Set()
    if(Array.isArray(tokens))for(const token of tokens.slice(0,100)){
      const w=locate(token)
      if(w&&!w.isDestroyed())next.add(w)
    }
    for(const [w,item] of observed)if(!next.has(w))item.stop()
    for(const w of next){
      if(!observed.has(w))observe(w)
      observed.get(w).refresh()
    }
  }
}
// Movement is bounded and relative to the user's window, never to the cursor.
function nudge(w,screen) {
  if(!w||w.isDestroyed()||w.isMinimized()||w.isMaximized()||!w.isVisible()||!w.isFocused())return
  const b=w.getBounds(),a=screen.getDisplayMatching(b).workArea
  if(b.x<a.x||b.y<a.y||b.x+b.width>a.x+a.width||b.y+b.height>a.y+a.height)return
  let lastX=b.x,lastY=b.y
  const steps=[-8,11,-10,8,-7,6,-5,3,-2,0]
  const timer=setInterval(()=>{
    if(w.isDestroyed()||w.isMaximized()||w.isMinimized()||!w.isVisible()){clearInterval(timer);return}
    const pos=w.getBounds()
    if(Math.abs(pos.x-lastX)>1||Math.abs(pos.y-lastY)>1||pos.width!==b.width||pos.height!==b.height){
      clearInterval(timer)
      return
    }
    const dx=w.isFocused()?steps.shift():0
    const dy=Math.round(dx*(steps.length%3 ? 0.48 : -0.56))
    lastX=Math.min(a.x+a.width-b.width,Math.max(a.x,b.x+dx))
    lastY=Math.min(a.y+a.height-b.height,Math.max(a.y,b.y+dy))
    w.setPosition(lastX,lastY,false)
    if(!dx)clearInterval(timer)
  },42)
  timer.unref?.()
}
module.exports={windows,additionalArguments,chrome,states,controls,toggleMaximize,feedLayout,attention,nudge}
