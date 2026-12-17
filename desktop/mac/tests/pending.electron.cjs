'use strict'
// Electron real con contactos locales y perfil temporal. En Linux sin escritorio
// RETRO_QA_MOCK sustituye sólo la bandeja que normalmente proporciona el sistema.
if(process.env.RETRO_QA_MOCK)require(process.env.RETRO_QA_MOCK)
const {app,BrowserWindow,Menu,Tray}=require('electron')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict')
const {setTimeout:wait}=require('node:timers/promises')
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'mr-pending-'))
app.setPath('userData',profile)
delete process.env.RETRO_PHONE_SERVER
const list=page=>BrowserWindow.getAllWindows().filter(w=>w.webContents.getURL()==='retro://client/'+page+'.html')
const evaluate=(w,js)=>w.webContents.executeJavaScript(js,true)
const errors=[]
app.on('web-contents-created',(_,wc)=>wc.on('console-message',e=>{if(e.level==='error')errors.push(e.message.slice(0,135))}))
async function until(fn,message){
  for(let i=0;i<115;i++){const ok=await fn();if(ok)return ok;await wait(45)}
  throw Error('Timeout: '+message+' '+JSON.stringify(errors))
}
let menu,tooltip,popup
const nativeMenu=Tray.prototype.setContextMenu,nativeTip=Tray.prototype.setToolTip
Tray.prototype.setContextMenu=function(m){menu=m;return nativeMenu.call(this,m)}
Tray.prototype.setToolTip=function(t){tooltip=t;return nativeTip.call(this,t)}
Menu.prototype.popup=function(opts){popup={owner:opts.window,items:this.items}}
const pendingMenu=()=>menu?.items.find(item=>item.label.startsWith('Leer mensajes pendientes'))
async function command(w,group,prefix){
  popup=undefined
  w.focus()
  await until(()=>evaluate(w,'document.hasFocus()'),'foco')
  await evaluate(w,`document.querySelector('nav button[data-val="${group}"]').click()`)
  await until(()=>popup?.owner===w,'menú de '+group)
  const item=popup.items.find(item=>item.label.startsWith(prefix))
  assert.ok(item,prefix)
  return item
}
const flashes=[]
const flash=BrowserWindow.prototype.flashFrame
BrowserWindow.prototype.flashFrame=function(on){flashes.push([this.id,on]);return flash.call(this,on)}
async function run(){
  const main=await until(()=>list('index').find(w=>w.isVisible()),'ventana principal')
  const m=js=>evaluate(main,js)
  await until(()=>m('!!document.querySelector(".login")'),'formulario')
  await m(`(()=>{
    const mode=document.querySelector('[name=mode]')
    mode.value='local'
    mode.dispatchEvent(new Event('change'))
    document.querySelector('.login').requestSubmit()
  })()`)
  await until(()=>m('document.querySelectorAll(".friend").length>1'),'contactos')
  const pending=()=>m('Array.from(document.querySelectorAll("#bar .chat-task.flashing"),b=>b.dataset.val)')
  async function open(n){
    await m('document.querySelectorAll(".friend")['+n+'].click()')
    const w=await until(()=>list('chat').find(c=>c!==first&&c.isVisible()),'chat independiente')
    await until(()=>evaluate(w,'!!document.querySelector("textarea")'),'editor')
    return w
  }
  let first
  first=await open(0)
  const second=await open(1)
  const [id1,id2]=await Promise.all([first,second].map(w=>evaluate(w,'document.querySelector(".win.chat").dataset.id')))
  const [name1,name2]=await Promise.all([first,second].map(w=>evaluate(w,'document.title.split(" - Conversación")[0]')))
  const one=await command(first,'Herramientas','Simular mensaje recibido')
  const two=await command(second,'Herramientas','Simular mensaje recibido')
  const draft='Sigo escribiendo en otro chat'
  await evaluate(second,`document.querySelector('textarea').value=${JSON.stringify(draft)}`)
  main.hide()
  first.minimize()
  second.focus()
  await until(async()=>first.isMinimized()&&await evaluate(second,'document.hasFocus()'),'segundo chat activo')
  one.click()
  await until(async()=>(await pending()).length===1&&list('notice').some(w=>w.isVisible()),'primer aviso')
  assert.deepEqual(await pending(),[id1])
  assert.ok(first.isMinimized()&&!main.isVisible())
  assert.ok(await evaluate(second,'document.hasFocus()'))
  assert.equal(await evaluate(second,'document.querySelector("textarea").value'),draft)
  console.log('PASS · el primer mensaje conserva el foco y el borrador del segundo chat')
  second.minimize()
  await until(()=>second.isMinimized(),'minimizar el segundo chat')
  await wait(70)
  two.click()
  await until(async()=>(await pending()).length===2,'dos mensajes sin leer')
  assert.deepEqual(await pending(),[id1,id2])
  assert.ok(first.isMinimized()&&second.isMinimized()&&!main.isVisible())
  await wait(100)
  const picker=pendingMenu()
  assert.ok(picker?.submenu,'La bandeja debe permitir elegir qué conversación leer primero')
  assert.deepEqual(picker.submenu.items.map(i=>i.label),[name1,name2])
  assert.match(tooltip,/2 conversaciones/)
  picker.submenu.items[1].click()
  await until(async()=>!second.isMinimized()&&(await pending()).length===1,'leer solo el segundo')
  assert.deepEqual(await pending(),[id1])
  assert.ok(first.isMinimized()&&!main.isVisible())
  assert.equal(await evaluate(second,'document.querySelector("textarea").value'),draft)
  console.log('PASS · la bandeja abre el segundo pendiente y mantiene el primero minimizado')
  await until(()=>pendingMenu()?.enabled&&!pendingMenu().submenu,'atajo directo al único pendiente')
  assert.match(tooltip,/1 conversación/)
  pendingMenu().click()
  await until(async()=>!first.isMinimized()&&!(await pending()).length&&!pendingMenu()?.enabled,'terminar de leer')
  assert.ok(!main.isVisible())
  assert.doesNotMatch(tooltip,/pendiente|sin leer/)
  if(process.platform==='win32'||process.argv.includes('--retro-win-ui')){
    for(const w of [first,second])assert.deepEqual(flashes.filter(([id])=>id===w.id).map(([,on])=>on),[true,false])
  }
  console.log('PASS · el último pendiente se abre directamente y se apagan los avisos')
  const logout=await command(first,'Archivo','Cerrar sesión')
  logout.click()
  await until(()=>main.isVisible()&&!list('notice').length&&!list('chat').length,'salir')
  assert.ok(!pendingMenu()?.enabled)
  picker.submenu.items[0].click()
  await wait(150)
  assert.equal(list('chat').length,0)
  assert.deepEqual(errors,[])
  console.log('PASS · no quedan acciones de mensajes al salir')
}
require('../app/main.cjs')
app.whenReady().then(run).catch(error=>{
  console.error('FAIL',error,errors)
  app.once('will-quit',()=>app.exit(1))
}).finally(()=>app.quit())
app.on('quit',()=>fs.rmSync(profile,{recursive:true,force:true,maxRetries:3}))
