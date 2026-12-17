// The contacts renderer owns the single XMPP session and its encryption keys.
// An independent local document hosts each conversation. No history or token is serialized.
type Snapshot={automatic?:boolean,idleMinutes?:number,modern?:boolean,news?:boolean,pending?:string[],pendingList?:[string,string][],wide:boolean,unread:number,status:string,alerts:boolean,signed:boolean,locale?:'es'|'en'}
export type NativeMenus=[string,(string|null)[]][]
interface Desktop {
  windows:boolean
  choose:()=>void
  alwaysTop:(token:string,enabled:boolean)=>Promise<boolean>
  chat:(token:string,command:'close'|'show'|'minimize'|'maximize'|'nudge'|'keep'|'background')=>void
  event:(fn:(type:string,token:string)=>void)=>void
  notify:(data:{id:string,name:string,text:string,arrival:boolean,brand:string,avatar:number|null,photo?:string,edition:string})=>void
  dismiss:(id?:string)=>void
  menus:(token:string,groups:NativeMenus)=>void
  popup:(token:string,group:string,labels:(string|null)[],x:number,y:number)=>Promise<boolean>
  pick:(fn:(token:string,group:string,index:number,label:string)=>void)=>void
}
declare global {
  interface Window {
    retro?:{sync:(value:Snapshot)=>void,hide:()=>void,onAction:(handle:(action:string,value:string)=>void)=>void,desktop?:Desktop}
  }
}
export const desktop=window.retro?.desktop
type Viewer={token:string,view:Window,ready:boolean,timer:number,activate:boolean}
const views=new Map<string,Viewer>()
const signatures=new Map<string,string>()
const CHAT='retro://client/chat.html'
export function idFor(token:string){
  if(token==='main')return 'main'
  for(const [id,v] of views)if(v.token===token)return id
  return ''
}
function tokenFor(id:string){
  return id==='main'?'main':views.get(id)?.token
}
export function updateMenus(id:string,sections:NativeMenus) {
  const token=tokenFor(id)
  if(!desktop||!token)return
  const signature=JSON.stringify(sections)
  if(signatures.get(token)===signature)return
  signatures.set(token,signature)
  desktop.menus(token,sections)
}
export function popupMenu(id:string,name:string,labels:(string|null)[],anchor:HTMLElement) {
  const token=tokenFor(id)
  if(!desktop||!token)return Promise.resolve(false)
  const r=anchor.getBoundingClientRect()
  return desktop.popup(token,name,labels,r.left,r.bottom).catch(()=>false)
}
export function closeView(id:string){
  const v=views.get(id)
  if(!v)return
  clearTimeout(v.timer)
  views.delete(id)
  signatures.delete(v.token)
  if(!v.view.closed)desktop?.chat(v.token,'close')
}
export function pendingWindows(ids:string[]){
  return [...new Set(ids.map(id=>tokenFor(id)||'main'))]
}
export function controlView(id:string,action:'minimize'|'maximize'|'nudge'){
  const token=tokenFor(id)
  if(token)desktop?.chat(token,action)
}
// A native chat surface belongs to the selected conversation. When changing tabs
// transfer the handle, leaving each draft and history attached to its own frame.
export function transferView(from:string,to:string){
  const host=views.get(from)
  if(!host?.ready||host.view.closed||views.has(to))return
  views.delete(from)
  views.set(to,host)
  signatures.delete(host.token)
  desktop?.chat(host.token,'keep')
  return host.view
}
export function present(id:string,attach:(view:Window)=>void,failed:()=>void,activate=true){
  const existing=views.get(id)
  if(existing&&!existing.view.closed){
    if(existing.ready&&activate)desktop!.chat(existing.token,'show')
    // A click during the first load takes precedence over a background regroup.
    else if(activate)existing.activate=true
    return
  }
  if(existing)closeView(id)
  const token='mr-'+crypto.randomUUID().replaceAll('-','')
  const view=window.open(CHAT,token,'popup')
  if(!view){failed();return}
  const record={view,token,ready:false,timer:0,activate}
  views.set(id,record)
  const deadline=performance.now()+10000
  function load(){
    if(views.get(id)!==record)return
    if(!view||view.closed||performance.now()>=deadline){
      closeView(id)
      failed()
      return
    }
    if(view.location.href!==CHAT||view.document.readyState!=='complete'||!view.document.getElementById('desk')){
      record.timer=window.setTimeout(load,20)
      return
    }
    record.ready=true
    attach(view)
    if(!view.closed&&[...views.values()].includes(record))desktop!.chat(token,record.activate?'show':'background')
  }
  record.timer=window.setTimeout(load,0)
}

/** Fija una ventana nativa como siempre visible, sin elevar otras conversaciones. */
export function keepWindowOnTop(id:string,enabled:boolean):Promise<boolean>{
  const token=tokenFor(id)
  return token&&desktop?desktop.alwaysTop(token,enabled):Promise.resolve(false)
}
