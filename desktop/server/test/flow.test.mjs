import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync,readFileSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { XpSealed, sealedNS, sealedRoute } from './client-sealed.ts'
import { random } from '../common.mjs'
import { createServer } from '../server.mjs'
import { twilioProvider } from '../verify.mjs'

const A='+5493510000001', B='+5493510000002', C='+5493510000003'
const initial=`<body xmlns="http://jabber.org/protocol/httpbind" rid="1" to="xp.local" ver="1.6" hold="0" wait="0" xml:lang="es" xmpp:version="1.0" xmlns:xmpp="urn:xmpp:xbosh"/>`
const header=(token)=>token?{authorization:'Bearer '+token}:{}

async function setup(t, changes={}) {
  const directory=mkdtempSync(join(tmpdir(),'test-mensajero-'))
  const database=join(directory,'accounts.sqlite')
  const codes=new Map()
  let time=Date.now(),requests=0
  const options={
    database,secret:random(),dailyBudget:25,prefixes:['+549'],now:()=>time,
    provider:{
      async send(phone){requests++;const sid=random();codes.set(sid,phone);return sid},
      async verify(sid,code,phone){return codes.get(sid)===phone&&code==='004817'},
    },...changes,
  }
  let server,base
  async function start(){
    server=createServer(options)
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    base='http://127.0.0.1:'+server.address().port
  }
  async function stop(){if(server?.listening){server.close();await once(server,'close')}}
  t.after(async()=>{await stop();rmSync(directory,{recursive:true,force:true})})
  await start()
  async function post(path,body,token='',status=200,extra={}) {
    const bind=path==='/http-bind', value=typeof body==='string'?body:JSON.stringify(body)
    const response=await fetch(base+path,{
      method:'POST',headers:{'content-type':bind?'text/xml; charset=utf-8':'application/json',...header(token),...extra},body:value,
    })
    const raw=await response.text()
    if(status)assert.equal(response.status,status,raw)
    assert.match(response.headers.get('cache-control'),/no-store/)
    if(!status)return response.status
    return raw.startsWith('<')?raw:JSON.parse(raw)
  }
  const request=(phone,status,headers)=>post('/v1/code',{phone},'',status,headers)
  const verify=(phone,code='004817',status)=>post('/v1/verify',{phone,code},'',status)
  const authorize=async phone=>{
    assert.deepEqual(await request(phone),{ok:true})
    const data=await verify(phone)
    assert.match(data.token,/^[a-f0-9]{64}$/)
    assert.equal(data.expiresAt,time+3600000)
    return data.token
  }
  const bind=(token,xml,status,headers)=>post('/http-bind',xml,token,status,headers)
  const open=async (token,secret='')=>{
    const scope=await sealedRoute(secret)
    const hello=await bind(token,scope?initial.replace('/>',` xmlns:xp='urn:retro:xp' xp:channel='${scope}'/>`):initial)
    assert.equal(hello.includes('xp:private="true"'),!!secret)
    const sid=hello.match(/sid="([0-9a-f]{64})"/)[1]
    let rid=2
    const packet=(content='',attrs='')=>`<body xmlns="http://jabber.org/protocol/httpbind" sid="${sid}" rid="${rid++}"${attrs}>${content}</body>`
    const send=(content,attrs)=>bind(token,packet(content,attrs))
    assert.match(await send("<auth xmlns='urn:ietf:params:xml:ns:xmpp-sasl' mechanism='ANONYMOUS'/>"),/<success/)
    assert.match(await send(''," xmpp:restart='true' xmlns:xmpp='urn:xmpp:xbosh'"),/<bind/)
    const bound=await send("<iq xmlns='jabber:client' type='set' id='bind'><bind xmlns='urn:ietf:params:xml:ns:xmpp-bind'><resource>xp</resource></bind></iq>")
    const jid=bound.match(/<jid>([0-9a-f]{32}@xp\.local\/xp)<\/jid>/)[1]
    const box=await XpSealed.create(jid,secret)
    const publish=async name=>secret?
      send(`<presence xmlns="jabber:client"><profile xmlns="${sealedNS}" key="${box.pub}">${await box.profile(name)}</profile></presence>`):
      send(`<presence xmlns="jabber:client"><show>chat</show><status>Hola</status><nick xmlns="http://jabber.org/protocol/nick">${name}</nick><x xmlns="urn:retro:xp" state="online" avatar="0"/><key xmlns="${sealedNS}">${box.pub}</key></presence>`)
    return { token,jid,sid,box,publish,send,packet }
  }
  return {request,verify,authorize,post,bind,open,advance:ms=>time+=ms,sends:()=>requests,database,options,stop,start}
}

