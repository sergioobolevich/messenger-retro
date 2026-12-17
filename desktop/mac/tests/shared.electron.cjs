'use strict'
// Running without a flag exercises the encrypted same-origin connection.
// --loopback-rtc isolates the clients and tests RTCDataChannel over loopback only.
// This optional variant expects a test host with only a loopback interface.
// XMPP is routed to the project worker with a local D1 adapter. Never use the public service.
const {app,BrowserWindow,protocol,session}=require('electron')
const {DatabaseSync}=require('node:sqlite')
const {setTimeout:wait}=require('node:timers/promises')
const {mkdtempSync,readFileSync,readdirSync,rmSync}=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const os=require('node:os')
const {protocolHandler}=require('../app/protocol.cjs')
const {transport,GUEST}=require('../app/transport.cjs')
const temp=mkdtempSync(path.join(os.tmpdir(),'mr-shared-'))
app.setPath('userData',temp)
app.commandLine.appendSwitch('mute-audio')
app.commandLine.appendSwitch('disable-background-networking')
protocol.registerSchemesAsPrivileged([{scheme:'retro',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}])
const rtc=process.argv.includes('--loopback-rtc')
if(rtc){
  app.commandLine.appendSwitch('allow-loopback-in-peer-connection')
  app.commandLine.appendSwitch('disable-features','WebRtcHideLocalIpsWithMdns')
}
const entry='retro://client/index.html'
const database=new DatabaseSync(':memory:')
const windows=[],errors=[],packets=[]
const pass='lluvia de septiembre 2011'
async function wire(){
  const [{xmpp},{sqliteD1}]=await Promise.all([
    import('../../check-mac/worker/xmpp.js'),
    import('../../check-mac/scripts/sqlite-d1.mjs')
  ])
  const sql=path.join(__dirname,'../../check-mac/drizzle')
  for(const name of readdirSync(sql).sort())database.exec(readFileSync(path.join(sql,name),'utf8'))
  const db=sqliteD1(database)
  const open=partition=>{
    const relay=transport('',async(url,init)=>{
      assert.equal(url,GUEST+'/http-bind')
      packets.push(init.body)
      return xmpp(new Request('https://xp-worker.test/http-bind',init),db,GUEST)
    })
    const ses=session.fromPartition(partition)
    ses.protocol.handle('retro',protocolHandler(relay))
    ses.setPermissionRequestHandler((_w,_p,done)=>done(false))
    ses.webRequest.onBeforeRequest((req,done)=>{
      const external=!/^(retro:\/\/client\/|blob:|data:)/.test(req.url)
      if(external)errors.push('Solicitud externa bloqueada')
      done({cancel:external})
    })
    return ses
  }
  const first=open('mr-shared')
  return [first,rtc?open('mr-second'):first]
}
async function until(check,label){
  const end=Date.now()+(rtc?18000:10000)
  do{
    if(errors.length)throw Error(errors[0])
    const ok=await check()
    if(ok)return ok
    await wait(70)
  }while(Date.now()<end)
  const state=await Promise.all(windows.map(w=>w.webContents.executeJavaScript(
    "[...document.querySelectorAll('.msn-network,.auth-note,dialog[open],h1')].map(x=>x.innerText.slice(0,140)).join(' · ')")))
  throw Error(label+' · '+packets.length+' BOSH · '+state.join(' | '))
}
async function client(ses,name){
  const win=new BrowserWindow({show:false,width:1120,height:780,webPreferences:{
    session:ses,sandbox:true,nodeIntegration:false,contextIsolation:true,backgroundThrottling:false,spellcheck:false
  }})
  windows.push(win)
  const wc=win.webContents
  wc.setWindowOpenHandler(()=>({action:'deny'}))
  wc.on('console-message',e=>{if(e.level==='error')errors.push(e.message.slice(0,160))})
  wc.on('render-process-gone',()=>errors.push('Terminó el proceso del cliente'))
  await win.loadURL(entry)
  const run=src=>wc.executeJavaScript(src,true)
  await until(()=>run('!!document.querySelector(".login")'),'pantalla de inicio')
  await run(`(()=>{
    if(${rtc}){
      window.BroadcastChannel=undefined
      window.rtcConnected=false
      window.fileCount=0
      window.fileSize=0
      const send=RTCDataChannel.prototype.send
      RTCDataChannel.prototype.send=function(body){
        if(body instanceof ArrayBuffer){window.fileCount++;window.fileSize+=body.byteLength}
        return send.call(this,body)
      }
      window.RTCPeerConnection=class extends RTCPeerConnection{
        constructor(opts){
          super({...opts,iceServers:[]})
          this.addEventListener('connectionstatechange',()=>{
            if(this.connectionState==='connected')window.rtcConnected=true
          })
        }
        async setRemoteDescription(desc){
          const addresses=desc.sdp.split(String.fromCharCode(10)).filter(line=>line.startsWith('a=candidate:')).map(line=>line.split(' ')[4])
          if(!addresses.length||addresses.some(ip=>ip!=='127.0.0.1'&&ip!=='::1'))throw Error('Solo se admite loopback')
          return super.setRemoteDescription(desc)
        }
      }
    }else{
      // Allow the real BroadcastChannel handshake only, never STUN or ICE negotiation.
      // The receiver prepares an idle fallback channel before the probe. Leave it
      // inert, so the test can only complete through the real encrypted tab link.
      window.RTCPeerConnection=class {
        createDataChannel(){return {close(){}}}
        close(){}
        setLocalDescription(){throw Error('No se admite negociación de red en esta prueba')}
      }
      window.fileCount=0
      window.fileSize=0
      const post=BroadcastChannel.prototype.postMessage
      BroadcastChannel.prototype.postMessage=function(packet){
        if(this.name.startsWith('xp-media-')&&packet?.kind==='file'){
          window.fileCount++
          window.fileSize=packet.body?.byteLength
        }
        return post.call(this,packet)
      }
    }
    const form=document.querySelector('.login')
    form.elements.mode.value='shared'
    form.elements.mode.dispatchEvent(new Event('change'))
    form.elements.channel.value=${JSON.stringify(pass)}
    form.elements.nickname.value=${JSON.stringify(name)}
    form.requestSubmit()
  })()`)
  const has=selector=>run('!!document.querySelector('+JSON.stringify(selector)+')')
  const click=selector=>run('document.querySelector('+JSON.stringify(selector)+').click()')
  const friend=other=>run(`[...document.querySelectorAll('.friend')].some(row=>row.title.startsWith(${JSON.stringify(other.name+' <')}))`)
  const send=text=>run(`(()=>{
    const chat=document.querySelector('.chat:not(.minimized)')
    const area=chat.querySelector('textarea')
    area.value=${JSON.stringify(text)}
    area.dispatchEvent(new Event('input',{bubbles:true}))
    chat.querySelector('[data-act=send]').click()
    return area.value
  })()`)
  return {name,run,has,click,friend,send}
}
async function run(){
  const ses=await wire()
  const [a,b]=await Promise.all([client(ses[0],'Luz'),client(ses[1],'Nico')])
  await Promise.all([until(()=>a.friend(b),'presencia de Nico'),until(()=>b.friend(a),'presencia de Luz')])
  for(const who of [a,b]){
    assert.equal(await who.run('document.querySelectorAll(".friend").length'),1)
    assert.equal(await who.run('document.querySelector(".nick b").textContent'),who.name)
  }
  console.log('PASS · dos sesiones en un mismo canal privado y contactos de prueba ocultos')
  await a.click('.friend')
  const text='¿Tomamos mate en Córdoba?',reply='Ya llevo la pava'
  assert.equal(await a.send(text),'')
  await until(()=>b.run(`document.querySelector('.chat .log')?.textContent.includes(${JSON.stringify(text)})`),'mensaje')
  assert.ok(await b.has('.chat.minimized'))
  assert.ok(await b.has('.chat-task.flashing'))
  await b.click('.chat-task.flashing')
  assert.equal(await b.send(reply),'')
  await until(()=>a.run(`document.querySelector('.chat .log')?.textContent.includes(${JSON.stringify(reply)})`),'respuesta')
  assert.ok(packets.length>0&&packets.every(p=>![pass,text,reply].some(secret=>p.includes(secret))))
  console.log('PASS · mensaje entrante, aviso de chat minimizado, respuesta y transporte sin texto visible')
  const view='.chat .who [data-act=getPortrait]'
  const photo='.other .portrait[src^="data:image/jpeg"]'
  const owned='.myavatar .portrait[src^="data:image/jpeg"]'
  const confirm='dialog.portrait-picker [type=submit]'
  const share='dialog.portrait-picker [name=sharePortrait]'
  await a.click('.myavatar')
  await a.run(`(async()=>{
    // Synthetic, non-square source image. No real file or camera is opened.
    const canvas=document.createElement('canvas')
    canvas.width=210;canvas.height=144
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#14b8d4';ctx.fillRect(0,0,210,144)
    ctx.fillStyle='#e72142';ctx.fillRect(75,41,60,62)
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.93))
    const input=document.querySelector('.portrait-picker input[type=file]')
    const upload=new DataTransfer()
    upload.items.add(new File([blob],'mi-imagen-sintetica.jpg',{type:blob.type}))
    input.files=upload.files
    input.dispatchEvent(new Event('change',{bubbles:true}))
  })()`)
  await until(()=>a.has('.portrait-picker .dp-edit:not([hidden]) .dp-preview canvas'),'editor de la foto')
  await a.click('dialog.portrait-picker .dp-use')
  assert.ok(await a.has('.dp-list input[value="14"]:checked'))
  assert.ok(await a.has(share+':not(:checked):not(:disabled)'))
  await a.click(confirm)
  assert.ok(await a.has(owned))
  assert.ok(await a.has('.mine .portrait[src^="data:image/jpeg"]'))
  await wait(1600)
  assert.ok(!await b.has(view)&&!await b.has(photo))
  console.log('PASS · imagen personal local sin oferta hasta que se permita compartirla')

  await a.click('.myavatar')
  await a.click(share)
  await a.click(confirm)
  await until(()=>b.has(view),'oferta de la foto')
  assert.ok(!await b.has(photo))
  await b.click(view)
  assert.ok(await b.has('dialog[open] [type=submit]'))
  await b.click('dialog[open] [data-act=cancel]')
  await wait(350)
  assert.ok(await b.has(view)&&!await b.has(photo))
  assert.equal(await a.run('window.fileCount'),0)
  console.log('PASS · cancelar la invitación no transfiere la miniatura')
  await b.click(view)
  await b.click('dialog[open] [type=submit]')
  await until(()=>b.has(photo),'foto compartida en el receptor')
  const [w,h,r,g,blue]=await b.run(`(async()=>{
    const image=document.querySelector('.other .portrait')
    await image.decode()
    const board=document.createElement('canvas'),ctx=board.getContext('2d')
    ctx.drawImage(image,0,0)
    return [image.naturalWidth,image.naturalHeight,...ctx.getImageData(48,48,1,1).data]
  })()`)
  assert.deepEqual([w,h],[96,96])
  assert.ok(r>190&&g<80&&blue<110,'El centro de la miniatura tiene que conservar el rojo de origen')
  assert.equal(await a.run('window.fileCount'),1)
  const raw=await a.run('document.querySelector(".myavatar .portrait").src.split(",")[1]')
  assert.equal(await a.run('window.fileSize'),Buffer.from(raw,'base64').byteLength+(rtc?0:16),'Longitud de la transferencia JPEG')
  assert.equal(packets.some(p=>p.includes(raw)),false)
  for(const client of [a,b]){
    if(rtc)assert.ok(await client.run('window.rtcConnected && !window.BroadcastChannel'))
    assert.equal(await client.run(`/data:image|mi-imagen-sintetica/.test(JSON.stringify([localStorage,sessionStorage]))`),false)
  }
  assert.equal(packets.some(p=>/mi-imagen-sintetica|data:image|image\/jpeg/.test(p)),false)
  console.log('PASS · JPEG de 96 × 96 por',rtc?'WebRTC loopback':'BroadcastChannel', 'con una sola transferencia y sin persistencia')
  await a.click('.myavatar')
  assert.ok(await a.has(share+':checked'))
  await a.click(share)
  await a.click(confirm)
  await until(async()=>!await b.has(photo)&&!await b.has(view),'revocar el permiso de compartir')
  assert.ok(await a.has(owned))
  await a.click('.myavatar')
  await a.click(share)
  await a.click(confirm)
  await until(()=>b.has(view),'nueva invitación al volver a compartir')
  assert.ok(!await b.has(photo))
  await b.click(view)
  assert.ok(await b.has('dialog[open] [type=submit]'))
  await a.click('.myavatar')
  await a.click('.dp-remove')
  await a.click(confirm)
  await until(async()=>!await b.has(photo)&&!await b.has(view),'retiro de la foto compartida')
  if(await b.has('dialog[open] [type=submit]'))await b.click('dialog[open] [type=submit]')
  await wait(600)
  assert.equal(await a.run('window.fileCount'),1,'La invitación vencida no debe volver a transferir la foto')
  assert.ok(!await a.has(owned))
  assert.ok(!await b.has('img[src^="data:image/jpeg"]'))
  assert.ok(await a.friend(b)&&await b.friend(a))
  console.log('PASS · retirar la foto restaura el retrato predeterminado y conserva la conversación')
  assert.deepEqual(errors,[])
}
app.whenReady().then(run).catch(err=>{
  console.error('FAIL',err,errors)
  app.once('will-quit',()=>app.exit(1))
}).finally(()=>{
  for(const w of windows)if(!w.isDestroyed())w.destroy()
  database.close()
  app.quit()
})
app.on('quit',()=>rmSync(temp,{recursive:true,force:true,maxRetries:3}))

