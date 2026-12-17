import { test } from 'node:test'
import assert from 'node:assert/strict'
import { csPreferences } from '../dist/js/cs-menu.js'
import { launchers } from '../dist/js/links.js'
import { supportsCity } from '../dist/js/vice.js'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
test('PLAY-CS usa cuatro salas de Brasil y un acceso al catálogo directo', () => {
  const urls = launchers.cs.entries.map((data) => new URL(data[2]))
  assert.deepEqual(
    urls.map((u) => u.hostname),
    Array(5).fill('game.play-cs.com'),
  )
  assert.deepEqual(
    urls.slice(0, 4).map((u) => u.pathname.split('/').slice(-2).join('/')),
    ['27030/br', '27104/br', '27098/br', '27015/br'],
  )
  assert.equal(urls[4].href, 'https://game.play-cs.com/')
  assert.equal(launchers.gta.entries.length, 1)
  assert.equal(launchers.gta.entries[0][2], 'https://vco.wtf/')
})
test('Las preferencias de CS descartan sitios ajenos y configuraciones obsoletas', () => {
  for (const bad of ['{', 'null', null, '[]', '{"room":"https://example.test","embedded":"true"}']) {
    assert.deepEqual(csPreferences(bad), { room: 0, embedded: false, audio: true, skin: '16' })
  }
  assert.deepEqual(
    csPreferences(
      JSON.stringify({ room: launchers.cs.entries[1][2], embedded: true, audio: false, skin: '13' }),
    ),
    { room: 1, embedded: true, audio: false, skin: '13' },
  )
})
test('La pantalla de CS solo admite las dos capturas locales y conserva preferencias anteriores', () => {
  for (const skin of [13, true, '../photo', '1.3', null, {}, ['13']]) {
    assert.equal(csPreferences(JSON.stringify({ skin })).skin, '16')
  }
  const prev = csPreferences(JSON.stringify({ room: launchers.cs.entries[3][2], audio: false }))
  assert.deepEqual(prev, { room: 3, embedded: false, audio: false, skin: '16' })
})
test('Vice City usa el menú local cuando no hay un contexto WebGL 2 disponible', () => {
  for (const result of [null, { isContextLost: () => true }]) {
    assert.equal(supportsCity({ getContext: () => result }), false)
  }
  assert.equal(
    supportsCity({
      getContext() {
        throw Error('No WebGL')
      },
    }),
    false,
  )
  let released = false
  const playable = supportsCity({
    getContext: (kind) =>
      kind === 'webgl2'
        ? {
            isContextLost: () => false,
            getExtension: () => ({
              loseContext() {
                released = true
              },
            }),
          }
        : null,
  })
  assert.ok(playable && released)
})
test('El HTML y el sitio incluyen las capturas originales de ambos menús y la ilustración de Vice City', async () => {
  const [html, ...art] = await Promise.all(
    [
      'Escritorio-Retro-v0.16.html',
      'dist/assets/apps/marina.png',
      'dist/assets/apps/cs16.webp',
      'dist/assets/apps/cs13.webp',
    ].map((f) => readFile(new URL('../' + f, import.meta.url))),
  )
  assert.deepEqual(
    art.slice(1).map((a) => createHash('sha256').update(a).digest('hex')),
    [
      '326d349f58496995f98cdb13e19168203f011f345fdfc238a76f7041ee185ac5',
      '429d004058bc37dd6e542960d7928ace3688ae3602644e0646405ca4b8259a0b',
    ],
  )
  const markup = html.toString('utf8')
  for (const photo of art) assert.ok(markup.includes(photo.toString('base64')))
  assert.ok(!markup.includes('cs.nostalgia.ar/') && !markup.includes('gta-vice-city-wasm/'))
})
