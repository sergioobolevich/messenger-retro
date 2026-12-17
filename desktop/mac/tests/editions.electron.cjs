'use strict'
// Runs the actual desktop client in an isolated profile. Only local demo contacts are used.
if (process.env.RETRO_QA_MOCK) require(process.env.RETRO_QA_MOCK)
const { app, BrowserWindow, Menu } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { once } = require('node:events')
const { setTimeout: sleep } = require('node:timers/promises')

const expected = [
  'msn10', 'msn20', 'msn30', 'msn46', 'win47', 'msn50', 'msn60', 'msn61', 'msn62',
  'msn70', 'msn75', 'live80', 'live81', 'live85', 'live09', 'live11', 'live12'
]
const basedOn = {
  msn21:'msn20', msn22:'msn20', msn35:'msn30', msn36:'msn30', msn45:'msn46',
  win40:'win47', win45:'win47', win46:'win47', win50:'win47', win51:'win47'
}
const windows = process.platform === 'win32' ||
  (process.platform === 'linux' && process.argv.includes('--retro-win-ui'))
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mr-editions-'))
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
async function select(w, code, action = 'submit', groupTabs = null) {
  const result = await read(w, `(() => {
    const s = document.querySelector('dialog[open] #msn-edition')
    s.value = ${JSON.stringify(code)}
    s.dispatchEvent(new Event('change'))
    const d = s.closest('dialog')
    const tabs = d.querySelector('[name=tabsEnabled]')
    const grouped = ${JSON.stringify(groupTabs)}
    if (grouped !== null && tabs.checked !== grouped) tabs.click()
    const preview = d.querySelector('.edition-preview').textContent
    const name = s.selectedOptions[0].textContent
    const el = d.querySelector(${JSON.stringify(action === 'cancel' ? '[data-act=cancel]' : action === 'apply' ? '.apply' : '[type=submit]')})
    const r = el.getBoundingClientRect()
    if (!el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2))) throw Error('Opción tapada ' + el.textContent)
    el.click()
    return { name, preview }
  })()`)
  assert.ok(result.preview.includes(result.name), code + ' · vista previa')
  if (action !== 'apply') await waitFor(() => read(w, '!document.querySelector("dialog[open]")'), 'Aceptar o Cancelar')
}
const skin = w => read(w, 'document.documentElement.dataset.msn')
const stored = w => read(w, "JSON.parse(localStorage.getItem('msn-retro-v1:edition'))")
async function snapshot(w, code, main=false) {
  if(!main&&['live11','live12'].includes(code)){
    await waitFor(()=>read(w,`[...document.querySelectorAll(".display .portrait,.format img,.log .emo")]
      .filter(el=>el.getClientRects().length).every(el=>el.complete&&el.naturalWidth>0)`),'iconos y fotos de la pestaña '+code)
  }
  const imageDir = process.env.RETRO_QA_IMAGES
  if (imageDir && main !== null) {
    fs.mkdirSync(imageDir, {recursive:true})
    await sleep(65)
    const image = await w.webContents.capturePage()
    fs.writeFileSync(path.join(imageDir, code + (main ? '-lista' : '-chat') + '.png'), image.toPNG())
  }
  return read(w, `(() => {
    const q = s => document.querySelector(s)
    const shown = s => {
      const el = q(s)
      if (!el || !el.checkVisibility({visibilityProperty:true,opacityProperty:true})) return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && r.left < innerWidth && r.top < innerHeight && r.bottom > 0 && r.right > 0
    }
    const buttons = ['font','file','camera','wall','nudge','winks','clip','ink','scene','news']
    return {
      id: q('.win.chat')?.dataset.id,
      skin: document.documentElement.dataset.msn, contacts: shown('.friend'),
      wordWheel: shown('.find input'), searchButton: shown('.msn-find-toggle'),
      chatSearch: shown('.sendbox [data-act=search]'), formatStrip: shown('.compose .format'),
      platform: document.documentElement.dataset.platform,
      buttons: [...document.querySelectorAll('#desk > .win > .caption > button')].filter(el => {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height) return false
        return getComputedStyle(el).getPropertyValue('-webkit-app-region') === 'no-drag' &&
          el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      }).length,
      chat: shown('.log') && shown('textarea') && shown('.send'),
      tabs: shown('.msn-tab') ? document.querySelectorAll('.msn-tab').length : 0,
      draft: q('textarea')?.value, inline: shown('.msn-composer-preview img'),
      controls: Object.fromEntries(buttons.map(k => [k,shown('[data-act="' + k + '"]')]))
    }
  })()`)
}
function check(actual, target, label) {
  try { assert.deepEqual(actual, target, label) }
  catch { errors.push(label + ' · obtenido ' + JSON.stringify(actual) + ' esperado ' + JSON.stringify(target)) }
}
async function rosterKeys(w, code, live) {
  const result = await read(w,`(() => {
    const q = s => document.querySelector(s)
    const field = q('.find input')
    const key = (target, key, mods={}) => target.dispatchEvent(new KeyboardEvent('keydown', { key, ...mods, bubbles:true, cancelable:true }))
    const size = () => document.querySelectorAll('.friend').length
    const count = size()
    q('.friend').focus()
    key(document.activeElement, 'f')
    const jump = document.activeElement.matches('.friend.selected') && document.activeElement.textContent.includes('Flor') && size() === count
    const wheel = document.activeElement === field && field.value === 'f' && size() < count
    key(document.activeElement, 'f', ${windows ? '{ctrlKey:true}' : '{metaKey:true}'})
    const active = document.activeElement === field && field.getBoundingClientRect().width > 80
    field.value='martin'
    field.dispatchEvent(new Event('input',{bubbles:true}))
    key(field, 'ArrowDown')
    const filtered = size() === 1 && q('.friend.selected')?.textContent.includes('Martín')
    key(field,'Escape')
    // Keep the simulated sender in one of the two existing chats.
    q('.friend').dispatchEvent(new MouseEvent('click',{detail:1,bubbles:true}))
    return {jump,wheel,active,filtered,restored:!field.value && size() === count}
  })()`)
  check(result, {jump:!live, wheel:live, active:true, filtered:true, restored:true}, code+' · búsqueda por teclado')
}
async function contactCard(w, code) {
  w.focus()
  const { x, y, id } = await read(w, `(() => {
    const row = [...document.querySelectorAll('.friend')].find(el => el.textContent.includes('Martín'))
    row.scrollIntoView({block:'nearest'})
    const rect = row.getBoundingClientRect()
    return {x:Math.floor(rect.left+20),y:Math.floor(rect.top+8),id:row.dataset.val}
  })()`)
  const move = (x,y) => w.webContents.sendInputEvent({ type:'mouseMove', x, y })
  move(5,5)
  move(x,y)
  await waitFor(()=> read(w,'!!document.querySelector(".live-preview [data-act=card]")'),code+' · tarjeta flotante')
  const shown = await read(w,`(() => {
    const card = document.querySelector('.live-preview [data-act=card]')
    const rect = card.getBoundingClientRect()
    if (!card.contains(document.elementFromPoint(rect.x+10,rect.y+8))) return 'botón tapado'
    card.click()
    const panel = document.querySelector('dialog[open] .card')
    const result = panel?.textContent
    panel?.closest('dialog').querySelector('[data-act=cancel]')?.click()
    return result
  })()`)
  move(5,5)
  assert.ok(shown?.includes(id), code+' · abrir tarjeta de '+id+' · '+shown)
}
// Derive the host from the real documents, as docking or undocking may replace windows.
async function hostsFor(ids, grouped) {
  return waitFor(async () => {
    const windows = pages('chat')
    if (windows.length !== (grouped ? 1 : ids.length) || !windows.every(w => w.isVisible())) return false
    const state = await Promise.all(windows.map(w=>read(w,`(() => {
      const frames = document.querySelectorAll('.win.chat')
      if(frames.length !== 1 || !frames[0].querySelector('textarea')?.offsetWidth) return null
      const keys = selector => Array.from(frames[0].querySelectorAll(selector), el=>el.dataset.val)
      return {id:frames[0].dataset.id, tabs:keys('button.msn-tab[data-val]'), close:keys('button.msn-tab-close[data-val]')}
    })()`)))
    if (state.includes(null)) return false
    if (grouped) {
      assert.ok(ids.includes(state[0].id), 'La pestaña visible debe corresponder a un contacto abierto')
      assert.deepEqual(state[0].tabs, ids, 'Orden de apertura de las pestañas')
      assert.deepEqual(state[0].close, ids, 'Un botón de cierre por contacto')
      return ids.map(()=>windows[0])
    }
    return ids.map(id=>{
      const index = state.findIndex(t=>t.id === id)
      assert.notEqual(index,-1,'Ventana de conversación ' + id)
      assert.deepEqual(state[index].tabs,[])
      return windows[index]
    })
  }, grouped ? 'dos pestañas en la misma ventana' : 'dos ventanas independientes')
}
async function activeTab(win, person) {
  let last
  await waitFor(async () => {
    const s = await read(win,`(() => {
      const root = document.querySelector('.win.chat')
      return {
        id:root?.dataset.id, count: document.querySelectorAll('.win.chat').length,
        title: document.title, caption: root?.querySelector('.caption strong')?.textContent,
        selected: root?.querySelector('.msn-tab[aria-selected=true]')?.dataset.val,
        focus: document.activeElement === root?.querySelector('textarea'),
        draft: root?.querySelector('textarea')?.value
      }
    })()`)
    last=s
    if (s.id !== person.id || s.title !== person.title || !s.focus) return false
    assert.equal(s.count,1)
    assert.equal(s.caption,person.title)
    assert.equal(s.selected,person.id)
    assert.equal(s.draft,person.draft)
    return true
  }, 'pestaña, título, borrador y foco de ' + person.id).catch(error=>{
    error.message += ' · estado ' + JSON.stringify(last)
    throw error
  })
  assert.deepEqual(pages('chat').map(w=>w.id), [win.id], 'El chat conserva su ventana nativa')
}
async function tabButton(win, person, close = false) {
  win.focus()
  const point = await read(win,`(() => {
    const el = Array.from(document.querySelectorAll('button.${close ? 'msn-tab-close' : 'msn-tab'}'))
      .find(button=>button.dataset.val === ${JSON.stringify(person.id)})
    if(!el) throw Error('Falta el botón de la pestaña')
    const r=el.getBoundingClientRect(), x=Math.round(r.left+r.width/2), y=Math.round(r.top+r.height/2)
    if(!el.contains(document.elementFromPoint(x,y)))throw Error('Pestaña tapada: '+el.className)
    return {x,y}
  })()`)
  for (const type of ['mouseDown','mouseUp']) win.webContents.sendInputEvent({type, ...point,button:'left',clickCount:1})
  if (!close) await activeTab(win,person)
}
async function inspectTabs(win, people, code) {
  const current = await read(win,'document.querySelector(".win.chat").dataset.id')
  const order = people[0].id === current ? [1,0] : [0,1]
  const results = []
  for (const i of order) {
    await tabButton(win,people[i])
    results[i]=await snapshot(win,code,i===0 ? false : null)
    // Search uses only the selection, never the whole unsent draft.
    const selected=i===0 ? people[i].draft.slice(0,10) : ''
    await read(win,`document.querySelector("textarea").setSelectionRange(0,${selected.length})`)
    await command(win,'Editar','Buscar en la conversación')
    const search = await waitFor(()=>read(win,`(() => {
      const d=document.querySelector('dialog.find-chat[open]')
      return d?.querySelector('[name=query]') && {id:d.dataset.for,query:d.querySelector('[name=query]').value}
    })()`),'menú de la pestaña activa')
    assert.deepEqual(search,{id:people[i].id,query:selected})
    await read(win,'document.querySelector("dialog[open] [data-act=cancel]").click()')
    assert.equal(await read(win,'document.querySelector("textarea").value'),people[i].draft)
  }
  await read(win,'document.querySelector("textarea").focus()')
  const tabKey = async (keyCode, index, modifiers=['control'])=>{
    for (const type of ['keyDown','keyUp']) win.webContents.sendInputEvent({type,keyCode,modifiers})
    await activeTab(win,people[index])
  }
  await tabKey('Tab',order[0])
  await tabKey('Tab',order[1],['control','shift'])
  // The 9 shortcut jumps to the last tab even when there are fewer than nine.
  const modifier=windows?['control']:['meta']
  if (order[1]===0) await tabKey('9',1,modifier)
  await tabKey('1',0,modifier)
  await tabKey('9',1,modifier)
  return results
}
async function incoming(main, code, background) {
  if (background) {
    await read(main,`Array.from(document.querySelectorAll('.friend')).find(b=>b.dataset.val === ${JSON.stringify(background.person.id)})
      .dispatchEvent(new MouseEvent('click',{detail:1,bubbles:true}))`)
  }
  await command(main, 'Herramientas', 'Simular mensaje recibido')
  const notice = await waitFor(async () => {
    for (const w of pages('notice')) {
      if (w.isVisible() && await read(w, '!!document.querySelector("#toast:not(.contact-online)")')) return w
    }
  }, 'aviso de escritorio ' + code)
  assert.equal(await skin(notice), code)
  assert.equal(notice.getParentWindow(), null)
  assert.equal(await read(notice, 'document.querySelector("#detail").innerText.includes("Estás ahí")'), true)
  assert.equal(await read(main, '!!document.querySelector("#toast")'), false)
  if (background) {
    const {win, person}=background
    assert.notEqual(await read(win,'document.querySelector(".win.chat").dataset.id'),person.id)
    await waitFor(()=>read(win,`Array.from(document.querySelectorAll('.msn-tab.unread')).some(b=>b.dataset.val === ${JSON.stringify(person.id)})`),'mensaje sin leer en segundo plano')
    await read(notice, 'setTimeout(() => document.querySelector(".notice").click(), 20)')
    await activeTab(win,person)
    assert.ok(await read(win,'document.querySelector(".log").textContent.includes("Estás ahí")'))
    await waitFor(()=>read(win,'!document.querySelector(".msn-tab[aria-selected=true].unread")'),'marca de lectura')
  } else await read(notice, 'setTimeout(() => document.querySelector(".dismiss").click(), 20)')
  await waitFor(() => notice.isDestroyed(), 'cierre del aviso')
}
async function switchLayouts(main, people) {
  const ids=people.map(p=>p.id)
  async function change(code, groupTabs, grouped) {
    await options(main)
    await select(main,code,'submit',groupTabs)
    const hosts=await hostsFor(ids,grouped)
    if(grouped) {
      const active = await read(hosts[0],'document.querySelector(".win.chat").dataset.id')
      for (const i of active===ids[0] ? [1,0] : [0,1]) await tabButton(hosts[0],people[i])
    } else {
      assert.notEqual(hosts[0].id,hosts[1].id)
      for (const [i,win] of hosts.entries()) {
        await waitFor(()=>read(win,`document.title===${JSON.stringify(people[i].title)}`),'título después de separar chats')
        assert.equal(await read(win,'document.querySelector("textarea").value'),people[i].draft)
        assert.equal(await skin(win),code)
        assert.ok((await menu(win,'Editar')).some(i=>i.label?.startsWith('Cambiar la fuente')))
      }
    }
    return hosts[0]
  }
  await change('msn75',null,false)
  await change('live12',true,true)
  await change('live12',false,false)
  const win=await change('live12',true,true)
  console.log('PASS · volver a 7.5 y alternar la agrupación en 2012 conserva ambas conversaciones')

  const selected=await read(win,'document.querySelector(".win.chat").dataset.id')
  const keep=people.find(p=>p.id===selected)
  const other=people.find(p=>p.id!==selected)
  async function onlyOneLeft() {
    await waitFor(()=>read(win,`document.querySelectorAll('.win.chat').length===1 &&
        document.querySelector('.win.chat').dataset.id===${JSON.stringify(keep.id)} &&
        document.querySelectorAll('.msn-tab').length<=1 &&
        document.querySelector('textarea').value===${JSON.stringify(keep.draft)}`),'el cierre de una pestaña conserva la otra')
    assert.deepEqual(pages('chat').map(w=>w.id),[win.id])
    assert.ok(win.isVisible())
    assert.equal(await read(win,'document.title'),keep.title)
  }
  async function reopenOther() {
    await read(main,`Array.from(document.querySelectorAll('.friend')).find(b=>b.dataset.val===${JSON.stringify(other.id)}).click()`)
    await waitFor(()=>read(win,`document.querySelectorAll('.msn-tab').length===2 &&
        document.querySelector('.win.chat').dataset.id===${JSON.stringify(other.id)}`),'reabrir desde la lista en la misma ventana')
    assert.deepEqual(await read(win,`Array.from(document.querySelectorAll('.msn-tab'),b=>b.dataset.val)`),[keep.id,other.id])
  }
  await tabButton(win,other,true)
  await onlyOneLeft()
  await reopenOther()
  await tabButton(win,other,true)
  await onlyOneLeft()
  console.log('PASS · cerrar la pestaña inactiva, reabrir y cerrar la activa conserva la ventana y el borrador restante')

  // BrowserWindow.close() follows the native close path, including its 1500 ms watchdog.
  await reopenOther()
  win.focus()
  win.close()
  await onlyOneLeft()
  const composerFocused=()=>read(win,'document.activeElement === document.querySelector(".win.chat textarea")')
  await waitFor(composerFocused,'foco en el editor restante después de cerrar con la X nativa')
  await sleep(1700)
  assert.ok(!win.isDestroyed(),'La X nativa debe cancelar el cierre forzado mientras quede otra conversación')
  await onlyOneLeft()
  assert.ok(await composerFocused(),'La conversación restante conserva el foco')
  const start=performance.now()
  win.close()
  await waitFor(()=>win.isDestroyed() && !pages('chat').length,'cierre nativo de la última conversación')
  assert.ok(performance.now()-start<1500,'La última conversación debe cerrarse sin esperar el cierre forzado')
  console.log('PASS · la X nativa transfiere el foco, mantiene la ventana más de 1500 ms y cierra al salir del último chat')

  // Leave an open conversation for the logout cleanup test.
  await read(main,'document.querySelector(".friend").click()')
  await waitFor(()=>pages('chat').some(w=>w.isVisible()),'reapertura antes del cierre de sesión')
}
async function run() {
  const main = await waitFor(() => pages('index').find(w => w.isVisible()), 'ventana inicial')
  const m = src => read(main, src)
  await waitFor(() => m('!!document.querySelector(".login")'), 'inicio de sesión')
  assert.equal(await skin(main), 'msn75')
  const catalog = await options(main)
  assert.equal(catalog.current, 'msn75')
  assert.equal(new Set(catalog.codes).size, catalog.codes.length)
  for (const code of [...expected, ...Object.keys(basedOn)]) assert.ok(catalog.codes.includes(code), 'Edición no encontrada ' + code)
  await select(main, 'live09', 'cancel')
  assert.equal(await skin(main), 'msn75')
  console.log('PASS · 7.5 predeterminado y Cancelar conserva la edición')
  await m(`(() => {
    const mode = document.querySelector('[name=mode]')
    mode.value = 'local'
    mode.dispatchEvent(new Event('change'))
    document.querySelector('.login').requestSubmit()
  })()`)
  await waitFor(() => m('document.querySelectorAll(".friend").length >= 2'), 'contactos locales')
  let chats = []
  for (let i = 0; i < 2; ++i) {
    await m('document.querySelectorAll(".friend")[' + i + '].click()')
    const w = await waitFor(() => pages('chat').find(win => win.isVisible() && !chats.includes(win)), 'chat ' + i)
    chats.push(w)
    await read(w, `(() => {
      const el = document.querySelector('textarea')
      el.value = 'Borrador ${i} :)'
      el.dispatchEvent(new Event('input', {bubbles:true}))
    })()`)
  }
  const people = await Promise.all(chats.map(w=>read(w,`({
    id:document.querySelector('.win.chat').dataset.id,
    title:document.title,draft:document.querySelector('textarea').value
  })`)))
  assert.notEqual(people[0].id,people[1].id)
  assert.notEqual(people[0].title,people[1].title)
  const ids=people.map(p=>p.id)
  let previous = 'msn75'
  for (const code of catalog.codes) {
    const before = errors.length
    const index = expected.indexOf(basedOn[code] || code)
    const grouped = index >= 15
    // A skin change initiated in the roster can remove either of the existing hosts.
    const origin = catalog.codes.indexOf(code) % 2 && code !== 'live11' ? chats[1] : main
    const selected = await options(origin)
    assert.equal(selected.current, previous)
    await select(origin, code)
    assert.equal(await stored(main), code)
    previous = code
    await sleep(50)
    chats=await hostsFor(ids,grouped)
    const [roster, [first, second]] = await Promise.all([
      snapshot(main,code,true), grouped ? inspectTabs(chats[0],people,code) :
        Promise.all([snapshot(chats[0],code,false),snapshot(chats[1],code,null)])
    ])
    check(roster.skin, code, code + ' lista')
    for (const snap of [roster, first, second]) {
      check(snap.platform, windows ? 'win' : 'mac', code + ' plataforma')
      check(snap.buttons, windows ? 3 : 0, code + ' controles de ventana')
    }
    check(roster.contacts, true, code + ' contactos visibles')
    check(roster.wordWheel, index >= 11, code + ' cuadro de búsqueda')
    check(roster.searchButton, index < 11, code + ' buscar a pedido')
    check(first.chatSearch, index >= 9, code + ' botón Buscar del editor')
    check(first.formatStrip, index > 0, code + ' barra de formato')
    await rosterKeys(main, code, index >= 11)
    if (code.startsWith('live8')) await contactCard(main,code)
    for (const [j, snap] of [first,second].entries()) {
      check(snap.id, people[j].id, code + ' identidad ' + j)
      check(snap.skin, code, code + ' chat ' + j)
      check(snap.chat && chats[j].isVisible(), true, code + ' editor e historial ' + j)
      check(snap.draft, 'Borrador ' + j + ' :)', code + ' borrador ' + j)
      if (index >= 0) {
        check(snap.inline, index >= 8, code + ' emoticonos al escribir ' + j)
        check(snap.tabs, index >= 15 ? 2 : 0, code + ' pestañas ' + j)
      }
    }
    const labels = (await menu(chats[0],'Acciones')).map(row => row.label || '')
    const edit = (await menu(chats[1],'Editar')).map(row => row.label || '')
    if (index >= 0) {
      for (const [key, threshold] of Object.entries({font:1,file:2,camera:4,wall:6,nudge:9,winks:9,clip:10}))
        check(first.controls[key], index >= threshold, code + ' ' + key)
      check(first.controls.ink, index >= 9 && index < 15, code + ' dibujo')
      const states = await m(`(() => {
        document.querySelector('.main .nick').click()
        const rows = [...document.querySelectorAll('#popup [data-act=presence]')].map(b => b.dataset.val)
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))
        return rows
      })()`)
      check(states.length, index < 14 ? 7 : 4, code + ' estados disponibles')
      check(states.includes('invisible'), true, code + ' estado invisible')
      check(roster.controls.scene, index >= 14, code + ' escenas')
      check(roster.controls.news, index >= 15, code + ' novedades')
      if (index >= 15 && roster.controls.news) {
        const initialWidth = main.getBounds().width
        await m('document.querySelector(".news-toggle").click()')
        await waitFor(() => m(`(() => {
          const news = document.querySelector('.msn-news')
          return news?.offsetWidth > 0 && news.offsetHeight > 0 && !!news.querySelector('.news-person')
        })()`), code + ' novedades')
        await m('document.querySelector(".news-toggle").click()')
        await waitFor(() => main.getBounds().width === initialWidth &&
          m('!document.querySelector(".msn-news")?.offsetWidth'), code + ' vista compacta')
      }
      if (code === 'msn75' || code === 'live09') {
        const ink = await read(chats[0],`(() => {
          document.querySelector('[data-act=ink]').click()
          const drawing = document.querySelector('.ink canvas').offsetWidth > 0 && document.querySelector('textarea').hidden
          document.querySelector('[data-act=text]').click()
          return drawing && document.querySelector('textarea').value === 'Borrador 0 :)'
        })()`)
        check(ink, true, code + ' alternar dibujo y teclado conserva el texto')
      }
      check(labels.some(s=>s.includes('zumbido')), index >= 9, code + ' menú de zumbidos')
      check(labels.some(s=>s.includes('guiño')), index >= 9, code + ' menú de guiños')
      check(edit.some(s=>s.includes('fuente')), index >= 1, code + ' menú de fuente')
    }
    if (['msn10', 'win47', 'msn75', 'live85', 'live12'].includes(code)) {
      let background
      if (grouped) {
        const current=await read(chats[0],'document.querySelector(".win.chat").dataset.id')
        background={ win:chats[0],person:people.find(p=>p.id!==current) }
      }
      await incoming(main,code,background)
    }
    console.log(errors.length === before ? 'PASS' : 'FAIL', '·', code, errors.slice(before).join(', '))
  }
  await switchLayouts(main,people)
  previous='live12'
  await command(main,'Archivo','Cerrar sesión')
  await waitFor(() => !pages('chat').length && m('!!document.querySelector(".login")'), 'cierre de sesión')
  const loaded = once(main.webContents,'did-finish-load')
  main.webContents.reload()
  await loaded
  await waitFor(() => m('!!document.querySelector(".login")'), 'inicio después de recargar')
  assert.equal(await skin(main), previous)
  assert.equal((await options(main)).current, previous)
  await select(main, 'msn75', 'apply')
  assert.equal(await skin(main),'msn75')
  assert.equal(await stored(main),'msn75')
  await select(main, 'msn10','cancel')
  assert.equal(await skin(main),'msn75')
  assert.deepEqual(errors, [])
  console.log('PASS ·', catalog.codes.length, 'ediciones, persistencia tras recargar y Aplicar')
}
require('../app/main.cjs')
app.whenReady().then(run).catch(err => {
  console.error('FAIL', err)
  app.once('will-quit', () => app.exit(1))
}).finally(() => app.quit())
app.on('quit', () => fs.rmSync(profile, { recursive:true,force:true, maxRetries:3 }))

