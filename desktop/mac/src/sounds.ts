import {listenXpVolume, xpVolume} from './volume.js'

const key='eventSounds'
const tones={
  message:{label:'Mensaje recibido',tone:'Mensaje',icon:'2003'},
  online:{label:'Contacto conectado',tone:'Conexión',icon:'online'},
  nudge:{label:'Zumbido',tone:'Zumbido',icon:'nudge'},
}
type Tone=keyof typeof tones
type Choice=Tone|'none'
type Setting={tone:Choice,level:number}
type Bank=Record<Tone,Setting>
type ShowDialog=(id:string,name:string,html:string,done:(values:FormData)=>void)=>HTMLDialogElement
const all=Object.keys(tones) as Tone[]
const known=(value:unknown):value is Tone=>typeof value==='string'&&Object.hasOwn(tones,value)
const original=(event:Tone):Setting=>({tone:event,level:100})
const same=(a:Setting,b:Setting)=>a.tone===b.tone&&a.level===b.level
const silent=(s:Setting)=>s.tone==='none'||s.level===0
const icon=(name:string)=>'<img alt="" draggable="false" src="./assets/extra/'+name+'.png">'

function read():Bank {
  const bank:Bank={message:original('message'),online:original('online'),nudge:original('nudge')}
  try{
    const data=JSON.parse(localStorage.getItem('msn-retro-v1:'+key)||'null')
    for(const event of all){
      const row=data?.[event]
      if(!row||!(known(row.tone)||row.tone==='none'))continue
      if(!Number.isInteger(row.level)||row.level<0||row.level>100)continue
      bank[event]={tone:row.tone,level:row.level}
    }
  }catch{ /* Los archivos de audio nunca se resuelven desde preferencias externas. */ }
  return bank
}
let bank=read()
window.addEventListener('storage',event=>{
  if(event.key===null||event.key==='msn-retro-v1:'+key)bank=read()
})
function effective(event:Tone,gestures:boolean):Setting {
  const value=bank[event]
  // Keep the later edition's preference intact while using a pre-nudge edition.
  return !gestures&&value.tone==='nudge'?original(event):{...value}
}
function play(setting:Setting,done?:(error:boolean)=>void) {
  const audio=new Audio('./assets/original/'+setting.tone+'.wav')
  let ended=false
  const detach=listenXpVolume(gain=>{
    audio.volume=gain*setting.level/100
    audio.muted=audio.volume===0
  })
  const finish=(error:boolean)=>{
    if(ended)return
    ended=true
    detach()
    audio.onended=audio.onerror=null
    done?.(error)
  }
  audio.onended=()=>finish(false)
  audio.onerror=()=>finish(true)
  audio.play().catch(()=>finish(true))
  return {audio,stop:()=>{audio.pause();finish(false)}}
}
export function playEventSound(event:string,enabled:boolean,gestures:boolean){
  if(!enabled||!known(event)||(!gestures&&event==='nudge'))return
  const setting=effective(event,gestures)
  if(!silent(setting)&&xpVolume()>0)play(setting)
}

