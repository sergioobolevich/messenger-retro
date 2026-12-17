import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { launchers, desktopBrands, webClassics } from '../src/links.ts'
import { launchers as released } from '../dist/js/links.js'
import { startHTML } from '../dist/js/inicio.js'

const read = (path) => readFile(new URL('../' + path, import.meta.url))
const games = Object.entries(launchers)
const icon = (id) => 'apps/' + id + '.svg'
const links = games.flatMap(([, game]) => game.entries.map((entry) => entry[2]))

test('Los siete accesos conservan sus identidades y opciones en el sitio compilado', () => {
  assert.deepEqual(Object.keys(launchers).sort(), [
    'aoe',
    'commandos',
    'cs',
    'duke',
    'gta',
    'redalert',
    'ut',
  ])
  assert.deepEqual(released, launchers)
  for (const field of ['tag', 'title', 'short']) {
    const labels = games.map(([, game]) => game[field].trim())
    assert.ok(labels.every(Boolean), field)
    assert.equal(new Set(labels).size, games.length, field)
  }
  for (const [id, game] of games) {
    // Las etiquetas cortas admiten saltos de línea en el escritorio.
    assert.doesNotMatch(game.short.replace(/<br\s*\/?>/gi, ''), /[<>]/, id)
    assert.ok(game.entries.length > 0, id)
    const choices = new Set()
    for (const entry of game.entries) {
      assert.equal(entry.length, 4, id)
      assert.ok(
        entry.every((v) => typeof v === 'string' && v.trim()),
        id,
      )
      const [title, platform] = entry
      const label = title + ' / ' + platform
      assert.ok(!choices.has(label), id + ' · ' + label)
      choices.add(label)
    }
  }
})

test('Age of Empires II abre únicamente Skirmish en la web y en el HTML portable', async () => {
  const skirmish = 'https://shellbear.me/aoe2/'
  assert.deepEqual(
    released.aoe.entries.map((entry) => entry[2]),
    [skirmish],
  )
  const builds = await Promise.all([read('dist/js/links.js'), read('Escritorio-Retro-v0.16.html')])
  for (const data of builds) {
    const html = data.toString()
    assert.ok(html.includes(skirmish))
    assert.ok(!/https?:\/\/(?:[\w-]+\.)*xbox\.com\b/i.test(html), 'Se encontró un enlace a Xbox')
  }
})

test('Command & Conquer Red Alert abre únicamente Commandory', () => {
  assert.deepEqual(
    released.redalert.entries.map((entry) => entry[2]),
    ['https://commandory.teampandory.com/'],
  )
})

test('Los destinos son páginas HTTPS sin credenciales ni descargas directas', () => {
  const seen = new Set()
  for (const href of links) {
    const url = new URL(href)
    assert.equal(url.protocol, 'https:', href)
    assert.equal(url.username + url.password, '', href)
    assert.match(url.hostname, /^[a-z0-9.-]+\.[a-z]{2,}$/i, href)
    assert.doesNotMatch(url.hostname, /\.(?:test|invalid|localhost|local)$/i, href)
    assert.doesNotMatch(
      decodeURIComponent(url.pathname),
      /\.(?:exe|msi|zip|7z|rar|iso|dmg|apk|wasm)$/i,
      href,
    )
    assert.ok(!seen.has(url.href), 'Enlace repetido ' + href)
    seen.add(url.href)
  }
})

test('Inicio muestra una sola vez cada juego y su icono, con sesión y como invitado', () => {
  for (const signed of [true, false]) {
    const html = startHTML('Pepe <script> & "Sol"', signed, (path) => '<img src="' + path + '" alt="">')
    assert.doesNotMatch(html, /<script\b|<a\s|https?:\/\//i)
    const buttons = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)]
    for (const [id] of games) {
      const matches = buttons.filter(([, attrs]) => attrs.match(/\bdata-act=["']([^"']+)["']/)?.[1] === id)
      assert.equal(matches.length, 1, id)
      const body = matches[0][2]
      assert.equal(body.match(/\bsrc=["']([^"']+)["']/)?.[1], icon(id), id)
      assert.ok(body.replace(/<[^>]+>/g, '').trim(), id)
    }
  }
})

test('Los iconos de Steam se preservan en el HTML', async () => {
  const standalone = (await read('Escritorio-Retro-v0.16.html')).toString()
  assert.deepEqual(Object.keys(desktopBrands).sort(), games.map(([id]) => icon(id)).sort())
  assert.equal(new Set(Object.values(desktopBrands)).size, games.length)
  for (const [id] of games) {
    const url = new URL(desktopBrands[icon(id)])
    assert.equal(url.protocol, 'https:')
    assert.equal(url.hostname, 'cdn.fastly.steamstatic.com')
    assert.match(url.pathname, /\.ico$/)
    if (id === 'ut' || id === 'redalert') {
      const appId = id === 'ut' ? 13240 : 2229840
      assert.ok(url.pathname.includes('/apps/' + appId + '/'))
      const art = await read('dist/assets/' + icon(id))
      assert.ok(standalone.includes('data:image/svg+xml;base64,' + art.toString('base64')))
    }
    assert.ok(standalone.includes(url.href))
  }
  for (const href of links) assert.ok(standalone.includes(href), href)
})
test('Juegos en Internet incluye las dos opciones por cada título en el submenú de XP', () => {
  const html = startHTML('Visitante', true, () => '')
  assert.doesNotMatch(html, /Fotolog|MSN Messenger|data-act="profile"/)
  assert.match(html, /data-start-menu="programs"/)
  assert.match(html, /data-start-menu="games"/)
  assert.match(html, /id="start-games" hidden/)
  assert.deepEqual(
    webClassics.map((x) => x.id),
    ['mines', 'solitario', 'pinball'],
  )
  assert.deepEqual(
    webClassics.flatMap((x) => x.links.map(([_, url]) => new URL(url).hostname)).sort(),
    [
      'buscaminas.eu',
      'buscaminas-pro.com',
      'solitario-online.es',
      'www.freecell.io',
      'classicreload.com',
      'dos.zone',
    ].sort(),
  )
})

test('Juegos web conservan la salida directa del proveedor sin incrustar marcos bloqueados',async()=>{
  const app = (await read('dist/js/app.js')).toString()
  assert.deepEqual(webClassics.map(g=>g.direct), ['minesweeper-open','solitaire-open','space-cadet-open'].map(s=>'https://exebrowser.com/embed/'+s+'/'))
  assert.match(app,/web-classic-btn.+target="_blank" rel="noopener noreferrer"/)
})
