import { tabLink } from './local-peer.js'
import { localCall } from './local-call.js'
import { RetroPeer } from './peer.js'
import type { PeerInfo } from './peer.js'
import { prepareRetroMedia, retroMediaAccept } from './media-safe.js'

type MediaUI = {
  available:(jid:string)=>boolean
  targets:(chat:string)=>string[]
  signal:(jid:string,event:object)=>Promise<boolean>
  name:(jid:string)=>string
  window:(id:string)=>HTMLElement|undefined
  show:(id:string,jid:string,media:string,incoming:boolean,title:string)=>void
  redraw:(id:string)=>void
  applyWall:(chat:string,blob:Blob)=>void
  warn:(s:string)=>void
  button:(action:string,label:string,title:string,style:string,id:string)=>string
  escape:(s:string)=>string
  dialog:(id:string,title:string,body:string)=>HTMLDialogElement
  closeDialog:(doc:Document)=>void
  icon:(name:string)=>string
}
type ExchangeRow = {
  info:PeerInfo
  chat:string
  label:string
  owner:string
  state:'invitation'|'waiting'|'active'|'ready'|'closed'
  note:string
  url?:string
  filename?:string
  bytes?:number
  progress?:number
}
export function messengerExchange(ui:MediaUI) {
  const items=new Map<string,ExchangeRow>()
  const limit=64*1024*1024
  let session=0
  const busy=new Set<string>()
  let voice:{chat:string,cancel:()=>void}|undefined
  let call:{id:string,pane?:HTMLElement,local?:MediaStream,remote?:MediaStream,since?:number,timer?:number}|undefined
  const callType=(i:PeerInfo)=>i.kind==='video-call'||i.kind==='audio-call'
  const roomOf=(info:PeerInfo)=>info.context||info.jid
  const isCurrent=(info:PeerInfo)=>ui.available(info.jid) &&
    (!info.context || (!callType(info) && ui.targets(info.context).includes(info.jid)))
  const labelFor=(info:PeerInfo)=>({
    image:'Imagen',audio:'Audio',drawing:'Dibujo',wallpaper:'Fondo de conversación','video-call':'Videollamada','audio-call':'Llamada de voz',
  })[info.kind]
  const size=(n:number)=>n<1024*1024?Math.ceil(n/1024)+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB'
  const err=(e:unknown)=>e instanceof Error?e.message:'No se pudo completar el envío.'
  const memory=()=>[...items.values()].reduce((n,x)=>n+(x.bytes??(x.info.incoming&&x.state==='active'?x.info.size:0)),0)
  const tooMuch='La sesión tiene demasiados adjuntos. Guardá los que quieras y quitá algunos desde Archivo → Archivos de esta sesión.'
  const link=(act:string,label:string,k:string)=>ui.button('x-'+act,label,label,'link',k)
  const offer=(info:PeerInfo) => {
    const chat=roomOf(info),label=labelFor(info)
    const row:ExchangeRow={chat,info,label,owner:ui.name(info.jid),
      state:info.incoming?'invitation':'waiting',note:''}
    items.set(info.id,row)
    ui.show(chat,info.jid,info.id,info.incoming,label)
    return row
  }
  function store(row:ExchangeRow,blob:Blob,name:string) {
    const reserved=row.info.incoming&&row.state==='active'?row.info.size:0
    if(memory()-reserved+blob.size>limit) throw Error(tooMuch)
    row.url=URL.createObjectURL(blob)
    row.bytes=blob.size
    row.filename=name
  }
  function removeMedia(row:ExchangeRow) {
    if(row.url) URL.revokeObjectURL(row.url)
    row.url=undefined
    row.bytes=0
  }
  const duration=(start:number)=>{
    const seconds=Math.max(0,Math.floor((performance.now()-start)/1000))
    const minutes=Math.floor(seconds/60)
    return String(minutes).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')
  }
  function endCall(id:string) {
    if(!call||call.id!==id)return
    for (const stream of [call.local,call.remote]) stream?.getTracks().forEach(t=>t.stop())
    clearInterval(call.timer)
    const pane=call.pane
    call=undefined
    if(pane){
      pane.querySelectorAll('video,audio').forEach(v=>{(v as HTMLMediaElement).srcObject=null})
      pane.closest('.chat')?.classList.remove('calling','big-camera')
      pane.remove()
    }
  }
  function showStream(info:PeerInfo,stream:MediaStream,local:boolean) {
    const row=items.get(info.id),w=ui.window(info.jid)
    if(!w||!row||!isCurrent(info)||row.state==='closed') {
      stream.getTracks().forEach(t=>t.stop())
      peer.abort(info.id)
      return
    }
    call??={id:info.id}
    if(call.id!==info.id) { peer.abort(info.id);return }
    if(local)call.local=stream
    else call.remote=stream
    let pane=w.querySelector<HTMLElement>('#msn-live-call')
    const video=info.kind==='video-call'
    if(!pane) {
      w.classList.add('calling')
      pane=w.ownerDocument.createElement('div')
      call.pane=pane
      pane.id='msn-live-call'
      pane.className='msn-call'+(video?'':' sound-only')
      pane.innerHTML=`<b>${ui.escape(ui.name(info.jid))}</b>
        ${video?'<video class="msn-theirs" playsinline autoplay></video><video class="msn-self" playsinline autoplay muted></video>':'<audio class="msn-theirs" autoplay></audio>'+ui.icon('phone')}
        <span role="status">Conectando…</span><time hidden aria-label="Duración"></time><div>${link('mic','Silenciar',info.id)}
        ${video?link('cam','Pausar cámara',info.id)+link('resize','Ampliar',info.id):''}
        ${link('resume','Oír',info.id)}${link('stop','Colgar',info.id)}</div>`
      w.querySelector('.client')!.append(pane)
      pane.querySelector<HTMLElement>('[data-act=x-resume]')!.hidden=true
      for(const toggle of pane.querySelectorAll('[data-act=x-mic],[data-act=x-cam]'))toggle.setAttribute('aria-pressed','false')
      row.state='active'
      ui.redraw(row.chat)
    }
    const el=pane.querySelector<HTMLMediaElement>(local?'.msn-self':'.msn-theirs')
    // En WebRTC llegan dos eventos «track» sobre el mismo MediaStream.
    // Volver a asignarlo interrumpiría la reproducción iniciada por el primero.
    if(!el||el.srcObject===stream)return
    el.muted=local
    const resume=pane.querySelector<HTMLElement>('[data-act=x-resume]')!
    if(!local) {
      const label=pane.querySelector('span')!
      const timer=pane.querySelector('time')!
      const ready=()=>{
        const current=call
        if(current?.id!==info.id || current.remote!==stream || row.state==='closed')return
        resume.hidden=true
        if(current.since!==undefined)return
        const start=current.since=performance.now()
        label.textContent=video?'Vídeo en directo':'Llamada en curso'
        timer.hidden=false
        const tick=()=>{timer.textContent=duration(start)}
        tick()
        current.timer=window.setInterval(tick,1000)
        ui.redraw(row.chat)
      }
      // No empezar a contar con la cámara propia ni durante el pedido de permisos.
      el.addEventListener('playing',ready)
    }
    el.srcObject=stream
    el.play().catch(()=>{
      if(!local&&call?.id===info.id&&call.remote===stream&&el.paused)resume.hidden=false
    })
  }
  const peer=new RetroPeer({
    tabLink,localCall,
    signal:ui.signal,
    invite(info) {
      if(!isCurrent(info)||(!callType(info)&&memory()+info.size>limit)) {
        peer.decline(info.id)
        return
      }
      offer(info)
    },
    progress(info,done) {
      const row=items.get(info.id)
      if(!row||row.state==='closed'||row.state==='ready')return
      const pct=Math.min(100,Math.round(100*done/Math.max(1,info.size)))
      if(row.state!=='active') {
        row.state='active'
        ui.redraw(row.chat)
      }
      row.progress=pct
      const value=ui.window(row.chat)?.querySelector<HTMLProgressElement>('[data-transfer="'+info.id+'"] progress')
      if(value)value.value=pct
    },
    async complete(info,blob) {
      const row=items.get(info.id)
      if(!row||row.state==='closed')return false
      if(info.incoming) {
        try {
          if(row.state!=='active'||!isCurrent(info)||info.size!==blob.size||info.mime!==blob.type)throw Error('Contenido inesperado.')
          const ext=info.mime==='image/jpeg'?'jpg':info.mime==='image/png'?'png':'wav'
          const name=labelFor(info)+'-'+info.id.slice(0,8)+'.'+ext
          const safe=await prepareRetroMedia(new File([blob],name,{type:info.mime}),true)
          if(items.get(info.id)!==row||!isCurrent(info)||row.state as string==='closed')return false
          if(info.kind==='wallpaper' && safe.kind!=='image')throw Error('El fondo debe ser una imagen.')
          store(row,safe.blob,name)
          // Aplicar únicamente la copia recodificada en el equipo que aceptó la invitación.
          if(info.kind==='wallpaper')ui.applyWall(row.chat,safe.blob)
        } catch(e) {
          removeMedia(row)
          row.note='Archivo rechazado. '+err(e)
          row.state='closed'
          ui.redraw(row.chat)
          return false
        }
      }
      row.state='ready'
      ui.redraw(row.chat)
      return true
    },
    stream:showStream,
    end(info,reason) {
      const elapsed=call?.id===info.id&&call.since!==undefined?duration(call.since):''
      endCall(info.id)
      const row=items.get(info.id)
      if(!row || row.state==='closed' || row.state==='ready')return
      row.state='closed'
      row.note=(reason||(callType(info)?'La llamada ha finalizado.':'Transferencia finalizada.'))+
        (elapsed?' Duración: '+elapsed+'.':'')
      ui.redraw(row.chat)
    }
  })
  function render(key:string) {
    const r=items.get(key)
    if(!r)return ''
    const {info:i,state,label}=r
    const name=ui.escape(r.owner),file=!callType(i)
    const subject=i.incoming?name:'Vos'
    const type=file?' · '+size(i.size):''
    let status='', preview=''
    if(state==='invitation') {
      const notice=i.kind==='wallpaper' ? 'Al aceptar, la imagen se aplicará como fondo de esta conversación. Se borrará al cerrar sesión.'
        :file?'El archivo se pierde al cerrar sesión.':i.kind==='video-call'?'Usará tu cámara y micrófono.':'Usará tu micrófono.'
      status=link('accept','Aceptar',key)+' '+link('deny','Rechazar',key)+
        '<small>'+notice+' Conexión directa. Tu IP podría ser visible para el contacto.</small>'
    } else if(state==='waiting'||state==='active') {
      const inCall=call?.id===i.id&&call.since!==undefined
      status=(state==='waiting'?'Esperando aceptación…':file?'Transfiriendo…':inCall?'Llamada en curso':'Conectando…')+
        ' '+link('stop',file?'Cancelar':'Colgar',key)
      if(file && state==='active')status+=' <progress max="100" value="'+(r.progress||0)+'"></progress>'
    } else if(state==='closed')status=ui.escape(r.note)
    else status=i.incoming?(i.kind==='wallpaper'?'Fondo aplicado.':'Recibido.'):(r.note||'Enviado.')
    if(r.url) {
      preview=i.kind==='audio'
        ? `<audio controls preload="metadata" src="${r.url}"></audio>`
        : `<button type="button" class="media-open" data-act="x-view" data-val="${key}" aria-label="Ampliar ${label}"><img alt="${label}" class="drawing" src="${r.url}"></button>`
      status+=' '+link('save','Guardar como…',key)
    }
    return `<div class="msn-attachment" data-transfer="${key}"><div>${ui.icon(file?i.kind==='audio'?'voice-clip':i.kind==='drawing'?'pencil':i.kind==='wallpaper'?'mountain':'folder':i.kind==='video-call'?'videocall':'phone')}<b>${subject}${i.incoming?'':' → '+name}</b> · ${label}${type}</div>${preview}<div>${status}</div></div>`
  }
  function targetList(chat:string) {
    return ui.targets(chat).filter(jid=>ui.available(jid))
  }
  async function dispatch(chat:string,file:File,drawing=false,demo=false,wallpaper=false) {
    if(wallpaper && demo){ui.warn('Solo podés compartir fondos con contactos conectados.');return false}
    if(busy.has(chat)) {ui.warn('Esperá a que se prepare el archivo anterior.');return false}
    const generation=session,w=ui.window(chat),targets=targetList(chat)
    if(!w)return false
    busy.add(chat)
    w.classList.add('preparing-file')
    try {
      if(!demo&&!targets.length)throw Error('No hay contactos disponibles para recibir el archivo.')
      if(wallpaper && !/\.(?:jpe?g|png|webp)$/i.test(file.name))throw Error('Elegí una imagen JPG, PNG o WebP para el fondo.')
      const safe=await prepareRetroMedia(file)
      if(generation!==session || w!==ui.window(chat))return false
      if(wallpaper && safe.kind!=='image')throw Error('El fondo debe ser una imagen.')
      const blob=safe.blob,kind=wallpaper?'wallpaper':drawing?'drawing':safe.kind
      if(memory()+blob.size*Math.max(1,targets.length)>limit) throw Error(tooMuch)
      if(demo) {
        const info:PeerInfo={id:crypto.randomUUID(),jid:chat,context:'',kind,mime:blob.type,size:blob.size,incoming:false,name:safe.name}
        const row=offer(info)
        store(row,blob,safe.name)
        row.state='ready'
        row.note='Vista previa de prueba.'
        ui.redraw(chat)
        return true
      }
      let sent=0, failure=''
      for(const jid of targets) {
        try {
          if(!targetList(chat).includes(jid))continue
          const info=peer.send(jid,kind,blob,safe.name,chat===jid?'':chat)
          const row=offer(info)
          store(row,blob,safe.name)
          ui.redraw(chat)
          sent++
        } catch(e){ failure=err(e) }
      }
      if(sent<targets.length) ui.warn(failure||'Uno de los contactos ya no está en la conversación.')
      return !!sent
    } catch(e) { if(generation===session)ui.warn(err(e));return false }
    finally {busy.delete(chat);w.classList.remove('preparing-file')}
  }
  function browse(chat:string,demo:boolean) {
    const input=(ui.window(chat)?.ownerDocument||document).createElement('input')
    input.type='file'
    input.accept=retroMediaAccept
    input.onchange=()=>{const f=input.files?.[0];if(f)void dispatch(chat,f,false,demo)}
    input.click()
  }
  // La grabación de 7.5 dura hasta 15 s. Soltar finaliza la captura local.
  // El envío directo requiere una preferencia explícita, solo para F2 en chats individuales.
  function holdClip(chat:string,demo:boolean,release:AbortSignal,quick=false) {
    if(!release.aborted)record(chat,demo,release,quick)
  }
  function record(chat:string,demo:boolean,hold?:AbortSignal,quick=false) {
    if(voice){ui.warn('Ya hay una grabación en curso.');return}
    if([...items.values()].some(r=>callType(r.info)&&(r.state==='waiting'||r.state==='active'))) {
      ui.warn('Terminá la llamada antes de grabar un clip de voz.')
      return
    }
    const mime=window.MediaRecorder && ['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4']
      .find(m=>MediaRecorder.isTypeSupported(m))
    if(!navigator.mediaDevices?.getUserMedia||!mime){
      ui.warn('El navegador no permite grabar audio aquí. Podés elegir un archivo de audio.')
      return
    }
    const box=ui.dialog(chat,'Clip de voz',`<div class="voice-rec">${ui.icon('voice-clip')}<b>Clip de voz</b>
      <p role="status">Grabá hasta 15 segundos. Podés escucharlo antes de enviarlo.</p>${demo?'':'<small>La conexión directa para enviarlo puede revelar tu IP al contacto.</small>'}
      <output>00:00</output><audio controls hidden></audio>
      <div><button type="button" class="xp rec-start">Grabar</button> <button type="button" class="xp rec-send" disabled>Enviar</button></div></div>`)
    const panel=box.querySelector<HTMLElement>('.voice-rec')!,status=panel.querySelector('p')!
    const start=panel.querySelector<HTMLButtonElement>('.rec-start')!,send=panel.querySelector<HTMLButtonElement>('.rec-send')!
    const output=panel.querySelector('output')!,preview=panel.querySelector('audio')!
    const maxMs=15000
    const ext=mime.includes('webm')?'webm':mime.includes('ogg')?'ogg':'m4a'
    const time=(ms:number)=>'00:'+String(Math.floor(Math.min(ms,maxMs)/1000)).padStart(2,'0')
    let url='',clip:File|undefined,endCapture:((save:boolean,msg?:string)=>void)|undefined
    const clearPreview=()=>{
      clip=undefined
      send.disabled=true
      preview.pause()
      preview.hidden=true
      if(url){
        preview.removeAttribute('src')
        URL.revokeObjectURL(url)
        url=''
      }
    }
    const cleanup=()=>{
      if(voice?.cancel===cleanup)voice=undefined
      endCapture?.(false)
      clearPreview()
    }
    const current=()=>box.open&&voice?.cancel===cleanup
    voice={chat,cancel:cleanup}
    box.addEventListener('close',cleanup,{once:true})

    async function begin(signal?:AbortSignal){
      const document=box.ownerDocument, window=document.defaultView!
      if(!current()||endCapture||signal?.aborted)return
      let stream:MediaStream|undefined,rec:MediaRecorder|undefined,timer=0,deadline=0,since=0
      const chunks:Blob[]=[]
      const discard='Grabación cancelada. Podés volver a intentarlo.'
      const retry='No se pudo grabar. Revisá el permiso del micrófono y el formato del navegador.'
      const cancel=()=>stop(false)
      const hidden=()=>{if(document.hidden)cancel()}
      let direct=false
      const release=()=>{
        if(endCapture!==stop||rec?.state!=='recording'){stop(false);return}
        const confirm=signal?.reason==='release'
        direct=!!(confirm&&quick&&document.hasFocus()&&!document.hidden&&performance.now()-since>=250)
        stop(confirm)
      }
      const free=()=>{
        window.clearInterval(timer)
        window.clearTimeout(deadline)
        signal?.removeEventListener('abort',release)
        window.removeEventListener('blur',cancel)
        window.removeEventListener('pagehide',cancel)
        document.removeEventListener('visibilitychange',hidden)
        stream?.getTracks().forEach(t=>t.stop())
        stream=undefined
      }
      function stop(save:boolean,msg=discard){
        if(endCapture!==stop)return
        const active=rec?.state==='recording'?rec:undefined
        if(active){
          output.textContent=time(performance.now()-since)
          start.disabled=true
          active.stop()
        }
        free()
        if(save&&active)return // onstop arma la vista previa tras el último paquete.
        endCapture=undefined
        if(current()){
          start.disabled=false
          start.textContent='Grabar'
          output.textContent=time(0)
          status.textContent=save?'Soltaste antes de empezar. Pulsá Grabar para volver a intentarlo.':msg
        }
      }
      clearPreview()
      endCapture=stop
      start.disabled=true
      output.textContent=time(0)
      status.textContent='Esperando permiso para usar el micrófono…'
      signal?.addEventListener('abort',release,{once:true})
      window.addEventListener('blur',cancel)
      window.addEventListener('pagehide',cancel)
      document.addEventListener('visibilitychange',hidden)
      try{
        const input=await navigator.mediaDevices.getUserMedia({audio:true})
        // El permiso puede llegar después de soltar, cerrar sesión o volver a grabar.
        if(!current()||endCapture!==stop||signal?.aborted){
          input.getTracks().forEach(t=>t.stop())
          cancel()
          return
        }
        stream=input
        rec=new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:64000})
        rec.ondataavailable=e=>{if(e.data.size&&endCapture===stop)chunks.push(e.data)}
        rec.onerror=()=>stop(false,retry)
        rec.onstop=()=>{
          if(endCapture!==stop)return
          free()
          endCapture=undefined
          if(!current())return
          clip=new File(chunks,'Mensaje de voz.'+ext,{type:mime})
          start.disabled=false
          start.textContent='Volver a grabar'
          if(!clip.size){status.textContent='No se registró audio.';return}
          if(direct&&document.hasFocus()&&!document.hidden&&current()){
            send.disabled=false
            send.click()
            return
          }
          preview.src=url=URL.createObjectURL(clip)
          preview.hidden=false
          status.textContent='Escuchá tu mensaje o pulsá Enviar.'
          send.disabled=false
        }
        rec.start()
        since=performance.now()
        status.textContent=signal&&quick?'Grabando… Soltá F2 para enviar. Esc cancela.':signal?'Grabando… Soltá para terminar. Máximo 15 segundos.':'Grabando… Máximo 15 segundos.'
        timer=window.setInterval(()=>{output.textContent=time(performance.now()-since)},200)
        deadline=window.setTimeout(()=>stop(true),maxMs)
        start.textContent='Detener'
        start.disabled=false
      }catch{stop(false,retry)}
    }
    start.onclick=()=>{if(endCapture)endCapture(true);else void begin()}
    send.onclick=()=>{
      if(!clip||!current()||send.disabled)return
      const file=clip
      send.disabled=true
      ui.closeDialog(box.ownerDocument)
      void dispatch(chat,file,false,demo)
    }
    if(hold)void begin(hold)
  }
  function library(id:string) {
    const rows=[...items.values()].filter(row=>row.url)
    ui.dialog(id,'Archivos de esta sesión','<p>Guardá lo que quieras conservar antes de cerrar sesión. Al salir se elimina la copia temporal.</p>'+
      (rows.some(row=>row.info.kind==='wallpaper')?'<p>Si usás una imagen como fondo, quitar el archivo no borra el fondo. Podés quitarlo desde la conversación o cerrar sesión.</p>':'')+'<div class="msn-files">'+
      (rows.map(r=>`<div>${ui.icon(r.info.kind==='audio'?'voice-clip':'folder')} <b>${ui.escape(r.owner)}</b> · ${r.info.incoming?'Recibido':r.state==='ready'?(r.note?'Vista previa':'Enviado'):r.state==='closed'?'Sin enviar':'En espera'}<br>${ui.escape(r.filename||r.label)} · ${size(r.bytes||0)}<br>${link('save','Guardar como…',r.info.id)} ${link('remove','Quitar',r.info.id)}</div>`).join('')||'<p>No hay archivos en esta sesión.</p>')+'</div>')
  }
  function action(act:string,key:string,button?:HTMLElement) {
    const r=items.get(key)
    if(!r)return
    if(act==='accept' && r.state==='invitation') {
      if(!isCurrent(r.info)){peer.decline(key);return}
      if(callType(r.info)&&voice){ui.warn('Cerrá primero la grabación del clip de voz.');return}
      if(!callType(r.info)&&memory()+r.info.size>limit){ui.warn(tooMuch);return}
      r.state='active'
      ui.redraw(r.chat)
      peer.accept(key)
    }
    if(act==='deny'&&r.state==='invitation')peer.decline(key)
    if(act==='stop')peer.abort(key)
    if(act==='save'&&r.url&&r.filename) {
      const doc=ui.window(r.chat)?.ownerDocument||document
      const a=doc.createElement('a')
      a.download=r.filename
      a.href=r.url
      doc.body.append(a)
      a.click()
      a.remove()
    }
    if(act==='view' && r.url) ui.dialog(r.chat,r.label,`<img class="msn-large" alt="${r.label}" src="${r.url}">${link('save','Guardar como…',key)}`).classList.add('msn-viewer')
    if(act==='remove'&&r.url) {
      if(r.state==='active'||r.state==='waiting')peer.abort(key)
      removeMedia(r)
      r.state='closed'
      r.note='Se quitó el archivo de esta sesión.'
      ui.redraw(r.chat)
      library('main')
    }
    if(!button||call?.id!==key)return
    if(act==='mic'||act==='cam') {
      const mic=act==='mic'
      const tracks=mic?call.local?.getAudioTracks():call.local?.getVideoTracks()
      if(!tracks?.length)return
      const enabled=!tracks[0].enabled
      tracks.forEach(t=>t.enabled=enabled)
      button.textContent=mic?(enabled?'Silenciar':'Activar voz'):(enabled?'Pausar cámara':'Activar cámara')
      button.title=button.textContent
      button.setAttribute('aria-label',button.title)
      button.setAttribute('aria-pressed',String(!enabled))
    }
    if(act==='resize') {
      button.textContent=ui.window(r.chat)?.classList.toggle('big-camera')?'Reducir':'Ampliar'
      button.title=button.textContent
      button.setAttribute('aria-label',button.textContent)
    }
    if(act==='resume')void ui.window(r.chat)?.querySelector<HTMLMediaElement>('#msn-live-call .msn-theirs')?.play().then(()=>{button.hidden=true}).catch(()=>ui.warn('No se pudo reproducir el audio.'))
  }
  return {
    browse,dispatch,render,action,record,holdClip,library,
    call(jid:string,video:boolean) {
      try {
        if(!ui.available(jid))throw Error('El contacto no está disponible.')
        if(voice)throw Error('Cerrá primero la grabación del clip de voz.')
        offer(peer.call(jid,video))
      } catch(e){ui.warn(err(e))}
    },
    receive(jid:string,e:unknown) {peer.receive(jid,e)},
    drop(jid:string) {peer.drop(jid)},
    close(chat:string,erase=false) {
      if(voice?.chat===chat)voice.cancel()
      for (const r of items.values()) if(r.chat===chat) {
        if(callType(r.info)||r.info.context||erase)peer.abort(r.info.id)
        if(erase) {removeMedia(r);items.delete(r.info.id)}
      }
    },
    pause(){
      session++
      voice?.cancel()
      peer.clear()
    },
    clear() {
      session++
      busy.clear()
      voice?.cancel()
      if(call)endCall(call.id)
      for(const r of items.values())removeMedia(r)
      items.clear()
      peer.clear()
    }
  }
}
