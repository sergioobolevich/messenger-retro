import assert from 'node:assert/strict'
import {test} from 'node:test'
import {setTimeout as wait} from 'node:timers/promises'
import {readFileSync,readdirSync} from 'node:fs'
import {JSDOM, VirtualConsole} from 'jsdom'
import {SourceTextModule} from 'node:vm'
import {DatabaseSync} from 'node:sqlite'
import {sqliteD1} from '../check-mac/scripts/sqlite-d1.mjs'
import {xmpp} from '../check-mac/worker/xmpp.js'
import transport from '../mac/app/transport.cjs'
import protocol from '../mac/app/protocol.cjs'

const root=new URL('../mac/app/ui/',import.meta.url)
const database=new DatabaseSync(':memory:')
const sql=new URL('../check-mac/drizzle/',import.meta.url)
for(const file of readdirSync(sql).sort())database.exec(readFileSync(new URL(file,sql),'utf8'))
const db=sqliteD1(database)
const errors=[],wire=[]
const stub=async(url,init)=>{
  assert.equal(url,transport.GUEST+'/http-bind')
  wire.push(init.body)
  return xmpp(new Request('https://xp-worker.test/http-bind',init),db,transport.GUEST)
}
async function client(name,mode,pass='',server=null){
  const virtualConsole=new VirtualConsole()
  virtualConsole.on('jsdomError',e=>{errors.push(e.message);console.error(e.detail?.stack||e.stack)})
  const dom=new JSDOM(readFileSync(new URL('index.html',root),'utf8'),{url:'https://local.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole})
  const w=dom.window,ctx=dom.getInternalVMContext(),q=s=>w.document.querySelector(s)
  const relay=server?transport.transport('https://verificado.example',server.route):transport.transport('',stub)
  const serve=protocol.protocolHandler(relay)
  let command
  const states=[]
  w.retro={sync:m=>states.push(m),onAction:f=>{command=f}}
  Object.defineProperty(w,'crypto',{value:crypto})
  Object.assign(w,{fetch:async(p,init)=>serve(new Request(new URL(p,'retro://client/index.html'),{...init,signal:undefined})),
    structuredClone,TextEncoder,TextDecoder,matchMedia:()=>({matches:false}),CSS:{escape:s=>s},
    ResizeObserver:class{observe(){} disconnect(){}},URL})
  w.HTMLCanvasElement.prototype.getContext=()=>({})
  w.HTMLMediaElement.prototype.play=async()=>{}
  w.HTMLMediaElement.prototype.pause=()=>{}
  w.HTMLElement.prototype.scrollIntoView=()=>{}
  w.Element.prototype.animate=()=>({finished:Promise.resolve()})
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))}
  w.document.hasFocus=()=>true
  const modules=new Map()
  function load(id){
    if(!modules.has(id))modules.set(id,new SourceTextModule(readFileSync(new URL('js/'+id,root),'utf8'),{context:ctx,identifier:id}))
    return modules.get(id)
  }
  const app=load('app.js')
  await app.link(dep=>load(dep.slice(2)))
  await app.evaluate()
  const form=q('form.login')
  assert.ok(form)
  const el=k=>form.elements.namedItem(k)
  if(server)await wait(30)
  el('mode').value=mode
  el('mode').dispatchEvent(new w.Event('change'))
  el('channel').value=pass
  el('nickname').value=name
  if(server){
    el('phone').value=server.phone
    assert.equal(el('phone').parentNode.hidden,false)
    form.requestSubmit()
    await until(()=>!el('code').parentNode.hidden,'código')
    el('code').value='004817'
  }
  form.requestSubmit()
  return {name,w,q,states,command,dom,close(){w.dispatchEvent(new w.Event('pagehide'));w.close()},
    friend:other=>[...w.document.querySelectorAll('.friend')].find(f=>f.title.startsWith(other.name+' <')),
    status:()=>q('.msn-network')?.textContent||q('.auth-note')?.textContent||q('h1')?.textContent,
    send(other,text){this.friend(other).click();const area=q('.chat:not(.minimized) textarea');assert.ok(area);area.value=text;area.dispatchEvent(new w.Event('input',{bubbles:true}));q('.chat:not(.minimized) [data-act=send]').click();assert.equal(area.value,'')}
  }
}
async function until(check,note){
  for(let n=0;n<100;n++){
    if(check())return
    if(errors.length)throw Error(errors[0])
    await wait(100)
  }
  throw Error(note+' '+wire.length+' BOSH')
}
test('Escritorio · sesión local, presencia cifrada, mensajes y aislamiento en el servidor de XP',async(t)=>{
  const people=await Promise.all([client('Luz','guest'),client('Nico','guest'),client('Sol','shared','lluvia 123'),client('Leo','local')])
  const [a,b,c,d]=people
  t.after(()=>{for(const p of people)p.close()})
  await until(()=>people.every(p=>p.q('.nick b')?.textContent===p.name),'ingreso')
  await until(()=>a.friend(b)&&b.friend(a)&&c.status().includes('Estás solo'),'presencia')
  assert.match(d.status(),/Modo local/)
  assert.ok(!a.friend(c)&&!b.friend(c)&&!c.friend(b))
  assert.equal(a.w.document.querySelectorAll('.friend').length,1)
  a.send(b,'¿Café en Córdoba?')
  await until(()=>b.q('.chat .log')?.textContent.includes('¿Café en Córdoba?'),'entrega')
  assert.ok(b.q('.chat.minimized'))
  assert.ok(b.q('#bar .chat-task.flashing'))
  assert.equal(b.states.at(-1).unread,1)
  b.send(a,'¡Dale!')
  await until(()=>a.q('.chat .log')?.textContent.includes('¡Dale!'),'respuesta')
  assert.ok(!wire.some(x=>x.includes('Café')||x.includes('¡Dale!')||x.includes('lluvia 123')))
  assert.ok(!c.q('.chat')&&!d.q('.chat'))
  assert.ok(!b.q('#bar .chat-task.flashing'))
  assert.ok(b.q('[data-act=verification]'))
  b.command('presence','busy')
  await until(()=>b.states.at(-1).status==='busy','estado')
  c.command('logout')
  b.command('logout')
  await until(()=>b.q('form.login')&&c.q('form.login'),'cierre')
  assert.ok(!c.q('#channel-tip')&&!b.q('.chat'))
  d.q('.friend').click()
  d.command('options')
  const version=d.q('#msn-edition')
  assert.equal(version.value,'msn75')
  const expected=['msn10','msn20','msn21','msn22','msn30','msn35','msn36','msn45','msn46','msn50',
    'win40','win45','win46','win47','win50','win51','msn60','msn61','msn62','msn70','msn75',
    'live80','live81','live85','live09','live11','live12']
  assert.deepEqual(Array.from(version.options,opt=>opt.value).sort(),expected.sort())
  for(const option of version.options){
    version.value=option.value
    version.dispatchEvent(new d.w.Event('change'))
    d.q('.apply').click()
    assert.equal(d.w.document.documentElement.dataset.msn,option.value)
  }
  assert.deepEqual(errors,[])
})
import {random} from '../server/common.mjs'
import {createServer} from '../server/server.mjs'
import {once} from 'node:events'
test('Escritorio · dos sesiones verificadas, proveedor SMS ficticio y chat aislado de invitados',async t=>{
  const codes=new Map()
  const server=createServer({database:':memory:',secret:random(),dailyBudget:10,prefixes:['+549'],provider:{
    async send(phone){const id=random();codes.set(id,phone);return id},
    async verify(id,code,phone){return codes.get(id)===phone&&code==='004817'}
  }})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  let binds=0
  const route=(url,init)=>{
    const parsed=new URL(url)
    assert.equal(parsed.origin,'https://verificado.example')
    if(parsed.pathname==='/http-bind'){
      assert.match(init.headers.Authorization,/^Bearer [a-f0-9]{64}$/)
      assert.equal(init.headers.Origin,undefined)
      binds++
    }
    return fetch('http://127.0.0.1:'+server.address().port+parsed.pathname,init)
  }
  const people=[]
  t.after(()=>{for(const p of people)p.close();server.close();server.closeAllConnections()})
  const before=wire.length
  const [p,q]=await Promise.all(['Violeta','Pablo'].map(async(name,i)=>{
    const c=await client(name,'sms','',{route,phone:'+549351000000'+i})
    people.push(c);return c
  }))
  await until(()=>p.friend(q)&&q.friend(p),'usuarios con cuenta')
  assert.match(p.status(),/^Celular/)
  p.send(q,'¡Nos vemos el jueves!')
  await until(()=>q.q('.chat .log')?.textContent.includes('¡Nos vemos el jueves!'),'entrega a verificado')
  assert.equal(codes.size,2)
  assert.ok(binds>5)
  assert.equal(wire.length,before)
  for(const c of people){
    assert.ok(!JSON.stringify(c.w.localStorage).includes('+549351')&&!c.w.document.body.textContent.includes('+549351'))
    c.command('logout')
    assert.ok(c.q('form.login'))
  }
  await wait(60)
  assert.deepEqual(errors,[])
})
test('Extensión · preferencias, vista previa y cambio de estilo con almacenamiento simulado de Chrome',async(t)=>{
  const file=name=>readFileSync(new URL('../extension/'+name,import.meta.url),'utf8')
  const changes=[]
  let data={}
  function surface(name){
    const dom=new JSDOM(file(name+'.html'),{url:'https://local.test/'+name+'.html',runScripts:'outside-only'})
    t.after(()=>dom.window.close())
    const w=dom.window
    w.chrome={runtime:{id:'ejemplo',getURL:file=>new URL(file,w.location.href).href},storage:{
      local:{get:async()=>data,set:async o=>{data=o;for(const cb of changes)cb({mrThemeV1:{newValue:o.mrThemeV1}},'local')}},
      onChanged:{addListener:cb=>changes.push(cb)}
    }}
    for(const tag of w.document.querySelectorAll('script[src]'))w.eval(file(tag.getAttribute('src')))
    return {w,q:s=>w.document.querySelector(s)}
  }
  const popup=surface('popup'),view=surface('preview')
  await wait(15)
  assert.equal(view.q('html').dataset.mrUi,'luna')
  assert.equal(view.w.document.querySelectorAll('.contact').length,8)
  assert.equal(popup.q('#skin').options.length,4)
  for(const opt of popup.q('#skin').options){
    popup.q('#skin').value=opt.value
    popup.q('#skin').dispatchEvent(new popup.w.Event('change'))
    assert.equal(view.q('html').dataset.mrUi,opt.value)
  }
  for(const item of popup.q('#walls').children){
    item.click();assert.equal(view.q('html').dataset.mrWall,item.dataset.wall)
  }
  view.q('#draft').value='¿Quién va a la plaza?'
  view.q('#draft').dispatchEvent(new view.w.Event('input'))
  view.q('#send').click()
  assert.match(view.q('#history').textContent,/plaza/)
  assert.ok(!JSON.stringify(data).includes('plaza'))
  popup.q('#enabled').click()
  assert.equal(view.q('html').dataset.mrUi,undefined)
  popup.q('#reset').click()
  assert.equal(view.q('html').dataset.mrUi,'luna')
})
