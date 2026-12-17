from pathlib import Path
p=Path('/mnt/data/messenger-retro-0.1.6/mac/src/app.ts');s=p.read_text()
marker='function action(act: string, id: string, val = \'\', a?: HTMLElement) {'
assert marker in s
helpers=r'''/** Catálogo de emoticonos del cliente, sin inventar símbolos ni enviar datos. */
function showClassicEmoticons(id:string){
  const inConversation=!!contact(id)
  const d=dialog(id,'Mis emoticonos',
    '<p>Emoticonos de Messenger. Hacé clic para '+(inConversation?'insertar en el mensaje.':'ver su combinación de teclas.')+'</p>'+
    '<div class="historical-emoticons">'+symbols.map(({shortcut,name},i)=>
      '<button type="button" class="xp" data-symbol="'+i+'" title="'+esc(name)+' ('+esc(shortcut)+')">'+
      orig('emo-'+i)+'<span>'+esc(shortcut)+'</span></button>').join('')+'</div>')
  d.classList.add('historical-assets-dialog')
  d.querySelectorAll<HTMLButtonElement>('[data-symbol]').forEach(b=>b.onclick=()=>{
    if(!inConversation)return
    const symbol=symbols[Number(b.dataset.symbol)]
    if(!symbol)return
    cancel(d.ownerDocument)
    action('insert',id,symbol.shortcut)
  })
}
function showAlertHistory(id:string){
  const content=alertsSeen.length?'<ol class="historical-alert-log">'+alertsSeen.map(item=>
    '<li><time>'+esc(new Date(item.at).toLocaleString('es-AR'))+'</time><b>'+esc(item.name)+'</b><span>'+esc(item.text)+'</span></li>'
  ).join('')+'</ol>':'<p>Todavía no se recibieron avisos durante esta sesión.</p>'
  const d=dialog(id,'Historial de alertas',content+'<p class="historical-note">El historial se descarta al cerrar sesión. No se guarda en el servidor.</p>')
  d.classList.add('historical-assets-dialog')
}
/** Asistente visual de 2005; solicita permisos sólo al probar cada dispositivo. */
function showAudioVideoSetup(id:string,initialStep=0){
  const d=dialog(id,'Configuración de audio y vídeo',
    '<div class="av-setup"><div class="av-step-icons" aria-hidden="true">'+icon('sound')+icon('voice-clip')+icon('phone')+'</div>'+
    '<section><h3 class="av-heading"></h3><div class="av-copy"></div><div class="av-preview"></div><p class="av-feedback" role="status"></p></section></div>'+
    '<div class="actions"><button type="button" class="xp av-back">&lt; Atrás</button><button type="button" class="xp primary av-next">Siguiente &gt;</button>'+btn('cancel','Cancelar','','xp')+'</div>')
  d.classList.add('av-setup-dialog')
  let step=initialStep,stream:MediaStream|undefined
  let busy=false
  const stop=()=>{stream?.getTracks().forEach(t=>t.stop());stream=undefined}
  d.addEventListener('close',stop,{once:true})
  const heading=q('.av-heading',d),copy=q('.av-copy',d),preview=q('.av-preview',d),feedback=q('.av-feedback',d)
  const back=q<HTMLButtonElement>('.av-back',d),next=q<HTMLButtonElement>('.av-next',d)
  const stages=[
    ['Introducción','Este asistente te ayudará a configurar los altavoces, el micrófono y la cámara web. Cerrá otras aplicaciones que estén usando esos dispositivos.'],
    ['Altavoces','Comprobá que los altavoces o auriculares estén encendidos y que el volumen no esté silenciado.'],
    ['Micrófono','Para comprobar el micrófono, pulsá Probar. No se guarda ninguna grabación.'],
    ['Cámara web','Para comprobar tu cámara web, pulsá Mostrar vista previa. Nada se transmite a otro usuario.'],
  ]
  const render=()=>{
    stop()
    feedback.textContent=''
    heading.textContent=stages[step][0]
    copy.textContent=stages[step][1]
    preview.innerHTML=''
    back.disabled=step===0
    next.textContent=step===stages.length-1?'Finalizar':'Siguiente >'
    if(step===1)preview.innerHTML='<button type="button" class="xp av-try">Probar sonido</button>'
    if(step===2)preview.innerHTML='<button type="button" class="xp av-try">Probar micrófono</button>'
    if(step===3)preview.innerHTML='<button type="button" class="xp av-try">Mostrar vista previa</button><video muted playsinline autoplay hidden></video>'
    const b=preview.querySelector<HTMLButtonElement>('.av-try')
    if(b)b.onclick=async()=>{
      if(busy)return
      if(step===1){audio('message');feedback.textContent='Si no escuchaste el sonido, comprobá el volumen del sistema.';return}
      if(!navigator.mediaDevices?.getUserMedia){feedback.textContent='Este equipo no ofrece acceso a los dispositivos desde Messenger.';return}
      busy=true;b.disabled=true
      const camera=step===3
      try{
        stop()
        const result=await navigator.mediaDevices.getUserMedia(camera?{video:true,audio:false}:{video:false,audio:true})
        if(!d.open||step!==(camera?3:2)){result.getTracks().forEach(t=>t.stop());return}
        stream=result
        if(camera){
          const video=q<HTMLVideoElement>('video',d)
          video.srcObject=result;video.hidden=false
          await video.play().catch(()=>{})
          feedback.textContent='La vista previa es local. Se apagará al cerrar el asistente.'
        }else feedback.textContent='El micrófono está disponible. Se apagará al cambiar de paso o cerrar.'
      }catch{feedback.textContent='No se pudo acceder al dispositivo. Revisá los permisos de cámara y micrófono.'}
      finally{busy=false;if(d.open)b.disabled=false}
    }
  }
  back.onclick=()=>{if(step>0){step--;render()}}
  next.onclick=()=>{if(step===stages.length-1){cancel(d.ownerDocument)}else{step++;render()}}
  render()
}
'''
s=s.replace(marker,helpers+'\n'+marker)
p.write_text(s)
