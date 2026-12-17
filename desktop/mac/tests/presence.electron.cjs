'use strict'
// Switch the idle clock for test inputs, leaving application IPC and views intact.
if(process.env.RETRO_QA_MOCK)require(process.env.RETRO_QA_MOCK)
const {app,BrowserWindow,Menu}=require('electron')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict')
const {setTimeout:wait}=require('node:timers/promises')
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'mr-presence-'))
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
let seconds=0,tick
const clock=require('../app/idle.cjs')
const makeClock=clock.idlePresence
clock.idlePresence=(_read,notify)=>makeClock(()=>seconds,notify,fn=>tick=fn,()=>{tick=null})
async function run(){
  const main=await until(()=>page('index'),'inicio')
  const m=src=>read(main,src)
  const status=()=>m('document.querySelector(".win.main").dataset.myStatus')
  const ready=()=>until(()=>m('!!document.querySelector(".login")'),'formulario')
  await ready()
  await m(`(()=>{
    const mode=document.querySelector('[name=mode]')
    mode.value='local'
    mode.dispatchEvent(new Event('change'))
    document.querySelector('.login').requestSubmit()
  })()`)
  await until(()=>m('!!document.querySelector(".friend")'),'modo local')
  assert.equal(await status(),'online')
  assert.ok(!tick)
  await command(main,'Opciones')
  await m(`document.querySelector('dialog .pref-tabs button:last-child').click()`)
  assert.ok(await m(`(()=>{
    const el=document.querySelector('.pref-idle select')
    const rect=el.getBoundingClientRect()
    return el.disabled && el.value==='5'&&rect.width>0&&document.elementFromPoint(rect.left+8,rect.top+5)===el
  })()`))
  await m(`document.querySelector('dialog [name=idleEnabled]').click()
    document.querySelector('[name=idleAfter]').value='1'`)
  if(process.env.RETRO_QA_IMAGES){
    await wait(110)
    fs.mkdirSync(process.env.RETRO_QA_IMAGES,{recursive:true})
    fs.writeFileSync(path.join(process.env.RETRO_QA_IMAGES,'personal.png'),(await main.webContents.capturePage()).toPNG())
  }
  await m(`document.querySelector('dialog [type=submit]').click()`)
  await until(()=>tick,'activar temporizador')
  await m(`document.querySelector(".friend").click()`)
  const win=await until(()=>page('chat'),'conversación')
  const c=src=>read(win,src)
  const text=':-)  :-) ;‑) ;-) :-D :-o :-( https://ejemplo.test/:-D'
  const setText=(t,send=false)=>c(`(()=>{
    const area=document.querySelector('textarea')
    area.value=${JSON.stringify(t)}
    area.dispatchEvent(new Event('input',{bubbles:true}))
    if(${send})document.querySelector('[data-act=send]').click()
  })()`)
  await setText(text)
  const codes=await c(`[...document.querySelectorAll(".msn-composer-preview img")].map(x=>x.alt)`)
  assert.deepEqual(codes,[':-)',':-)',';-)',':-D',':-o',':-('])
  const turn=async(n,target)=>{
    seconds=n;tick()
    await until(async()=>await status()===target,'estado '+target)
    assert.equal(await c(`document.querySelector('.win.chat').dataset.myStatus`),target)
    assert.equal(await c('document.querySelector("textarea").value'),text)
  }
  await turn(59,'online')
  await turn(60,'away')
  await turn(1,'online')
  await turn(65,'away')
  main.webContents.send('act','presence','busy')
  await until(async()=>!tick&&await status()==='busy','respetar Ocupado')
  main.webContents.send('act','idle','online')
  await wait(40)
  assert.equal(await status(),'busy')
  main.webContents.send('act','presence','online')
  await until(async()=>tick&&await status()==='online','elegir disponible')
  console.log('PASS · Ausente, regreso y prioridad del estado manual sin perder el borrador')
  win.focus()
  await setText(text,true)
  assert.deepEqual(await c(`[...document.querySelector('.log article:last-of-type').querySelectorAll('img')].map(x=>x.alt)`),codes)
  console.log('PASS · emoticonos con guion, edición y envío conservan las URL')
  await setText('Línea de prueba\n'.repeat(40)+'Fin del texto',true)
  await wait(110)
  const position=()=>c('document.querySelector(".log").scrollTop')
  assert.ok(await position()>80,'El chat debe desplazarse al final')
  await c(`document.querySelector('.log').scrollTop=45`)
  await wait(90)
  await command(win,'Simular mensaje recibido')
  await until(()=>c('!!document.querySelector("[data-act=latest]")'),'aviso de pendientes')
  assert.equal(await position(),45)
  const waiting=()=>m('!!document.querySelector(".chat-task.flashing")')
  assert.equal(await waiting(),true)
  await c('document.querySelector("[data-act=latest]").click()')
  await until(async()=>!(await waiting()),'marcar leído al llegar al final')
  assert.ok(await position()>80)
  console.log('PASS · al leer mensajes viejos se conserva la posición y solo se marca leído al volver al final')
  assert.deepEqual(errors,[])
}
require('../app/main.cjs')
app.whenReady().then(run).catch(err=>{
  console.error('FAIL',err,errors)
  app.once('will-quit',()=>app.exit(1))
}).finally(()=>app.quit())
app.on('quit',()=>fs.rmSync(profile,{recursive:true,force:true,maxRetries:3}))
