import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tabLink } from '../src/local-peer.ts'

const binary = value => new TextEncoder().encode(value).buffer
const plain = bytes => new TextDecoder().decode(bytes)
const secret = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex')

// Se usa BroadcastChannel real. El observador tiene acceso al canal público
// de la misma instalación, pero desconoce la clave de la invitación.
function setup(t) {
  const id = crypto.randomUUID(), key = secret()
  const wire = new BroadcastChannel('xp-media-' + id)
  const errors = []
  t.after(() => {
    wire.close()
    assert.deepEqual(errors, [])
  })
  const link = async (incoming, receive, token = key) => {
    const endpoint = await tabLink(id, incoming, token, async (kind, bytes) => {
      await receive(kind, plain(bytes))
    }, e => errors.push(e))
    t.after(() => endpoint.close())
    return endpoint
  }
  const capture = () => new Promise(resolve => {
    wire.addEventListener('message', e => resolve(e.data), { once: true })
  })
  return { wire, capture, link }
}

test('Pestañas · ida y vuelta cifrada, orden y confidencialidad del archivo', { timeout: 1800 }, async t => {
  const { link, capture } = setup(t)
  const read = [], done = Promise.withResolvers(), started = Promise.withResolvers()
  const a = await link(false, (kind, data) => done.resolve([kind, data]))
  const b = await link(true, async (kind, data) => {
    read.push([kind, data])
    if (kind === 'start') started.resolve()
    if (kind === 'file') await b.send('ok')
  })
  const startPacket = capture()
  await a.send('start')
  await Promise.all([started.promise, startPacket])
  const file = 'Material sintético de prueba 0123456789'
  const packet = capture()
  await a.send('file', binary(file))
  const seen = await packet
  assert.deepEqual(Object.keys(seen).sort(), ['body','kind','n'])
  assert.equal(seen.kind, 'file')
  assert.equal(seen.n, 2)
  assert.equal(seen.body.byteLength, binary(file).byteLength + 16)
  assert.equal(Buffer.from(seen.body).includes(file), false)
  assert.deepEqual(await done.promise, ['ok', ''])
  assert.deepEqual(read, [['start', ''], ['file', file]])
})

test('Pestañas · rechazo de paquetes alterados, repetidos, reflejados y con otra clave', { timeout: 1800 }, async t => {
  const { wire, capture, link } = setup(t)
  const read = [], wrong = [], done = Promise.withResolvers()
  const a = await link(false, (...v) => wrong.push(v))
  const captured = []
  // Antes de conectar al receptor, capturamos tres paquetes auténticos.
  for (const label of ['uno', 'dos', 'fin']) {
    const packet = capture()
    await a.send('media', binary(label))
    captured.push(await packet)
  }
  a.close()
  await link(true, (kind, data) => {
    read.push([kind, data])
    if (data === 'fin') done.resolve()
  })
  await link(false, (...v) => wrong.push(v))
  await link(true, (...v) => wrong.push(v), secret())
  const [first, second, last] = captured
  const modified = structuredClone(first)
  new Uint8Array(modified.body)[0] ^= 1
  for (const packet of [
    modified, { ...first, kind:'file' }, { ...first, n:999 }, { ...first, body:null },
    first, first, second, first, second, last,
  ]) wire.postMessage(packet)
  await done.promise
  assert.deepEqual(read, [['media','uno'], ['media','dos'], ['media','fin']])
  assert.deepEqual(wrong, [])
})

test('Pestañas · cerrar un extremo impide nuevos envíos y recepciones', { timeout: 1800 }, async t => {
  const { link, capture } = setup(t)
  const seen = []
  const a = await link(false, (...v) => seen.push(v))
  const b = await link(true, (...v) => seen.push(v))
  a.close()
  const packet = capture()
  await a.send('ping')
  await b.send('pong')
  assert.equal((await packet).kind, 'pong')
  assert.deepEqual(seen, [])
})
