import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { symbols } from '../public/js/emoticons.js'
import { initialContacts, labels } from '../public/js/model.js'

const manifest = JSON.parse(await readFile(new URL('../asset-sources.json', import.meta.url), 'utf8'))
const folder = new URL('../public/assets/original/', import.meta.url)

test('Se conservan los 24 atajos de la versión 0.3 y los 76 atajos son únicos', () => {
  const keys = symbols.map((e) => e.shortcut)
  assert.equal(keys.length, 76)
  assert.deepEqual(keys.slice(0, 24), [
    ':)',
    ':D',
    ';)',
    ':P',
    ':O',
    ':(',
    ":'(",
    ':@',
    ':S',
    ':|',
    '(H)',
    '(L)',
    '(U)',
    '(K)',
    '(F)',
    '(8)',
    '(C)',
    '(G)',
    '(Y)',
    '(N)',
    '(A)',
    '(6)',
    '(*)',
    '(M)',
  ])
  assert.equal(new Set(keys.map((k) => k.toLowerCase())).size, keys.length)
  assert.ok(symbols.every((s) => s.name.trim() && s.shortcut.trim()))
})

test('Cada emoticono tiene su imagen correspondiente y se conservan los diez APNG', async () => {
  const images = await Promise.all(
    symbols.map(async (_, i) => {
      const name = 'emo-' + i + '.png'
      assert.match(manifest[name].url, /bernzrdo\/msn-emoticons\/[0-9a-f]{40}\/original\//)
      const data = await readFile(new URL(name, folder))
      assert.equal(data.readUInt32BE(20), 19)
      assert.equal(data.readUInt32BE(16), i === 32 ? 17 : 19)
      return data.includes(Buffer.from('acTL'))
    }),
  )
  assert.equal(images.filter(Boolean).length, 10)
})

test('El paquete contiene los 93 recursos con tamaños y hashes verificados', async () => {
  const names = await readdir(folder)
  assert.equal(names.length, 93)
  assert.deepEqual(names.sort(), Object.keys(manifest).sort())
  await Promise.all(
    names.map(async (name) => {
      const src = manifest[name]
      assert.match(src.url, /^https:\/\/raw\.githubusercontent\.com\/[\w.-]+\/[\w.-]+\/[0-9a-f]{40}\//)
      const data = await readFile(new URL(name, folder))
      assert.equal(
        createHash('sha1')
          .update('blob ' + data.length + '\0')
          .update(data)
          .digest('hex'),
        src.gitSha,
        name,
      )
      assert.equal(createHash('sha256').update(data).digest('hex'), src.sha256, name)
      if (name.endsWith('.png')) {
        assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', name)
        assert.equal(data.readUInt32BE(16), src.width, name)
        assert.equal(data.readUInt32BE(20), src.height, name)
      }
    }),
  )
})

test('Los sonidos de conexión, mensaje y zumbido son WAV distintos con audio PCM', async () => {
  const sounds = await Promise.all(
    ['online', 'message', 'nudge'].map(async (name) => {
      const data = await readFile(new URL(name + '.wav', folder))
      assert.equal(data.toString('ascii', 0, 4), 'RIFF')
      assert.equal(data.toString('ascii', 8, 16), 'WAVEfmt ')
      assert.equal(data.readUInt16LE(20), 1)
      const offset = data.indexOf(Buffer.from('data'), 20)
      assert.ok(offset >= 20)
      const length = data.readUInt32LE(offset + 4)
      assert.ok(offset + 8 + length <= data.length)
      assert.ok(length / data.readUInt32LE(28) > 0.5)
      assert.ok(data.subarray(offset + 8, offset + 8 + length).some((v) => v !== 0))
      return manifest[name + '.wav'].sha256
    }),
  )
  assert.equal(new Set(sounds).size, 3)
})

test('Los contactos de demostración tienen identificadores únicos y estados válidos', () => {
  assert.equal(new Set(initialContacts.map((c) => c.id)).size, initialContacts.length)
  for (const c of initialContacts) assert.ok(labels[c.status])
})
