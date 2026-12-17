'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { transport, GUEST } = require('../app/transport.cjs')

const HOST = 'https://sms.example.test'
const PHONE = '+5493510000001'
const PIN = '004817'
const TOKEN = 'a1'.repeat(32)
const DATA = { phone: PHONE, code: PIN }
const XML = '<body xmlns="http://jabber.org/protocol/httpbind">¡Hola!</body>'
const TYPE = 'text/xml; charset=utf-8'
const GET = { method: 'GET' }

// Cada petición usa un simulador local. Incluso una ruta equivocada queda registrada.
function setup(t, responses = [], host = HOST) {
  const request = t.mock.fn(async () => {
    const response = responses.shift()
    if (!response) throw new Error('Solicitud inesperada')
    return typeof response === 'function' ? response() : response
  })
  const count = responses.length
  t.after(() => assert.equal(request.mock.callCount(), count, 'Cantidad de llamadas al servidor'))
  const service = transport(host, request)
  function post(path, data = XML) {
    return service.handle(path, new Request('https://local.example.test' + path, {
      method: 'POST',
      headers: { Authorization: 'No reenviar', Cookie: 'id=secreto', Origin: 'https://example.test' },
      body: typeof data === 'string' ? data : JSON.stringify(data)
    }))
  }
  // La implementación encapsula errores de red. Las aserciones van fuera del simulador.
  function checkCall(index, url, body, headers) {
    const [target, options] = request.mock.calls[index].arguments
    assert.equal(target, url)
    assert.equal(options.method, 'POST')
    assert.equal(options.redirect, 'error')
    assert.equal(options.credentials, 'omit')
    assert.ok(options.signal instanceof AbortSignal)
    assert.deepEqual([...new Headers(options.headers)], [...new Headers(headers)])
    if (typeof body === 'string') assert.equal(options.body, body)
    else assert.deepEqual(JSON.parse(options.body), body)
  }
  return { ...service, post, checkCall }
}

const tokenResponse = (expiresAt = Date.now() + 60000) => Response.json({ token: TOKEN, expiresAt })
const xml = (text = XML, type = TYPE) => new Response(text, { headers: { 'Content-Type': type } })
async function json(pending, status, expected) {
  const response = await pending
  assert.equal(response.status, status)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.match(response.headers.get('Content-Type'), /^application\/json/)
  const value = await response.json()
  if (expected !== undefined) assert.deepEqual(value, expected)
  if (status >= 400) {
    assert.deepEqual(Object.keys(value), ['error'])
    assert.equal(typeof value.error, 'string')
    assert.ok(!value.error.includes(TOKEN))
  }
  return value
}

test('solo admite orígenes HTTPS independientes del escritorio público', async t => {
  for (const origin of [
    'http://sms.example.test', 'javascript:alert()', '//sms.example.test',
    'https://usuario:clave@sms.example.test', HOST + '/api', HOST + '?id=1',
    HOST + '#fragmento', GUEST, GUEST.toUpperCase() + ':443/', GUEST + '.'
  ]) assert.throws(() => transport(origin), undefined, origin)
  const service = setup(t, [], 'https://SMS.EXAMPLE.TEST:443/')
  await json(service.handle('/settings', GET), 200, { phoneHost: HOST })
})

test('sin servidor de celular, las rutas locales nunca envían los datos al escritorio público', async t => {
  const s = setup(t, [], '')
  await json(s.handle('/settings', GET), 200, { phoneHost: '' })
  await json(s.handle('/v1/verify', GET), 405)
  await json(s.handle('/http-bind', { method: 'DELETE' }), 405)
  await json(s.post('/otra-ruta', DATA), 404)
  await json(s.post('/v1/code', DATA), 503)
  await json(s.post('/v1/verify', DATA), 503)
  await json(s.post('/phone-bind'), 401)
  await json(s.post('/v1/logout', {}), 200, { ok: true })
  assert.equal(s.hasSession(), false)
})

test('los datos de autenticación inválidos se rechazan antes de hacer una petición', async t => {
  const s = setup(t)
  for (const phone of ['5493510000001', '+012345678', '+1234567', '+1234567890123456', '+54 351 0000', [PHONE], null]) {
    await json(s.post('/v1/code', { phone }), 400)
    await json(s.post('/v1/verify', { phone, code: PIN }), 400)
  }
  for (const code of ['12', '00000000000', '1a23', 1234, [PIN], null, undefined]) {
    await json(s.post('/v1/verify', { phone: PHONE, code }), 400)
  }
  assert.equal(s.hasSession(), false)
})

