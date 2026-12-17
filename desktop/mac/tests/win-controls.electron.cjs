'use strict'
// Windows: npx electron tests/win-controls.electron.cjs
// Linux headless: add --retro-win-ui and use an isolated test tray if needed.
// Use a disposable profile, local example contacts, real BrowserWindows and input events.
if (process.env.RETRO_QA_MOCK) require(process.env.RETRO_QA_MOCK)
const { app, BrowserWindow, Menu, session } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { setTimeout: wait } = require('node:timers/promises')
const profile = fs.mkdtempSync(path.join(os.tmpdir(),'mr-controls-'))
app.setPath('userData', profile)
app.commandLine.appendSwitch('disable-background-networking')
delete process.env.RETRO_PHONE_SERVER
const failures = []
app.once('ready',() => {
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(details,finish)=>{
    failures.push('Conexión externa inesperada de tipo '+details.resourceType)
    finish({cancel:true})
  })
})
const pages = name => BrowserWindow.getAllWindows().filter(
  w => !w.isDestroyed() && w.webContents.getURL() === 'retro://client/'+name+'.html'
)
const chats = () => pages('chat')
const evaluate = (w,source) => w.webContents.executeJavaScript(source,true)
const shown = (w,selector) => evaluate(w,'!!document.querySelector('+JSON.stringify(selector)+')?.getClientRects().length')
const caption = '#desk > .win > .caption > '
app.on('web-contents-created', (_,c) => {
  c.on('console-message', e => { if (e.level === 'error') failures.push(e.message.slice(0,180)) })
  c.on('render-process-gone', (_,details) => { if (details.reason !== 'clean-exit') failures.push(details.reason) })
})
async function until(check,name) {
  const deadline = Date.now()+5000
  do {
    const result = await check()
    if (result) return result
    await wait(45)
  } while (Date.now() < deadline)
  throw new Error('No se cumplió '+name+' · '+failures.join(' / '))
}
async function focus(w) {
  w.focus()
  await until(() => evaluate(w,'document.hasFocus()'), 'foco en '+w.getTitle())
  await wait(40)
}
async function position(w,selector,index=0) {
  return evaluate(w,`(() => {
    const el = document.querySelectorAll(${JSON.stringify(selector)})[${index}]
    if (!el || !el.getClientRects().length || el.disabled) throw Error("Control no disponible: "+${JSON.stringify(selector)})
    const r = el.getBoundingClientRect()
    const x = Math.floor(r.x+r.width/2), y = Math.floor(r.y+r.height/2)
    if (!el.contains(document.elementFromPoint(x,y))) throw Error("Control tapado: "+${JSON.stringify(selector)})
    return {x,y,drag:getComputedStyle(el).getPropertyValue('-webkit-app-region')}
  })()`)
}
async function click(w,selector,index=0,count=1) {
  await focus(w)
  const {x,y} = await position(w,selector,index)
  for (let n=1;n<=count;n++) for (const type of ['mouseDown','mouseUp'])
    w.webContents.sendInputEvent({type,x,y,button:'left',clickCount:n})
  await wait(95)
}
async function press(w,keyCode,modifiers=[]) {
  await focus(w)
  w.webContents.sendInputEvent({type:'keyDown',keyCode,modifiers})
  if (keyCode === 'Enter' && modifiers.includes('shift'))
    w.webContents.sendInputEvent({type:'char',keyCode:'\r',modifiers})
  w.webContents.sendInputEvent({type:'keyUp',keyCode,modifiers})
  await wait(70)
}
async function controls(w,expected) {
  const nav = await evaluate(w,'Array.from(document.querySelectorAll("#desk > .win > .client > nav button")).filter(b=>b.getClientRects().length).map(b=>b.textContent.trim())')
  assert.deepEqual(nav,expected)
  assert.equal(Menu.getApplicationMenu(),null,'Hay otro menú además del menú retro')
  assert.equal((await position(w,'#desk > .win > .caption')).drag,'drag')
  const buttons = []
  for (const cl of ['.min','.max','.close']) {
    const {x,drag} = await position(w,caption+cl)
    assert.equal(drag,'no-drag',cl+' dentro de la región de arrastre')
    buttons.push(x)
  }
  assert.ok(buttons[0] < buttons[1] && buttons[1] < buttons[2])
}
async function maxRestore(w) {
  const start = w.getBounds()
  await click(w,caption+'.max')
  await until(() => w.isMaximized(),'Maximizar '+w.getTitle())
  await until(() => shown(w,caption+'.max[title="Restaurar"][aria-label="Restaurar"]'),'poder restaurar')
  await click(w,caption+'.max')
  await until(() => !w.isMaximized(),'Restaurar '+w.getTitle())
  await until(() => shown(w,caption+'.max[title="Maximizar"][aria-label="Maximizar"]'),'poder maximizar nuevamente')
  await wait(125)
  const end = w.getBounds()
  for (const k of ['x','y','width','height']) assert.ok(Math.abs(start[k]-end[k])<=2,
    'Al restaurar '+k+' pasó de '+start[k]+' a '+end[k])
}
async function openChat(main,index,other) {
  await click(main,'.friend',index,2)
  const w = await until(() => chats().find(c=>c!==other && c.isVisible()),'chat '+index)
  await until(() => shown(w,'textarea'),'editor de chat')
  assert.equal(w.getParentWindow(),null)
  return w
}
async function shortcutDialog(w,keyCode,modifier,selector) {
  await press(w,keyCode,modifier)
  await until(() => shown(w,selector),'abrir '+selector)
  await press(w,'Escape')
  await until(async () => !await shown(w,selector),'cerrar con Escape')
}
async function checkEditions(main,chat) {
  const names = await evaluate(main,'Array.from(document.querySelectorAll("nav button"),b=>b.textContent.trim())')
  const chatNames = await evaluate(chat,'Array.from(document.querySelectorAll("nav button"),b=>b.textContent.trim())')
  await press(main,',',['control'])
  const ids = await evaluate(main,'Array.from(document.querySelectorAll("#msn-edition option"),o=>o.value)')
  await press(main,'Escape')
  assert.ok(new Set(ids).size >= 27)
  const previews = (process.env.RETRO_QA_CAPTIONS || '').split(',')
  for (const id of [...ids,'msn75']) {
    await press(main,',',['control'])
    await until(() => shown(main,'dialog[open] #msn-edition'),'abrir apariencia')
    await evaluate(main,`(() => {
      const el = document.querySelector('#msn-edition')
      el.value = ${JSON.stringify(id)}
      el.dispatchEvent(new Event('change'))
      el.form.requestSubmit()
    })()`)
    await wait(60)
    try {
      for (const w of [main,chat]) assert.equal(await evaluate(w,'document.documentElement.dataset.msn'),id)
      await controls(main,names)
      await controls(chat,chatNames)
    } catch (e) {
      throw Error(id+' · '+e.message)
    }
    for (const [w,key] of [[main,id],[chat,id+'-chat']]) if (previews.includes(key)) {
      await click(w,w===main?'.friend':'textarea')
      await until(() => shown(w,'#desk > .win.active'),'estilo de ventana activa '+key)
      const width = w.getContentSize()[0]
      const shot = await w.webContents.capturePage({x:0,y:0,width,height:55})
      console.log('CAPTION '+key+' '+shot.toDataURL())
    }
  }
  console.log('PASS · controles y barra de la lista y el chat en '+ids.length+' ediciones')
}
let popup
// Observe real Electron menus without selecting commands using screen coordinates.
const openPopup = Menu.prototype.popup
Menu.prototype.popup = function(opts) {
  popup = { owner:opts.window, labels:this.items.map(item => item.label) }
  const result = openPopup.call(this,opts)
  setTimeout(() => this.closePopup(opts.window),100)
  return result
}
async function menuShortcut(w,keyCode,prefix) {
  popup = null
  await press(w,keyCode,['alt'])
  await until(() => popup?.owner === w && popup.labels.some(label=>label?.startsWith(prefix)), 'Alt+'+keyCode)
  await wait(160)
}
function showContacts() {
  app.emit('second-instance',{},process.argv,process.cwd(),{})
}
require('../app/main.cjs')
app.whenReady().then(async () => {
  const main = await until(() => pages('index').find(w=>w.isVisible()),'inicio')
  const m = source => evaluate(main,source)
  await until(() => shown(main,'.login'),'formulario')
  assert.equal(await m('window.retro?.desktop?.windows'),true,'En Linux usá --retro-win-ui')
  assert.equal(await m('document.documentElement.dataset.msn'),'msn75')
  await controls(main,['Archivo','Herramientas','Ayuda'])
  await m('(()=>{const mode=document.querySelector("[name=mode]");mode.value="local";mode.dispatchEvent(new Event("change"));document.querySelector(".login").requestSubmit()})()')
  await until(() => m('document.querySelectorAll(".friend").length >= 2'),'sesión local')
  await controls(main,['Archivo','Contactos','Acciones','Herramientas','Ayuda'])
  await maxRestore(main)
  await click(main,caption+'.min')
  await until(() => main.isMinimized(),'Minimizar contactos')
  main.restore()
  await until(() => !main.isMinimized() && main.isVisible(),'restaurar lista')
  await shortcutDialog(main,'F1',[],'dialog[open][aria-label*="Ayuda"]')
  await shortcutDialog(main,'N',['control'],'dialog[open] select[name="person"]')
  await shortcutDialog(main,',',['control'],'dialog[open] #msn-edition')
  await menuShortcut(main,'A','Mi perfil')
  await menuShortcut(main,'H','Opciones')
  console.log('PASS · Ctrl+N, Ctrl+coma, Alt+A y Alt+H')
  console.log('PASS · barra de contactos, tres controles XP, maximizar, restaurar, minimizar, F1 y Escape')
  const initial = main.getBounds()
  const first = await openChat(main,0)
  await checkEditions(main,first)
  const second = await openChat(main,1,first)
  const other = second.getBounds()
  assert.equal(chats().length,2)
  await controls(first,['Archivo','Editar','Acciones','Herramientas','Ayuda'])
  await controls(second,['Archivo','Editar','Acciones','Herramientas','Ayuda'])
  await maxRestore(first)
  assert.deepEqual(second.getBounds(),other)
  assert.deepEqual(main.getBounds(),initial)
  await shortcutDialog(first,'F',['control'],'dialog[open] input[name="query"]')
  await menuShortcut(first,'E','Cambiar la fuente')
  await menuShortcut(first,'A','Guardar conversación')
  await shortcutDialog(second,'F1',[],'dialog[open][aria-label*="Ayuda"]')
  await click(first,'textarea')
  await first.webContents.insertText('Mensaje de control')
  await press(first,'Enter',['shift'])
  await until(() => evaluate(first,'document.querySelector("textarea").value.includes("\\n")'),'Mayús+Enter')
  await first.webContents.insertText('Otro renglón')
  await press(first,'Enter')
  await until(() => evaluate(first,'document.querySelector(".log").textContent.includes("Otro renglón")'),'envío')
  assert.equal(await evaluate(second,'document.querySelector(".log").textContent.includes("Otro renglón")'),false)
  console.log('PASS · dos conversaciones independientes, restauración, Ctrl+F, F1, Mayús+Enter y Enter')
  await click(first,caption+'.min')
  await until(() => first.isMinimized(),'Minimizar chat')
  assert.ok(second.isVisible() && !second.isMinimized() && main.isVisible())
  await click(main,'.friend',0,2)
  await until(() => !first.isMinimized() && first.isVisible(),'volver al mismo chat')
  assert.equal(chats().length,2)
  await click(main,caption+'.close')
  await until(() => !main.isVisible() && !main.isDestroyed(),'ocultar contactos')
  assert.ok(second.isVisible() && first.isVisible())
  await press(second,'N',['control'])
  await until(() => main.isVisible() && shown(main,'dialog[open] select[name="person"]'),'Ctrl+N desde un chat con la lista oculta')
  await press(main,'Escape')
  await press(main,'W',['control'])
  await until(() => !main.isVisible() && !main.isDestroyed(),'Ctrl+W en la lista')
  showContacts()
  await until(() => main.isVisible() && shown(main,'.friend'),'recuperar contactos sin reiniciar')
  await click(first,caption+'.close')
  await until(() => first.isDestroyed(),'cerrar solo el primer chat')
  assert.ok(second.isVisible() && main.isVisible())
  assert.equal(chats().length,1)
  await press(second,'W',['control'])
  await until(() => second.isDestroyed(),'cerrar segundo chat')
  assert.equal(chats().length,0)
  assert.equal(pages('index').length,1)
  assert.deepEqual(failures,[])
  console.log('PASS · minimizar chat, reabrir sin duplicados, ocultar lista y cerrar cada chat por separado')
  app.quit()
}).catch(e=>{
  console.error('FAIL',e,failures)
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.destroy()
  app.exit(1)
})
app.on('quit',()=>{try { fs.rmSync(profile,{recursive:true,force:true}) } catch { /* Windows may still be releasing the profile. */ }})
