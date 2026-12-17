import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DemoTransport, initialContacts, shortcuts } from '../public/js/model.js'
import { symbols } from '../public/js/emoticons.js'

async function setup(t, connect = true) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const contacts = structuredClone(initialContacts)
  const demo = new DemoTransport(contacts)
  const events = []
  const stop = demo.subscribe((event) => events.push(event))
  if (connect) await demo.connect('sergio@example.test', '')
  const [first, second] = contacts.filter((c) => c.status === 'online')
  return { demo, contacts, events, stop, first, second, tick: (ms) => t.mock.timers.tick(ms) }
}

test('Los atajos del modelo siguen el orden de las imágenes', () => {
  assert.deepEqual(
    shortcuts,
    symbols.map((s) => s.shortcut),
  )
})

test('La respuesta local reconoce tildes y llega después del indicador de escritura', async (t) => {
  const { demo, first, events, tick } = await setup(t)
  await demo.sendMessage(first.id, 'Hola, ¿cómo andás?')
  assert.deepEqual(events, [])
  tick(500)
  assert.deepEqual(events, [{ type: 'typing', from: first.id }])
  tick(1500)
  assert.equal(events[1].type, 'message')
  assert.equal(events[1].from, first.id)
  assert.match(events[1].body, /Todo bien/)
})

test('Una ráfaga responde una sola vez por contacto y conserva el último envío', async (t) => {
  const { demo, events, first, second, tick } = await setup(t)
  await demo.sendMessage(first.id, 'Hola')
  await demo.sendMessage(first.id, '¿Un partido?')
  await demo.sendNudge(second.id)
  tick(500)
  await demo.sendMessage(first.id, '¿Tomamos mate?')
  await demo.sendNudge(second.id)
  tick(5000)
  const forFirst = events.filter((e) => e.from === first.id)
  const forSecond = events.filter((e) => e.from === second.id)
  assert.deepEqual(
    forFirst.map((e) => e.type),
    ['typing', 'message'],
  )
  assert.match(forFirst[1].body, /facturas/)
  assert.deepEqual(
    forSecond.map((e) => e.type),
    ['typing', 'nudge'],
  )
  assert.ok(forSecond[1].body)
})

test('La demo ignora sesiones cerradas, mensajes vacíos y contactos indisponibles', async (t) => {
  const { demo, events, first, tick } = await setup(t, false)
  await demo.sendMessage(first.id, 'Hola')
  await demo.sendNudge(first.id)
  tick(3000)
  const secret = 'valor-de-prueba-privado'
  await demo.connect('sergio@example.test', secret)
  assert.ok(!JSON.stringify(demo).includes(secret))
  await demo.sendMessage(first.id, ' \t ')
  await demo.sendMessage('sin-contacto@example.test', 'Hola')
  tick(3000)
  for (const status of ['offline', 'invisible']) {
    first.status = status
    await demo.sendNudge(first.id)
    await demo.sendMessage(first.id, 'Hola')
    tick(3000)
  }
  first.status = 'online'
  first.blocked = true
  await demo.sendNudge(first.id)
  await demo.sendMessage(first.id, 'Hola')
  tick(3000)
  assert.deepEqual(events, [])
})

test('Un bloqueo o una baja durante la escritura anula la respuesta pendiente', async (t) => {
  const { demo, events, first, second, tick } = await setup(t)
  await demo.sendMessage(first.id, 'Hola')
  await demo.sendMessage(second.id, 'Hola')
  tick(500)
  first.blocked = true
  demo.setContacts([first])
  first.blocked = false
  tick(2500)
  assert.deepEqual(
    events.map((e) => e.type),
    ['typing', 'typing'],
  )
  const contacts = await demo.getContacts()
  contacts[0].blocked = true
  assert.equal((await demo.getContacts())[0].blocked, false)
})

test('Se revalida la presencia del contacto cuando llega el momento de responder', async (t) => {
  const { demo, events, first, second, tick } = await setup(t)
  await demo.sendMessage(first.id, 'Hola')
  await demo.sendMessage(second.id, 'Hola')
  second.blocked = true
  tick(500)
  first.status = 'offline'
  tick(3000)
  assert.deepEqual(events, [{ type: 'typing', from: first.id }])
})

test('Salir y reconectar no recupera respuestas previas. La suscripción se puede cancelar', async (t) => {
  const { demo, events, first, tick, stop } = await setup(t)
  await demo.sendNudge(first.id)
  await demo.disconnect()
  await demo.connect('sergio@example.test', '')
  tick(3500)
  await demo.sendMessage(first.id, 'Hola')
  await demo.setPresence('offline', '')
  await demo.setPresence('online', '')
  tick(3500)
  assert.deepEqual(events, [])
  await demo.sendMessage(first.id, 'Hola')
  tick(500)
  stop()
  tick(3000)
  assert.deepEqual(events, [{ type: 'typing', from: first.id }])
})

test('Solo se emiten conexiones para contactos desconectados y sin bloquear, una vez por sesión', async (t) => {
  const { demo, events, contacts, tick } = await setup(t)
  const [pablo, ana] = contacts.filter((c) => c.status === 'offline')
  demo.scheduleArrivals()
  demo.scheduleArrivals()
  tick(4100)
  assert.equal(events.length, 0)
  tick(300)
  assert.deepEqual(events, [{ type: 'presence', status: 'online', from: pablo.id }])
  pablo.status = 'online'
  assert.equal(demo.simulateArrival(pablo.id), false)
  ana.blocked = true
  tick(25000)
  assert.equal(events.length, 1)
})
test('Desconectar anula los avisos programados, incluso al volver a entrar', async (t) => {
  const { demo, tick, events } = await setup(t)
  demo.scheduleArrivals()
  await demo.disconnect()
  await demo.connect('invitado', '')
  tick(30000)
  assert.deepEqual(events, [])
})
test('El módem demora la escritura y la respuesta de MSN', async (t) => {
  const { demo, first, events, tick } = await setup(t)
  demo.useModem(true)
  await demo.sendMessage(first.id, 'Hola')
  tick(550)
  assert.deepEqual(events, [])
  tick(900)
  assert.deepEqual(
    events.map((e) => e.type),
    ['typing'],
  )
  tick(1000)
  assert.deepEqual(
    events.map((e) => e.type),
    ['typing', 'message'],
  )
})
