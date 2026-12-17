'use strict'
// Search the actual 7.5 chat in a clean, offline desktop profile.
if (process.env.RETRO_QA_MOCK) require(process.env.RETRO_QA_MOCK)
const {app, BrowserWindow} = require('electron')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const assert = require('node:assert/strict')
const {once} = require('node:events')
const {setTimeout:wait} = require('node:timers/promises')
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mr-find-'))
const win = process.platform === 'win32' || (process.platform === 'linux' && process.argv.includes('--retro-win-ui'))
const platform = win ? 'win' : 'mac'
app.setPath('userData',profile)
app.commandLine.appendSwitch('mute-audio')
const errors = []
app.on('web-contents-created',(_,contents) => {
  contents.on('console-message',event => { if (event.level === 'error') errors.push(event.message.slice(0,200)) })
})
const page = name => BrowserWindow.getAllWindows().find(w =>
  w.isVisible() && w.webContents.getURL() === 'retro://client/' + name + '.html')
const read = (w,source) => w.webContents.executeJavaScript(source,true)
async function until(fn, label) {
  for (let i=0; i<120; i++) {
    const value = await fn()
    if (value) return value
    await wait(40)
  }
  throw Error('No se pudo verificar ' + label)
}
async function click(w, selector, index=0) {
  const point = await read(w,`(() => {
    const b = document.querySelectorAll(${JSON.stringify(selector)})[${index}]
    const r = b.getBoundingClientRect()
    const x = Math.floor(r.left + r.width/2), y = Math.floor(r.top + r.height/2)
    if (!b.contains(document.elementFromPoint(x,y))) throw Error('Control tapado ' + b.textContent)
    return {x,y}
  })()`)
  for (const type of ['mouseDown','mouseUp']) w.webContents.sendInputEvent({type,...point,button:'left',clickCount:1})
}
async function run() {
  const main = await until(()=>page('index'),'ventana principal')
  await until(()=>read(main,'!!document.querySelector(".login")'),'iniciar sesión')
  await read(main,`localStorage.setItem('msn-retro-v1:autoReply','false')`)
  const loaded = once(main.webContents,'did-finish-load')
  main.webContents.reload()
  await loaded
  await read(main,`(() => {
    const mode = document.querySelector('[name=mode]')
    mode.value = 'local'
    mode.dispatchEvent(new Event('change'))
    mode.form.elements.nickname.value = 'Martu'
    mode.form.requestSubmit()
  })()`)
  const contact = '.friend[data-val="diego@example.test"]'
  await until(()=>read(main,`!!document.querySelector('${contact}')`),'Diego')
  await read(main,`document.querySelector('${contact}').click()`)
  const chat = await until(()=>page('chat'),'ventana de chat')
  const c = src => read(chat,src)
  chat.focus()
  await until(()=>c('!!document.querySelector(".chat textarea")'),'editor')
  assert.equal(await c('document.documentElement.dataset.msn'),'msn75')
  assert.equal(await c('document.documentElement.dataset.platform'),platform)
  const first = '¿El sábado nos juntamos en lo de Juli?'
  const second = 'Llevo el CD el sábado a la tarde.'
  const draft = '¿Querés que te grabe otro?'
  // A long playlist keeps the first hit well above the visible part of the log.
  const songs = ['Flaca','Paloma','Te quiero igual','Crímenes perfectos','Alta suciedad','Loco','Los aviones',
    'Tuyo siempre','Sin documentos','Mil horas','Estadio Azteca','El salmón','Me arde','La parte de adelante',
    'Cuando te conocí','Maradona','El día de la mujer mundial','Para no olvidar','Dejame vivir en paz','Mi enfermedad']
  const playlist = songs.map((song,i)=>(i+1)+'. '+song).join('\n')
  await c(`(() => {
    const editor = document.querySelector('.chat textarea')
    for (const text of ${JSON.stringify([first,playlist,second,draft])}) {
      editor.value = text
      editor.dispatchEvent(new Event('input',{bubbles:true}))
      if (text !== ${JSON.stringify(draft)}) document.querySelector('.sendbox .send').click()
    }
    editor.focus()
  })()`)
  await until(()=>c(`(() => {
    const target = [...document.querySelectorAll('.log article')].find(row=>row.textContent.includes(${JSON.stringify(first)}))
    return target && target.getBoundingClientRect().bottom < document.querySelector('.log').getBoundingClientRect().top
  })()`),'primera coincidencia fuera del área visible')
  const dialog = 'dialog.find-chat[open]'
  const opened = () => c(`!!document.querySelector('${dialog} input[name=query]')`)
  const query = text => c(`(() => {
    const input = document.querySelector('${dialog} input[name=query]')
    input.value = ${JSON.stringify(text)}
    input.dispatchEvent(new Event('input',{bubbles:true}))
  })()`)
  const matches = dialog+' .matches button'
  const results = () => c(`Array.from(document.querySelectorAll('${matches}'), el => el.innerText)`)
  const checkDraft = async () => assert.equal(await c('document.querySelector(".chat textarea").value'),draft)
  const key = (keyCode,modifiers=[]) => {
    for (const type of ['keyDown','keyUp']) chat.webContents.sendInputEvent({type,keyCode,modifiers})
  }
  key('F',[win?'control':'meta'])
  await until(opened,'atajo de búsqueda')
  await query('sabado')
  const rows = await until(async()=>{ const r=await results();return r.length===2 && r },'dos coincidencias sin tilde')
  assert.deepEqual(await c(`Array.from(document.querySelectorAll('${matches} mark'),el=>el.textContent)`),['sábado','sábado'])
  for (const row of rows) {
    assert.match(row,/\b\d{1,2}:\d{2}\b/)
    assert.ok(row.includes('Martu'),row)
  }
  assert.ok(rows.some(row=>row.includes(second)))
  const index = rows.findIndex(row=>row.includes(first))
  assert.notEqual(index,-1)
  if (process.env.RETRO_QA_IMAGES) {
    await wait(90)
    fs.mkdirSync(process.env.RETRO_QA_IMAGES,{recursive:true})
    const image = await chat.webContents.capturePage()
    fs.writeFileSync(path.join(process.env.RETRO_QA_IMAGES,'find-'+platform+'.png'),image.toPNG())
  }
  const current = () => c(`document.querySelector('${matches}[aria-current=true]')?.textContent`)
  assert.ok((await current()).includes(second),'Coincidencia más reciente seleccionada')
  key('Down')
  await until(async()=>(await current())?.includes(first),'selección con flecha abajo')
  key('Up')
  await until(async()=>(await current())?.includes(second),'selección con flecha arriba')
  await click(chat,matches,index)
  await until(async()=>!await opened(),'cierre al hacer clic')
  await until(()=>c(`(() => {
    const rows = document.querySelectorAll('.log article.find-hit')
    if (rows.length !== 1 || !rows[0].textContent.includes(${JSON.stringify(first)})) return false
    const log = document.querySelector('.log').getBoundingClientRect(), hit = rows[0].getBoundingClientRect()
    return hit.top >= log.top-1 && hit.bottom <= log.bottom+1
  })()`),'salto a la coincidencia elegida')
  await checkDraft()
  console.log('PASS · '+platform+' · atajo, dos resultados con autor y hora, salto al mensaje y borrador')
  await click(chat,'.sendbox [data-act=search]')
  await until(opened,'botón Buscar')
  await query('un-texto-que-no-figura')
  await until(()=>c(`document.querySelector('${dialog} [role=status]')?.innerText === 'Sin resultados.'`),'estado sin resultados')
  assert.ok(await c(`document.querySelector('${dialog} button[type=submit]').disabled`),'Ir al mensaje desactivado')
  assert.deepEqual(await results(),[])
  await click(chat,dialog+' [data-act=cancel]')
  await until(async()=>!await opened(),'cierre de Buscar')
  await checkDraft()
  assert.deepEqual(errors,[])
  console.log('PASS · '+platform+' · botón Buscar, cero resultados y cierre sin alterar el borrador')
}
require('../app/main.cjs')
app.whenReady().then(run).catch(error=>{
  console.error('FAIL',error,errors)
  app.once('will-quit',()=>app.exit(1))
}).finally(()=>app.quit())
app.on('quit',()=>fs.rmSync(profile,{recursive:true,force:true,maxRetries:3}))
