import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { XpSealed, sealedNS, sealedRoute } from '../src/sealed.ts'
import { XpSealed as DesktopSealed } from '../../desktop/mac/src/sealed.ts'
import { xmpp } from '../worker/xmpp.js'
import { sqliteD1 } from '../scripts/sqlite-d1.mjs'

const schema = readFileSync(new URL('../drizzle/0000_xmpp.sql', import.meta.url), 'utf8')
const channels = readFileSync(new URL('../drizzle/0001_channels.sql', import.meta.url), 'utf8')
const origin = 'https://xp.example'
const scope = 'http://jabber.org/protocol/httpbind'
const init = `<body xmlns='${scope}' rid='123' to='xp.local' ver='1.6' hold='0' wait='0' xml:lang='es' xmpp:version='1.0' xmlns:xmpp='urn:xmpp:xbosh'/>`
const publicKey = (await XpSealed.create('0'.repeat(32) + '@xp.local/xp')).pub
const presence = (nick = 'Pepe', pub = publicKey) =>
  `<presence xmlns='jabber:client'><show>chat</show><status>Hola &amp; adiós</status><nick xmlns='http://jabber.org/protocol/nick'>${nick}</nick><x xmlns='urn:retro:xp' state='online' avatar='1'/><key xmlns='${sealedNS}'>${pub}</key></presence>`
const hidden = "<presence xmlns='jabber:client' type='unavailable'/>"
const envelope = (bytes) => `<sealed xmlns='${sealedNS}'>${bytes}</sealed>`
// Sobre opaco con estructura correcta y etiqueta inválida. Solo el cliente puede autenticarlo.
const opaque = () => envelope(Buffer.concat([Buffer.alloc(11), Buffer.of(1), Buffer.from(crypto.getRandomValues(new Uint8Array(24)))]).toString('base64'))
const message = (to, id = crypto.randomUUID(), payload = opaque()) =>
  `<message xmlns='jabber:client' to='${to}' type='chat' id='${id}'>${payload}</message>`
function setup(t) {
  const sql = new DatabaseSync(':memory:')
  t.after(() => sql.close())
  for (const file of [schema, channels])
    for (const statement of file.split('--> statement-breakpoint')) sql.exec(statement)
  const db = sqliteD1(sql)
  async function post(body, code = 200, headers = {}, proxyOrigin = '') {
    const request = new Request(origin + '/http-bind', {
      method: 'POST',
      headers: { origin, 'Content-Type': 'text/xml; charset=utf-8', ...headers },
      body,
    })
    const res = await xmpp(request, db, proxyOrigin)
    const text = await res.text()
    assert.equal(res.status, code, text)
    assert.match(res.headers.get('Cache-Control'), /no-store/)
    assert.ok(text.startsWith(`<body xmlns="${scope}"`))
    return text
  }
  async function open(secret = '', Sealed = XpSealed) {
    const channel = await sealedRoute(secret)
    const first = await post(channel ? init.replace('/>', ` xmlns:xp='urn:retro:xp' xp:channel='${channel}'/>`) : init)
    assert.equal(first.includes('xp:private="true"'), !!channel)
    if (channel) assert.ok(!first.includes(channel))
    assert.match(first, /<mechanism>ANONYMOUS<\/mechanism>/)
    const sid = /sid="([a-f0-9]{64})"/.exec(first)[1]
    let rid = 124
    const wrap = (content = '', attrs = '') =>
      `<body xmlns="${scope}" sid="${sid}" rid="${rid++}"${attrs}>${content}</body>`
    const send = (content = '', attrs = '') => post(wrap(content, attrs))
    assert.match(
      await send("<auth xmlns='urn:ietf:params:xml:ns:xmpp-sasl' mechanism='ANONYMOUS'/>"),
      /<success /,
    )
    assert.match(await send('', " xmpp:restart='true' xmlns:xmpp='urn:xmpp:xbosh'"), /<bind /)
    const bound = await send(
      "<iq xmlns='jabber:client' type='set' id='bind'><bind xmlns='urn:ietf:params:xml:ns:xmpp-bind'><resource>xp</resource></bind></iq>",
    )
    const jid = /<jid>([0-9a-f]{32}@xp\.local\/xp)<\/jid>/.exec(bound)[1]
    const box = await Sealed.create(jid,secret)
    const publish = async (nick='Pepe') => {
      if (!secret) return send(presence(nick,box.pub))
      const encrypted = await box.profile(JSON.stringify({ name:nick, personal:'Mi frase privada', avatar:1, status:'online' }))
      return send(`<presence xmlns='jabber:client'><profile xmlns='${sealedNS}' key='${box.pub}'>${encrypted}</profile></presence>`)
    }
    return { send, wrap, sid, jid, box, publish }
  }
  return { db, sql, post, open }
}