test('SMS, sesión, XMPP y cierre mantienen el token fuera de la interfaz y del canal público', async t => {
  const expiresAt = Date.now() + 60000
  const s = setup(t, [
    Response.json({ ok: true, extra: TOKEN }), tokenResponse(expiresAt),
    xml(XML, 'application/xml; charset=UTF-8'), Response.json({ ok: true }), xml()
  ])
  const jsonHeaders = { 'Content-Type': 'application/json' }
  await json(s.post('/v1/code', { ...DATA, extra: 'ignorar' }), 200, { ok: true })
  assert.equal(s.hasSession(), false)
  s.checkCall(0, HOST + '/v1/code', { phone: PHONE }, jsonHeaders)
  await json(s.post('/v1/verify', { ...DATA, extra: 'ignorar' }), 200, { ok: true, expiresAt })
  s.checkCall(1, HOST + '/v1/verify', DATA, jsonHeaders)
  assert.equal(s.hasSession(), true)
  await json(s.handle('/settings', GET), 200, { phoneHost: HOST })
  await json(s.post('/http-bind'), 409)
  await json(s.post('/v1/code', DATA), 409)
  await json(s.post('/v1/verify', DATA), 409)
  const response = await s.post('/phone-bind')
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.equal(response.headers.get('Content-Type'), TYPE)
  assert.equal(await response.text(), XML)
  s.checkCall(2, HOST + '/http-bind', XML, { 'Content-Type': TYPE, Authorization: 'Bearer ' + TOKEN })
  await json(s.post('/v1/logout', { ignored: true }), 200, { ok: true })
  s.checkCall(3, HOST + '/v1/logout', {}, { ...jsonHeaders, Authorization: 'Bearer ' + TOKEN })
  assert.equal(s.hasSession(), false)
  await json(s.logout(), 200, { ok: true })
  await json(s.post('/phone-bind'), 401)
  assert.equal(await (await s.post('/http-bind')).text(), XML)
  s.checkCall(4, GUEST + '/http-bind', XML, { 'Content-Type': TYPE, Origin: GUEST, 'Sec-Fetch-Site':'same-origin' })
})

test('token o fecha de caducidad inválidos nunca crean una sesión', async t => {
  const expiresAt = Date.now() + 60000
  const malformed = [
    { expiresAt }, { token: [TOKEN], expiresAt }, { token: TOKEN.slice(1), expiresAt }, { token: 'z'.repeat(64), expiresAt },
    { token: TOKEN }, { token: TOKEN, expiresAt: Date.now() - 1 },
    { token: TOKEN, expiresAt: String(expiresAt) }, { token: TOKEN, expiresAt: expiresAt + 0.5 }
  ]
  const s = setup(t, malformed.map(payload => Response.json(payload)))
  for (const _ of malformed) {
    await json(s.post('/v1/verify', DATA), 503)
    assert.equal(s.hasSession(), false)
  }
})

test('la hora exacta de vencimiento ya impide enviar una petición autenticada', async t => {
  const now = Date.now()
  const clock = t.mock.method(Date, 'now', () => now)
  const s = setup(t, [tokenResponse(now + 1), xml(), Response.json({ ok: true })])
  await json(s.post('/v1/verify', DATA), 200)
  assert.equal(s.hasSession(), true)
  clock.mock.mockImplementation(() => now + 1)
  assert.equal(s.hasSession(), false)
  await json(s.post('/phone-bind'), 401)
  assert.equal(await (await s.post('/http-bind')).text(), XML)
  await json(s.post('/v1/code', DATA), 200, { ok: true })
})

test('cerrar sesión local funciona durante una caída del servidor de revocación', async t => {
  const s = setup(t, [tokenResponse(), () => { throw Error('red caída') }])
  await json(s.post('/v1/verify', DATA), 200)
  await json(s.logout(), 200, { ok: true })
  assert.equal(s.hasSession(), false)
  await json(s.post('/phone-bind'), 401)
})

test('cerrar antes de terminar de leer la solicitud de verificación también la cancela', async t => {
  const s = setup(t)
  const login = s.post('/v1/verify', DATA)
  await json(s.logout(), 200, { ok: true })
  await json(login, 409)
  assert.equal(s.hasSession(), false)
})

test('una verificación pendiente no recupera el acceso después del cierre', async t => {
  const sent = Promise.withResolvers()
  const answer = Promise.withResolvers()
  const s = setup(t, [() => { sent.resolve(); return answer.promise }])
  const login = s.post('/v1/verify', DATA)
  await sent.promise
  await json(s.logout(), 200, { ok: true })
  answer.resolve(tokenResponse())
  await json(login, 409)
  assert.equal(s.hasSession(), false)
})

test('una verificación más reciente gana aunque la anterior termine después', async t => {
  const sent = Promise.withResolvers()
  const answer = Promise.withResolvers()
  const newer = 'f'.repeat(64)
  const s = setup(t, [
    () => { sent.resolve(); return answer.promise },
    Response.json({ token: newer, expiresAt: Date.now() + 60000 }), xml()
  ])
  const previous = s.post('/v1/verify', DATA)
  await sent.promise
  await json(s.post('/v1/verify', { ...DATA, code: '004818' }), 200)
  answer.resolve(tokenResponse())
  await json(previous, 409)
  assert.equal(await (await s.post('/phone-bind')).text(), XML)
  s.checkCall(2, HOST + '/http-bind', XML, { 'Content-Type': TYPE, Authorization: 'Bearer ' + newer })
})

