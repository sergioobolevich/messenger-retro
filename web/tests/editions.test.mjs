import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveObjectURL } from 'node:buffer'
import {
  messengerEdition, messengerEditions, messengerAction, msnToolbarLabel, msnStatusName,
  msnCooldown, msnCanBuzz, msnColors, msnFonts, encodeMsnFont, decodeMsnFont,
} from '../dist/js/editions.js'
import { ConversationWalls, isMsnWall, msnWallNames } from '../dist/js/walls.js'

test('Ediciones · los identificadores guardados son estables y el valor de reserva es MSN 7.5', () => {
  const ids = [
    'msn10','msn20','msn30','msn46','win47','msn50','msn60','msn61','msn62',
    'msn70','msn75','live80','live81','live85','live09','live11','live12',
  ]
  assert.equal(messengerEditions.length,27)
  assert.deepEqual(messengerEditions.filter(e=>e.id===e.skin).map(e=>e.id), ids)
  for (const [index, id] of ids.entries()) {
    const edition = messengerEdition(id)
    assert.equal(edition.index, index)
    assert.equal(edition.id, id)
    assert.ok(edition.name.startsWith(edition.brand + ' ') && edition.detail.trim())
    assert.ok(!index || edition.year >= messengerEdition(ids[index - 1]).year)
    for (const color of [edition.accent, edition.tint]) assert.match(color, /^#[a-f0-9]{6}$/i)
  }
  assert.equal(messengerEdition('win47').name, 'Windows Messenger 4.7')
  assert.equal(messengerEdition('live09').name, 'Windows Live Messenger 2009')
  for (const invalid of [null, undefined, '', 'msn999', 'constructor', '__proto__', 0])
    assert.equal(messengerEdition(invalid).name, 'MSN Messenger 7.5')
})

test('Ediciones · cada barra y función respeta las versiones de aparición y retiro', () => {
  const features = {
    classic: ['msn10', 'msn50'], formatting: ['msn20'], typing: ['msn46'],
    backgrounds: ['msn60'], tintChat: ['msn61', 'msn75'], inline: ['msn62'],
    personal: ['msn70'], gestures: ['msn70'], choosePresence: ['msn70'],
    handwriting: ['msn70', 'live09'], dynamic: ['msn75'], live: ['live80'],
    tintLive: ['live80', 'live85'], recent: ['live81'], moodIcon: ['live85'],
    scenes: ['live09'], tabbed: ['live11'],
  }
  const actions = {
    font: ['msn20'], file: ['msn30'], files: ['msn30'], voice: ['msn30'],
    emotes: ['msn46'], sort: ['msn46'], camera: ['win47'], avatar: ['msn60'],
    game: ['msn60'], activities: ['msn60'], showAv: ['msn60'], hideAv: ['msn60'],
    wall: ['msn60'], wallManager: ['msn60'], wallShare: ['msn60'], wallReset: ['msn60'],
    chrome: ['msn61'], tint: ['msn61', 'live85'], ink: ['msn70', 'live09'],
    winks: ['msn70'], nudge: ['msn70'], buzz: ['msn70'], music: ['msn70'], personal: ['msn70'],
    clip: ['msn75'], favorite: ['live09'], scene: ['live09'], news: ['live11'],
  }
  const ids = messengerEditions.filter(e=>e.id===e.skin).map(e => e.id)
  const active = (index, [first, last = 'live12']) => {
    const start = ids.indexOf(first), end = ids.indexOf(last)
    assert.ok(start >= 0 && end >= start, first + ' – ' + last)
    return index >= start && index <= end
  }
  for (const e of messengerEditions) {
    for (const [feature, range] of Object.entries(features))
      assert.equal(e[feature], active(e.index, range), e.id + ' ' + feature)
    for (const [action, range] of Object.entries(actions))
      assert.equal(messengerAction(e.index, action), active(e.index, range), e.id + ' ' + action)
    for (const action of ['send', 'verification', 'close'])
      assert.equal(messengerAction(e.index, action), true, e.id + ' ' + action)
    assert.equal(messengerAction(e.index, 'ink'), e.handwriting)
    assert.equal(messengerAction(e.index, 'tint'), e.tintChat || e.tintLive)
  }
})

test('Ediciones · los rótulos de la barra cambian con la generación del cliente', () => {
  const cases = [
    ['msn30', 'Archivo', 'Audio'],
    ['win47', 'Archivo', 'Audio', 'Vídeo'],
    ['msn50', 'Archivo', 'Audio', 'Vídeo'],
    ['msn60', 'Enviar archivo', 'Audio', 'Cámara web', 'Iniciar sitio'],
    ['msn61', 'Enviar archivo', 'Audio', 'Cámara web', 'Iniciar sitio'],
    ['msn62', 'Enviar archivo', 'Audio', 'Cámara web', 'Diversión y juegos'],
    ['msn70', 'Enviar archivos', 'Audio', 'Cámara web', 'Actividades'],
    ['msn75', 'Enviar archivos', 'Voz', 'Vídeo', 'Actividades'],
    ['live12', 'Enviar archivos', 'Voz', 'Vídeo', 'Actividades'],
  ]
  for (const [id, ...labels] of cases) {
    const { index } = messengerEdition(id)
    const commands = ['file', 'voice', 'camera', 'activities'].filter(c => messengerAction(index, c))
    assert.deepEqual(commands.map(c => msnToolbarLabel(index, c)), labels, id)
    if (messengerAction(index, 'game')) assert.equal(msnToolbarLabel(index, 'game'), 'Juegos')
    assert.equal(msnToolbarLabel(index, 'invite'), 'Invitar')
  }
})

test('Ediciones · Live 2009 reduce los estados sin perder la presencia recibida de clientes anteriores', () => {
  const labels = {
    online: 'Disponible', busy: 'Ocupado', away: 'Ausente', invisible: 'Invisible',
    brb: 'Vuelvo enseguida', lunch: 'Salí a comer', phone: 'Al teléfono',
  }
  for (const e of messengerEditions) {
    const status = key => msnStatusName(e.index, key, labels[key])
    const expected = e.scenes
      ? ['Disponible', 'Ocupado', 'Ausente', 'Desconectado', 'Ausente', 'Ausente', 'Ocupado']
      : ['En línea', 'Ocupado', 'Ausente', 'Aparecer como desconectado', 'Vuelvo enseguida', 'Salí a comer', 'Al teléfono']
    assert.deepEqual(Object.keys(labels).map(status), expected, e.id)
    assert.equal(msnStatusName(e.index, 'offline', 'Sin conexión'), 'Sin conexión')
  }
})

test('Zumbidos · el primer envío es inmediato y el siguiente se admite a los 15 segundos exactos', () => {
  assert.equal(msnCooldown, 15_000)
  assert.equal(msnCanBuzz(undefined, 0), true)
  for (const last of [0, 1_740_000_000_000]) {
    for (const delta of [-1, 0, 1, 14_999]) assert.equal(msnCanBuzz(last, last + delta), false)
    for (const delta of [15_000, 15_001, 60_000]) assert.equal(msnCanBuzz(last, last + delta), true)
  }
})

test('Colores · la paleta conserva el restablecimiento y los índices guardados', () => {
  assert.equal(msnColors.length, 20)
  assert.deepEqual(msnColors[0], ['Predeterminado', ''])
  assert.deepEqual(msnColors[2], ['Azul', '#749ddd'])
  assert.equal(new Set(msnColors.map(([name]) => name)).size, msnColors.length)
  for (const [, color] of msnColors.slice(1)) assert.match(color, /^#[a-f0-9]{6}$/i)
})

test('Fuentes · el formato de intercambio conserva familia, tamaño, color y estilos combinados', () => {
  assert.deepEqual(msnFonts, ['Arial', 'Tahoma', 'Verdana', 'Comic Sans MS', 'Georgia', 'Courier New', 'Times New Roman'])
  for (const [face, font] of msnFonts.entries()) {
    for (let size = 8; size <= 24; size++) {
      for (let flags = 0; flags <= 7; flags++) {
        const style = {
          font, size, color: '#aB21F0',
          bold: !!(flags & 1), italic: !!(flags & 2), underline: !!(flags & 4),
        }
        const code = encodeMsnFont(style)
        assert.equal(code, [face, size, 'aB21F0', flags].join('-'))
        assert.deepEqual(decodeMsnFont(code), style)
      }
    }
  }
})

test('Fuentes · las preferencias locales inválidas se sustituyen por valores seguros', () => {
  assert.equal(encodeMsnFont({}), '0-10-000080-0')
  for (const size of [7, 25, 12.5, NaN, Infinity, '18', null]) {
    const style = { font: 'serif;display:none', size, color: '#ffffff;background:red', italic: true }
    assert.equal(encodeMsnFont(style), '0-10-000080-2')
  }
  assert.equal(encodeMsnFont({ color: 'ffffff', font: 'Tahoma', size: 9 }), '1-9-000080-0')
})

test('Fuentes · los códigos recibidos malformados se descartan sin interpretar CSS ni HTML', () => {
  for (const code of [
    null, undefined, 0, true, {}, ['0-10-000080-0'], '', 'Arial-10-000080-0', '7-10-000080-0',
    '00-10-000080-0', '0-7-000080-0', '0-08-000080-0', '0-25-000080-0', '0-9.5-000080-0',
    '0-10-#000080-0', '0-10-fff-0', '0-10-00008G-0', '0-10-000080-8', '0-10-000080-01',
    '0-10-000080', ' 0-10-000080-0', '0-10-000080-0\n', '0-10-000080-0-extra',
    '0-10-000080-0;background:red', '<b>0-10-000080-0</b>',
  ]) assert.equal(decodeMsnFont(code), undefined, String(code))
})

const ana = 'ana@example.test'
const sol = 'sol@example.test'
const peer = 'a'.repeat(32) + '@xp.local/xp'
const group = 'g-' + crypto.randomUUID()
const photo = (type = 'image/png') => new Blob([new Uint8Array([1, 2, 3])], { type })

// Compartir el almacenamiento entre instancias reproduce dos sesiones en el mismo navegador.
function session(t, saved = new Map()) {
  const walls = new ConversationWalls({
    temporary: id => id === peer || id === group,
    read: key => saved.get(key),
    write: (key, value) => value === null ? saved.delete(key) : saved.set(key, value),
  })
  t.after(() => walls.clear())
  return walls
}

test('Fondos · los índices históricos no cambian y se ignoran preferencias dañadas', t => {
  assert.deepEqual(msnWallNames.slice(0, 6), ['Sin fondo','Carreras','Peces','Corazones','Lavanda','Planetas'])
  assert.equal(new Set(msnWallNames).size, msnWallNames.length)
  const saved = new Map([['defaultWall', '3'], ['wall:' + ana, -1]])
  const walls = session(t, saved)
  assert.equal(walls.get(ana), 0)
  for (const [i, name] of msnWallNames.entries()) {
    assert.equal(isMsnWall(i), true)
    assert.equal(walls.name(i), name)
  }
  walls.choose('', 3)
  for (const invalid of [undefined, '1', true, NaN, 1.5, -1, Infinity, {}, msnWallNames.length, 100]) {
    assert.equal(isMsnWall(invalid), false)
    walls.choose(ana, invalid)
    assert.equal(walls.get(ana), 3)
  }
  assert.equal(saved.get('wall:' + ana), -1)
  assert.deepEqual(walls.recent, [3])
})

test('Fondos · herencia, fondo propio y Sin fondo son elecciones distintas por conversación', t => {
  const saved = new Map()
  const walls = session(t, saved)
  walls.choose('', 3)
  for (const id of [ana, sol, peer, group]) assert.equal(walls.get(id), 3)
  walls.choose(ana, 2)
  walls.choose(sol, 0)
  walls.choose('', 4)
  assert.equal(walls.get(ana), 2)
  assert.equal(walls.get(sol), 0)
  assert.equal(walls.get(peer), 4)
  const reopened = session(t, saved)
  assert.equal(reopened.get(ana), 2)
  assert.equal(reopened.get(sol), 0)
  walls.choose(ana, null)
  assert.equal(reopened.get(ana), 4)
  assert.equal(reopened.get(sol), 0)
  walls.choose('', null)
  assert.equal(reopened.get(ana), 0)
})

test('Fondos · las personas reales y los grupos no dejan preferencias ni comparten cambios entre sesiones', t => {
  const saved = new Map([['defaultWall', 2]])
  const a = session(t, saved), b = session(t, saved)
  a.choose(peer, 3)
  a.choose(group, 0)
  assert.deepEqual([a.get(peer), a.get(group)], [3, 0])
  assert.deepEqual([b.get(peer), b.get(group)], [2, 2])
  assert.deepEqual([...saved], [['defaultWall', 2]])
  a.choose(group, null)
  assert.equal(a.get(group), 2)
  assert.equal(a.get(peer), 3)
  a.clear()
  assert.equal(a.get(peer), 2)
  assert.deepEqual(a.recent, [])
  // Ni siquiera se deben leer preferencias heredadas de una versión antigua.
  saved.set('wall:' + peer, 5)
  saved.set('wall:' + group, 4)
  assert.deepEqual([b.get(peer), b.get(group)], [2, 2])
})

test('Fondos · las fotos se aíslan por sesión, se revocan y restauran los fondos anteriores', t => {
  const saved = new Map([['defaultWall', 2], ['wall:' + ana, 1]])
  const a = session(t, saved), b = session(t, saved)
  const id = a.add(photo()), other = b.add(photo('image/jpeg'))
  const url = a.photos.get(id).url, otherUrl = b.photos.get(other).url
  assert.notEqual(url, otherUrl)
  assert.equal(resolveObjectURL(url).type, 'image/png')
  assert.equal(isMsnWall(id), false)
  assert.equal(a.valid(id), true)
  for (const chat of ['', ana, peer, group]) a.choose(chat, id)
  for (const chat of [sol, ana, peer, group]) assert.equal(a.get(chat), id)
  assert.deepEqual([b.get(sol), b.get(ana), b.get(peer), b.get(group)], [2, 1, 2, 2])
  assert.deepEqual([...saved], [['defaultWall', 2], ['wall:' + ana, 1]])
  a.remove(id)
  assert.equal(resolveObjectURL(url), undefined)
  assert.equal(resolveObjectURL(otherUrl).type, 'image/jpeg')
  assert.deepEqual([a.get(sol), a.get(ana), a.get(peer), a.get(group)], [2, 1, 2, 2])
  assert.equal(a.valid(id), false)
  assert.ok(!a.recent.includes(id))
  const next = a.add(photo())
  assert.notEqual(next, id)
  a.choose(peer, id)
  assert.equal(a.get(peer), 2)
  b.choose('', other)
  b.clear()
  assert.equal(resolveObjectURL(otherUrl), undefined)
  assert.equal(b.get(), 2)
  assert.equal(b.photos.size, 0)
  assert.equal(a.valid(next), true)
})

test('Fondos · recientes sin duplicados, límite de fotos y limpieza repetible', t => {
  const walls = session(t)
  for (const n of [1, 2, 3, 4, 5, 3, 0]) walls.choose(peer, n)
  assert.deepEqual(walls.recent, [3, 5, 4, 2])
  for (const blob of [
    photo('image/svg+xml'), photo('text/html'), photo('audio/wav'),
    new Blob([], { type: 'image/png' }),
    new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: 'image/jpeg' }),
  ]) assert.throws(() => walls.add(blob), /no válida/)
  assert.equal(walls.photos.size, 0)
  for (let i = 0; i < 10; i++) walls.add(photo())
  assert.throws(() => walls.add(photo()), /10/)
  const urls = [...walls.photos.values()].map(record => record.url)
  walls.clear()
  walls.clear()
  assert.ok(urls.every(url => resolveObjectURL(url) === undefined))
  assert.equal(walls.photos.size, 0)
  assert.deepEqual(walls.recent, [])
  assert.ok(walls.valid(walls.add(photo())))
})

test('Fondos · un identificador guardado no autoriza una foto temporal aunque coincida su número', t => {
  const saved = new Map()
  const walls = session(t, saved)
  const id = walls.add(photo())
  saved.set('defaultWall', id)
  saved.set('wall:' + ana, id)
  assert.equal(walls.get(), 0)
  assert.equal(walls.get(ana), 0)
  walls.choose('', 3)
  assert.equal(walls.get(ana), 3)
  walls.choose(ana, id)
  assert.equal(walls.get(ana), id)
  assert.equal(walls.get(sol), 3)
})
