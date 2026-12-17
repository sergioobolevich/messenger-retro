// Créditos del autor (Sergio Obolevich) y easter egg «sergio».
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { authorName, authorUrl, authorSignature, createAuthorSecret } from '../public/js/firma.js'
import { uiText } from '../public/js/i18n.js'

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8')

test('Firma del autor: nombre, enlace y traducción', () => {
  assert.equal(authorName, 'Sergio Obolevich')
  assert.equal(authorUrl, 'https://sergio.obolevich.dev')
  assert.equal(authorSignature, 'Hecho por Sergio Obolevich')
  assert.equal(uiText(authorSignature, 'en'), 'Made by Sergio Obolevich')
  assert.equal(uiText(authorSignature, 'es'), authorSignature)
})

test('Easter egg: «sergio» se reconoce sin importar mayúsculas ni teclas previas', () => {
  const secret = createAuthorSecret()
  const type = (keys) => [...keys].map((k) => secret(k))
  assert.deepEqual(type('xxserg'), [false, false, false, false, false, false])
  assert.equal(secret('Shift'), false, 'las teclas especiales no cuentan ni reinician')
  assert.equal(secret('I'), false)
  assert.equal(secret('o'), true)
  assert.equal(secret('o'), false, 'se reinicia después de mostrarse')
  assert.equal(type('SERGIO').at(-1), true)
  assert.equal(type('sergix').some(Boolean), false)
})

test('Créditos visibles y ocultos presentes en las fuentes', async () => {
  const [app, project, index, shared, copy] = await Promise.all([
    read('../src/app.ts'),
    read('../public/project.html'),
    read('../index.html'),
    read('../../shared/firma.ts'),
    read('../src/firma.ts'),
  ])
  assert.equal(copy, shared, 'web/src/firma.ts debe sincronizarse desde shared/firma.ts')
  assert.match(app, /installAuthorEgg\(\)/)
  assert.match(app, /<span>Hecho por Sergio Obolevich<\/span>/)
  assert.match(project, /<a href="https:\/\/sergio\.obolevich\.dev" rel="author">Sergio Obolevich<\/a>/)
  for (const html of [project, index]) {
    assert.match(html, /<meta name="author" content="Sergio Obolevich"/)
    assert.match(html, /<!-- Modern Times MSN · Hecho por Sergio Obolevich · https:\/\/sergio\.obolevich\.dev/)
  }
})