test('BOSH preserva la identidad, deduplica mensajes y limita las ráfagas',async t=>{
  const {db,open}=setup(t)
  const [a,b,c]=await Promise.all([open(),open(),open()])
  assert.notEqual(a.jid,b.jid)
  assert.ok(!(await db.prepare('SELECT * FROM xmpp_sessions').all()).results.some(r=>r.sid_hash===a.sid))
  await a.publish()
  const roster=await b.publish()
  assert.ok(roster.includes(a.jid) && !roster.includes(a.sid))
  await c.publish()
  const first=message(b.jid)
  assert.doesNotMatch(await a.send(first),/type="error"/)
  assert.match(await a.send(first),/type="error"/)
  assert.doesNotMatch(await c.send(),/<message/)
  assert.ok((await b.send()).includes(`from="${a.jid}" to="${b.jid}"`))
  assert.doesNotMatch(await b.send(),/<message/)
  for (let i=1;i<64;i++) assert.doesNotMatch(await a.send(message(b.jid)),/type="error"/)
  assert.match(await a.send(message(b.jid)),/type="error"/)
})

test('No se puede enviar a un invisible, desde un invisible ni desde una sesión cerrada o vencida', async (t) => {
  const { db, open } = setup(t)
  const [a, b] = await Promise.all([open(), open()])
  await a.send(presence())
  assert.match(await a.send(message(b.jid)), /type="error"/)
  await b.send(presence())
  await a.send(message(b.jid))
  assert.doesNotMatch(await b.send(hidden), /<message/)
  assert.match(await b.send(message(a.jid)), /type="error"/)
  assert.doesNotMatch(await a.send(), /<presence/)
  await b.send(presence())
  await a.send(message(b.jid))
  assert.equal(await db.prepare('SELECT COUNT(payload) n FROM xmpp_messages').first('n'), 1)
  await db.prepare('UPDATE xmpp_sessions SET expires=0 WHERE jid=?').bind(b.jid).run()
  assert.match(await b.send(), /item-not-found/)
  assert.equal(await db.prepare('SELECT COUNT(payload) n FROM xmpp_messages').first('n'), 0)
  assert.doesNotMatch(await a.send(), /<presence/)
  assert.match(await a.send('', " type='terminate'"), /type="terminate"/)
  assert.equal(await db.prepare('SELECT COUNT(*) n FROM xmpp_sessions').first('n'), 0)
  assert.match(await a.send(), /item-not-found/)
})

test('Un rid concurrente o repetido no inyecta mensajes ni vacía otra bandeja', async (t) => {
  const { open, post } = setup(t)
  const [a, b] = await Promise.all([open(), open()])
  await a.send(presence())
  await b.send(presence())
  const data = a.wrap(message(b.jid))
  const requests = await Promise.all([post(data), post(data)])
  assert.equal(requests.filter((r) => r.includes('item-not-found')).length, 1)
  const poll = b.wrap()
  const received = await Promise.all([post(poll), post(poll)])
  assert.equal(received.filter((r) => r.includes('<message ')).length, 1)
  assert.match(await post(data), /item-not-found/)
  assert.doesNotMatch(await b.send(), /<message/)
})

test('La entrada XML queda acotada y se rechazan entidades externas, suplantación y saltos de autenticación', async (t) => {
  const { open, post } = setup(t)
  const sid = /sid="([a-f0-9]{64})"/.exec(await post(init))[1]
  assert.match(
    await post(`<body xmlns='${scope}' sid='${sid}' rid='124'>${presence()}</body>`),
    /item-not-found/,
  )
  const a = await open()
  const body = a.wrap(presence())
  for (const bad of [
    '<!DOCTYPE x [<!ENTITY x SYSTEM "file:///private">]>' + body,
    body.replace('Pepe', '&x;'),
    body.replace('Pepe', '&#0;'),
    body.replace('Pepe', '<script>1</script>'),
    body.replace('Pepe', 'a'.repeat(81)),
    body.replace("avatar='1'", "avatar='22'"),
    body.replace("avatar='1'", "avatar='1' scene='6'"),
    body.replace("avatar='1'", "avatar='1' scene='https://invalid.example'"),
    body.replace('<presence ', "<presence from='spoof' "),
    body.replace("avatar='1'", "avatar='1' avatar='2'"),
    body + body,
    body + ' '.repeat(36000),
    body.replace(presence(), message(a.jid, 'm', '<body>' + 'z'.repeat(1601) + '</body>')),
  ])
    await post(bad, 400)
  assert.doesNotMatch(await post(body), /terminate/)
})

