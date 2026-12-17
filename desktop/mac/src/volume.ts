// XP has one output level. Players keep independent faders; muting must never
// pause a track, hang up a call, change microphone capture or reset a game.
const masterKey = 'msn-retro-v1:systemVolume'
const masterListeners = new Set<(gain:number)=>void>()
const masterLimit = (n:number)=>Math.round(Math.min(100, Math.max(0,n)))
function masterRead(){
  try {
    const s = JSON.parse(localStorage.getItem(masterKey)||'null')
    if(Number.isFinite(s?.level))return {level:masterLimit(s.level),muted:s.muted===true}
  } catch {}
  return {level:100,muted:false}
}
let masterState = masterRead()
export const xpVolume = ()=>masterState.muted?0:masterState.level/100
export function listenXpVolume(fn:(gain:number)=>void){
  masterListeners.add(fn)
  fn(xpVolume())
  return ()=>{masterListeners.delete(fn)}
}
let volumePanel:HTMLElement|undefined
const masterSpeaker = ()=>document.querySelector<HTMLButtonElement>('#tray .xp-speaker')
export function drawSpeaker(){
  const el=masterSpeaker()
  if(!el)return
  el.title='Volumen' + (xpVolume()?'':' silenciado')+' ('+masterState.level+' %)'
  el.setAttribute('aria-label',el.title)
  el.setAttribute('aria-haspopup','dialog')
  el.setAttribute('aria-controls','xp-volume')
  el.setAttribute('aria-expanded',String(!!volumePanel&&!volumePanel.hidden))
  el.classList.toggle('is-muted',!xpVolume())
}
function masterUpdate(level:number,muted:boolean,write=true){
  masterState={level:masterLimit(level),muted}
  if(write)try{localStorage.setItem(masterKey,JSON.stringify(masterState))}catch{}
  drawSpeaker()
  for(const fn of masterListeners)try{fn(xpVolume())}catch{}
}
export const isXpMuted=()=>masterState.muted
export function hideVolumePanel(){
  if(volumePanel)volumePanel.hidden=true
  drawSpeaker()
}
export function toggleMasterMute(){masterUpdate(masterState.level,!masterState.muted)}
export function toggleVolumePanel(){
  if(!volumePanel)return
  const pos=masterSpeaker()?.getBoundingClientRect()
  if(pos)volumePanel.style.cssText='left:'+Math.max(0,Math.min(innerWidth-88,pos.left+pos.width/2-43))+'px;bottom:'+(innerHeight-pos.top+6)+'px'
  volumePanel.hidden=!volumePanel.hidden
  drawSpeaker()
  if(!volumePanel.hidden)volumePanel.querySelector('input')!.focus({preventScroll:true})
}
export function installXpVolume(){
  if(volumePanel)return
  const current=masterRead()
  masterUpdate(current.level,current.muted,false)
  const panel=volumePanel=document.createElement('div')
  panel.id='xp-volume'
  panel.setAttribute('role','dialog')
  panel.setAttribute('aria-label','Control de volumen')
  panel.hidden=true
  panel.innerHTML='<label for="xp-master-level">Volumen</label><div class="xp-fader"><input id="xp-master-level" type="range" min="0" max="100" step="1" aria-orientation="vertical"><output for="xp-master-level"></output></div><label><input type="checkbox" id="xp-master-mute">Silencio</label>'
  document.body.append(panel)
  const slider=panel.querySelector('input')!,mute=panel.querySelectorAll('input')[1],readout=panel.querySelector('output')!
  let timer=0
  const hint=()=>{
    readout.classList.add('show')
    clearTimeout(timer)
    timer=window.setTimeout(()=>readout.classList.remove('show'),900)
  }
  const close=hideVolumePanel
  slider.oninput=()=>{masterUpdate(slider.valueAsNumber,false);hint()}
  mute.onchange=()=>masterUpdate(masterState.level,mute.checked)
  listenXpVolume(()=>{
    slider.value=String(masterState.level)
    slider.title=readout.value=masterState.level+' %'
    slider.setAttribute('aria-valuetext',slider.title)
    readout.style.top=(100-masterState.level)+'%'
    mute.checked=masterState.muted
  })
  const inside=(e:Event)=>e.target instanceof Element&&e.target.closest('#xp-volume,.xp-speaker')
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!inside(e))close()},true)
  document.addEventListener('focusin',e=>{if(!panel.hidden&&!inside(e))close()})
  document.addEventListener('wheel',e=>{
    if(!inside(e)||!e.deltaY)return
    e.preventDefault()
    masterUpdate(masterState.level-5*Math.sign(e.deltaY),false)
    if(!panel.hidden)hint()
  },{passive:false})
  document.addEventListener('keydown',e=>{
    if(panel.hidden)return
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();masterSpeaker()?.focus()}
    if(e.target===slider&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();e.stopPropagation()
      masterUpdate(masterState.level+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1),false)
      hint()
    }
  },true)
  window.addEventListener('blur',()=>{if(document.activeElement instanceof HTMLIFrameElement)close()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)close()})
  window.addEventListener('resize',close)
  window.addEventListener('storage',e=>{
    if(e.key===masterKey||e.key===null){const s=masterRead();masterUpdate(s.level,s.muted,false)}
  })

  // Native MSN media are created dynamically. Keep each control's original
  // level and mute separate from the effective value written to the element.
  const selector='.msn-attachment audio,.voice-rec audio,#msn-live-call .msn-theirs'
  const memory=new WeakMap<HTMLMediaElement,{local:number,silent:boolean,output:number,muted:boolean}>()
  function adapt(media:HTMLMediaElement){
    if(!media.matches(selector))return
    const state=memory.get(media)??{local:media.volume,silent:media.muted,output:media.volume,muted:media.muted}
    if(media.volume!==state.output)state.local=media.volume
    if(media.muted!==state.muted)state.silent=media.muted
    const gain=xpVolume()
    try{if(media.volume!==state.local*gain)media.volume=state.local*gain}catch{}
    if(media.muted!==(state.silent||!gain))media.muted=state.silent||!gain
    state.output=media.volume;state.muted=media.muted
    memory.set(media,state)
  }
  for(const kind of ['play','loadedmetadata','volumechange'])document.addEventListener(kind,e=>{
    if(e.target instanceof HTMLMediaElement)adapt(e.target)
  },true)
  listenXpVolume(()=>document.querySelectorAll<HTMLMediaElement>(selector).forEach(adapt))
  new MutationObserver(records=>{
    for(const r of records)for(const node of r.addedNodes)if(node instanceof Element){
      if(node instanceof HTMLMediaElement)adapt(node)
      else node.querySelectorAll<HTMLMediaElement>('audio,video').forEach(adapt)
    }
  }).observe(document.body,{childList:true,subtree:true})
}
