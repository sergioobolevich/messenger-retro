import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { XpSealed, sealedNS, sealedRoute } from '../src/sealed.ts'
// En producción se importa el JS compilado. Probar los dos módulos TS originales.
const hooks = registerHooks({ resolve(name, context, next) {
  return next(name === './sealed.js' ? './sealed.ts' : name, context)
}})
const { XpXmpp, xpChannel } = await import('../src/xmpp.ts')
hooks.deregister()
async function until(test) {
  const start = Date.now()
  while (!test()) {
    if (Date.now() - start > 2500) throw Error('No terminó la operación asíncrona')
    await new Promise(resolve => setImmediate(resolve))
  }
}

const bosh = 'http://jabber.org/protocol/httpbind',
  client = 'jabber:client'
const bind = 'urn:ietf:params:xml:ns:xmpp-bind'
const address = (digit) => digit.repeat(32) + '@xp.local/xp'
const profile = {
  name: "Nico & 'R'",
  avatar: 3,
  personal: '<Música> 🎧',
  status: 'online',
  email: 'privado@example.test',
}
const flush = () => new Promise((resolve) => setImmediate(resolve))

// Node no trae DOMParser. Los árboles simulan el resultado de leer XML en el navegador.
function el(localName, namespaceURI, attributes = {}, children = [], textContent = '') {
  return {
    localName,
    namespaceURI,
    children,
    textContent,
    getAttribute(name) {
      return attributes[name] ?? null
    },
    getElementsByTagNameNS(ns, name) {
      return children.flatMap((child) => [
        ...(child.namespaceURI === ns && child.localName === name ? [child] : []),
        ...child.getElementsByTagNameNS(ns, name),
      ])
    },
  }
}
async function mockServer(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const body = (...children) => el('body', bosh, {}, children)
  const [a,b] = await Promise.all(['a','b'].map(id => XpSealed.create(address(id))))
  const roster = [a,b].map(peer => el('presence', client, { from: peer.jid }, [
    el('show',client,{},[],'chat'), el('status',client,{},[],'Hola'),
    el('nick','http://jabber.org/protocol/nick',{},[],'Visitante'),
    el('x','urn:retro:xp',{ state:'online', avatar:'10' }),
    el('key',sealedNS,{},[],peer.pub),
  ]))
  const sent = [],
    events = [],
    replies = []
  const old = globalThis.DOMParser
  globalThis.DOMParser = class {
    parseFromString(root) {
      return { documentElement: root }
    }
  }
  t.after(() => {
    if (old) globalThis.DOMParser = old
    else delete globalThis.DOMParser
  })
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    const xml = request.body
    sent.push([url, xml])
    let root
    if (!xml.includes(' sid=')) root = el('body', bosh, {
      sid: 'a'.repeat(64), 'xp:private': xml.includes(' xp:channel=') ? 'true' : undefined,
    })
    else if (xml.includes('<auth ')) root = body(el('success', 'urn:ietf:params:xml:ns:xmpp-sasl'))
    else if (xml.includes('xmpp:restart')) root = body(el('bind', bind))
    else if (xml.includes('<iq '))
      root = body(el('iq', client, { type: 'result', id: 'bind' }, [el('jid', bind, {}, [], address('c'))]))
    else if (xml.includes("type='terminate'")) return { ok: true, text: async () => '' }
    else root = replies.length ? await replies.shift()(xml) : body(...roster)
    return { ok: true, text: async () => root }
  })
  const app = new XpXmpp({
    onState: (state) => events.push(state),
    onRoster: (contacts) => events.push(contacts.map((c) => c.id)),
    onMessage: (...args) => events.push(args),
  })
  t.after(() => app.stop())
  return {
    app,a,b,
    sent,
    events,
    replies,
    roster,
    body,
    tick: async (ms) => {
      t.mock.timers.tick(ms)
      await flush()
    },
  }
}

test('Código compartido, claves fijadas por JID y protección frente a reenvío, alteración y reflexión', async () => {
  const [a,b,c,changed] = await Promise.all(['a','b','d','b'].map(id => XpSealed.create(address(id))))
  await Promise.all([a.observe(b.jid,b.pub), b.observe(a.jid,a.pub), c.observe(a.jid,a.pub)])
  const code = await a.verification(b.jid)
  assert.match(code,/^([A-Z0-9]{4} ){4}[A-Z0-9]{4}$/)
  assert.equal(code,await b.verification(a.jid))
  assert.notEqual(code,await c.verification(a.jid))
  await assert.rejects(a.observe(b.jid,changed.pub))
  await assert.rejects(a.observe(c.jid,''))
  const box = await a.pack(b.jid,'id','Texto de prueba')
  const tampered = Buffer.from(box,'base64')
  tampered[20] ^= 1
  await assert.rejects(b.unpack(a.jid,'id',tampered.toString('base64')))
  await assert.rejects(b.unpack(a.jid,'otro',box))
  await assert.rejects(a.unpack(b.jid,'id',box))
  await assert.rejects(c.unpack(a.jid,'id',box))
  assert.equal(await b.unpack(a.jid,'id',box),'Texto de prueba')
  await assert.rejects(b.unpack(a.jid,'id',box))
  await b.observe(a.jid,a.pub)
  await assert.rejects(b.unpack(a.jid,'id',box))
  const next = await a.pack(b.jid,'id2','Texto de prueba')
  assert.notEqual(next.slice(0,16),box.slice(0,16))
  assert.equal(await b.unpack(a.jid,'id2',next),'Texto de prueba')
  await assert.rejects(a.pack(b.jid,'grande','A'.repeat(24577)))
})