test('BOSH exige origen y XML y solo acepta hosts intermediados explícitamente permitidos', async (t) => {
  const { post } = setup(t)
  await post(init, 403, { origin: 'null' })
  await post(init, 403, { origin: 'https://otro.example' })
  await post(init, 403, { 'Sec-Fetch-Site': 'cross-site' })
  await post(init, 415, { 'Content-Type': 'text/plain' })
  await post(
    init,
    200,
    { origin: 'https://externo.example', 'Sec-Fetch-Site': 'same-origin' },
    'https://externo.example',
  )
})

test('La migración preserva la sesión global existente', () => {
  const sql = new DatabaseSync(':memory:')
  try {
    sql.exec(schema)
    sql.exec("INSERT INTO xmpp_sessions VALUES('s','j',1,'online','k','hola',10)")
    sql.exec(channels)
    assert.equal(sql.prepare('SELECT channel_hash FROM xmpp_sessions').get().channel_hash, '')
  } finally {
    sql.close()
  }
})

test('Dos visitantes y cinco usuarios privados ven solo su canal, tercero aislado y JID falsificado denegado', async (t) => {
  const { open, post, sql } = setup(t)
  const key = '8'.repeat(64)
  const [guest, otherGuest, outsider, ...team] = await Promise.all([
    open(), open(), open('9'.repeat(64)), ...Array.from({ length: 5 }, () => open(key)),
  ])
  const [a, b] = team
  assert.equal(sql.prepare('SELECT COUNT(DISTINCT channel_hash) AS n FROM xmpp_sessions').get().n, 3)
  assert.ok(!JSON.stringify(sql.prepare('SELECT * FROM xmpp_sessions').all()).includes(key))
  for (const [i, user] of [guest, otherGuest, outsider, ...team].entries())
    await user.publish('Persona' + i)
  for (const members of [[guest, otherGuest], [outsider], team]) {
    for (const user of members) {
      const roster = await user.send()
      const visible = [...roster.matchAll(/<presence[^>]* from="([^"]+)"/g)].map((match) => match[1])
      assert.deepEqual(visible.sort(), members.filter((m) => m !== user).map((m) => m.jid).sort())
      assert.ok(!roster.includes(key) && !roster.includes('xp:channel'))
    }
  }
  const body = guest.wrap()
  await post(body.replace(' rid=', ` xmlns:xp='urn:retro:xp' xp:channel='${key}' rid=`), 400)
  assert.ok(!(await post(body)).includes(a.jid))
  for (const [from, to] of [[guest, a], [a, otherGuest], [outsider, b], [a, outsider]]) {
    for (const payload of [opaque(),opaque()]) {
      assert.match(await from.send(message(to.jid, crypto.randomUUID(), payload)), /type="error"/)
    }
    assert.doesNotMatch(await to.send(), /<message/)
  }
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM xmpp_messages').get().n, 0)
  assert.doesNotMatch(await a.send(message(b.jid)), /type="error"/)
  assert.doesNotMatch(await guest.send(), /<message/)
  assert.match(await b.send(), /<sealed /)
  assert.equal(sql.prepare('SELECT COUNT(payload) n FROM xmpp_messages').get().n, 0)
})

test('Sin mensajes en claro, archivos, sobres inconsistentes ni canales ambiguos', async (t) => {
  const { open, post } = setup(t)
  for (const attrs of [
    "xmlns:xp='urn:retro:xp'", "xp:channel='clave'", "xmlns:xp='otro' xp:channel='abc'",
    "xmlns:xp='urn:retro:xp' xp:channel=''", "xmlns:xp='urn:retro:xp' xp:channel='clave'",
  ]) await post(init.replace('/>', ' ' + attrs + '/>'), 400)
  const [a,b,c] = await Promise.all([open(),open(),open('f'.repeat(64))])
  await a.publish()
  await b.publish()
  assert.match(await c.send(presence()), /terminate/)
  const wrapper = a.wrap('PAYLOAD')
  await post(wrapper.replace('PAYLOAD',presence().replace(/<key .+?<\/key>/,'')),400)
  for (const invalid of [
    '<event xmlns="urn:retro:xp:event:1">{"type":"rtc"}</event>', '<body>en claro</body>',
    '<attention xmlns="urn:xmpp:attention:0"/>', '<composing xmlns="http://jabber.org/protocol/chatstates"/>',
    '<image>archivo.jpg</image>', envelope('texto plano'), envelope(btoa('demasiado corto')),
    envelope(btoa('x'.repeat(100))), envelope(btoa('\0'.repeat(60))), opaque().replace(sealedNS,'otro'),
    opaque() + '<body>extra</body>', envelope(btoa('\0'.repeat(11)+'x'.repeat(24604))),
  ]) await post(wrapper.replace('PAYLOAD', () => message(b.jid,'prueba',invalid)),400)
  assert.doesNotMatch(await post(wrapper.replace('PAYLOAD', '')), /terminate/)
  assert.doesNotMatch(await b.send(), /<message/)
})

