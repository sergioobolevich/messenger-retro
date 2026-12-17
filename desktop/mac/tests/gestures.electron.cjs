'use strict'
// Runs the actual desktop client in an isolated profile. Only local demo contacts are used.
if (process.env.RETRO_QA_MOCK) require(process.env.RETRO_QA_MOCK)
const { app, BrowserWindow, Menu } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { setTimeout: sleep } = require('node:timers/promises')

// Never request hardware access. Only run against Chromium's synthetic audio source in Linux CI.
if (process.platform !== 'linux') throw new Error('Esta prueba solo se ejecuta en Linux con dispositivos simulados')
for (const name of ['use-fake-device-for-media-stream', 'use-fake-ui-for-media-stream']) {
  app.commandLine.appendSwitch(name)
  assert.ok(app.commandLine.hasSwitch(name))
}
app.commandLine.appendSwitch('mute-audio')
const windows = process.platform === 'win32' ||
  (process.platform === 'linux' && process.argv.includes('--retro-win-ui'))
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mr-gestures-'))
app.setPath('userData', profile)
const pages = name => BrowserWindow.getAllWindows().filter(w => w.webContents.getURL() === 'retro://client/' + name + '.html')
const read = (w, src) => w.webContents.executeJavaScript(src, true)
const errors = []
app.on('web-contents-created', (_, contents) => {
  contents.on('console-message', event => {
    if (event.level === 'error') errors.push(contents.getURL() + ' ' + event.message.slice(0,180))
  })
  contents.on('render-process-gone', (_, event) => { if (event.reason !== 'clean-exit') errors.push('Renderer ' + event.reason) })
})
async function waitFor(fn, label) {
  const deadline = Date.now() + 5500
  do {
    const result = await fn()
    if (result) return result
    await sleep(30)
  } while (Date.now() < deadline)
  throw new Error('No se pudo verificar ' + label + ' ' + errors.join(' | '))
}

// Retain the actual menu items and dispatch their production click handlers.
// The visual OS popup is suppressed so the test can also run headless.
let pop
Menu.prototype.popup = function(options) {
  pop = { win: options.window, items: this.items }
}
async function menu(w, group) {
  w.focus()
  pop = null
  await read(w, `(() => {
    const b = document.querySelector('nav [data-val="${group}"]')
    const r = b.getBoundingClientRect()
    if (!b.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2))) throw Error('Menú tapado ' + b.textContent)
    b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerType:'mouse'}))
    b.click()
  })()`)
  await waitFor(() => pop?.win === w, group)
  return pop.items
}
async function command(w, group, label) {
  const item = (await menu(w, group)).find(i => i.label?.startsWith(label))
  assert.ok(item && item.enabled, group + ' → ' + label)
  item.click()
}
async function options(w) {
  await command(w, 'Herramientas', 'Opciones')
  return waitFor(() => read(w, `(() => {
    const el = document.querySelector('dialog[open] #msn-edition')
    return el && { current: el.value, codes: Array.from(el.options, option => option.value) }
  })()`), 'Opciones → Apariencia')
}

