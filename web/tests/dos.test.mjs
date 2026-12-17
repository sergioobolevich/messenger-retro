import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fitDos, dosPlayer } from '../dist/js/dos.js'
import { launchers } from '../dist/js/links.js'

test('El área de DOS se centra sin deformarse ni recortarse', () => {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [844, 390],
    [320, 256],
    [1024, 768],
    [1920, 1080],
    [640, 480],
  ]) {
    const scale = fitDos(width, height)
    assert.ok(scale > 0)
    assert.ok(640 * scale <= width && 480 * scale <= height)
    assert.ok(640 * scale === width || 480 * scale === height)
  }
  assert.equal(fitDos(0, 0), 0)
})
test('Duke Nukem 3D usa exclusivamente el reproductor de DOS Games Archive', async () => {
  const page = 'https://www.dosgamesarchive.com/play/duke-nukem-3d'
  assert.deepEqual(launchers.duke.entries.map((entry) => entry[2]), [page])
  assert.equal(dosPlayer, page + '#jsdos_container_1')
  const [portable, source] = await Promise.all(
    ['Escritorio-Retro-v0.16.html', 'dist/js/dos.js'].map((f) =>
      readFile(new URL('../' + f, import.meta.url), 'utf8'),
    ),
  )
  assert.ok(portable.includes(page))
  for (const code of [portable, source]) {
    assert.equal(code.includes('3dduke13SW'), false)
    assert.equal(code.includes('Servidor del juego'), false)
  }
  assert.doesNotMatch(source, /\.zip|\.grp|\.exe|XMLHttpRequest|\bfetch\(/i)
})
