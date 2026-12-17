import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
const file=name=>new URL('../extension/'+name,import.meta.url)
const read=name=>readFileSync(file(name),'utf8')
const manifest=JSON.parse(read('manifest.json'))
const code=manifest.content_scripts[0].js.map(read).join('\n;')
const key='mrThemeV1'
const tick=()=>new Promise(resolve=>setImmediate(resolve))
test('Only storage, fixed WhatsApp origin, no service worker, top frame only',()=>{
  assert.equal(manifest.manifest_version,3)
  assert.deepEqual(manifest.permissions,['storage'])
  for(const prop of ['background','host_permissions','optional_permissions','externally_connectable','optional_host_permissions'])assert.equal(manifest[prop],undefined)
  assert.equal(manifest.content_scripts.length,1)
  const script=manifest.content_scripts[0]
  assert.deepEqual(script.matches,['https://web.whatsapp.com/*'])
  assert.equal(script.world,'ISOLATED')
  assert.equal(script.all_frames,false)
  assert.deepEqual(script.js,['preferences.js','content.js'])
  assert.deepEqual(script.css,['skin.css'])
  for(const item of manifest.web_accessible_resources){
    assert.deepEqual(item.matches,script.matches)
    assert.ok(item.use_dynamic_url)
    for(const name of item.resources)assert.match(name,/^assets\/[\w*-]+\.(?:png|jpg|wav)$/)
  }
})
test('No chat listeners, remote code, browser injection or transport in content scripts',()=>{
  assert.doesNotMatch(code,/\b(?:fetch|sendBeacon|WebSocket|XMLHttpRequest|postMessage|innerHTML|textContent|execCommand|eval|sendMessage|insertAdjacentHTML|querySelectorAll)\b/)
  assert.deepEqual(Array.from(code.matchAll(/document\.querySelector\(([^)]+)\)/g),m=>m[1]),["'title'"])
  assert.match(manifest.content_security_policy.extension_pages,/connect-src 'none'/)
  assert.doesNotMatch(manifest.content_security_policy.extension_pages,/unsafe/)
  for(const path of readdirSync(file('')).filter(f=>f.endsWith('.js')))new vm.Script(read(path),{filename:path})
})
test('All HTML, CSS, action resources are local and present',()=>{
  for(const path of ['popup.html','preview.html','common.css','skin.css','popup.css','preview.css']){
    const input=read(path)
    for(const m of input.matchAll(/(?:src="|href="|url\()([^)"']+)/g)){
      if(m[1]==='https://web.whatsapp.com/')continue
      assert.ok(existsSync(file(m[1])),m[1])
    }
    assert.doesNotMatch(input,/<script[^>]*>(?!<\/script>)|@import\s|display:\s*none\s*!important[^}]*}\s*#app/)
  }
  for(const path of Object.values(manifest.icons))assert.ok(existsSync(file(path)))
  for(const path of Object.values(manifest.action.default_icon))assert.ok(existsSync(file(path)))
  assert.ok(existsSync(file(manifest.action.default_popup)))
})
test('Assets verified against credits',()=>{
  const credits=JSON.parse(read('credits.json'))
  assert.deepEqual(Object.keys(credits).sort(),readdirSync(file('assets')).sort())
  for(const [path,item] of Object.entries(credits)){
    const hash=createHash('sha256').update(readFileSync(file('assets/'+path))).digest('hex')
    assert.equal(hash,item.sha256,path)
  }
})
async function runtime(start={}){
  const attrs={},style={},calls=[],observers=[],sounds=[]
  let value=start, listener,now=0
  const title={}
  const root={
    setAttribute:(k,v)=>attrs[k]=v,removeAttribute:k=>delete attrs[k],
    style:{setProperty:(k,v)=>style[k]=v,removeProperty:k=>delete style[k]}
  }
  const chrome={
    runtime:{id:'fixed',getURL:path=>'chrome-extension://fixed/'+path},
    storage:{local:{
      get:async k=>{assert.equal(k,key);return {[key]:value}},
      set:async v=>{value=v[key];listener({[key]:{newValue:value}},'local')}
    },onChanged:{addListener:f=>listener=f}}
  }
  const document={title:'(2) WhatsApp',documentElement:root,querySelector:s=>{calls.push(s);assert.equal(s,'title');return title}}
  class MutationObserver{
    constructor(cb){this.cb=cb}
    observe(el){assert.equal(el,title);observers.push(this)}
    disconnect(){const i=observers.indexOf(this);if(i>=0)observers.splice(i,1)}
  }
  class Audio{
    constructor(path){this.path=path}
    async play(){sounds.push([this.path,this.volume])}
    pause(){}
  }
  const ctx=vm.createContext({chrome,document,performance:{now:()=>now},MutationObserver,Audio})
  vm.runInContext(code,ctx)
  await tick()
  function update(text,elapsed=2000){document.title=text;now+=elapsed;observers.forEach(item=>item.cb())}
  return {attrs,style,calls,observers,sounds,update,p:ctx.MessengerAppearance}
}
test('Theme is opt-in via attributes and completely reversible',async()=>{
  const {attrs,style,calls,p}=await runtime()
  assert.equal(attrs['data-mr-ui'],'luna')
  assert.equal(calls.length,0)
  for(const skin of Object.keys(p.skins)){
    await p.write({skin,wallpaper:'341',fontSize:17})
    assert.equal(attrs['data-mr-ui'],skin)
    assert.match(style['--mr-wall'],/bg-341.jpg/)
    assert.equal(style['--mr-size'],'17px')
  }
  await p.write({enabled:false,sound:true})
  assert.deepEqual(attrs,{})
  assert.deepEqual(style,{})
  assert.deepEqual(calls,[])
})
test('Reject foreign values and untrusted CSS URL inputs',async()=>{
  const {p}=await runtime()
  const input={enabled:'false',wallpaper:'url(https://example.net/)',skin:'__proto__',fontSize:'120px',melody:'constructor',sound:1,volume:-1,token:'unwanted'}
  await p.write(input)
  assert.deepEqual(await p.read(),p.defaults)
  assert.equal(p.background(input.wallpaper),'linear-gradient(white,white)')
  assert.equal(Object.keys(p.walls).length,10)
  assert.equal(Object.keys(p.skins).length,4)
})
test('Optional alert tracks count increases only, throttles and disconnects',async()=>{
  const {p,observers,sounds,update}=await runtime({sound:true,melody:'online',volume:27})
  assert.equal(observers.length,1)
  update('(2) WhatsApp')
  update('(1) WhatsApp')
  assert.equal(sounds.length,0)
  update('(3) WhatsApp')
  update('(4) WhatsApp',10)
  assert.deepEqual(sounds,[['chrome-extension://fixed/assets/online.wav',0.27]])
  update('(5) WhatsApp')
  assert.equal(sounds.length,2)
  await p.write({sound:true,volume:0})
  assert.equal(observers.length,0)
  await p.write({sound:true})
  assert.equal(observers.length,1)
  await p.write({enabled:false,sound:true})
  assert.equal(observers.length,0)
  update('(6) WhatsApp')
  assert.equal(sounds.length,2)
})