test('Conocer el identificador de canal nunca alcanza para falsificar la presencia privada', async () => {
  const secret = 'e'.repeat(64)
  const a = await XpSealed.create(address('a'),secret)
  const b = await XpSealed.create(address('b'),secret)
  const bad = await XpSealed.create(address('d'),await sealedRoute(secret))
  const profile = await a.profile('Perfil privado')
  await assert.rejects(bad.observe(a.jid,a.pub,profile))
  await assert.rejects(b.observe(a.jid,a.pub))
  await assert.rejects(b.observe(a.jid,bad.pub,profile))
  await assert.rejects(b.observe(bad.jid,a.pub,profile))
  assert.equal(await b.observe(a.jid,a.pub,profile),'Perfil privado')
  assert.equal(await b.observe(a.jid,a.pub,profile),'Perfil privado')
  assert.equal(await b.observe(a.jid,a.pub,await a.profile('Modificado')),'Modificado')
  await assert.rejects(b.observe(a.jid,a.pub,profile))
})

test('Cifrado obligatorio por cada mensaje, evento, señal de escritura y zumbido en ambos sentidos', async t => {
  const { app, a, sent, events, replies, roster, body, tick } = await mockServer(t)
  app.start(profile)
  app.start(profile)
  await until(()=>events.length===3)
  assert.equal(sent.length,5)
  assert.deepEqual(events,['connecting','online',[a.jid,address('b')]])
  assert.equal(app.myJid,address('c'))
  const pub = sent[4][1].match(/<key [^>]*>([^<]+)<\/key>/)[1]
  await a.observe(app.myJid,pub)
  assert.equal(await app.verification(a.jid),await a.verification(app.myJid))
  assert.equal(await app.verification(address('d')),'')
  const packets = [
    ['text','Hola <3'],['nudge',''],['typing',''],
    ['event',JSON.stringify({type:'wink',id:'2'})],
    ['event',JSON.stringify({type:'background',op:'invite',n:3,nonce:crypto.randomUUID(),room:''})],
    ['event',JSON.stringify({type:'background',op:'accept',n:5,nonce:crypto.randomUUID(),room:'g-'+crypto.randomUUID()})],
    ['event',JSON.stringify({type:'group',op:'message',kind:'text',room:'g-'+crypto.randomUUID(),body:'Hola <grupo>'})],
    ['event',JSON.stringify({type:'rtc',id:crypto.randomUUID(),op:'offer',sdp:'v=0\r\nm=video 9 UDP'})],
  ]
  const incoming = []
  for (const [kind,text] of packets) {
    assert.equal(await app.send(a.jid,kind,text),true)
    const xml = sent.at(-1)[1]
    assert.doesNotMatch(xml,/Hola|grupo|evento|background|v=0|<attention |<composing |<event |<body>/)
    const [,id,cipher] = xml.match(/ id='([^']+)'><sealed [^>]+>([^<]+)</)
    assert.deepEqual(JSON.parse(await a.unpack(app.myJid,id,cipher)),[kind,text])
    const encrypted = await a.pack(app.myJid,id,JSON.stringify([kind,text]))
    incoming.push(el('message',client,{from:a.jid,to:app.myJid,id,type:'chat'},[el('sealed',sealedNS,{},[],encrypted)]))
  }
  const invalid = await a.pack(app.myJid,'bad',JSON.stringify(['executable','archivo']))
  const untrusted = [
    incoming[0],
    el('message',client,{from:a.jid,to:app.myJid,id:'bad',type:'chat'},[el('sealed',sealedNS,{},[],invalid)]),
    el('message',client,{from:a.jid,to:app.myJid,id:'clear',type:'chat'},[el('body',client,{},[],'sin cifrar')]),
  ]
  const n = events.length
  replies.push(()=>body(...incoming,...untrusted,...roster))
  await tick(2200)
  await until(()=>events.length>=n+packets.length+1)
  assert.equal(await app.send(a.jid,'text','siguiente'),true)
  assert.deepEqual(events.slice(n),[[a.jid,address('b')],...packets.map(p=>[a.jid,...p])])
  for (const invalid of ['[]','{','{}','null','{"type":"file"}','{"type":"wink","id":"<script>"}',
    '{"type":"group","body":"data:image/png;base64,foo"}',JSON.stringify({type:'rtc',sdp:'a'.repeat(16384)})])
    assert.equal(await app.send(a.jid,'event',invalid),false)
  for(const bad of [{n:0},{n:100},{n:1.5},{n:'1'},{url:'https://invalid.example'},{op:'apply'},{room:a.jid},{nonce:3}]){
    const payload={type:'background',op:'invite',n:2,room:'',nonce:crypto.randomUUID(),...bad}
    assert.equal(await app.send(a.jid,'event',JSON.stringify(payload)),false)
  }
  assert.equal(await app.send(a.jid,'text','A'.repeat(1601)),false)
  assert.equal(await app.send(address('d'),'text','hola'),false)
  replies.push(xml=>body(...roster,el('message',client,{type:'error',id:xml.match(/ id='([^']+)'/)[1]})))
  assert.equal(await app.send(a.jid,'nudge'),false)
  app.update({...profile,status:'invisible'})
  await until(()=>sent.at(-1)[1].includes('unavailable'))
  assert.equal(await app.send(a.jid,'text','oculto'),false)
  app.stop()
  assert.equal(app.myJid,'')
  const initial = Number(sent[0][1].match(/ rid='(\d+)'/)[1])
  sent.forEach(([path,xml],i)=>{
    assert.equal(path,'/http-bind')
    assert.ok(xml.includes(" rid='"+(initial+i)+"'"))
    assert.ok(!xml.includes(profile.email))
  })
  assert.match(sent.at(-1)[1],/type='terminate'/)
  const count = sent.length
  await tick(60000)
  assert.equal(sent.length,count)
})

test('Caídas de red descartan respuestas tardías, renuevan la clave y no reenvían mensajes', async t => {
  const {app,a,sent,events,replies,body,tick} = await mockServer(t)
  app.start(profile)
  await until(()=>events.length===3)
  const code = await app.verification(a.jid)
  replies.push(()=>{throw Error('Sin conexión')})
  assert.equal(await app.send(a.jid,'text','sin duplicar'),false)
  app.update({...profile,status:'brb'})
  await tick(1100)
  await until(()=>events.filter(e=>e==='online').length===2 && events.at(-1)!=='online')
  assert.notEqual(code,await app.verification(a.jid))
  assert.equal(sent.filter(([,xml])=>xml.includes('<sealed ')).length,1)
  assert.match(sent.at(-1)[1],/state='brb'/)
  let deliver
  replies.push(()=>new Promise(resolve=>{deliver=resolve}))
  await tick(2200)
  app.stop()
  const n = events.length
  deliver(body())
  await tick(60000)
  assert.equal(events.length,n)
})

test('Las contraseñas no salen del equipo y el perfil privado se cifra incluso tras reconexión', async t => {
  assert.equal(await xpChannel(''),'')
  await assert.rejects(xpChannel('   '))
  await assert.rejects(xpChannel('a'.repeat(257)))
  const name='Conexión del cyber 1999'
  const [key,identical,other] = await Promise.all([name,name.normalize('NFD'),name.toUpperCase()].map(xpChannel))
  assert.equal(key,identical)
  assert.notEqual(key,other)
  assert.match(key,/^[a-f0-9]{64}$/)
  const {app,sent,events,replies,body,tick}=await mockServer(t)
  assert.throws(()=>app.setChannel(name))
  app.setChannel(key)
  app.start(profile)
  await until(()=>events.length>=3)
  assert.deepEqual(events,['connecting','online',[]])
  assert.throws(()=>app.setChannel(other))
  const route=await sealedRoute(key)
  assert.ok(sent[0][1].includes(`xp:channel='${route}'`))
  assert.ok(sent[4][1].includes('<profile '))
  const a=await XpSealed.create(address('a'),key)
  const incoming=await a.profile(JSON.stringify({...profile,email:undefined}))
  replies.push(()=>body(el('presence',client,{from:a.jid},[el('profile',sealedNS,{key:a.pub},[],incoming)])))
  await tick(2200)
  await until(()=>events.length===4)
  assert.deepEqual(events.at(-1),[a.jid])
  replies.push(()=>{throw Error('corte')})
  assert.equal(await app.send(a.jid,'text','prueba'),false)
  await tick(1100)
  await until(()=>events.filter(e=>e==='online').length===2)
  assert.equal(sent.filter(([,xml])=>xml.includes(route)).length,2)
  assert.ok(sent.every(([,xml])=>!xml.includes(name)&&!xml.includes(key)&&!/Nico|Música|privado@example/.test(xml)))
  app.stop()
  app.setChannel('')
  app.start(profile)
  await until(()=>events.filter(e=>e==='online').length===3)
  assert.doesNotMatch(sent.at(-5)[1],/xp:channel/)
})