test('OTP, XMPP, roster, mensajes cifrados entre dos equipos y aislamiento de la sala privada',async t=>{
  const s=await setup(t)
  const a=await s.open(await s.authorize(A))
  const b=await s.open(await s.authorize(B))
  const c=await s.open(await s.authorize(C),random())
  assert.notEqual(a.jid,b.jid)
  await a.publish('Ana')
  const seenA=await b.publish('Beto'), seenB=await a.send()
  assert.match(seenA,/Ana/)
  assert.match(seenB,/Beto/)
  assert.doesNotMatch(await c.publish('Cata'),/<presence/)
  assert.doesNotMatch(await a.send(),new RegExp(c.jid))
  await a.box.observe(b.jid,seenB.match(/<key [^>]+>([^<]+)/)[1])
  await b.box.observe(a.jid,seenA.match(/<key [^>]+>([^<]+)/)[1])
  assert.equal(await a.box.verification(b.jid),await b.box.verification(a.jid))
  const id=crypto.randomUUID(),plain=JSON.stringify(['text','Saludos desde la Mac'])
  const encrypted=await a.box.pack(b.jid,id,plain)
  const msg=jid=>`<message xmlns="jabber:client" type="chat" id="${id}" to="${jid}"><sealed xmlns="${sealedNS}">${encrypted}</sealed></message>`
  assert.match(await a.send(msg(c.jid)),/type="error"/)
  assert.doesNotMatch(await a.send(msg(b.jid)),/type="error"/)
  assert.match(await a.send(msg(b.jid)),/type="error"/)
  const raw=await b.send()
  assert.ok(raw.includes(a.jid)&&raw.includes(id)&&raw.includes(encrypted))
  assert.ok(!raw.includes(plain)&&!raw.includes(A)&&!raw.includes(B))
  assert.equal(await b.box.unpack(a.jid,id,raw.match(/<sealed [^>]+>([^<]+)/)[1]),plain)
  assert.doesNotMatch(await b.send(),/<message /)
  assert.doesNotMatch(await c.send(),/<message /)
  await s.stop()
  const bytes=readFileSync(s.database)
  for(const text of [A,B,C,'004817',a.token,a.sid,'Ana','Cata',plain,encrypted])assert.equal(bytes.includes(text),false)
})

test('El token es obligatorio incluso para abrir, consultar o cerrar el SID de otra persona',async t=>{
  const s=await setup(t)
  await s.bind('',initial,401)
  await s.bind(random(),initial,401)
  const alice=await s.authorize(A),bob=await s.authorize(B)
  const a=await s.open(alice)
  const poll=a.packet()
  assert.match(await s.bind(bob,poll),/item-not-found/)
  assert.match(await s.bind(bob,poll.replace('></body>',' type="terminate"></body>')),/item-not-found/)
  assert.doesNotMatch(await s.bind(alice,poll),/item-not-found/)
  assert.match(await s.bind(alice,poll),/item-not-found/)
  await s.post('/v1/logout',{},alice)
  await s.bind(alice,initial,401)
  await s.advance(3600001)
  await s.bind(bob,initial,401)
})

test('La sesión verificada anterior se revoca al ingresar de nuevo y persiste una cuenta opaca',async t=>{
  const s=await setup(t)
  const old=await s.authorize(A)
  const first=await s.open(old)
  s.advance(65000)
  const next=await s.authorize(A)
  await s.bind(old,initial,401)
  assert.match(await s.bind(next,first.packet()),/item-not-found/)
  const second=await s.open(next)
  const third=await s.open(next)
  assert.notEqual(first.jid,second.jid)
  assert.notEqual(second.jid,third.jid)
  assert.match(await s.bind(next,second.packet()),/item-not-found/)
  await s.stop()
  await s.start()
  await s.bind(next,initial,401)
  s.advance(65000)
  await s.open(await s.authorize(A))
  const db=new DatabaseSync(s.database,{readOnly:true})
  assert.equal(db.prepare('SELECT count(*) n FROM accounts').get().n,1)
  db.close()
  await s.stop()
  assert.throws(()=>createServer({...s.options,secret:random()}),/no coincide/)
})