async function point(w,selector) {
  return read(w, `(() => {
    const element = document.querySelector(${JSON.stringify(selector)})
    const r = element.getBoundingClientRect()
    const x = Math.floor(r.x+r.width/2), y = Math.floor(r.y+r.height/2)
    if (!element.contains(document.elementFromPoint(x,y))) throw Error('Control tapado ' + element.textContent)
    return {x,y}
  })()`)
}
async function click(w,selector) {
  w.focus()
  await sleep(35)
  const p = await point(w,selector)
  for (const type of ['mouseDown','mouseUp']) {
    w.webContents.sendInputEvent({ type, ...p, button:'left', clickCount:1 })
  }
  await sleep(50)
}
function key(w,type,keyCode,modifiers=[]) {
  w.webContents.sendInputEvent({ type, keyCode, modifiers })
}
async function tap(w,keyCode,modifiers=[]) {
  key(w,'keyDown',keyCode,modifiers)
  key(w,'keyUp',keyCode,modifiers)
  await sleep(75)
}
const count = w => read(w, 'document.querySelectorAll(".log .msn-attachment").length')
const active = w => read(w, '!!document.querySelector("dialog[open] .voice-rec")')
const status = w => read(w, 'document.querySelector(".voice-rec [role=status]")?.innerText')
async function record(w) {
  await click(w,'textarea')
  key(w,'keyDown','F2')
  await waitFor(() => active(w), 'pantalla de grabación')
  try {
    await waitFor(async () => /Grabando/i.test(await status(w)), 'grabación con dispositivo ficticio')
  } catch (e) { throw new Error(e.message + ' ' + await status(w)) }
  await sleep(850)
  assert.equal(await count(w), 0)
}
async function configure(w, edition, release) {
  await options(w)
  await read(w, `(() => {
    const d = document.querySelector('dialog[open]')
    const s = d.querySelector('#msn-edition')
    s.value = ${JSON.stringify(edition)}
    if (!s.value) throw Error('Edición ausente')
    s.dispatchEvent(new Event('change'))
    const auto = d.querySelector('[name=releaseClip]')
    const messages = d.querySelectorAll('[role=tab]')[2]
    if (!messages.hidden) messages.click()
    if (${release} && !auto.getClientRects().length) throw Error('Preferencia F2 inaccesible')
    if (auto.getClientRects().length && auto.checked !== ${release}) auto.click()
    d.querySelector('[type=submit]').click()
  })()`)
  await waitFor(() => read(w, '!document.querySelector("dialog[open]")'), 'aceptar preferencias')
}
async function run() {
  const main = await waitFor(() => pages('index').find(w => w.isVisible()), 'inicio')
  const m = src => read(main, src)
  await waitFor(() => m('!!document.querySelector(".login")'),'inicio de sesión')
  await m(`(() => {
    const mode = document.querySelector('[name=mode]')
    mode.value = 'local'
    if (mode.value !== 'local') throw Error('Falta modo de demostración')
    mode.dispatchEvent(new Event('change'))
    document.querySelector('.login').requestSubmit()
  })()`)
  await waitFor(() => m('document.querySelectorAll(".friend").length > 1'), 'contactos de prueba')
  assert.equal(await m('document.documentElement.dataset.msn'), 'msn75')
  await m('document.querySelector(".friend").click()')
  const chat = await waitFor(() => pages('chat').find(w => w.isVisible()), 'chat local')
  const c = src => read(chat, src)

  await record(chat)
  key(chat,'keyUp','F2')
  await waitFor(() => c('!!document.querySelector(".voice-rec audio[src^=blob]:not([hidden])") && !document.querySelector(".rec-send").disabled'), 'vista previa del clip')
  assert.equal(await count(chat), 0)
  await click(chat, 'dialog [data-act=cancel]')
  await waitFor(async () => !await active(chat), 'cancelar vista previa')
  assert.equal(await count(chat), 0)
  console.log('PASS · al soltar F2 aparece la vista previa, sin enviar nada')

  await options(main)
  assert.equal(await m('document.querySelector("dialog [name=releaseClip]")?.checked'), false)
  await m('document.querySelector("dialog [data-act=cancel]").click()')
  await configure(main, 'msn75', true)
  await record(chat)
  await tap(chat,'Escape')
  key(chat,'keyUp','F2')
  await waitFor(async () => !await active(chat), 'cancelar con Escape')
  await sleep(300)
  assert.equal(await count(chat),0)
  console.log('PASS · Escape cancela la grabación sin crear adjuntos')
  await record(chat)
  key(chat,'keyUp','F2')
  await waitFor(async () => !await active(chat) && await count(chat)===1, 'crear un único clip de prueba al soltar F2')
  const sent = await c('document.querySelector(".log .msn-attachment").innerText')
  assert.match(sent, /[Pp]rueba/)
  assert.ok(await c('!!document.querySelector(".log .msn-attachment audio[src^=blob]")'))
  console.log('PASS · con autorización previa, F2 genera un único adjunto de audio local')
  await click(chat,'textarea')
  const mod = windows ? ['control'] : ['meta']
  const format = () => c(`(() => {
    const s = getComputedStyle(document.querySelector('textarea'))
    return [Number(s.fontWeight) >= 600, s.fontStyle === 'italic', s.textDecorationLine.includes('underline')]
  })()`)
  assert.deepEqual(await format(), [false,false,false])
  await tap(chat,'B',mod)
  assert.deepEqual(await format(), [true,false,false])
  await tap(chat,'I',mod)
  assert.deepEqual(await format(), [true,true,false])
  await tap(chat,'U',mod)
  assert.deepEqual(await format(), [true,true,true])
  await tap(chat,'E',mod)
  assert.ok(await c('!!document.querySelector("#popup .emotes [data-act=insert]")'))
  await click(chat,'#popup .emotes [data-act=insert]')
  assert.ok(await c('!!document.querySelector("textarea").value'))
  assert.ok(await c('!!document.querySelector(".msn-composer-preview img")'))
  console.log('PASS ·',mod[0],'+ B/I/U/E, formato y emoticono')
  await configure(main,'msn10',false)
  await click(chat,'textarea')
  await tap(chat,'B',mod)
  await tap(chat,'E',mod)
  await tap(chat,'F2')
  assert.deepEqual(await format(), [false,false,false])
  assert.equal(await active(chat),false)
  assert.equal(await c('!!document.querySelector("#popup")'),false)
  console.log('PASS · los atajos de formato, emoticonos y clip no se activan en 1.0')
  async function hover(show) {
    main.focus()
    await sleep(80)
    const away = () => main.webContents.sendInputEvent({type:'mouseMove',x:40,y:8})
    away()
    await sleep(60)
    const p = await point(main,'.friend')
    const hasCard = () => m('!!document.querySelector(".live-preview")')
    main.webContents.sendInputEvent({ type:'mouseMove', ...p })
    await waitFor(() => m('document.querySelector(".friend").matches(":hover")'),'puntero sobre el contacto')
    assert.equal(await hasCard(), false)
    if (show) {
      await waitFor(hasCard,'tarjeta del contacto')
      assert.ok(await m(`(() => {
        const card = document.querySelector('.live-preview')
        const r = card.getBoundingClientRect()
        return r.width > 0 && r.left >= 0 && r.right <= innerWidth &&
          r.top >= 0 && r.bottom <= innerHeight &&
          card.dataset.for === document.querySelector('.friend').dataset.val &&
          card.querySelector('[data-act=open]').dataset.val === card.dataset.for
      })()`))
    } else {
      await sleep(620)
      assert.equal(await hasCard(), false)
    }
    away()
    await waitFor(async () => !await hasCard(),'ocultar tarjeta')
  }
  await configure(main,'msn75',false)
  await hover(false)
  await configure(main,'live09',false)
  await hover(true)
  console.log('PASS · tarjeta emergente de Live 2009 al pasar el puntero, ausente en 7.5')
  await configure(main,'live11',false)
  await click(chat,'textarea')
  key(chat,'keyDown','F2')
  await waitFor(async () => /Grabando/i.test(await status(chat)), 'grabación en Live')
  await sleep(800)
  key(chat,'keyUp','F2')
  const audioSrc='document.querySelector(".voice-rec audio[src^=blob]")?.src'
  const original=await waitFor(()=>c(audioSrc),'vista previa en Live')
  const current=await c('document.querySelector(".win.chat").dataset.id')
  await m(`[...document.querySelectorAll(".friend")].find(el=>el.dataset.val!==${JSON.stringify(current)}).click()`)
  await waitFor(()=>c('document.querySelectorAll(".msn-tab").length===2'),'segunda pestaña en espera')
  assert.equal(pages('chat').length,1)
  assert.equal(await c(audioSrc),original)
  assert.equal(await c('document.querySelector(".win.chat").dataset.id'),current)
  await click(chat,'dialog [data-act=cancel]')
  await waitFor(async()=>!await active(chat),'terminar vista previa')
  await click(chat,'.msn-tab:not(.active)')
  await waitFor(async()=>await c('document.querySelector(".win.chat").dataset.id')!==current,'activar segunda pestaña')
  console.log('PASS · al abrir otro contacto no se descarta el clip de voz de Live')
  await configure(main,'msn75',true)
  await command(main,'Archivo','Cerrar sesión')
  await waitFor(() => !pages('chat').length && m('!!document.querySelector(".login")'), 'cierre de sesión')
  await options(main)
  assert.equal(await m('document.querySelector("dialog [name=releaseClip]")?.checked'), false)
  assert.deepEqual(errors,[])
  console.log('PASS · cerrar sesión vuelve a desactivar el envío al soltar F2')
}
require('../app/main.cjs')
app.whenReady().then(run).catch(err => {
  console.error('FAIL', err, errors)
  app.once('will-quit', () => app.exit(1))
}).finally(() => app.quit())
app.on('quit', () => fs.rmSync(profile, { recursive:true,force:true,maxRetries:3 }))

