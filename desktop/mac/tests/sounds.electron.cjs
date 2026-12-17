'use strict'
// Offline regression tests for both platform layouts. Uses the actual bundled WAVs.
if(process.env.RETRO_QA_MOCK)require(process.env.RETRO_QA_MOCK)
const {app,BrowserWindow,Menu}=require('electron')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict')
const {setTimeout:wait}=require('node:timers/promises')
const {once}=require('node:events')
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'mr-sounds-'))
app.setPath('userData',profile)
app.commandLine.appendSwitch('mute-audio')
const errors=[]
app.on('web-contents-created',(_,c)=>c.on('console-message',e=>{if(e.level==='error')errors.push(e.message.slice(0,180))}))
const page=key=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL()==='retro://client/'+key+'.html'&&w.isVisible())
const read=(w,src)=>w.webContents.executeJavaScript(src,true)
async function until(fn,label){
  for(let i=0;i<150;i++){const val=await fn();if(val)return val;await wait(35)}
  throw Error('Tiempo agotado para '+label)
}
let menu
Menu.prototype.popup=function(opts){menu={win:opts.window,items:this.items}}
async function command(w,prefix){
  w.focus()
  menu=null
  await read(w,'document.querySelector(\'nav button[data-val="Herramientas"]\').click()')
  await until(()=>menu?.win===w,'Herramientas')
  const match=menu.items.find(i=>i.label?.startsWith(prefix))
  assert.ok(match&&match.enabled,prefix)
  match.click()
  await wait(75)
}
async function open(w){
  await command(w,'Configurar sonidos')
  await until(()=>read(w,'!!document.querySelector("dialog.event-sounds[open]")'),'Sonidos')
  assert.ok(await read(w,'document.querySelector("dialog.event-sounds form").scrollHeight<=document.querySelector("dialog.event-sounds form").clientHeight+2'))
}
async function click(w,selector){
  w.focus()
  const pt=await read(w,`(()=>{
    const el=document.querySelector(${JSON.stringify(selector)})
    const r=el.getBoundingClientRect()
    const x=Math.floor(r.left+r.width/2),y=Math.floor(r.top+r.height/2)
    if(el.disabled||!el.contains(document.elementFromPoint(x,y)))throw Error("Control tapado "+el.textContent)
    return {x,y}
  })()`)
  for(const type of ['mouseDown','mouseUp'])w.webContents.sendInputEvent({type,...pt,button:'left',clickCount:1})
  await wait(55)
}
async function tone(w,value){
  await read(w,`(()=>{const el=document.querySelector("dialog [name=tone]");el.value=${JSON.stringify(value)}
    if(!el.value)throw Error("Sonido inexistente");el.dispatchEvent(new Event("change"))})()`)
}
async function edition(w,value){
  await command(w,'Opciones')
  await until(()=>read(w,'!!document.querySelector("dialog #msn-edition")'),'Apariencia')
  await read(w,`(()=>{const s=document.querySelector("dialog #msn-edition");s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change'));s.form.requestSubmit()})()`)
  await until(async()=>await read(w,'document.documentElement.dataset.msn')===value,'edición')
}
const accept='dialog.event-sounds [type=submit]',cancel='dialog.event-sounds .actions [data-act=cancel]'
const stored=w=>read(w,'JSON.parse(localStorage.getItem("msn-retro-v1:eventSounds"))')
const sample=w=>read(w,'document.querySelector("dialog [name=tone]").value')
async function run(){
  const main=await until(()=>page('index'),'pantalla inicial')
  const m=src=>read(main,src)
  await until(()=>m('!!document.querySelector(".login")'),'formulario de inicio')
  await m(`(()=>{
    window.recent=[]
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(){
      if(this.src.endsWith('.wav'))window.recent.push([this.src.split('/').pop(),this.volume])
      return play.call(this)
    }
    const mode=document.querySelector('[name=mode]')
    mode.value='local'
    mode.dispatchEvent(new Event('change'))
    mode.form.requestSubmit()
  })()`)
  await until(()=>m('!!document.querySelector(".friend")'),'lista')
  await open(main)
  if(process.env.RETRO_QA_IMAGES){
    fs.mkdirSync(process.env.RETRO_QA_IMAGES,{recursive:true})
    fs.writeFileSync(path.join(process.env.RETRO_QA_IMAGES,'sounds.png'),(await main.webContents.capturePage()).toPNG())
  }
  assert.equal(await sample(main),'message')
  await tone(main,'online')
  await m(`(()=>{const level=document.querySelector('#event-level');level.value=35;level.dispatchEvent(new Event('input'))})()`)
  await click(main,'.event-play')
  assert.ok(await m('recent.some(r=>r[0]==="online.wav"&&r[1]===0.35)'))
  await click(main,cancel)
  assert.equal(await stored(main),null)
  console.log('PASS · escuchar con volumen individual y Cancelar conserva el valor anterior')
  await open(main)
  await tone(main,'online')
  await m(`(()=>{const level=document.querySelector('#event-level');level.value=35;level.dispatchEvent(new Event('input'))})()`)
  await click(main,'[data-event=nudge]')
  await tone(main,'none')
  assert.ok(await m("document.querySelector('.event-play').disabled"))
  await click(main,accept)
  assert.deepEqual(await stored(main),{message:{tone:'online',level:35},online:{tone:'online',level:100},nudge:{tone:'none',level:100}})
  await m('recent.length=0')
  await command(main,'Simular mensaje')
  await until(()=>m('recent.some(r=>r[0]==="online.wav"&&r[1]===0.35)'),'aviso alternativo')
  await command(main,'Simular zumbido')
  assert.equal(await m('recent.some(r=>r[0]==="nudge.wav")'),false)
  console.log('PASS · el mensaje simulado usa la asignación guardada y el zumbido permanece en silencio')
  await m("document.querySelector('.friend').click()")
  const chat=await until(()=>page('chat'),'conversación')
  await open(chat)
  assert.equal(await sample(chat),'online')
  await click(chat,'.event-reset')
  assert.equal(await sample(chat),'message')
  await click(chat,cancel)
  assert.equal((await stored(main)).message.tone,'online')
  await open(chat)
  await tone(chat,'nudge')
  await click(chat,accept)
  await edition(main,'msn10')
  await open(main)
  assert.equal(await m('document.querySelectorAll("[data-event]:not([hidden])").length'),2)
  assert.equal(await m('!!document.querySelector("select[name=tone] option[value=nudge]")'),false)
  assert.equal(await sample(main),'message')
  await click(main,accept)
  assert.equal((await stored(main)).message.tone,'nudge')
  await edition(main,'msn75')
  await open(main)
  assert.equal(await sample(main),'nudge')
  await click(main,cancel)
  console.log('PASS · diálogo en el chat, compatibilidad 1.0 y preferencia guardada de 7.5')
  const loaded=once(main.webContents,'did-finish-load')
  main.webContents.reload()
  await loaded
  await until(()=>m('!!document.querySelector(".login")'),'recarga')
  await open(main)
  assert.equal(await sample(main),'nudge')
  await click(main,'.event-reset')
  await click(main,accept)
  const defaults=await stored(main)
  for(const [event,row] of Object.entries(defaults))assert.deepEqual(row,{tone:event,level:100})
  console.log('PASS · preferencias después de recargar y restauración de valores originales')
  await m(`localStorage.setItem("msn-retro-v1:eventSounds",JSON.stringify({
    message:{tone:"../../other",level:35},online:{tone:"nudge",level:123},nudge:{tone:"constructor",level:15}
  }))`)
  const reloaded=once(main.webContents,'did-finish-load')
  main.webContents.reload()
  await reloaded
  await until(()=>m('!!document.querySelector(".login")'),'recarga con preferencias no válidas')
  await open(main)
  for(const event of ['message','online','nudge']){
    await click(main,'[data-event='+event+']')
    assert.equal(await sample(main),event)
    assert.equal(await m('document.querySelector("#event-level").value'), '100')
  }
  await click(main,cancel)
  assert.deepEqual(errors,[])
  console.log('PASS · se ignoran rutas y niveles de volumen no válidos')
}
require('../app/main.cjs')
app.whenReady().then(run).catch(e=>{
  console.error('FAIL',e,errors)
  app.once('will-quit',()=>app.exit(1))
}).finally(()=>app.quit())
app.on('quit',()=>fs.rmSync(profile,{recursive:true,force:true,maxRetries:3}))