test('D1 no ve el perfil privado, mensajes, grupos, guiños, llamadas ni datos de señalización', async (t) => {
  const { open,sql } = setup(t)
  const secret = 'a'.repeat(64)
  const [a,b] = await Promise.all([open(secret),open(secret)])
  await a.publish('Apodo secreto')
  const roster = await b.publish('Otro apodo')
  const invite = await a.send()
  const reveal = async (who,sender,data) => {
    const [,pub,encrypted] = data.match(/<profile [^>]*key="([^"]+)">([^<]+)</)
    return JSON.parse(await who.box.observe(sender.jid,pub,encrypted))
  }
  assert.equal((await reveal(b,a,roster)).name,'Apodo secreto')
  assert.equal((await reveal(a,b,invite)).name,'Otro apodo')
  const packets = [
    ['text','Un mensaje confidencial 💬'], ['nudge',''], ['typing',''],
    ['event',JSON.stringify({type:'wink',id:'7'})],
    ['event',JSON.stringify({type:'group',room:'g-'+crypto.randomUUID(),op:'message',kind:'text',body:'Chat confidencial'})],
    ['event',JSON.stringify({type:'rtc',id:crypto.randomUUID(),op:'offer',sdp:'v=0\r\nm=video '+ 'z'.repeat(15000)})],
  ]
  for (const [i,packet] of packets.entries()) {
    const id = 'mid' + i
    const cipher = await a.box.pack(b.jid,id,JSON.stringify(packet))
    assert.doesNotMatch(await a.send(message(b.jid,id,envelope(cipher))),/type="error"/)
  }
  const visible = JSON.stringify(['xmpp_sessions','xmpp_messages'].map(k => sql.prepare('SELECT * FROM '+k).all()))
  assert.doesNotMatch(visible,/Apodo secreto|Otro apodo|Mi frase privada|confidencial|<body>|<event |<attention |<composing |m=video/)
  assert.ok(!visible.includes(secret) && !visible.includes(await sealedRoute(secret)))
  const inbox = await b.send()
  const read = []
  for (const [,id,cipher] of inbox.matchAll(/id="(mid\d+)"><sealed [^>]+>([^<]+)</g))
    read.push(JSON.parse(await b.box.unpack(a.jid,id,cipher)))
  assert.deepEqual(read,packets)
  assert.equal(sql.prepare('SELECT COUNT(payload) n FROM xmpp_messages').get().n,0)
  await a.send(message(b.jid))
  assert.equal(sql.prepare('SELECT COUNT(payload) n FROM xmpp_messages').get().n,1)
  await a.send('', " type='terminate'")
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM xmpp_messages').get().n,0)
})

test('Escenas públicas limitadas a los índices del catálogo y compatibles con clientes anteriores',async t=>{
  const {open}=setup(t)
  const [a,b]=await Promise.all([open(),open()])
  await a.send(presence().replace("avatar='1'", "avatar='1' scene='5'"))
  assert.match(await b.publish(),/avatar="1" scene="5"/)
  assert.doesNotMatch(await a.send(),/scene=/)
})


test('Interoperabilidad: clientes web y escritorio intercambian sobres cifrados en ambos sentidos', async t => {
 const {open}=setup(t)
 const secret='d'.repeat(64)
 const [web,desktop]=await Promise.all([open(secret),open(secret,DesktopSealed)])
 await web.publish('Usuario web'); const roster=await desktop.publish('Desktop user'); const seen=await web.send()
 for (const [receiver,sender,xml] of [[desktop,web,roster],[web,desktop,seen]]) {
  const [,pub,encrypted]=xml.match(/<profile [^>]*key="([^"]+)">([^<]+)</)
  assert.ok(await receiver.box.observe(sender.jid,pub,encrypted))
 }
 for (const [sender,receiver,text] of [[web,desktop,'Hola desde la web'],[desktop,web,'Hello from desktop']]) {
  const id=crypto.randomUUID(), payload=JSON.stringify(['text',text]);
  assert.doesNotMatch(await sender.send(message(receiver.jid,id,envelope(await sender.box.pack(receiver.jid,id,payload)))),/type="error"/)
  const [,cipher]=(await receiver.send()).match(/<sealed [^>]+>([^<]+)</)
  assert.equal(await receiver.box.unpack(sender.jid,id,cipher),payload)
 }
})