test('No se aceptan reenvíos inmediatos, OTP repetidos, caducados o sin solicitud',async t=>{
  const s=await setup(t)
  await s.verify(A,'004817',400)
  await s.request(A)
  await s.request(A,429)
  await s.verify(A,'101010',400)
  await s.verify(A)
  await s.verify(A,'004817',400)
  await s.request(B)
  s.advance(300001)
  await s.verify(B,'004817',400)
  await s.request(C)
  for(let i=0;i<5;i++)await s.verify(C,'500000',400)
  await s.verify(C,'004817',400)
  assert.equal(s.sends(),3)
})

test('Las cuotas globales y por IP permanecen activas tras reinicios; el proxy sobrescribe X-Real-IP',async t=>{
  const s=await setup(t,{dailyBudget:6,proxy:true})
  await s.request(A,400)
  for(let i=0;i<5;i++)await s.request('+549351000000'+i,200,{'x-real-ip':'2001:db8:0:42::'+i})
  await s.request('+5493510000006',429,{'x-real-ip':'2001:db8:0:42::6'})
  await s.request('+5493510000006',200,{'x-real-ip':'2001:db8:0:45::6'})
  await s.stop()
  await s.start()
  await s.request('+5493510000007',429,{'x-real-ip':'192.0.2.55'})
  assert.equal(s.sends(),6)
})

test('No se emite un token doble al verificar en paralelo',async t=>{
  const s=await setup(t)
  await s.request(A)
  const codes=await Promise.all([1,2].map(()=>s.verify(A,'004817',0)))
  assert.equal(codes.filter(c=>c===200).length,1)
  assert.ok(codes.every(c=>[200,400,429].includes(c)))
})

test('Se rechazan números no habilitados, URLs con datos, solicitudes de navegador y XML malformado',async t=>{
  const s=await setup(t)
  await s.request('03515555555',400)
  await s.request('+12025550123',400)
  await s.request(A,403,{origin:'https://example.org'})
  await s.request(A,415,{'content-type':'text/plain'})
  await s.post('/v1/code?phone='+A,{},'',404)
  await s.post('/v1/code','a'.repeat(640),'',413)
  assert.equal(s.sends(),0)
  const a=await s.authorize(A)
  await s.bind(a,initial,415,{'content-type':'application/json'})
  await s.bind(a,'<!DOCTYPE html>'+initial,400)
  await s.bind(a,initial+' '.repeat(40000),413)
  const active=await s.open(a)
  s.advance(180001)
  assert.match(await active.send(),/item-not-found/)
})

test('Twilio Verify v2 se consulta por SID, con HTTPS, sin enviar solicitudes exteriores',async()=>{
  const service='VA'+'a'.repeat(32),sid='VE'+'b'.repeat(32),key='SK'+'d'.repeat(32),secret=random()
  const config={TWILIO_API_KEY_SID:key,TWILIO_API_KEY_SECRET:secret,TWILIO_VERIFY_SERVICE_SID:service}
  const provider=twilioProvider(config,async(url,request)=>{
    assert.ok(url.startsWith('https://verify.twilio.com/v2/Services/'+service+'/'))
    assert.equal(request.redirect,'error')
    assert.equal(request.headers.authorization,'Basic '+Buffer.from(key+':'+secret).toString('base64'))
    const check=url.endsWith('/VerificationCheck')
    const params=Object.fromEntries(request.body.entries())
    assert.deepEqual(params,check?{VerificationSid:sid,Code:'004817'}:{To:A,Channel:'sms'})
    return Response.json({service_sid:service,sid,channel:'sms',to:A,status:check?'approved':'pending'})
  })
  assert.equal(await provider.send(A),sid)
  assert.equal(await provider.verify(sid,'004817',A),true)
  const other=twilioProvider(config,async()=>Response.json({sid,service_sid:service,channel:'sms',to:B,status:'approved'}))
  assert.equal(await other.verify(sid,'004817',A),false)
  assert.throws(()=>twilioProvider({}),/Twilio Verify/)
})
