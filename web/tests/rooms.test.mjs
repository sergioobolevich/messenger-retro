import test from 'node:test'
import assert from 'node:assert/strict'
import { Switchboard, roomAddress } from '../src/rooms.ts'

// Simulamos los sobres autenticados entre cinco contactos del mismo canal.
// Cada destinatario recibe su propia copia, incluso si lee el mensaje más tarde.
function network(t) {
  t.mock.timers.enable({apis:['setTimeout']})
  const before = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { value: globalThis, configurable:true })
  t.after(() => before ? Object.defineProperty(globalThis, 'window', before) : delete globalThis.window)
  const peers = {}, queue = [], notes = {}, received = {}, shown = {}
  for (const from of 'abcde') {
    notes[from] = []
    received[from] = []
    shown[from] = []
    peers[from] = new Switchboard({
      self: () => from,
      available: jid => jid !== from && Object.hasOwn(peers,jid),
      name: jid => jid.toUpperCase(),
      post: async (to, wire) => {
        queue.push({from,to,wire:structuredClone(wire)})
        return true
      },
      show: id => shown[from].push(id),
      update: (id, note) => { if(note) notes[from].push(note) },
      offered: () => {},
      received: (...args) => received[from].push(args)
    })
  }
  function deliver() {
    const packet = queue.shift()
    assert.ok(packet)
    peers[packet.to].handle(packet.from,packet.wire)
  }
  function flush() {
    for (let n=0;queue.length;n++) {
      assert.ok(n<100,'No deben circular actualizaciones indefinidamente')
      deliver()
    }
  }
  function create(...names) {
    const id = peers.a.create(names)
    assert.ok(roomAddress(id))
    flush()
    for (const jid of names) peers[jid].answer(id,true)
    flush()
    return id
  }
  return {...peers, queue, notes, shown, received, flush, deliver, create}
}

test('Solo son válidos los identificadores de grupo generados con UUID v4', () => {
  assert.ok(roomAddress('g-'+crypto.randomUUID()))
  for (const bad of ['g-'+'-'.repeat(36),'g-00000000-0000-1000-8000-000000000000',
    'g-00000000-0000-4000-7000-000000000000',crypto.randomUUID(),'g-'+crypto.randomUUID()+'x'])
    assert.equal(roomAddress(bad),false)
})

test('El chat grupal se abre al aceptar y recibir la lista del coordinador', t => {
  const {a,b,c,flush,shown,notes} = network(t)
  const id = a.create(['b','c'])
  flush()
  assert.deepEqual(shown.b,[])
  b.handle('a',{room:id,op:'members',members:['a','b']})
  assert.equal(b.rooms.has(id),false)
  b.answer(id,true)
  b.handle('c',{room:id,op:'members',members:['c','b']})
  assert.equal(b.rooms.has(id),false)
  c.answer(id,false)
  flush()
  assert.deepEqual(shown.b,[id])
  assert.deepEqual(shown.c,[])
  assert.deepEqual(a.members(id),['b'])
  assert.equal(c.offers.size,0)
  assert.equal(a.rooms.get(id).pending.size,0)
  assert.ok(notes.a.some(note=>note.includes('rechazó')))
})

test('Ni un tercero del mismo canal ni un remitente de otro canal pueden intervenir', t => {
  const {a,b,c,d,received,queue,create} = network(t)
  const id = create('b','c')
  for(const outsider of ['d','externo']) {
    for(const wire of [
      {op:'message',kind:'text',body:'intruso',from:'b'},
      {op:'members',members:[outsider,'a']},
      {op:'add',jid:'e'}, {op:'join'}, {op:'leave'}
    ]) a.handle(outsider,{room:id,...wire})
  }
  b.handle('c',{room:id,op:'members',members:['c','b','d']})
  b.handle('a',{room:id,op:'members',members:['a','b','b']})
  d.handle('externo',{room:id,op:'invite',members:['externo']})
  c.handle('a',{room:id,op:'message',kind:'text',body:'x'.repeat(1601)})
  c.handle('a',{room:id,op:'message',kind:'wink',body:'16'})
  assert.deepEqual(a.members(id),['b','c'])
  assert.deepEqual(b.members(id),['a','c'])
  assert.equal(d.offers.size,0)
  assert.deepEqual([...received.a,...received.c,...queue],[])
})

test('Invitar desde un chat grupal no entrega mensajes anteriores al nuevo integrante', async t => {
  const {a,b,c,d,flush,received,create} = network(t)
  const id = create('b','c')
  assert.ok(await b.send(id,'text','antes'))
  c.invite(id,'d')
  flush()
  assert.equal(d.offers.get(id).host,'a')
  d.answer(id,true)
  flush()
  assert.deepEqual(received.d,[])
  assert.deepEqual(a.members(id),['b','c','d'])
  for(const [kind,body] of [['text','después'],['typing',''],['wink','15'],['nudge','']])
    assert.ok(await b.send(id,kind,body))
  flush()
  assert.deepEqual(received.a.slice(1),received.d)
  assert.deepEqual(received.c,received.a)
  assert.deepEqual(received.d.map(x=>x[2]),['text','typing','wink','nudge'])
  assert.deepEqual(received.b,[])
})

test('Si B sale mientras C acepta, la lista corregida impide futuros envíos a B', async t => {
  const {a,b,c,create,queue,flush} = network(t)
  const id = create('b')
  a.invite(id,'c')
  flush()
  c.answer(id,true)
  b.leave(id)
  assert.deepEqual(queue.map(x=>x.wire.op),['join','leave'])
  flush()
  assert.deepEqual(a.members(id),['c'])
  assert.deepEqual(c.members(id),['a'])
  assert.equal(b.rooms.size,0)
  await c.send(id,'text','nuevo')
  assert.deepEqual(queue.map(x=>x.to),['a'])
})

test('Al salir el coordinador, el siguiente miembro puede invitar y el grupo continúa', async t => {
  const {a,b,c,d,create,flush,received} = network(t)
  const id = create('b','c')
  a.leave(id)
  flush()
  assert.deepEqual(b.members(id),['c'])
  assert.deepEqual(c.members(id),['b'])
  c.invite(id,'d')
  flush()
  assert.equal(d.offers.get(id).host,'b')
  d.answer(id,true)
  flush()
  assert.ok(await c.send(id,'text','seguimos'))
  flush()
  assert.deepEqual(received.d,[[id,'c','text','seguimos']])
  assert.deepEqual(received.a,[])
  b.drop('d')
  assert.deepEqual(b.members(id),['c'])
})

test('Las invitaciones caducan y cerrar sesión limpia grupos y avisos pendientes', t => {
  const {a,b,c,d,create,flush} = network(t)
  const id = create('b')
  a.invite(id,'c')
  flush()
  assert.ok(c.offers.has(id))
  t.mock.timers.tick(120001)
  assert.equal(c.offers.size,0)
  assert.equal(a.rooms.get(id).pending.size,0)
  a.invite(id,'d')
  flush()
  assert.ok(d.offers.has(id))
  a.clear()
  flush()
  assert.equal(d.offers.size,0)
  assert.equal(a.rooms.size,0)
  assert.deepEqual(b.members(id),[])
})
