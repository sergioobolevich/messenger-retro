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
const pass='lluvia de diciembre de 2006'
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
  const first=open('mr-media')
  return [first,rtc?open('mr-second'):first,rtc?open('mr-third'):first]
}
async function until(check,label){
  const end=Date.now()+(rtc?26000:16000)
  do{
    if(errors.length)throw Error(errors[0])
    const ok=await check()
    if(ok)return ok
    await wait(70)
  }while(Date.now()<end)
  const state=await Promise.all(windows.map(w=>w.webContents.executeJavaScript(
    "[...document.querySelectorAll('.msn-network,.auth-note,dialog[open],h1,.msn-attachment,.msn-call,.room-invitation')].map(x=>x.innerText.slice(0,140)).join(' · ')")))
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
        addTrack(){}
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
  const [a,b,c]=await Promise.all([client(ses[0],'Luz'),client(ses[1],'Nico'),client(ses[2],'Mara')])
  const users=[a,b,c]
  await Promise.all(users.flatMap(w=>users.filter(o=>w!==o).map(o=>until(()=>w.friend(o),'presencia de '+o.name))))
  for(const p of users){
    assert.equal(await p.run('document.querySelectorAll(".friend").length'),2)
    await p.run(`(()=>{
      // No se consulta un dispositivo del anfitrión. Generar pistas dentro del renderer aislado.
      const captures=window.captures=[]
      window.localSources=[]
      Object.defineProperty(navigator,'mediaDevices',{value:{
        async getUserMedia(opts){
          const ctx=new AudioContext({sampleRate:48000})
          const sink=ctx.createMediaStreamDestination(), osc=ctx.createOscillator()
          osc.frequency.value=340
          osc.connect(sink)
          osc.start()
          const stream=sink.stream
          const source={ctx,osc,sink}
          if(opts.video){
            const canvas=document.createElement('canvas')
            canvas.width=320;canvas.height=240
            const paint=canvas.getContext('2d')
            let x=0
            source.canvas=canvas
            source.timer=setInterval(()=>{
              paint.fillStyle='#255AD6'
              paint.fillRect(0,0,320,240)
              paint.fillStyle='#fff'
              paint.fillRect(x++%300,10,10,10)
            },50)
            const video=canvas.captureStream(12)
            source.video=video
            stream.addTrack(video.getVideoTracks()[0])
          }
          window.localSources.push(source)
          captures.push(stream)
          return stream
        }
      }})
    })()`)
  }
  console.log('PASS · tres perfiles en el mismo canal, sin dispositivos reales ni red exterior')
  await a.click('.friend[title^="Nico <"]')
  const privateText='Llevá un CD de la banda'
  // El renderer oculto usa ocho segundos de espera. Volver antes de ese
  // plazo debe entregar el mensaje pendiente sin esperar el siguiente sondeo.
  await b.run(`(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true})
    const schedule=window.setTimeout
    window.setTimeout=(cb,ms,...args)=>{
      if(ms===8000){
        window.hiddenPoll=performance.now()
        window.setTimeout=schedule
      }
      return schedule(cb,ms,...args)
    }
  })()`)
  await until(()=>b.run("!!window.hiddenPoll"),'pausa del sondeo al ocultar')
  const sent=()=>packets.filter(p=>p.includes('<message ')).length
  const before=sent()
  await a.send(privateText)
  await until(()=>sent()>=before+2,'mensajes enviados durante la espera')
  assert.ok(!await b.has('.chat-task.flashing'))
  await b.run(`(()=>{
    Object.defineProperty(document,'hidden',{value:false,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
  })()`)
  await until(()=>b.has('.chat-task.flashing'),'mensaje directo')
  assert.ok(await b.run("performance.now()-window.hiddenPoll<7000"))
  await b.run("delete document.hidden")
  console.log('PASS · restaurar la ventana actualiza el chat antes de terminar la espera en segundo plano')
  await b.click('.chat-task.flashing')
  const accept='.chat [data-act=x-accept]', deny='.chat [data-act=x-deny]'
  async function offer(type){
    await a.click('.chat [data-act='+type+']')
    await a.click('dialog[open] [type=submit]')
    await until(()=>b.has(accept),'recibir invitación de '+type)
  }
  for(const type of ['camera','voice']){
    if(type==='camera'){
      await offer(type)
      await b.click(deny)
      await until(()=>a.run("document.querySelector('.log').textContent.includes('rechazó')"),'rechazo de cámara')
      for(const p of [a,b])assert.equal(await p.run('captures.length'),0)
      console.log('PASS · rechazar la invitación no pide cámara ni micrófono')
    }
    await offer(type)
    await b.click(accept)
    for(const p of [a,b]) {
      await until(()=>p.run("!!document.querySelector('.msn-call time:not([hidden])')"),'reloj de llamada '+type+' de '+p.name)
      await until(()=>p.run("document.querySelector('.msn-call time').textContent!=='00:00'"),'duración visible')
      assert.ok(!await p.has('[data-act=x-resume]:not([hidden])'))
      if(type==='camera'){
        await until(()=>p.run("document.querySelector('.msn-call .msn-theirs').videoWidth===320"),'vídeo en directo')
        await p.click('.msn-call [data-act=x-cam]')
        assert.equal(await p.run('captures.at(-1).getVideoTracks()[0].enabled'),false)
        await p.click('.msn-call [data-act=x-cam]')
        assert.equal(await p.run('captures.at(-1).getVideoTracks()[0].enabled'),true)
      }
      await p.click('.msn-call [data-act=x-mic]')
      assert.equal(await p.run('captures.at(-1).getAudioTracks()[0].enabled'),false)
      await p.click('.msn-call [data-act=x-mic]')
      assert.equal(await p.run('captures.at(-1).getAudioTracks()[0].enabled'),true)
    }
    await a.click('.msn-call [data-act=x-stop]')
    for(const p of [a,b]){
      await until(async()=>!(await p.has('.msn-call')),'colgar en '+p.name)
      assert.ok(await p.run('captures.at(-1).getTracks().every(t=>t.readyState==="ended")'))
      assert.ok(await p.run("document.querySelector('.msn-attachment:last-child').textContent.includes('Duración:')"))
      await p.run('localSources.splice(0).forEach(s=>{s.ctx.close();clearInterval(s.timer)})')
    }
    console.log('PASS ·',type,'con duración, silencio, conmutación y cierre de pistas en ambos perfiles')
  }
  await a.click('.chat [data-act=clip]')
  await a.click('.voice-rec .rec-start')
  await until(()=>a.run("document.querySelector('.voice-rec output').textContent==='00:01'"),'captura de voz')
  await a.click('.voice-rec .rec-start')
  await until(()=>a.has('.voice-rec .rec-send:enabled'),'vista previa')
  assert.ok(!await b.has(accept))
  await a.click('.voice-rec .rec-send')
  await until(()=>b.has(accept),'invitación de audio')
  assert.ok(!await b.has('.msn-attachment audio'))
  await b.click(accept)
  await until(()=>b.has('.msn-attachment audio'),'recepción de audio')
  await until(()=>b.run("document.querySelector('.msn-attachment audio').duration>.5"),'decodificación del clip')
  assert.ok(!await c.has('.msn-attachment'))
  await a.run('localSources.splice(0).forEach(s=>s.ctx.close())')
  console.log('PASS · audio sintético recodificado, con vista previa, consentimiento y entrega sólo al destinatario')
  await a.click('.chat [data-act=invite]')
  await a.click('.msn-invite input')
  await a.click('dialog[open] [type=submit]')
  const group='.chat[data-id^=g-]'
  for(const p of [b,c]){
    await until(()=>p.has('[data-act=roomJoin]'),'invitación de grupo a '+p.name)
    await p.click('[data-act=roomJoin]')
    await until(()=>p.has(group),'alta en el grupo')
  }
  await until(()=>a.run(`document.querySelector('${group} .log').textContent.includes('Mara se ha unido')`),'grupo confirmado')
  for(const p of users)assert.ok(!await p.run(`document.querySelector('${group} .log').textContent.includes(${JSON.stringify(privateText)})`))
  const announce='Estamos todos en la misma sala'
  await a.run(`(()=>{
    const chat=document.querySelector('${group}')
    chat.querySelector('textarea').value=${JSON.stringify(announce)}
    chat.querySelector('[data-act=send]').click()
  })()`)
  for(const p of [b,c])await until(()=>p.run(`document.querySelector('${group} .log').textContent.includes(${JSON.stringify(announce)})`),'recibir mensaje grupal')
  await a.click(group+' .tabs [data-act=ink]')
  await a.run(`(()=>{
    const board=document.querySelector('${group} .ink canvas')
    const ctx=board.getContext('2d')
    ctx.fillStyle='#d62584';ctx.fillRect(12,8,48,26)
    board.dataset.dirty='true'
    document.querySelector('${group} [data-act=send]').click()
  })()`)
  for(const p of [b,c])await until(()=>p.has(group+' [data-act=x-accept]'),'solicitud grupal')
  await b.click(group+' [data-act=x-accept]')
  await c.click(group+' [data-act=x-deny]')
  await until(()=>b.has(group+' .media-open img.drawing'),'dibujo recibido')
  assert.ok(await b.run(`(async()=>{
    const img=document.querySelector('${group} .media-open img.drawing')
    await img.decode()
    const ctx=document.createElement('canvas').getContext('2d')
    ctx.drawImage(img,0,0)
    return ctx.getImageData(20,16,1,1).data[0]>195
  })()`))
  await until(()=>a.run(`document.querySelector('${group} .log').textContent.includes('rechazó')`),'rechazo individual')
  assert.ok(!await c.has('.media-open img.drawing'))
  assert.ok(await a.run('fileSize > 0 && fileCount >= 2'))
  for(const p of [b,c])assert.equal(await p.run('fileCount'),0)
  if(rtc)for(const p of [a,b])assert.ok(await p.run('rtcConnected && !window.BroadcastChannel'))
  assert.ok(!packets.some(s=>[privateText,announce,pass,'Dibujo.png','Mensaje de voz','audio/wav','image/png'].some(secret=>s.includes(secret))))
  for (const p of users)assert.equal(await p.run(`JSON.stringify([localStorage,sessionStorage]).includes(${JSON.stringify(announce)})`),false)
  console.log('PASS · conversación grupal sin historial privado, dibujo recibido y rechazado por separado, transporte cifrado')
  await a.click(group+' .caption [data-act=close]')
  for(const p of [b,c]){
    await until(()=>p.run(`document.querySelector('${group} .log').textContent.includes('Luz ha abandonado')`),'salida de la coordinadora')
  }
  const after='La charla sigue entre dos'
  await b.run(`(()=>{
    const chat=document.querySelector('${group}')
    chat.querySelector('textarea').value=${JSON.stringify(after)}
    chat.querySelector('[data-act=send]').click()
  })()`)
  await until(()=>c.run(`document.querySelector('${group} .log').textContent.includes(${JSON.stringify(after)})`),'entrega sin la coordinadora')
  assert.ok(!await a.has(group))
  assert.ok(!packets.some(s=>s.includes(after)))
  console.log('PASS · la salida de quien creó el grupo permite que sigan chateando los demás')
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