test('una respuesta XMPP de la cuenta anterior no se entrega a la cuenta nueva', async t => {
  const sent = Promise.withResolvers()
  const answer = Promise.withResolvers()
  const s = setup(t, [
    tokenResponse(), () => { sent.resolve(); return answer.promise },
    Response.json({ ok: true }), Response.json({ token: 'b'.repeat(64), expiresAt: Date.now() + 60000 })
  ])
  await json(s.post('/v1/verify', DATA), 200)
  const pending = s.post('/phone-bind')
  await sent.promise
  await json(s.logout(), 200, { ok: true })
  await json(s.post('/v1/verify', { ...DATA, phone: '+5493510000002' }), 200)
  const late = xml()
  answer.resolve(late)
  await json(pending, 409)
  assert.equal(late.bodyUsed, true)
  assert.equal(s.hasSession(), true)
})

test('cerrar durante la lectura de una respuesta XML no deja pasar su contenido', async t => {
  const reading = Promise.withResolvers()
  const body = new ReadableStream({
    pull(controller) { reading.resolve(controller) }
  }, { highWaterMark: 0 })
  const s = setup(t, [
    tokenResponse(), new Response(body, { headers: { 'Content-Type': TYPE } }), Response.json({ ok: true })
  ])
  await json(s.post('/v1/verify', DATA), 200)
  const pending = s.post('/phone-bind')
  const controller = await reading.promise
  await json(s.logout(), 200, { ok: true })
  controller.enqueue(Buffer.from(XML))
  controller.close()
  await json(pending, 409)
  assert.equal(s.hasSession(), false)
})

test('el transporte BOSH reconoce únicamente los dos tipos MIME XML permitidos', async t => {
  const s = setup(t, [
    xml(XML, 'application/xml-invalid'), xml(XML, 'text/xml+html'),
    new Response(Buffer.from(XML)), xml(XML, 'APPLICATION/XML ; charset=UTF-8')
  ])
  for (let i = 0; i < 3; i++) await json(s.post('/http-bind'), 502)
  assert.equal(await (await s.post('/http-bind')).text(), XML)
})

test('una respuesta sin confirmación de SMS o sin cuerpo no concede acceso', async t => {
  const s = setup(t, [
    Response.json({ ok: false }), Response.json({ error: { detail: TOKEN } }, { status: 400 }),
    new Response(null, { status: 204 })
  ])
  await json(s.post('/v1/code', DATA), 503)
  await json(s.post('/v1/verify', DATA), 400)
  await json(s.post('/v1/verify', DATA), 503)
  assert.equal(s.hasSession(), false)
})

test('los errores remotos no reenvían HTML, datos de depuración ni fallos internos', async t => {
  const s = setup(t, [
    Response.json({ error: 'a'.repeat(500), token: TOKEN }, { status: 429 }),
    new Response('<html>' + TOKEN + '</html>'), () => { throw Error(TOKEN) },
    xml('<html>' + TOKEN + '</html>', 'text/html'), new Response(TOKEN, { status: 401 }),
    tokenResponse(), new Response(TOKEN, { status: 401 })
  ])
  const error = await json(s.post('/v1/code', DATA), 429)
  assert.ok(error.error.length <= 160)
  await json(s.post('/v1/verify', DATA), 503)
  await json(s.post('/http-bind'), 503)
  await json(s.post('/http-bind'), 502)
  await json(s.post('/http-bind'), 502)
  await json(s.post('/v1/verify', DATA), 200)
  await json(s.post('/phone-bind'), 401)
})

test('los límites de entrada y salida cuentan bytes UTF-8 y cancelan lecturas excesivas', async t => {
  const cancel = t.mock.fn()
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(Buffer.alloc(1024 * 1024))
      controller.enqueue(Buffer.from('x'))
    },
    cancel
  })
  const s = setup(t, [
    xml('á'.repeat(524288)), Response.json({ ok: true, extra: 'á'.repeat(4096) }),
    new Response(stream, { headers: { 'Content-Type': TYPE } })
  ])
  const atLimit = 'á'.repeat(65536)
  const valid = await s.post('/http-bind', atLimit)
  assert.equal(valid.status, 200)
  assert.equal((await valid.text()).length, 524288)
  assert.equal((await s.post('/http-bind', atLimit + 'x')).ok, false)
  assert.equal((await s.post('/v1/code', { phone: PHONE, extra: 'á'.repeat(256) })).ok, false)
  assert.equal((await s.post('/v1/code', DATA)).ok, false)
  assert.equal((await s.post('/http-bind')).ok, false)
  assert.equal(cancel.mock.callCount(), 1)
  assert.equal(stream.locked, false)
})
