import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { mercadoAddress, mercadoRoute, mercadoTitle, renderMercado } from '../src/mercado.ts'

const render = path => renderMercado(path, s => '/assets/' + s)
const listings = html => (html.match(/class="ml-result"/g) || []).length
const paths = html => [...html.matchAll(/data-ml="([^"]+)"/g)].map(m => m[1].replaceAll('&amp;', '&'))

test('MercadoLibre conserva categorías, filtros, búsquedas y fichas en la barra de IE', () => {
  for (const path of ['ml', 'ml/c/celulares', 'ml/c/computacion?estado=Nuevo', 'ml/b/PlayStation%202', 'ml/todos?pag=2&orden=menor', 'ml/p/91237357']) {
    assert.equal(mercadoRoute(mercadoAddress(path)), path)
  }
  assert.equal(mercadoRoute('mercadolibre.com.ar'), 'ml')
  assert.equal(mercadoRoute('https://www.mercadolibre.com.ar/'), 'ml')
  assert.equal(mercadoRoute('https://mercadolibre.com.ar.falso.com'), null)
  assert.equal(mercadoRoute('https://mercadolibre.com.ar@falso.com'), null)
  assert.equal(mercadoRoute('#mercadolibre/c/celulares'), 'ml/c/celulares')
  assert.equal(mercadoRoute('https://www.fotolog.com'), null)
  assert.match(mercadoTitle('ml/c/computacion'), /Computación/)
})

test('MercadoLibre incluye 27 fichas con fotos locales, vendedor, preguntas y operaciones simuladas', async () => {
  const folder = new URL('../public/assets/mercado/', import.meta.url)
  const filenames = await readdir(folder)
  const pages = ['ml/todos', 'ml/todos?pag=2', 'ml/todos?pag=3']
  const details = [...new Set(pages.flatMap(p => paths(render(p))).filter(p => p.startsWith('ml/p/')))]
  assert.equal(details.length, 27)
  assert.equal(filenames.length, 27)
  assert.equal((render('ml/fotos').match(/commons\.wikimedia\.org\/wiki\/File:/g) || []).length, 27)
  const images = await Promise.all(details.map(async path => {
    const html = render(path)
    assert.match(html, /Reputación/)
    assert.match(html, /Preguntas al vendedor/)
    assert.match(html, /No se genera una operación real/)
    assert.doesNotMatch(html, /<form\b[^>]*\saction=|type="password"|<iframe/i)
    const name = html.match(/src="\/assets\/mercado\/(\d+\.jpg)"/)[1]
    const bytes = await readFile(new URL(name,folder))
    assert.equal(bytes.readUInt16BE(0), 0xffd8)
    return name
  }))
  assert.equal(new Set(images).size, 27)
})

test('MercadoLibre navega desde la portada y permite volver al listado filtrado', () => {
  const home = render('ml')
  assert.ok(paths(home).includes('ml/c/celulares'))
  const category = render('ml/c/celulares')
  assert.equal(listings(category), 7)
  const search = 'ml/b/Nokia?estado=Usado&orden=menor'
  const html = render(search)
  assert.equal(listings(render('ml/b/nokia')), 3)
  assert.equal(listings(html), 2)
  assert.ok(html.indexOf('Nokia 1100') < html.indexOf('Nokia N95'))
  const detail = paths(html).find(p => p.startsWith('ml/p/'))
  assert.equal(mercadoRoute(mercadoAddress(detail)), detail)
  assert.ok(paths(render(detail)).includes(search))
  assert.match(render('ml/subastas'), /Subasta ·/)
  assert.match(render('ml/b/telefonoInexistente'), /No encontramos/)
  assert.match(render('ml/p/1234'), /No se encontró/)
})

test('MercadoLibre trata la entrada de búsqueda y filtros como texto', () => {
  const malicious = encodeURIComponent('"><img src=x onerror="alert(1)">')
  for (const path of ['ml/b/' + malicious, 'ml/todos?rubro=' + malicious, 'ml/c/__proto__', 'ml/b/%']) {
    assert.doesNotMatch(render(path), /<img src=x|<script|\[object Object\]/i)
  }
})