export function showSounds(id:string,dialog:ShowDialog,gestures:()=>boolean,enabled:()=>boolean,save:(key:string,data:Bank)=>void){
  let current:Tone='message'
  const initial:Bank={message:effective('message',gestures()),online:effective('online',gestures()),nudge:effective('nudge',gestures())}
  const draft=structuredClone(initial)
  let preview:ReturnType<typeof play>|undefined
  const visible=()=>all.filter(event=>event!=='nudge'||gestures())
  const d=dialog(id,'Sonidos de Messenger',`
    <div class="event-guide">${icon('bell')}<div>Seleccioná un evento para cambiar su sonido y ajustar el volumen.</div></div>
    <div class="event-grid">
      <div class="event-columns" aria-hidden="true"><span>Evento</span><span>Sonido</span></div>
      <div role="listbox" aria-label="Eventos de Messenger">
      ${all.map(event=>`<button type="button" role="option" data-event="${event}"><span><i>${icon(tones[event].icon)}</i>${tones[event].label}</span><span></span></button>`).join('')}
      </div>
    </div>
    <fieldset><legend>Sonido del evento</legend>
      <div class="event-sample"><select name="tone" aria-label="Sonido del evento"></select>
        <button type="button" class="xp event-play"><i aria-hidden="true"></i><span>Probar</span></button></div>
      <div class="event-volume"><label for="event-level">Volumen</label><input id="event-level" type="range" min="0" max="100" step="1"><output for="event-level"></output></div>
    </fieldset>
    <div class="event-feedback"><button type="button" class="xp event-reset">Predeterminados</button><small role="status"></small></div>
    <div class="actions"><button type="submit" class="xp primary">Aceptar</button><button type="button" class="xp" data-act="cancel">Cancelar</button></div>`,()=>{
    // Two chats can edit sounds independently. Commit only the touched settings.
    const updated={...bank}
    for(const event of visible())if(!same(draft[event],initial[event]))updated[event]=draft[event]
    bank=updated
    save(key,bank)
  })
  d.classList.add('event-sounds')
  const choices=d.querySelector<HTMLSelectElement>('select[name=tone]')!
  const level=d.querySelector<HTMLInputElement>('#event-level')!
  const output=d.querySelector<HTMLOutputElement>('output')!
  const status=d.querySelector<HTMLElement>('[role=status]')!
  const test=d.querySelector<HTMLButtonElement>('.event-play')!
  const reset=d.querySelector<HTMLButtonElement>('.event-reset')!
  const row=(event:Tone)=>d.querySelector<HTMLButtonElement>('[data-event='+event+']')!
  const feedback=(error=false)=>{
    test.classList.toggle('playing',!!preview)
    test.querySelector('span')!.textContent=preview?'Detener':'Probar'
    status.textContent=error?'No se pudo reproducir el sonido.':
      !xpVolume()?'El volumen general está silenciado.':
      preview?'Reproduciendo…':!enabled()?'Los avisos de Messenger están silenciados.':
      silent(draft[current])?'Evento silenciado.':''
  }
  const stop=()=>preview?.stop()
  const redraw=()=>{
    for(const event of all){
      const el=row(event),setting=draft[event]
      el.hidden=event==='nudge'&&!gestures()
      el.tabIndex=event===current?0:-1
      el.setAttribute('aria-selected',String(event===current))
      const mute=silent(setting)
      el.lastElementChild!.innerHTML=icon(mute?'mute':'sound')+(mute?'Sin sonido':tones[setting.tone as Tone].tone)
    }
    const setting=draft[current]
    level.value=String(setting.level)
    level.disabled=setting.tone==='none'
    output.value=(level.disabled?0:setting.level)+' %'
    level.setAttribute('aria-valuetext',output.value)
    test.disabled=silent(setting)||!xpVolume()
    reset.disabled=visible().every(event=>same(draft[event],original(event)))
    feedback()
  }
  const select=(event:Tone,focus=true)=>{
    stop()
    current=event
    const options=[event,...visible().filter(t=>t!==event)]
    choices.innerHTML=options.map(t=>'<option value="'+t+'">'+tones[t].tone+(t===event?' (original)':'')+'</option>').join('')+
      '<option value="none">(Sin sonido)</option>'
    choices.value=draft[event].tone
    redraw()
    if(focus)row(event).focus({preventScroll:true})
  }
  for(const event of all){
    const item=row(event)
    item.onclick=()=>select(event)
    item.ondblclick=()=>test.click()
    item.onkeydown=e=>{
      const list=visible(),i=list.indexOf(current)
      if(!['ArrowUp','ArrowDown','Home','End','Enter'].includes(e.key))return
      e.preventDefault()
      if(e.key==='Enter'){test.click();return}
      const at=e.key==='Home'?0:e.key==='End'?list.length-1:e.key==='ArrowUp'?i-1:i+1
      select(list[Math.max(0,Math.min(list.length-1,at))])
    }
  }
  choices.onchange=()=>{
    stop()
    if(choices.value==='none'||(known(choices.value)&&visible().includes(choices.value))){
      draft[current].tone=choices.value
      if(choices.value!=='none'&&!draft[current].level)draft[current].level=100
    }
    redraw()
  }
  level.oninput=()=>{
    const v=level.valueAsNumber
    draft[current].level=v
    if(preview){
      if(v===0)stop()
      else preview.audio.volume=xpVolume()*v/100
    }
    redraw()
  }
  test.onclick=()=>{
    if(preview){stop();return}
    if(test.disabled||silent(draft[current]))return
    preview=play(draft[current],error=>{preview=undefined;feedback(error)})
    feedback()
  }
  reset.onclick=()=>{
    for(const event of visible())draft[event]=original(event)
    select(current)
  }
  select(current)
  const off=listenXpVolume(value=>{if(!value)stop();redraw()})
  const doc=d.ownerDocument
  // A different conversation can change edition while this dialog is still open.
  const observer=new MutationObserver(()=>{
    for(const event of all){
      if(!gestures()&&draft[event].tone==='nudge'||same(draft[event],initial[event])){
        initial[event]=effective(event,gestures())
        draft[event]={...initial[event]}
      }
    }
    select(visible().includes(current)?current:'message',false)
  })
  observer.observe(doc.documentElement,{attributes:true,attributeFilter:['data-msn']})
  const cleanup=()=>{observer.disconnect();off();stop();doc.defaultView?.removeEventListener('pagehide',cleanup)}
  doc.defaultView?.addEventListener('pagehide',cleanup,{once:true})
  d.addEventListener('close',cleanup,{once:true})
}
