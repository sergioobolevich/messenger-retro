import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { flogs, flKey, flDay, flArchive, flSearch, flParse } from '../public/js/catalog.js'

const manifest = JSON.parse(await readFile(new URL('../fotos-sources.json', import.meta.url), 'utf8'))
const photos = new URL('../public/assets/fotos/', import.meta.url)
const entries = flogs.flatMap((flog) => flog.entries)
const keys = flogs.flatMap((flog, i) => flog.entries.map((_, j) => flKey(i, j)))
const validProfile = (i) => Number.isInteger(i) && i >= 0 && i < flogs.length

test('Los seis perfiles tienen 31 publicaciones con una sola foto por usuario y día', () => {
  assert.equal(flogs.length, 6)
  assert.equal(new Set(flogs.map((f) => f.nick)).size, 6)
  assert.equal(new Set(flogs.map((f) => f.owner)).size, 6)
  assert.equal(entries.length, 31)
  assert.equal(new Set(keys).size, 31)
  for (const f of flogs) {
    assert.match(f.nick, /^[a-z0-9_]+$/)
    assert.ok(f.entries.length > 1)
    for (const [j, post] of f.entries.entries()) {
      assert.match(post.day, /^200[89]-\d{2}-\d{2}$/)
      assert.equal(new Date(post.day).toISOString().slice(0, 10), post.day)
      if (j) assert.ok(post.day < f.entries[j - 1].day, f.nick + ' debe ir de más reciente a más antigua')
      assert.ok(post.title.trim() && post.text.trim())
    }
  }
  assert.equal(flDay('2009-03-01'), '01/03/09')
})

test('Los F/F y las firmas de cada foto llevan a perfiles existentes', () => {
  for (const [i, f] of flogs.entries()) {
    assert.equal(new Set(f.friends).size, f.friends.length)
    assert.ok(f.friends.length && !f.friends.includes(i))
    for (const friend of f.friends) {
      assert.ok(validProfile(friend))
      assert.equal(flParse(flogs[friend].nick), flKey(friend))
    }
    for (const post of f.entries) {
      assert.ok(post.comments.length)
      for (const [author, text] of post.comments) {
        assert.ok(validProfile(author))
        assert.equal(flParse(flogs[author].nick), flKey(author))
        assert.ok(text.trim())
      }
    }
  }
})

test('Las rutas directas, archivos y direcciones con dominio abren el perfil y el día correctos', () => {
  for (const [i, f] of flogs.entries()) {
    assert.equal(flParse('  HTTP://WWW.FOTOLOG.COM/' + f.nick.toUpperCase() + '/  '), flKey(i))
    assert.equal(flParse('/' + f.nick + '/archivo/'), flArchive(i))
    assert.equal(flArchive(i), f.nick + '/archivo')
    for (const [j, post] of f.entries.entries()) {
      const key = f.nick + '/' + post.day
      assert.equal(flKey(i, j), key)
      assert.equal(flParse(key), key)
      assert.equal(flParse('https://fotolog.com/' + key + '/'), key)
    }
  }
  for (const page of ['inicio', 'miembros', 'fotos', 'ayuda', 'creditos']) assert.equal(flParse(page), page)
  assert.equal(flParse('www.fotolog.com/'), 'inicio')
  assert.equal(flParse('buscar/córdoba'), 'buscar/c%C3%B3rdoba')
})

test('Se rechazan días inexistentes, dominios ajenos y rutas malformadas', () => {
  const nick = flogs[0].nick
  for (const path of [
    'usuario_inexistente',
    nick + '/2009-02-30',
    nick + '/archivo/otra-cosa',
    'https://fotolog.com.example.org/' + nick,
    'https://example.org/' + nick,
    'buscar/%E0%A4',
  ])
    assert.equal(flParse(path), '', path)
})

test('La búsqueda incluye título, texto, usuario y ciudad, sin distinguir tildes ni mayúsculas', () => {
  const routes = (term) => flSearch(term).map(({ i, j }) => flKey(i, j))
  assert.deepEqual(routes('CORDOBA'), routes('Córdoba'))
  assert.ok(routes('CORDOBA').length)
  assert.deepEqual(
    routes('LUQUITAS_SK8'),
    flogs[1].entries.map((_, j) => flKey(1, j)),
  )
  assert.ok(flSearch('truco').some(({ post }) => post.title === 'Quiero retruco'))
  assert.ok(flSearch('WINAMP').some(({ post }) => post.text.includes('Winamp')))
  assert.deepEqual(routes('ninguna-coincidencia-987654'), [])
  assert.deepEqual(routes('').sort(), [...keys].sort())
  const all = flSearch('')
  for (const [n, { i, j, post }] of all.entries()) {
    assert.equal(post.day, flogs[i].entries[j].day)
    if (n) assert.ok(all[n - 1].post.day >= post.day)
  }
})

test('Se utilizan las 13 fotografías documentales de Argentina y las dieciocho escenas de muestra', () => {
  const external = entries.filter((p) => typeof p.photo === 'string').map((p) => p.photo + '.jpg')
  assert.equal(external.length, 13)
  assert.deepEqual(external.sort(), Object.keys(manifest).sort())
  const scenes = entries.filter((p) => Number.isInteger(p.photo)).map((p) => p.photo)
  assert.deepEqual(
    scenes.sort((a, b) => a - b),
    Array.from({ length: 18 }, (_, n) => n),
  )
})

test('Cada JPEG conserva su SHA-256, autor, fuente y enlace a la licencia correcta', async () => {
  const hashes = await Promise.all(
    Object.entries(manifest).map(async ([name, photo]) => {
      assert.match(name, /^[a-z0-9-]+\.jpg$/)
      const data = await readFile(new URL(name, photos))
      assert.equal(data.subarray(0, 3).toString('hex'), 'ffd8ff', name)
      assert.equal(data.subarray(-2).toString('hex'), 'ffd9', name)
      const hash = createHash('sha256').update(data).digest('hex')
      assert.equal(hash, photo.sha256, name)
      assert.ok(photo.author.trim() && photo.title.trim() && photo.description.trim(), name)
      assert.match(photo.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
      assert.match(photo.url, /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//)
      if (photo.license === 'Public domain') {
        assert.equal(photo.licenseUrl, 'https://creativecommons.org/publicdomain/mark/1.0/')
      } else {
        assert.match(photo.license, /^CC BY(?:-SA)? [234]\.\d$/)
        const [, kind, version] = photo.license.split(' ')
        assert.equal(
          photo.licenseUrl,
          'https://creativecommons.org/licenses/' + kind.toLowerCase() + '/' + version + '/',
        )
      }
      return hash
    }),
  )
  assert.equal(new Set(hashes).size, hashes.length)
})

test('La portada de Google admite los dominios regional y global sin confundir sitios de terceros', () => {
  for (const path of [
    'google.com',
    'www.google.com.ar',
    'https://google.com/',
    'https://www.google.com.ar/webhp?hl=es',
  ])
    assert.equal(flParse(path), 'google')
  for (const path of ['google.com.ejemplo.net', 'https://google.com@ejemplo.net', 'google.com.ar.fake/'])
    assert.equal(flParse(path), '')
})
