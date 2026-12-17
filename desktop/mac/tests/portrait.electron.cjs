'use strict'
// Local demo only. All photographs in this suite are synthetic raster fixtures.
if(process.env.RETRO_QA_MOCK)require(process.env.RETRO_QA_MOCK)
const {app,BrowserWindow,Menu}=require('electron')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict')
const {setTimeout:wait}=require('node:timers/promises')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-portrait-'))
app.setPath('userData',dir)
const errors=[]
app.on('web-contents-created',(_,c)=>c.on('console-message',e=>{if(e.level==='error')errors.push(e.message.slice(0,180))}))
const page=name=>BrowserWindow.getAllWindows().find(w=>w.isVisible()&&w.webContents.getURL()==='retro://client/'+name+'.html')
const read=(w,source)=>w.webContents.executeJavaScript(source,true)
async function until(fn,label) {
  const end=Date.now()+6500
  while(Date.now()<end){
    const result=await fn()
    if(result)return result
    await wait(30)
  }
  throw Error('Tiempo agotado · '+label+' · '+errors.join(' / '))
}
let popup
Menu.prototype.popup=function(){popup=this.items}
function input(w,type,x,y){
  w.webContents.sendInputEvent({type,x:Math.round(x),y:Math.round(y),button:'left',clickCount:1,modifiers:type==='mouseMove'?['leftButtonDown']:[]})
}
async function click(w,selector){
  w.focus()
  await wait(18)
  const p=await read(w,`(()=>{
    const el=document.querySelector(${JSON.stringify(selector)})
    if(!el||el.disabled)throw Error('No disponible '+${JSON.stringify(selector)})
    const r=el.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2)
    if(!el.contains(document.elementFromPoint(x,y)))throw Error('Control oculto '+${JSON.stringify(selector)}+' '+JSON.stringify(r))
    return {x,y}
  })()`)
  input(w,'mouseDown',p.x,p.y)
  input(w,'mouseUp',p.x,p.y)
  await wait(60)
}
async function login(w){
  await until(()=>read(w,'!!document.querySelector(".login")'),'formulario de inicio')
  await read(w,`(()=>{
    const mode=document.querySelector('[name=mode]')
    mode.value='local'
    if(mode.value!=='local')throw Error('Se requiere el modo local')
    mode.dispatchEvent(new Event('change'))
    document.querySelector('.login').requestSubmit()
  })()`)
  await until(()=>read(w,'!!document.querySelector(".friend")'),'lista de prueba')
}
async function choose(w,name='foto.png',mime='image/png',invalid=''){
  await read(w,`(async()=>{
    const input=document.querySelector('.portrait-picker input[type=file]')
    const mime=${JSON.stringify(mime)},bad=${JSON.stringify(invalid)}
    const t=new DataTransfer()
    const c=document.createElement('canvas')
    c.width=288;c.height=144
    const ctx=c.getContext('2d')
    ctx.fillStyle='#bb2233';ctx.fillRect(0,0,144,144)
    ctx.fillStyle='#325fbc';ctx.fillRect(144,0,144,144)
    ctx.fillStyle='#ffc124'
    ctx.beginPath();ctx.arc(145,70,32,0,7);ctx.fill()
    const raster=await new Promise(resolve=>c.toBlob(resolve,mime,.88))
    const parts=bad==='exe'?['MZfake']:bad==='large'?[new Uint8Array(8*1024*1024+1)]:
      bad==='trailing'?[raster,'Trailing data']:[raster]
    t.items.add(new File(parts,${JSON.stringify(name)},{type:mime}))
    input.files=t.files
    input.dispatchEvent(new Event('change'))
  })()`)
  await until(()=>read(w,'!document.querySelector(".dp-open").disabled'),'procesamiento de imagen')
}
async function capture(w,name){
  if(!process.env.RETRO_QA_IMAGES)return
  await wait(80)
  const dir=process.env.RETRO_QA_IMAGES
  fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(path.join(dir,name+'.png'),(await w.webContents.capturePage()).toPNG())
}
const cancel='.portrait-picker .actions [data-act=cancel]',accept='.portrait-picker [type=submit]'
const selected='.dp-list [value="14"]',share='[name=sharePortrait]'
const frame='.dp-edit .dp-preview canvas'
const src=(w,where)=>read(w,`document.querySelector('${where} img.portrait').src`)
const editing=w=>read(w,'!document.querySelector(".dp-edit").hidden')
const crop=w=>read(w,`document.querySelector('${frame}').toDataURL()`)
async function run(){
  const main=await until(()=>page('index'),'inicio')
  const m=s=>read(main,s)
  await login(main)
  const original=await src(main,'.myavatar')
  assert.ok(!original.startsWith('data:'))
  await m('document.querySelector(".friend").click()')
  const chat=await until(()=>page('chat'),'ventana de chat')
  const c=s=>read(chat,s)
  const other=await src(chat,'.other')
  await c(`(()=>{const t=document.querySelector('textarea');t.value='Texto intacto :)';t.dispatchEvent(new Event('input'))})()`)
  await click(main,'.myavatar')
  assert.equal(await m(`document.querySelectorAll('.dp-list [name=avatar]').length`),14)
  assert.equal(await m(`document.querySelector('${share}').disabled`),true)
  for(const fixture of [['foto.exe','image/jpeg'],['foto.exe.jpg','image/jpeg'],['foto.jpg','image/jpeg','exe'],
    ['foto.jpg','image/png'],['foto.png','image/png','large'],['foto.png','image/png','trailing']]){
    await choose(main,...fixture)
    assert.equal(await editing(main),false)
    assert.ok(await m(`document.querySelector('.dp-error:not([hidden])').textContent`))
    assert.equal(await src(main,'.myavatar'),original)
  }
  console.log('PASS · catorce imágenes de fábrica y rechazo de archivos falsos, grandes o alterados')
  await choose(main)
  assert.ok(await editing(main))
  const initial=await crop(main)
  await m(`(()=>{
    const el=document.querySelector('#dp-range')
    el.value='175'
    el.dispatchEvent(new Event('input'))
  })()`)
  assert.notEqual(await crop(main),initial)
  const rect=await m(`document.querySelector('.dp-pan').getBoundingClientRect().toJSON()`)
  const drag=(type,x)=>input(main,type,rect.x+rect.width*x,rect.y+rect.height*.5)
  drag('mouseDown',.15)
  for (let i=1;i<=12;i++)drag('mouseMove',.15+.65*i/12)
  drag('mouseUp',.8)
  await wait(80)
  const pixel=await m(`Array.from(document.querySelector('${frame}').getContext('2d').getImageData(48,48,1,1).data)`)
  assert.ok(pixel[0]>130&&pixel[2]<100,'El arrastre reencuadra la foto')
  await click(main,'.dp-reset')
  assert.equal(await crop(main),initial)
  await m(`document.querySelector('.dp-pan').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true}))`)
  assert.notEqual(await crop(main),initial)
  await click(chat,'.mine')
  assert.equal(await c('!!document.querySelector(".portrait-picker")'),false,'El selector activo debe ser único')
  assert.ok(await editing(main))
  await capture(main,'recorte')
  await click(main,'.dp-use')
  assert.ok(await m(`document.querySelector('${selected}').checked`))
  assert.equal(await m(`document.querySelector('${share}').checked`),false)
  await click(main,cancel)
  assert.equal(await src(main,'.myavatar'),original)
  console.log('PASS · zoom, arrastre, flechas, restablecer y Cancelar conservan el perfil')
  const [mw,mh]=chat.getMinimumSize()
  chat.setSize(mw||520,mh||425)
  await wait(90)
  await click(chat,'.mine')
  await choose(chat,'foto.jpg','image/jpeg')
  assert.ok(await editing(chat))
  await click(chat,'.dp-back')
  assert.equal(await editing(chat),false)
  assert.ok(!await c(`document.querySelector('${selected}')!==null`))
  await choose(chat,'foto.webp','image/webp')
  assert.ok(await editing(chat))
  await click(chat,'.dp-use')
  await click(chat,share)
  assert.ok(await c(`document.querySelector('.dp-note').textContent.includes('IP')`))
  await click(chat,accept)
  const data=await src(main,'.myavatar')
  assert.ok(data.startsWith('data:image/jpeg;base64,')&&data.length<=13000)
  assert.deepEqual(await m(`(async()=>{const img=document.querySelector('.myavatar img');await img.decode();return [img.naturalWidth,img.naturalHeight]})()`),[96,96])
  assert.equal(await src(chat,'.mine'),data)
  assert.equal(await src(chat,'.other'),other)
  assert.ok(!await m(`JSON.stringify(localStorage).includes('data:image/jpeg')`))
  assert.equal(await c('document.querySelector("textarea").value'),'Texto intacto :)')
  console.log('PASS · JPG, PNG y WebP recodificados a JPEG 96 × 96, cambios desde el chat sin perder el borrador')
  await click(main,'.myavatar')
  assert.equal(await m(`document.querySelector('${share}').checked`),true)
  await capture(main,'foto')
  await choose(main)
  await click(main,'.dp-use')
  assert.equal(await m(`document.querySelector('${share}').checked`),false,'Cada nueva foto necesita autorización')
  await click(main,accept)
  const before=await src(main,'.myavatar')
  await click(main,'.myavatar')
  await click(main,'.dp-remove')
  await click(main,cancel)
  assert.equal(await src(main,'.myavatar'),before)
  await click(main,'.myavatar')
  await click(main,'.dp-remove')
  await click(main,accept)
  assert.equal(await src(main,'.myavatar'),original)
  await click(main,'.myavatar')
  assert.equal(await m(`document.querySelectorAll('.dp-list [name=avatar]').length`),14)
  await choose(main)
  await click(main,'.dp-use')
  await click(main,share)
  await click(main,accept)
  await click(main,'.myavatar')
  await click(main,'.dp-list [value="1"]')
  await click(main,accept)
  assert.ok((await src(main,'.myavatar')).endsWith('/avatar-1.png'))
  await click(main,'.myavatar')
  await click(main,selected)
  assert.equal(await m(`document.querySelector('${share}').checked`),false)
  await click(main,accept)
  console.log('PASS · consentimiento por imagen, baja al cambiar de avatar y borrado explícito')
  popup=null
  await m(`document.querySelector('nav [data-val="Archivo"]').click()`)
  const menu=await until(()=>popup,'Archivo')
  menu.find(i=>i.label?.startsWith('Cerrar sesión')).click()
  await login(main)
  assert.ok(!(await src(main,'.myavatar')).startsWith('data:'))
  await click(main,'.myavatar')
  assert.equal(await m(`document.querySelectorAll('.dp-list [name=avatar]').length`),14)
  assert.ok(!await m(`JSON.stringify(localStorage).includes('data:image/jpeg')`))
  assert.deepEqual(errors,[])
  console.log('PASS · cerrar sesión quita la miniatura y el permiso')
}
require('../app/main.cjs')
app.whenReady().then(run).catch(e=>{console.error('FAIL',e,errors);app.once('will-quit',()=>app.exit(1))}).finally(()=>app.quit())
app.on('quit',()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:3}))
