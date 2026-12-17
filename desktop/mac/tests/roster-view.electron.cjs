'use strict'
// Local demo only. Native menus are intercepted before display, using the actual app handlers.
if(process.env.RETRO_QA_MOCK)require(process.env.RETRO_QA_MOCK)
const {app,BrowserWindow,Menu}=require('electron')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict')
const {setTimeout:wait}=require('node:timers/promises')
const {once}=require('node:events')
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'mr-roster-'))
app.setPath('userData',profile)
app.commandLine.appendSwitch('mute-audio')
const errors=[]
app.on('web-contents-created',(_,c)=>c.on('console-message',e=>{if(e.level==='error')errors.push(e.message.slice(0,160))}))
const windows=page=>BrowserWindow.getAllWindows().filter(w=>w.webContents.getURL()==='retro://client/'+page+'.html'&&w.isVisible())
let menu,main
Menu.prototype.popup=function(options){menu={owner:options.window,items:this.items}}
const read=src=>main.webContents.executeJavaScript(src,true)
const count=selector=>read(`document.querySelectorAll(${JSON.stringify(selector)}).length`)
const values=selector=>read(`[...document.querySelectorAll(${JSON.stringify(selector)})].map(el=>el.dataset.val)`)
const choice=name=>'#popup button[data-option='+name+']'
const trigger='.brand [data-act=sort]'
async function until(fn,label){
  for(let i=0;i<120;i++){const val=await fn();if(val)return val;await wait(35)}
  throw Error('Tiempo agotado al verificar '+label)
}
async function command(bar,prefix){
  main.focus()
  menu=null
  await read(`document.querySelector('nav button[data-val="${bar}"]').click()`)
  await until(()=>menu?.owner===main,bar)
  const match=menu.items.find(i=>i.label?.startsWith(prefix))
  assert.ok(match&&match.enabled,prefix)
  match.click()
  await wait(70)
}
async function key(keyCode){
  main.webContents.sendInputEvent({type:'keyDown',keyCode})
  if(keyCode==='Enter')main.webContents.sendInputEvent({type:'char',keyCode:'\r'})
  main.webContents.sendInputEvent({type:'keyUp',keyCode})
  await wait(55)
}
async function click(selector,button='left'){
  main.focus()
  const pt=await read(`(()=>{
    const el=document.querySelector(${JSON.stringify(selector)})
    if(!el)throw Error('No se encontró '+${JSON.stringify(selector)})
    const rect=el.getBoundingClientRect()
    const x=Math.round(rect.left+rect.width/2),y=Math.round(rect.top+rect.height/2)
    if(!el.contains(document.elementFromPoint(x,y)))throw Error("Control tapado "+el.textContent)
    return {x,y}
  })()`)
  for(const type of ['mouseDown','mouseUp'])main.webContents.sendInputEvent({type,...pt,button,clickCount:1})
  await wait(60)
}
async function choose(name){
  await click(trigger)
  await until(()=>count(choice(name)),name)
  await click(choice(name))
}
async function search(value){
  await read(`(()=>{const el=document.querySelector('.find input')
    el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input'))})()`)
}
async function edition(value){
  await command('Herramientas','Opciones')
  await until(()=>count('dialog #msn-edition'),'Apariencia')
  await read(`(()=>{const s=document.querySelector("dialog #msn-edition");s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change'));s.form.requestSubmit()})()`)
  await until(async()=>await read('document.documentElement.dataset.msn')===value,'edición')
}
async function capture(file){
  if(!process.env.RETRO_QA_IMAGES)return
  const folder=process.env.RETRO_QA_IMAGES
  fs.mkdirSync(folder,{recursive:true})
  await wait(75)
  fs.writeFileSync(path.join(folder,file+'.png'),(await main.webContents.capturePage()).toPNG())
}
async function enter(){
  await until(()=>count('.login'),'inicio')
  await read(`(()=>{
    const mode=document.querySelector('[name=mode]')
    mode.value='local'
    mode.dispatchEvent(new Event('change'))
    mode.form.requestSubmit()
  })()`)
  await until(()=>count('.friend'),'contactos')
}
async function run(){
  main=await until(()=>windows('index')[0],'ventana')
  await enter()
  assert.deepEqual(await values('.group'),['En línea','Sin conexión'])
  assert.equal(await count('.roster-photo'),0)
  assert.ok(await count('.friend em'))
  await command('Contactos','Organizar contactos')
  assert.equal(await count('#popup [role=menuitemradio]'),3)
  assert.equal(await count(choice('status')+'[aria-checked=true]'),1)
  await key('Down')
  assert.equal(await read('document.activeElement.dataset.option'),'groups')
  await key('Enter')
  assert.deepEqual(await values('.group'),['Amigos','Otros contactos'])
  await click('.group')
  assert.equal(await count('.group[aria-expanded=false]'),1)
  await key('Right')
  assert.equal(await count('.group[aria-expanded=false]'),0)
  await click('.group','right')
  assert.equal(await count(choice('groups')+'[aria-checked=true]'),1)
  await click(choice('name'))
  assert.deepEqual(await values('.group'),['Todos los contactos'])
  const sorted=await values('.friend')
  assert.ok(sorted.indexOf('ana@example.test')<sorted.indexOf('diego@example.test'))
  assert.equal(windows('chat').length,0)
  console.log('PASS · menú Contactos, clic derecho, teclado, plegado y orden alfabético')
  assert.ok(await count('.friend.off'))
  await choose('online')
  assert.equal(await count('.friend.off'),0)
  await choose('photos')
  await until(()=>read(`[...document.querySelectorAll(".roster-photo img")].every(el=>el.naturalWidth)`),'imágenes locales')
  assert.equal(await count('.roster-photo'),await count('.friend'))
  await capture('lista-detalles')
  await click(trigger)
  await capture('lista-organizar')
  await click(choice('personal'))
  assert.equal(await count('.friend em'),0)
  await search('martin')
  assert.deepEqual(await values('.friend'),['martin@example.test'])
  await search('')
  await click('.friend','right')
  assert.equal(await count('.friend.selected'),1)
  assert.ok(await count('#popup [data-act=card]'))
  assert.equal(await count('#popup.roster-sort'),0)
  await key('Escape')
  await choose('status')
  assert.deepEqual(await values('.group'),['En línea'])
  console.log('PASS · solo conectados, miniaturas, mensaje personal, búsqueda con tildes y menú individual')
  await edition('msn10')
  assert.deepEqual(await values('.group'),['En línea','Sin conexión'])
  assert.equal(await count('.roster-photo'),0)
  assert.equal(await read(`document.querySelector('.brand [data-act=sort]').getClientRects().length`),0)
  await edition('msn62')
  await click(trigger)
  assert.equal(await count(choice('photos')+','+choice('personal')),0)
  await key('Escape')
  await edition('live09')
  await click(trigger)
  assert.equal(await count(choice('photos')+','+choice('online')),0)
  await click(choice('layout'))
  await until(()=>count('dialog.live-layout-panel[open]'),'diseño de Live')
  await click('dialog.live-layout-panel .cancel')
  await edition('msn75')
  assert.equal(await count('.roster-photo'),await count('.friend'))
  assert.equal(await count('.friend em'),0)
  console.log('PASS · compatibilidad con 1.0, 6.2, Live 2009 y regreso a 7.5')
  await choose('groups')
  const loaded=once(main.webContents,'did-finish-load')
  main.webContents.reload()
  await loaded
  await enter()
  assert.deepEqual(await values('.group'),['Amigos','Otros contactos'])
  assert.equal(await count('.friend em,.friend.off'),0)
  assert.equal(await count('.roster-photo'),await count('.friend'))
  assert.deepEqual(errors,[])
  console.log('PASS · preferencias conservadas después de recargar')
}
require('../app/main.cjs')
app.whenReady().then(run).catch(e=>{
  console.error('FAIL',e,errors)
  app.once('will-quit',()=>app.exit(1))
}).finally(()=>app.quit())
app.on('quit',()=>fs.rmSync(profile,{recursive:true,force:true,maxRetries:3}))
