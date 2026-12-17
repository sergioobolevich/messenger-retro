import { deploymentOrigin } from './deployment.js'
import {getUiLocale,setUiLocale,installUiLanguage} from './i18n.js'
import {findMessages} from './find-chat.js'
import {tools75,developerTools,createCallButtonGuard} from './historical-75.js'
import {renderRoster,showRosterMenu} from './roster-view.js'
import {portraitImage,showPortrait} from './portrait.js'
import {sharedPortrait} from './shared-portrait.js'
import {hookupInk,erase,finishInk,snapshotInk,type InkDraft} from './handwriting.js'
import {playEventSound,showSounds} from './sounds.js'
import { desktop, present, transferView, closeView, controlView, pendingWindows, idFor, updateMenus, popupMenu, keepWindowOnTop, type NativeMenus } from './desktop.js'
import { runWink, stopWink, preloadWink, refreshWinkSounds } from './wink-player.js'
import { drawSpeaker, installXpVolume, toggleVolumePanel, toggleMasterMute, isXpMuted, hideVolumePanel } from './volume.js'
import { liveListOptions, liveListRender } from './live-layout.js'
import { updateComposer } from './composer.js'
import { ConversationWalls, msnWallNames, isMsnWall } from './walls.js'
import { messengerEdition, messengerEditions, messengerAction, msnToolbarLabel, msnStatusName, msnColors, msnFonts, encodeMsnFont, decodeMsnFont, msnCanBuzz, msnAddContactPlacement } from './editions.js'
import { prepareRetroMedia } from './media-safe.js'
import { roomAddress, Switchboard } from './rooms.js'
import { messengerExchange } from './exchange.js'
import { XpXmpp, xpChannel } from './xmpp.js'
import { symbols } from './emoticons.js'
import { labels, initialContacts, defaultProfile, DemoTransport } from './model.js'
import type { Contact, Presence, Message, Profile } from './model.js'
import { installAuthorEgg, authorUrl } from './firma.js'

const desk = document.querySelector<HTMLElement>('#desk')!
const bar = document.querySelector<HTMLElement>('#bar')!
installUiLanguage()
installAuthorEgg()
const q = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) =>
  root.querySelector<T>(s)!
const all = (s: string, root: ParentNode = document) => Array.from(root.querySelectorAll<HTMLElement>(s))
function esc(s: unknown = '') {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
const file = (p:string)=>'./assets/'+p
const pic = (p: string, cl = '', alt = '') =>
  `<img draggable="false" referrerpolicy="no-referrer" class="${cl}" ${p.startsWith('apps/') ? `data-game-icon="${p.split('/')[1].split('.')[0]}"` : ''} alt="${esc(alt)}" src="${file(p)}">`
const icon = (n: string, cl = '') => pic('extra/' + n + '.png', cl)
const orig = (n: string, cl = '') => pic('original/' + n + '.png', cl)
let portrait='',sharePortrait=false
const av = (n:number,jid=''):string => {
  const custom=jid?photos.get(jid)?.src:n===14?portrait:''
  if(custom&&portraitImage(custom))return portraitImage(custom)
  return n === 12
    ? icon('avatar-butterfly', 'portrait')
    : n === 13
      ? icon('avatar-mobile', 'portrait')
      : n > 0 && n <= 11
        ? icon('avatar-' + n, 'portrait')
        : orig('avatar-default', 'portrait')
}
const presence = (s: Presence) =>
  icon(
    ({ phone: 'busy', lunch: 'away', brb: 'away', invisible: 'offline' } as Record<string, string>)[s] || s,
    'presence',
  )
const btn = (act: string, label: string, title = '', cl = '', val = '') =>
  `<button type="button" class="${cl}" data-act="${act}" data-val="${esc(val)}" ${title ? 'title="' + esc(title) + '" aria-label="' + esc(title) + '"' : ''}>${label}</button>`
const arrow = '<i class="down"></i>'
const single=false, mobile=()=>false
const key = 'msn-retro-v1:'
let warned = false
function load<T>(k: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key + k) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
function save(k: string, v: unknown) {
  try {
    localStorage.setItem(key + k, JSON.stringify(v))
  } catch {
    if (!warned) {
      warned = true
      notify('Messenger', 'No se pudo guardar. Los cambios durarán hasta cerrar la ventana.')
    }
  }
}
let edition = messengerEdition(load('edition','msn75'))
document.documentElement.dataset.msn=edition.skin
document.documentElement.dataset.msnRevision=edition.id
document.documentElement.dataset.platform=desktop?.windows?'win':'mac'
let newsView=load('newsView',false), tabPreference=load('tabsEnabled',true)
const showTabs=()=>edition.tabbed&&tabPreference
const msnScenes=[
  ['Cielo','radial-gradient(ellipse at 20% 80%,#fbffff 0,transparent 44%),linear-gradient(160deg,#90cff6,#c1eafc 50%,#69bddd)'],
  ['Pradera','url("'+file('desktop/bliss.jpg')+'")'],
  ['Aurora','radial-gradient(ellipse at 65% 160%,transparent 48%,#c0ef93 54%,transparent 65%),linear-gradient(110deg,#279fb9,#8ce9e3,#67afb8)'],
  ['Atardecer','radial-gradient(circle at 67% 60%,#ffefb9 5%,transparent 22%),linear-gradient(175deg,#998ecf,#f5abb5 62%,#ffd284)'],
  ['Lavanda','url("'+file('extra/bg-343.jpg')+'")'],
  ['Corazones','url("'+file('extra/bg-342.jpg')+'")']
]
const sceneNumber=(v:unknown)=>Number.isInteger(v)&&msnScenes[v as number]?v as number:0
const statusName=(p:Presence)=>msnStatusName(edition.index,p,labels[p])
const msnTints=new Map<string,number>()
const buzzSent=new Map<string,number>()
// Los avisos de la sesión viven únicamente en memoria, como la pestaña de alertas original.
const alertsSeen:{at:number,name:string,text:string}[]=[]
const onTopWindows=new Set<string>()
const callButtonGuard=createCallButtonGuard()
const outgoingFmt=new Map<string,string>()
const incomingFmt=new Map<string, Partial<Style>>()
const tintKey=(id:string)=>edition.tintLive?'all':id
function applyMsnTint(win:HTMLElement){
  const key=tintKey(win.dataset.id||'')
  const enabled=edition.tintLive||edition.tintChat&&win.classList.contains('chat')
  const tint=enabled?msnColors[msnTints.get(key)??load('tint:'+key,0)]?.[1]:''
  win.classList.toggle('msn-tinted',!!tint)
  if(tint)win.style.setProperty('--msn-tint',tint)
  else win.style.removeProperty('--msn-tint')
}
const msnStates=():Presence[]=>statuses.filter(s=>!edition.scenes||['online','busy','away','invisible'].includes(s))
const msnCaption=()=>edition.live||edition.index<3||edition.id.startsWith('win')?edition.brand:'Messenger'
function msnMainLook(main:HTMLElement){
  main.setAttribute('aria-label',title('main'))
  document.title=title('main')
  q('header strong',main).textContent=title('main')
  q('.brand span',main).textContent=msnCaption()
  q('.brand span',main).title=edition.name
  main.dataset.myStatus=profile.status
  applyMsnTint(main)
  q('.login .as',main)?.classList.toggle('unavailable-era',!edition.choosePresence)
  q('.brand [data-act=sort]',main)?.classList.toggle('unavailable-era',edition.index<3)
  q('.roster [data-act=avatar]',main)?.classList.toggle('unavailable-era',edition.classic)
  const status=q<HTMLSelectElement>('.login select[name=status]',main)
  if(status){
    const value=status.value
    status.innerHTML=msnStates().map(s=>`<option value="${s}">${statusName(s)}</option>`).join('')
    status.value=msnStates().includes(value as Presence)?value:'away'
  }
  const pane=q('.client',main),brand=q('.brand',main)
  all('.brand [data-act=tint],.classic-actions,.scene-edit,.news-toggle,.msn-news',main).forEach(x=>x.remove())
  main.classList.toggle('news-open',signed&&edition.tabbed&&newsView&&!mobile())
  if(!signed)return
  // En MSN 7.0 y anteriores, Agregar un contacto estaba debajo del roster.
  // 7.5 lo trasladó arriba, junto a la búsqueda (cambio documentado en 2005).
  q('.bottom-add',main)?.remove()
  const addTop=q<HTMLElement>('.find [data-act=add]',main)
  const addBottom=msnAddContactPlacement(edition.index)==='bottom'
  addTop?.classList.toggle('unavailable-era',addBottom)
  if(addBottom)q('.roster',main).insertAdjacentHTML('afterend',
    '<div class="bottom-add">'+btn('add',icon('add-contact')+' Agregar un contacto','Agregar un contacto')+'</div>')
  liveListOptions(main,edition.id,listContacts)
  if(edition.tintLive)brand.insertAdjacentHTML('beforeend',btn('tint',icon('small-paint'),'Cambiar el color de Messenger','brand-color'))
  if(['msn35','msn36'].includes(edition.id)){
    const mail=q('.profile .quick [data-act=inbox]',main)
    if(mail)mail.innerHTML=icon('mail')+' Hotmail (0)'
  }
  if(edition.classic){
    const actions=[['add','add-contact','Agregar','Agregar un contacto'],['choose','2003','Enviar','Enviar un mensaje'],
      ['status','online','Estado','Cambiar de estado'],['inbox','mail','Correo','Ver mi correo']]
    brand.insertAdjacentHTML('afterend','<div class="classic-actions"><b>Deseo…</b>'+actions.map(([k,i,s,n])=>
      btn(k,icon(i)+'<span>'+(edition.index<3?s:n)+'</span>',n)).join('')+'</div>')
  }
  for(const el of all('.personal,.quick .music,.myavatar',pane))
    el.classList.toggle('unavailable-era',el.classList.contains('myavatar')?edition.classic:!edition.personal)
  if(edition.scenes){
    const profileBox=q('.profile',pane)
    profileBox.style.setProperty('--msn-scene',msnScenes[sceneNumber(profile.scene)][1])
    profileBox.insertAdjacentHTML('beforeend',btn('scene',icon('small-paint'),'Cambiar escena','scene-edit'))
  }
  if(edition.tabbed){
    brand.insertAdjacentHTML('beforeend',btn('news',newsView?'Compacta':'Novedades',newsView?'Cambiar a vista compacta':'Ver novedades','news-toggle'))
    if(newsView)q('.roster',pane).insertAdjacentHTML('afterbegin','<div class="msn-news"></div>')
  }
}
function newsList(){
  const news=q('.main .msn-news')
  if(!news)return
  news.innerHTML='<h3>Novedades</h3>'+activeList().filter(c=>!c.blocked&&c.status!=='offline').map(c=>
    btn('open',av(c.avatar,c.id)+'<span><b>'+esc(c.name)+'</b><small>'+statusName(c.status)+'</small>'+rich(c.personal)+'</span>',c.name,'news-person',c.id)
  ).join('')
}
function msnChatLook(w:HTMLElement){
  if(!q('.toolbar',w))return
  for(const b of all('.toolbar button,.format button,.showAv,.toggleAv',w))
    b.classList.toggle('unavailable-era',!messengerAction(edition.index,b.dataset.act||''))
  if(edition.index<7)w.classList.remove('msn-frameless')
  applyMsnTint(w)
  for(const b of all('.toolbar>button',w)){
    const a=b.dataset.act||''
    if(a==='game'&&edition.index<9)b.classList.add('unavailable-era')
    b.title=msnToolbarLabel(edition.index,a)
    q('span',b).innerHTML=b.title+(['camera','game','activities'].includes(a)?arrow:'')
  }
  q('.tabs',w).classList.toggle('unavailable-era',!edition.handwriting)
  const area=q<HTMLTextAreaElement>('textarea',w)
  if(!edition.handwriting&&area.hidden){
    area.hidden=false
    q('.ink',w).hidden=true
    all('.tabs button',w).forEach(b=>b.classList.toggle('selected',b.dataset.act==='text'))
  }
  if(!edition.gestures)stopWink(w)
  if(!showTabs())q('.msn-tabs',w)?.remove()
}
function tabWindows(){
  return [...frames.entries()].filter(([,w])=>w.classList.contains('chat')&&q('.toolbar',w))
}
function updateMsnTabs(){
  if(!showTabs())return
  const chats=tabWindows()
  for(const [id,w] of chats){
    let tabs=q('.msn-tabs',w)
    if(chats.length<2){tabs?.remove();continue}
    if(!tabs){
      q('.toolbar',w).insertAdjacentHTML('beforebegin','<div class="msn-tabs" role="tablist" aria-label="Conversaciones"></div>')
      tabs=q('.msn-tabs',w)
    }
    const signature=JSON.stringify(chats.map(([k])=>[k,title(k),unread.has(k)]))
    if(tabs.dataset.order===signature)continue
    tabs.dataset.order=signature
    tabs.innerHTML=chats.map(([k])=>{
      const label=contact(k)?.name||'Conversación'
      const selected=k===id
      return '<span class="tab-pair'+(selected?' selected':'')+(unread.has(k)?' waiting':'')+'">'+
        btn('msnTab','<span data-i18n-ignore>'+esc(label)+'</span>',label,'msn-tab'+(selected?' active':'')+(unread.has(k)?' unread':''),k)
          .replace('<button','<button role="tab" aria-selected="'+selected+'"')+
        btn('closeTab','×','Cerrar conversación con '+label,'msn-tab-close',k)+'</span>'
    }).join('')
    const chosen=q('.active',tabs)
    if(chosen&&tabs.isConnected){
      const parent=chosen.parentElement!
      if(parent.offsetLeft<tabs.scrollLeft)tabs.scrollLeft=parent.offsetLeft
      else if(parent.offsetLeft+parent.offsetWidth>tabs.scrollLeft+tabs.clientWidth)tabs.scrollLeft=parent.offsetLeft+parent.offsetWidth-tabs.clientWidth
    }
  }
}
// No restaurar ni marcar como leídos al recibir mensajes o al cambiar la apariencia.
function groupMsnChats(to:HTMLElement){
  if(desktop||!to.classList.contains('chat'))return
  const others=tabWindows().map(([,w])=>w).filter(w=>w!==to&&!w.classList.contains('minimized'))
  const from=others.sort((a,b)=>Number(b.style.zIndex)-Number(a.style.zIndex))[0]
  if(!from)return
  for(const prop of ['width','height','left','top'] as const)to.style[prop]=from.style[prop]
  to.dataset.moved='yes'
  to.classList.toggle('maximized',from.classList.contains('maximized'))
  for(const w of others)w.classList.add('minimized')
}
function selectMsnTab(id:string,other:string){
  const from=frames.get(id),to=frames.get(other)
  if(!showTabs()||!from||!to||from===to||!to.classList.contains('chat'))return
  focusWin(other)
  q('textarea',to)?.focus()
}
function chooseMsnScene(){
  const d=dialog('main','Cambiar escena','<p>Elegí la escena que van a ver tus contactos en Windows Live Messenger.</p><div class="msn-scenes">'+
    msnScenes.map(([n],i)=>`<label><input type="radio" name="scene" value="${i}" ${i===profile.scene?'checked':''}><i></i>${n}</label>`).join('')+'</div>'+ok(),
    f=>{profile.scene=sceneNumber(Number(f.get('scene')));persistProfile();refresh()})
  all('.msn-scenes i',d).forEach((e,i)=>e.style.backgroundImage=msnScenes[i][1])
}
function changeMsnEdition(id:string){
  edition=messengerEdition(id)
  document.documentElement.dataset.msn=edition.skin
document.documentElement.dataset.msnRevision=edition.id
  for(const w of frames.values()){w.ownerDocument.documentElement.dataset.msn=edition.skin;w.ownerDocument.documentElement.dataset.msnRevision=edition.id}
  if(edition.scenes&&!msnStates().includes(profile.status))profile.status='away'
  if(liveEnabled&&signed){live.update(publicProfile());syncPhotos()}
  const main=frames.get('main')
  if(main&&!signed)msnMainLook(main)
  for(const [,w] of tabWindows())msnChatLook(w)
  if(desktop)reconcileTabs()
  else if(showTabs()){
    const current=tabWindows().map(([,w])=>w).filter(w=>!w.classList.contains('minimized'))
      .sort((a,b)=>Number(b.style.zIndex)-Number(a.style.zIndex))[0]
    if(current)groupMsnChats(current)
  }
  refresh()
}
function showMsnOptions(id:string){
  q('#toast')?.remove()
  desktop?.dismiss()
  const apply=(f:FormData)=>{
    const chosenLanguage=f.get('uiLanguage')
    if(chosenLanguage==='es'||chosenLanguage==='en')setUiLocale(chosenLanguage)
    const delay=Number(f.get('idleAfter'))
    idleMinutes=f.has('idleEnabled')&&idleChoices.includes(delay)?delay:0
    save('idleMinutes',idleMinutes)
    if(!idleMinutes&&automatic)applyIdle('online')
    sound=f.has('sound')
    autoWinks=f.has('autoWinks')
    releaseClip=f.has('releaseClip')&&messengerAction(messengerEdition(String(f.get('edition'))).index,'clip')
    if(!autoWinks)unplayed.clear()
    refreshWinkSounds()
    shake=f.has('shake')
    alerts=f.has('alerts')
    markContacts=f.has('markContacts')
    showMessageBody=f.has('showMessageBody')
    if(!privateChannel && !phoneActive)keepDemoText=f.has('keepDemoText')
    if(!showMessageBody||!alerts)desktop?.dismiss()
    autoReply=f.has('auto')
    tabPreference=f.has('tabsEnabled')
    for(const [k,v] of Object.entries({sound,autoWinks,shake,alerts,markContacts,showMessageBody,keepDemoText,autoReply,tabsEnabled:tabPreference}))save(k,v)
    if(!autoReply){
      demo.disconnect()
      typing.clear()
      if(signed&&!otherUsers.size&&!phoneActive){
        demo.connect(profile.email,'')
        demo.setPresence(profile.status,profile.personal)
        demo.scheduleArrivals()
      }
    }
    const value=messengerEdition(String(f.get('edition'))).id
    save('edition',value)
    changeMsnEdition(value)
  }
  const groups=[...new Set(messengerEditions.map(v=>v.family))]
  const d=dialog(id,'Opciones de Messenger',`<div class="pref-tabs" role="tablist">
    <button type="button" role="tab" aria-selected="true">Apariencia</button>
    <button type="button" role="tab" aria-selected="false">Sonidos y avisos</button><button type="button" role="tab" aria-selected="false">Mensajes</button>
    <button type="button" role="tab" aria-selected="false">Personal</button></div>
    <div class="pref-page" role="tabpanel">
    <label for="msn-edition">Versión de Messenger</label>
    <select name="edition" id="msn-edition">${groups.map(g=>'<optgroup label="'+g+'">'+messengerEditions.filter(v=>v.family===g)
      .map(v=>'<option value="'+v.id+'" '+(v.id===edition.id?'selected':'')+'>'+v.name+'</option>').join('')+'</optgroup>').join('')}</select>
    <fieldset><legend>Vista previa</legend><div class="edition-preview"></div></fieldset>
    <fieldset class="pref-language"><legend>Idioma de la aplicación</legend><label for="msn-ui-language">Idioma</label>
      <select name="uiLanguage" id="msn-ui-language"><option value="es" ${getUiLocale()==='es'?'selected':''}>Español</option>
      <option value="en" ${getUiLocale()==='en'?'selected':''}>English</option></select>
      <p>El idioma no cambia el teclado ni traduce los mensajes.</p></fieldset>
    <div class="pref-tabs-opt">${check('Agrupar conversaciones en una sola ventana','tabsEnabled',tabPreference)}</div>
    </div><div class="pref-page" role="tabpanel" hidden><fieldset><legend>Sonidos y avisos</legend>${check('Reproducir sonidos','sound',sound)+check('Mostrar avisos de contactos','alerts',alerts)+check('Mostrar el texto del mensaje en los avisos','showMessageBody',showMessageBody)+check('Resaltar en negrita los contactos sin leer','markContacts',markContacts)+check('Sacudir la ventana al recibir zumbidos','shake',shake)}</fieldset><fieldset><legend>Demo local</legend>${check('Respuestas automáticas de los contactos','auto',autoReply)+((privateChannel || phoneActive)?'<small>El historial de prueba se descarta al salir.</small>':check('Guardar texto de prueba en este equipo','keepDemoText',keepDemoText))}</fieldset></div>
    <div class="pref-page" role="tabpanel" hidden><fieldset><legend>Guiños</legend>${check('Reproducir automáticamente los guiños que reciba','autoWinks',autoWinks)}
      <p>Siempre verás los que envíes. Podés volver a reproducirlos desde el historial de la conversación.</p></fieldset>
      <fieldset class="pref-clips"><legend>Clips de voz</legend>${check('Enviar al soltar F2 en chats individuales','releaseClip',releaseClip)}
        <p>Solo durante esta sesión. Esc cancela. La conexión directa puede revelar tu IP.</p></fieldset></div>
    <div class="pref-page" role="tabpanel" hidden><fieldset class="pref-idle"><legend>Mi estado</legend>
      ${check('Mostrarme como Ausente cuando no use el equipo','idleEnabled',idleMinutes>0)}
      <label>Después de <select name="idleAfter">${idleChoices.map(n=>'<option value="'+n+'" '+(n===(idleMinutes||5)?'selected':'')+'>'+n+(n===1?' minuto':' minutos')+'</option>').join('')}</select></label>
      <p>Cuando vuelvas a usar el equipo, aparecerás en línea. Si elegís otro estado, Messenger lo conservará hasta que lo cambies.</p>
      <p>El tiempo de inactividad se consulta en este equipo. Tus contactos solo ven tu estado.</p>
    </fieldset></div>
    <div class="actions"><button class="xp primary" type="submit">Aceptar</button>${btn('cancel','Cancelar','','xp')}<button class="xp apply" type="button">Aplicar</button></div>`,apply)
  d.classList.add('msn-options')
  const toggle=q<HTMLInputElement>('[name=idleEnabled]',d)
  const delay=q<HTMLSelectElement>('[name=idleAfter]',d)
  const updateDelay=()=>{delay.disabled=!toggle.checked}
  toggle.onchange=updateDelay
  updateDelay()
  const select=q<HTMLSelectElement>('select',d),preview=q('.edition-preview',d)
  const update=()=>{
    const v=messengerEdition(select.value)
    preview.style.setProperty('--accent',v.accent)
    preview.style.setProperty('--tint',v.tint)
    preview.innerHTML=`<div class="msn-mini ${v.classic?'early':v.live?'glass':'luna'}">
      <div>${icon('2028')}<b>${v.classic?'Messenger':v.live?'Windows Live':'MSN Messenger'}</b><i>×</i></div>
      <section>${v.classic?icon('online'):av(profile.avatar)}<span>${esc(profile.name)}<small>Disponible</small></span></section>
      <strong>${v.scenes?'Favoritos':'En línea'} (2)</strong>
      <p>${presence('online')}Maru</p><p>${presence('away')}Pablo (Ausente)</p></div>
      <div><b>${v.name}</b><small>${v.year}${v.revision?' · '+v.revision:''}</small><p>${v.detail}</p></div>`
    q('.pref-tabs-opt',d).hidden=!v.tabbed
    q('.pref-clips',d).hidden=!messengerAction(v.index,'clip')
    all('[role=tab]',d)[2].hidden=!v.gestures
  }
  all('[role=tab]',d).forEach((tab,i)=>tab.onclick=()=>{
    all('[role=tab]',d).forEach((t,j)=>t.setAttribute('aria-selected',String(i===j)))
    all('.pref-page',d).forEach((p,j)=>p.hidden=i!==j)
  })
  select.onchange=update
  q('.apply',d).onclick=()=>apply(new FormData(q<HTMLFormElement>('form',d)))
  update()
}

let profile = load<Profile>('profile', { ...defaultProfile, personal: 'Volviendo al 2005... (H)' })
let contacts = load<Contact[]>('contacts', structuredClone(initialContacts))
let autoWinks=load('autoWinks',true)
let releaseClip=false
const idleChoices=[1,5,10,15,30,60]
const idleStored=load<number>('idleMinutes',0)
let idleMinutes=idleChoices.includes(idleStored)?idleStored:0
let automatic=false
function applyIdle(status:string){
  if(!signed)return
  if(status==='away'&&idleMinutes&&profile.status==='online')automatic=true
  else if(status==='online'&&automatic&&profile.status==='away')automatic=false
  else return
  profile.status=automatic?'away':'online'
  // Keep an open editor, draft, contact filter and the active conversation intact.
  for(const w of frames.values())w.dataset.myStatus=profile.status
  const nick=q('.main .nick')
  if(nick)nick.innerHTML='<b>'+esc(profile.name)+'</b> ('+statusName(profile.status)+') '+arrow
  persistProfile()
  demo.setPresence(profile.status,profile.personal)
  taskbar()
}
let signed = false,
  enteredXP = true
const visitorMail = 'visitante@hotmail.com'
profile.email = visitorMail
function randomNickname() {
  const first = [
    'Mate',
    'Luna',
    'Patio',
    'Sol',
    'Disco',
    'Rayo',
    'Nube',
    'Pixel',
    'Puma',
    'Cielo',
    'Rock',
    'Tango',
  ]
  const second = [
    'Azul',
    'Retro',
    'Pop',
    'DelSur',
    'DeVerano',
    'Stereo',
    'Digital',
    'DeNeón',
    'Solar',
    'Fugaz',
    'Lunar',
    'Indie',
  ]
  const n = crypto.getRandomValues(new Uint32Array(3))
  return first[n[0] % first.length] + second[n[1] % second.length] + String(100 + (n[2] % 900))
}
function cleanNick(raw: string) {
  return raw
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
    .slice(0, 40)
}
if(!Number.isInteger(profile.avatar)||profile.avatar<0||profile.avatar>13)profile.avatar=0
profile.scene=sceneNumber(profile.scene)
profile.name = randomNickname()
profile.personal = ''
profile.status = 'online'
let sound = load('sound', true),
  fold = load<string[]>('folded', [])
let autoReply = load('autoReply', true),
  shake = load('shake', true),
  alerts = load('alerts', true),
  showMessageBody=load('showMessageBody',true),
  keepDemoText=load('keepDemoText',false),
  markContacts = load('markContacts', true)
let publishTrack=false
let song = load('music', 'Daft Punk - One More Time'),
  showMusic = load('showMusic', true)
let favorites = load<string[]>('favorites', [])
const demo = new DemoTransport(contacts)
let privateChannel=false
type SessionMessage = { from: string; body: string; kind: 'text' | 'nudge' | 'event' }
const otherUsers = new Map<string, Contact>()
const pastUsers = new Map<string, Contact>()
const pendingLive: SessionMessage[] = []
const blockedLive = new Set<string>()
const liveDrafts = new Map<string, string>()
type SavedEditor={ink?:InkDraft,drawing:boolean,start:number,end:number,direction:'forward'|'backward'|'none'}
const recentChats=new Map<string,SavedEditor>()
function canReopen(id:string){
  return signed&&id!==previewId&&!roomAddress(id)&&!!contact(id)&&!contact(id)?.blocked&&
    (isPeer(id)||(!phoneActive&&!otherUsers.size))
}
function lastChat(){
  return [...recentChats.keys()].reverse().find(id=>canReopen(id)&&!frames.has(id))
}
function restoreLastChat(){
  const id=lastChat()
  if(id)chat(id)
}
function saveEditor(id:string,w:HTMLElement){
  const area=q<HTMLTextAreaElement>('textarea',w)
  if(!area||!canReopen(id))return
  if(area.value)liveDrafts.set(id,area.value)
  else liveDrafts.delete(id)
  recentChats.delete(id)
  recentChats.set(id,{ink:snapshotInk(w),drawing:area.hidden,start:area.selectionStart,
    end:area.selectionEnd,direction:area.selectionDirection})
  if(recentChats.size>12)recentChats.delete(recentChats.keys().next().value!)
}
const typingTimers = new Map<string, number>()
const isPeer = (id: string) => /^[0-9a-f]{32}@xp\.local\/xp$/.test(id)
// An explicit preview is never associated with a peer JID or group.
// It is not a roster entry and is never sent to XMPP.
const previewId = 'prueba@localhost.invalid'
const previewContact: Contact = {
  id:previewId, name:'Prueba local de Messenger', status:'online',
  personal:'Solo en este equipo', group:'', avatar:1
}
const activeList = () => (otherUsers.size||phoneActive ? [...otherUsers.values()] : contacts)
const contact = (id: string):Contact|undefined =>
  id===previewId ? previewContact : roomAddress(id) ? roomContact(id) : isPeer(id) ? otherUsers.get(id) || pastUsers.get(id) : contacts.find((c) => c.id === id)
let liveEnabled=false, phoneActive=false, phoneHost='', sessionExpiry=0
const guestHost=deploymentOrigin
let liveState: 'connecting' | 'online' | 'offline' = 'offline'
// La invitación es una credencial de acceso al canal. No viaja en la consulta HTTP.
// Se retira del historial antes de abrir el escritorio o cargar servicios externos.
let channelSecret=''
function shareAddress(){return guestHost+'/#canal='+channelSecret}
function showShareBox(id="main") {
  if(!channelSecret)return
  q('#channel-tip')?.remove()
  const d=dialog(id,'Invitar amigos a la sesión',
    `<div class="msn-share">${icon('add-contact')}<b>Invitá a tus amigos a Messenger</b></div>
    <p>Al abrir este enlace entrarán directamente a tu sesión compartida de Windows XP. Cualquiera que lo reciba puede entrar. Compartilo solo con personas de confianza.</p>
    <input class="share-address" type="text" readonly spellcheck="false" aria-label="Enlace de la sesión compartida" autocomplete="off">
    <div>${btn('copy-channel','Copiar enlace','Copiar enlace','xp primary')} <span role="status" class="copied-label"></span></div>`)
  const input=q<HTMLInputElement>('.share-address',d)
  input.value=shareAddress()
  input.onfocus=input.onclick=()=>input.select()
  input.select()
}
async function copyShareLink(id:string) {
  if(!channelSecret)return
  const d=q<HTMLDialogElement>('dialog .share-address',ownerDoc(id))?.closest('dialog')
  const tip=q('#channel-tip')
  try {
    await (d?.ownerDocument.defaultView?.navigator||navigator).clipboard.writeText(shareAddress())
    if(d)q('.copied-label',d).textContent='Enlace copiado.'
    else if(tip)q('.tip-actions',tip).textContent='¡Enlace copiado! Ya podés pegarlo en un mensaje.'
  } catch {
    if(d) {
      q<HTMLInputElement>('.share-address',d).select()
      q('.copied-label',d).textContent=desktop?.windows?'Usá Ctrl+C.':'Usá ⌘C.'
    }else showShareBox(id)
  }
}
function shareTip() {
  if(!channelSecret||q('#channel-tip'))return
  desk.insertAdjacentHTML('beforeend',`<aside id="channel-tip" role="status">
    <div>${icon('info')}<strong>Tu sesión compartida de Messenger</strong>${btn('hide-channel','×','Cerrar sugerencia','tip-close')}</div>
    <p>Invitá a tus amigos. Quien tenga el enlace podrá entrar directamente a esta sesión, sin escribir la contraseña.</p>
    <div class="tip-actions">${btn('copy-channel','Copiar enlace','Copiar enlace de invitación','xp primary')}${btn('share-channel','Ver enlace…','Ver enlace','link')}</div>
    </aside>`)
  const el=q('#channel-tip')
  let timer=window.setTimeout(()=>el.remove(),28000)
  el.onmouseenter=()=>clearTimeout(timer)
  el.onmouseleave=()=>{timer=window.setTimeout(()=>el.remove(),11000)}
  el.addEventListener('focusin',()=>clearTimeout(timer))
}

function publicProfile(): Profile {
  return signed
    ? {...profile,avatar:edition.classic||profile.avatar===14?0:profile.avatar,personal:edition.personal?(publishTrack&&showMusic?'♫ '+song:profile.personal):'',scene:edition.scenes?profile.scene:0}
    : {
        ...profile,
        personal: 'En Windows XP',scene:0,
        status: profile.status === 'invisible' ? 'invisible' : 'away',
      }
}
function liveStatus() {
  const badge = q('.msn-network')
  if (!badge) return
  const text = otherUsers.size
    ? otherUsers.size === 1
      ? '1 persona conectada'
      : otherUsers.size + ' personas conectadas'
    : liveState === 'connecting'
      ? 'Buscando contactos…'
      : liveState === 'online'
        ? phoneActive?'Esperando a más contactos':'Estás solo · Contactos de prueba'
        : liveEnabled && !single
          ? phoneActive?'Sin conexión · Reintentando…':'Chat sin conexión · Contactos de prueba'
          : 'Modo local · Contactos de prueba'
  badge.textContent = (liveEnabled && !single ? (phoneActive ? 'Celular · ' : privateChannel ? 'Sesión compartida · ' : 'Global · ') : '')+text
  badge.classList.toggle('real', otherUsers.size > 0)
}
function runDemo() {
  if (!signed || otherUsers.size || phoneActive) return
  demo.connect(profile.email, '')
  demo.setPresence(profile.status, profile.personal)
  demo.useModem(!network.fast())
  demo.scheduleArrivals()
}
function updatePeople(next: Contact[]) {
  const before = new Map(otherUsers)
  otherUsers.clear()
  const arrivals: Contact[] = []
  for (const person of next) {
    person.blocked = blockedLive.has(person.id)
    const repeated = next.some(
      (c) => c !== person && c.name.toLocaleLowerCase() === person.name.toLocaleLowerCase(),
    )
    if (repeated || person.name.toLocaleLowerCase() === profile.name.toLocaleLowerCase())
      person.name += ' · ' + person.id.slice(0, 4)
    otherUsers.set(person.id, person)
    pastUsers.delete(person.id)
    if (!before.has(person.id) && !person.blocked) arrivals.push(person)
  }
  for (const [id, old] of before) {
    if (!otherUsers.has(id)) {
      typing.delete(id)
      dropWallTickets(id)
      exchange.drop(id)
      photos.drop(id)
      switchboard.drop(id)
      if (frames.has(id) || pendingLive.some((m) => m.from === id) || histories.has(id))
        pastUsers.set(id, { ...old, status: 'offline' })
    }
    if (frames.has(id) && JSON.stringify(old) !== JSON.stringify(otherUsers.get(id))) updateChat(id)
  }
  syncPhotos()
  if (next.length && !before.size) {
    demo.disconnect()
    for (const c of contacts) {
      if (temporaryOnline.has(c.id)) c.status = 'offline'
      typing.delete(c.id)
      desktop?.dismiss(c.id)
      if (frames.has(c.id)) closeWin(c.id)
    }
    temporaryOnline.clear()
    if (q('#toast [data-val$="@example.test"]')) q('#toast').remove()
    if (signed) hideMenu()
  } else if (!next.length && before.size) runDemo()
  if (signed) {
    listContacts()
    for(const id of switchboard.rooms.keys())updateChat(id)
    if (arrivals.length && profile.status !== 'busy') {
      if(alerts)for(const person of arrivals.slice(0,3)) notify(person.name, 'acaba de iniciar sesión.', person.id, true)
      audio('online')
    }
  }
}
const live = new XpXmpp({
  onState(state) {
    liveState = state
    if(state==='offline' && enteredXP) {
      for(const [key] of frames)if(roomAddress(key))closeWin(key)
      switchboard.clear()
      exchange.pause()
      photos.clear()
    }
    liveStatus()
  },
  onRoster: updatePeople,
  onMessage(from, kind, body) {
    const peer = otherUsers.get(from)
    if (!peer || peer.blocked) return
    window.clearTimeout(typingTimers.get(from))
    typingTimers.delete(from)
    if (kind === 'typing') {
      if (signed) {
        typing.add(from)
        statusLine(from)
        typingTimers.set(
          from,
          window.setTimeout(() => {
            typingTimers.delete(from)
            typing.delete(from)
            statusLine(from)
          }, 5300),
        )
      }
      return
    }
    if (!signed) {
      pendingLive.push({ from, kind, body })
      if (pendingLive.length > 120) pendingLive.shift()
      if(kind==='event'&&['format','portrait'].includes(JSON.parse(body).type))return
      if (alerts) notify(peer.name, 'Te escribió por Messenger. Iniciá sesión para leer el mensaje.')
      return
    }
    deliverPending({from,kind,body})
  },
})
function sendDraft(id: string, text: string) {
  const win=frames.get(id)
  if(win)updateComposer(win,edition.inline,rich)
  if(roomAddress(id)){
    liveDrafts.set(id,text)
    if(edition.typing&&text.trim())void switchboard.send(id,'typing')
    return
  }
  if(text)liveDrafts.set(id,text)
  else liveDrafts.delete(id)
  if(!isPeer(id))return
  if (edition.typing && text.trim() && !blockedLive.has(id)) void live.send(id, 'typing')
}

const statuses = (Object.keys(labels) as Presence[]).filter((p) => p !== 'offline')
const fonts = msnFonts
const chatWalls=new ConversationWalls({read:k=>load(k,null),write:save,temporary:id=>transient(id)})
const wallMotion=['bubbles','glints','aurora']
let wallGeneration=0,wallQuestion=false
type WallTicket={from:string,chat:string,number:number,nonce:string,incoming:boolean}
const wallTickets=new Map<string,WallTicket>()
function wallList(){
  const entries=[...msnWallNames.keys()].filter(i=>edition.dynamic||i<6)
  return [...entries,...chatWalls.photos.keys()]
}
function paintWall(el:HTMLElement,n:number,history=false){
  const photo=chatWalls.photos.get(n)
  const pic=photo?.url||(n>0&&n<=5?file('extra/bg-'+(339+n)+'.jpg'):'')
  const filter=history?'linear-gradient(#ffffffcc,#ffffffcc),':''
  el.style.backgroundImage=pic?filter+'url("'+pic+'")':''
  el.classList.toggle('photo-wall',!!photo)
  if(wallMotion[n-6])el.dataset.motion=wallMotion[n-6]
  else delete el.dataset.motion
}
function repaintWall(id:string){
  const w=frames.get(id)
  if(!w)return
  const log=q('.log',w)
  if(!log)return
  const n=chatWalls.get(id)
  paintWall(log,edition.backgrounds&&(edition.dynamic||!wallMotion[n-6])?n:0,true)
}
function repaintWalls(){
  for(const [key] of tabWindows())repaintWall(key)
}
function chooseWall(id:string,n:number|null,prompt=true){
  chatWalls.choose(id,n)
  if(id)repaintWall(id)
  else repaintWalls()
  if(prompt&&n&&liveTargets(id).length&&!wallQuestion){
    wallQuestion=true
    dialog(id,'Compartir fondo','<p>¿Querés compartir este fondo con '+esc(contact(id)?.name)+'?</p><p>Se enviará una invitación. Cada persona puede aceptar o rechazar el fondo.</p>'+
      (chatWalls.photos.has(n)?'<p>Al compartir tu imagen se usará una conexión directa que puede revelar tu IP.</p>':'')+ok('Compartir'),()=>shareWall(id,true))
  }
}
function availableWalls(id:string){
  const choices=wallList()
  const active=chatWalls.get(id)
  const buttons=(list:number[])=>list.map(n=>btn('setWall','<i class="wall-thumb"></i><span>'+chatWalls.name(n)+'</span>',
    chatWalls.name(n),n===active?'selected':'',String(n))).join('')
  const recent=edition.recent?chatWalls.recent.filter(n=>choices.includes(n)).slice(0,3):[]
  return (recent.length?'<h3>Usados recientemente</h3><div class="picker wall">'+buttons(recent)+'</div>':'')+
    '<h3>Fondos de conversación</h3><div class="picker wall">'+buttons(choices)+'</div>'+
    '<div class="wall-commands">'+btn('wallReset',icon('mountain')+'Usar predeterminado')+
    btn('wallShare',icon('2003')+'Compartir el fondo actual').replace('<button',active&&liveTargets(id).length?'<button':'<button disabled')+
    '<hr>'+btn('wallManager',icon('small-paint')+'Crear fondos…')+'</div>'
}
function wallPicker(id:string,a:HTMLElement){
  popup(id,a,availableWalls(id),'palette wall-palette')
  for(const b of all('#popup .wall button',popupHost)){
    paintWall(q('.wall-thumb',b),Number(b.dataset.val))
    b.setAttribute('aria-pressed',String(b.classList.contains('selected')))
  }
}
async function importWall(id:string,image:File,done:(n:number)=>void,active:()=>boolean){
  const generation=wallGeneration
  try{
    if(!/\.(?:jpg|jpeg|png|webp)$/i.test(image.name))throw Error('Elegí una imagen JPG, PNG o WebP.')
    const safe=await prepareRetroMedia(image)
    if(!active()||generation!==wallGeneration||!signed)return
    if(safe.kind!=='image')throw Error('El archivo no es una imagen.')
    done(chatWalls.add(safe.blob))
  }catch(e){
    if(active()&&generation===wallGeneration){
      const message=e instanceof Error?e.message:'No se pudo abrir la imagen.'
      const error=q('.wall-problem',ownerDoc(id))
      if(error)error.textContent=message
      else dialog(id,'Fondos de conversación','<p>'+esc(message)+'</p>')
    }
  }
}
function allowWallDrop(w:HTMLElement,id:string){
  const log=q('.log',w)
  log.ondragover=e=>{
    if(!e.dataTransfer?.types.includes('Files'))return
    e.preventDefault()
    if(!edition.backgrounds)return
    e.dataTransfer.dropEffect='copy'
    log.classList.add('wall-drop')
  }
  log.ondragleave=()=>log.classList.remove('wall-drop')
  log.ondrop=e=>{
    e.preventDefault()
    log.classList.remove('wall-drop')
    const f=e.dataTransfer?.files[0]
    if(f&&edition.backgrounds)void importWall(id,f,n=>chooseWall(id,n),()=>w.isConnected)
  }
}
function manageWalls(id:string){
  const chatId=id==='main'?'':id
  let pick=chatWalls.get(chatId),def=chatWalls.get()
  const removed=new Set<number>(),added=new Set<number>()
  let committed=false
  const d=dialog(id,'Crear fondos',`<p>${chatId?'Elegí un fondo para la conversación con <b>'+esc(contact(id)?.name)+'</b>.':'Elegí el fondo predeterminado de tus conversaciones.'}</p>
    <div class="wall-library"><div><label for="wall-list">Fondos disponibles</label>
    <select id="wall-list" size="11" aria-label="Fondos disponibles"></select></div>
    <div>Vista previa<div class="wall-sample"></div>
    <div class="wall-controls"><button type="button" class="xp browse-wall">Examinar…</button><button type="button" class="xp remove-wall">Quitar</button></div>
    <button type="button" class="xp set-default">Predeterminado</button>
    <input hidden type="file" accept=".jpg,.jpeg,.png,.webp" aria-label="Elegir una imagen"></div></div>
    <div class="wall-default"></div><small>Las imágenes que agregues se borran al cerrar sesión.</small>
    <div class="wall-problem" role="alert"></div>`+ok(),()=>{
      committed=true
      removed.forEach(n=>chatWalls.remove(n))
      if(!chatId)def=pick
      if(def!==chatWalls.get())chooseWall('',def,false)
      if(chatId)chooseWall(chatId,pick)
      repaintWalls()
    })
  d.classList.add('wall-editor')
  const list=q<HTMLSelectElement>('select',d),image=q<HTMLInputElement>('input[type=file]',d)
  const preview=()=>{
    pick=Number(list.value)
    paintWall(q('.wall-sample',d),pick)
    q<HTMLButtonElement>('.remove-wall',d).disabled=!chatWalls.photos.has(pick)
    q<HTMLButtonElement>('.set-default',d).disabled=def===pick
    q('.wall-default',d).textContent='Predeterminado: '+chatWalls.name(def)
  }
  const render=()=>{
    list.innerHTML=wallList().filter(n=>!removed.has(n)).map(n=>`<option value="${n}">${chatWalls.name(n)}${n===def?'  ✓':''}</option>`).join('')
    list.value=String(pick)
    if(!list.value)list.value='0'
    preview()
  }
  list.onchange=preview
  list.ondblclick=()=>q<HTMLFormElement>('form',d).requestSubmit()
  q('.browse-wall',d).onclick=()=>image.click()
  image.onchange=()=>{
    const f=image.files?.[0]
    image.value=''
    q('.wall-problem',d).textContent=''
    if(f)void importWall(id,f,n=>{added.add(n);pick=n;render()},()=>d.open)
  }
  q('.remove-wall',d).onclick=()=>{
    if(!chatWalls.photos.has(pick))return
    if(added.delete(pick))chatWalls.remove(pick)
    else removed.add(pick)
    if(def===pick)def=0
    pick=def
    render()
  }
  q('.set-default',d).onclick=()=>{def=pick;render()}
  d.addEventListener('close',()=>{if(!committed)added.forEach(n=>chatWalls.remove(n))},{once:true})
  render()
}
function applyPhotoWall(chat:string,blob:Blob){
  if(!signed||!transient(chat)||!contact(chat))throw Error('La conversación se cerró.')
  chooseWall(chat,chatWalls.add(blob),false)
}
function wallInviteRow(key:string){
  const ticket=wallTickets.get(key)
  if(!ticket)return ''
  return '<div class="wall-invite">'+icon('mountain')+'<div>'+esc(senderLabel(ticket.from))+' quiere compartir el fondo <b>'+
    chatWalls.name(ticket.number)+'</b> con vos.<br>'+btn('wallAccept','Aceptar','Aceptar fondo','link',key)+' · '+
    btn('wallDecline','Rechazar','Rechazar fondo','link',key)+'</div></div>'
}
function finishWallOffer(key:string,text:string){
  const ticket=wallTickets.get(key)
  if(!ticket)return
  wallTickets.delete(key)
  const message=histories.get(ticket.chat)?.find(m=>m.wallOffer===key)
  if(message){
    message.body=text
    delete message.wallOffer
    updateChat(ticket.chat)
  }
}
function dropWallTickets(peer:string){
  for(const [key,t] of wallTickets)if(t.from===peer||t.chat===peer)finishWallOffer(key,'Invitación de fondo vencida.')
}
function shareWall(chat:string,confirmed=false){
  const n=chatWalls.get(chat),photo=chatWalls.photos.get(n)
  const peers=liveTargets(chat)
  if(!signed||!n||!peers.length)return
  if(photo){
    if(!confirmed){
      dialog(chat,'Compartir el fondo actual','<p>Se enviará la imagen a quienes la acepten. La conexión directa puede revelar tu IP.</p>'+ok('Compartir'),()=>shareWall(chat,true))
      return
    }
    const f=new File([photo.blob],photo.blob.type==='image/png'?'Fondo.png':'Fondo.jpg',{type:photo.blob.type})
    void exchange.dispatch(chat,f,false,false,true)
    return
  }
  for(const peer of peers){
    if(wallTickets.size>=80){notify('Messenger','Hay demasiadas invitaciones pendientes.');break}
    const nonce=crypto.randomUUID()
    for(const [k,t] of wallTickets)if(!t.incoming&&t.chat===chat&&t.from===peer)wallTickets.delete(k)
    wallTickets.set(nonce,{from:peer,chat,number:n,nonce,incoming:false})
    void postEvent(peer,{type:'background',op:'invite',nonce,n,room:roomAddress(chat)?chat:''}).then(ok=>{
      if(!wallTickets.has(nonce)||!signed||!contact(chat))return
      if(!ok)wallTickets.delete(nonce)
      append(chat,{kind:'system',from:'me',at:Date.now(),body:ok?'Invitaste a '+senderLabel(peer)+' a usar el fondo '+chatWalls.name(n)+'.':'No se pudo compartir el fondo con '+senderLabel(peer)+'.'})
    })
  }
}
function wallEvent(from:string,data:{op:string,nonce:string,n:number,room:string}){
  if(!signed||!liveAvailable(from)||!isMsnWall(data.n)||!data.n)return
  const chat=data.room||from
  if(data.room&&(!roomAddress(chat)||!switchboard.members(chat).includes(from)))return
  if(data.op==='invite'){
    if(wallTickets.size>=80)return
    for(const [k,t] of wallTickets)if(t.incoming&&t.chat===chat&&t.from===from){
      if(t.nonce===data.nonce)return
      finishWallOffer(k,'Invitación de fondo reemplazada.')
    }
    const key=crypto.randomUUID()
    wallTickets.set(key,{from,chat,number:data.n,nonce:data.nonce,incoming:true})
    newNotice(chat,from,'Invitación para compartir un fondo',false,true)
    append(chat,{from,at:Date.now(),kind:'system',body:'Invitación de fondo',wallOffer:key})
  }else{
    const t=wallTickets.get(data.nonce)
    if(!t||t.from!==from||t.chat!==chat||t.incoming||t.number!==data.n)return
    wallTickets.delete(data.nonce)
    append(chat,{from,at:Date.now(),kind:'system',body:senderLabel(from)+(data.op==='accept'?' aceptó':' rechazó')+' el fondo '+chatWalls.name(data.n)+'.'})
  }
}
function answerWall(chat:string,key:string,yes:boolean){
  const ticket=wallTickets.get(key)
  if(!ticket||!ticket.incoming||ticket.chat!==chat)return
  const {from,nonce,number:n}=ticket
  if(!liveTargets(chat).includes(from)){finishWallOffer(key,'Invitación vencida.');return}
  if(yes)chooseWall(chat,n,false)
  const hidden=yes&&(!edition.backgrounds||(!edition.dynamic&&wallMotion[n-6]))
  finishWallOffer(key,(yes?'Aceptaste':'Rechazaste')+' el fondo '+chatWalls.name(n)+'.'+(hidden?' Para verlo, elegí MSN 7.5 o posterior en Opciones.':''))
  void postEvent(from,{type:'background',op:yes?'accept':'decline',nonce,n,room:roomAddress(chat)?chat:''})
}
const winks = [
  ['heart', 'Corazón'],
  ['kiss', 'Beso'],
  ['bouncy_ball', 'Pelota'],
  ['bow', 'Reverencia'],
  ['crying', 'Llanto'],
  ['dancer', 'Baile'],
  ['dancing_pig', 'Cerdito'],
  ['frog', 'Rana'],
  ['guitar_smash', 'Enfadado'],
  ['knock', 'Toc toc'],
  ['laughing_girl', 'Risa'],
  ['lightbulb', 'Idea'],
  ['silly_face', 'Mueca'],
  ['ufo', 'OVNI'],
  ['water_balloon', 'Globo de agua'],
  ['farting_boy', 'Broma (extra)'],
]
const winkPic = (i: number) => icon('wink-' + (winks[i] || winks[0])[0])
type Style = {
  font: string
  color: string
  size: number
  bold?: boolean
  italic?: boolean
  underline?: boolean
}
let format = load<Style>('fontV4', { font: 'Arial', color: '#000080', size: 10 })
function style(f: Partial<Style>) {
  if(!edition.formatting)return 'font:12px Arial,sans-serif;color:#000'
  const font = fonts.includes(f.font || '') ? f.font : 'Arial',
    size = Math.min(24, Math.max(8, Number(f.size) || 10))
  return `font-family:'${font}',Arial,sans-serif;font-size:${size}pt;color:${/^#[a-f0-9]{6}$/i.test(f.color || '') ? f.color : '#000'};font-weight:${f.bold ? 'bold' : 'normal'};font-style:${f.italic ? 'italic' : 'normal'};text-decoration:${f.underline ? 'underline' : 'none'}`
}
const shortcuts=new Map<string,number>()
symbols.forEach(({shortcut},index)=>{
  shortcuts.set(shortcut.toLowerCase(),index)
  if(shortcut.length===2&&[':', ';'].includes(shortcut[0]))
    shortcuts.set(shortcut[0]+'-'+shortcut[1].toLowerCase(),index)
})
const shortcutsRx = new RegExp(
  '(https?://[^\\s<>]+|www\\.[^\\s<>]+|' +
    [...shortcuts.keys()]
      .sort((a, b) => b.length - a.length)
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|') +
    ')',
  'gi',
)
function rich(s: string) {
  if(edition.index<2)return esc(s)
  return s
    .split(shortcutsRx)
    .map((str, i) =>
      i % 2 && shortcuts.has(str.toLowerCase()) && (edition.moodIcon||str!==symbols.at(-1)!.shortcut)
        ? pic(
            'original/emo-' +
              shortcuts.get(str.toLowerCase()) +
              '.png',
            'emo',
            str,
          )
        : esc(str),
    )
    .join('')
}
function clock(t = Date.now()) {
  return new Date(t).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
}
function audio(n:string){playEventSound(n,sound,edition.gestures)}
let z = 10,
  front = '',
  focusId = '',
  toastTimer = 0
const frames = new Map<string, HTMLElement>(),
  unread = new Set<string>(),
  flashSince = new Map<string,number>(),
  typing = new Set<string>()
const apps=new Map<string,{title:string,image:string}>()
const title = (id: string) =>
  apps.get(id)?.title ||
  (id === 'main' ? edition.brand : (contact(id)?.name || 'Contacto') + ' - Conversación')
const badge = (id: string) =>
  apps.has(id) ? pic(apps.get(id)!.image) : icon(id === 'main' ? '2028' : '2003')
const network={connected:()=>true,fast:()=>true}
function taskbar(){
  updateMsnTabs()
  if(desktop){
    const pending=[...unread].filter(id=>frames.has(id)||canReopen(id))
    document.body.classList.toggle('shelf',pending.length>0)
    bar.innerHTML=pending.map(id=>btn('restore',badge(id)+esc(contact(id)?.name||'Conversación'),title(id)+' · Mensaje sin leer','chat-task flashing',id)).join('')
    window.retro!.sync({idleMinutes,automatic,modern:edition.scenes,news:edition.tabbed&&newsView,pendingList:pending.map(id=>[id,contact(id)?.name||'Conversación']),pending:pendingWindows(showTabs()&&pending.length?[visibleChat()?.[0]||'main']:pending),wide:false,unread:pending.length,status:signed?profile.status:'offline',signed,alerts,locale:getUiLocale()})
    for(const [id,w] of frames)if(id==='main'||w.ownerDocument!==document)registerMenus(id,w)
    return
  }
  const chats=Array.from(frames).filter(([k])=>k!=='main')
  const wide=chats.some(([,w])=>!w.classList.contains('minimized'))
  document.body.classList.toggle('wide',wide)
  const shelf=chats.length>0&&(!wide||chats.length>1&&!showTabs())
  document.body.classList.toggle('shelf',shelf)
  bar.innerHTML=shelf?chats.map(([id,w])=>btn('restore',badge(id)+esc(contact(id)?.name||'Conversación'),title(id),'chat-task'+(unread.has(id)?' flashing':'')+(!w.classList.contains('minimized')?' current':''),id)).join(''):''
  window.retro?.sync({wide,unread:unread.size,status:signed?profile.status:'offline',signed,alerts,locale:getUiLocale()})
}
function markRead(id:string) {
  if(!id||frames.get(id)?.ownerDocument.hidden||!unread.delete(id))return
  desktop?.dismiss(id)
  flashSince.delete(id)
  if(q('#toast .notice')?.dataset.val===id)q('#toast')?.remove()
  if(markContacts)listContacts()
  replayPending(id)
  taskbar()
}
function isReading(id:string){
  const w=frames.get(id),d=w?.ownerDocument
  const log=w?q('.log',w):null
  if(log&&log.clientHeight&&log.scrollHeight-log.clientHeight-log.scrollTop>20)return false
  return !!w&&w.dataset.later!=='true'&&(!desktop||w.isConnected)&&!!d&&front===id&&!d.hidden&&d.hasFocus()&&!d.querySelector('dialog[open]')&&!w.classList.contains('minimized')
}
function activeWindow(id:string){
  const w=frames.get(id)
  if(!w||!w.isConnected)return
  for(const [k,frame] of frames)frame.classList.toggle('active',k===id)
  const changed=front!==id||w.classList.contains('minimized')
  front=id
  w.classList.remove('minimized')
  if(changed)w.style.zIndex=String(++z)
  if(isReading(id)){markRead(id);replayPending(id)}
  if(changed)taskbar()
}
function visibleChat(){
  return tabWindows().filter(([,w])=>w.isConnected&&w.ownerDocument!==document)
    .sort(([,a],[,b])=>Number(a.classList.contains('minimized'))-Number(b.classList.contains('minimized'))||
      Number(b.style.zIndex||0)-Number(a.style.zIndex||0))[0]
}
// Keep a detached DOM per tab. Adopting the existing node preserves the editor,
// selection, temporary media and event handlers without serializing user data.
function park(w:HTMLElement){
  const doc=w.ownerDocument,id=w.dataset.id!
  if(doc!==document){
    hideMenu(doc)
    cancel(doc)
    if(popupHost===doc)popupHost=document
  }
  const log=q('.log',w)
  if(log)rememberScroll(log)
  stopWink(w)
  w.dataset.parked='true'
  w.classList.remove('active','maximized')
  w.classList.add('minimized')
  document.adoptNode(w)
  if(front===id)front=''
}
function attachFrame(id:string,w:HTMLElement,view:Window,focus:boolean,mini=false,max=false){
  const doc=view.document
  installUiLanguage(doc)
  delete w.dataset.parked
  doc.documentElement.dataset.msn=edition.skin
  doc.documentElement.dataset.msnRevision=edition.id
  doc.documentElement.dataset.platform=desktop?.windows?'win':'mac'
  doc.title=title(id)
  doc.getElementById('desk')!.append(w)
  w.classList.toggle('minimized',mini)
  w.classList.toggle('maximized',max)
  const restore=q('.caption>.max',w)
  if(restore)restore.setAttribute('aria-label',restore.title=max?'Restaurar':'Maximizar')
  updateChat(id,true)
  registerMenus(id,w)
  if(!mini&&focus&&doc.hasFocus())activeWindow(id)
  view.requestAnimationFrame(()=>{
    if(!w.isConnected||w.ownerDocument!==doc||mini)return
    const log=q('.log',w)
    if(log)restoreScroll(log)
    const sel=q('.msn-tab.active',w)
    if(sel)sel.scrollIntoView({block:'nearest',inline:'nearest'})
    if(focus&&!doc.querySelector('dialog[open]'))q('textarea:not([hidden]),.ink:not([hidden]) canvas',w)?.focus({preventScroll:true})
  })
}
function switchDesktopTab(from:string,to:string,focus:boolean){
  const old=frames.get(from),w=frames.get(to)
  if(!old||!w||!old.isConnected||from===to)return false
  const view=transferView(from,to)
  if(!view)return false
  const mini=old.classList.contains('minimized'),max=old.classList.contains('maximized')
  const selected=front===from
  park(old)
  attachFrame(to,w,view,focus||selected,mini&&!focus,max)
  if(focus){
    present(to,()=>{},()=>{})
    activeWindow(to)
  }
  return true
}
const pendingRegroup=new WeakSet<HTMLElement>()
function reconcileTabs(){
  const current=visibleChat()
  if(showTabs()){
    if(!current)return
    // When regrouping existing windows, let the user finish any modal task first.
    for(const [,w] of tabWindows()){
      const modal=w.isConnected&&q('dialog[open]',w.ownerDocument)
      if(!modal)continue
      if(!pendingRegroup.has(modal)){
        pendingRegroup.add(modal)
        modal.addEventListener('close',()=>{if(signed&&showTabs())reconcileTabs()},{once:true})
      }
      return
    }
    for(const [id,w] of tabWindows()){
      if(id===current[0]||!w.isConnected)continue
      park(w)
      closeView(id)
    }
  }else{
    for(const [id,w] of tabWindows()){
      if(w.dataset.parked==='true')openConversation(id,w,false)
    }
  }
}
function openConversation(id:string,w:HTMLElement,focus=true){
  if(showTabs()&&!w.isConnected){
    const active=visibleChat()
    if(active&&q('dialog[open]',active[1].ownerDocument)){
      // Do not throw away a voice draft or a form when double-clicking a contact.
      w.dataset.parked='true'
      if(focus)present(active[0],()=>{},()=>{})
      taskbar()
      return
    }
    if(active&&switchDesktopTab(active[0],id,focus))return
  }
  present(id,view=>{
    const doc=view.document
    bindEvents(view,doc)
    const focused=()=>{
      const selected=q('.win.chat',doc)?.dataset.id
      if(selected)activeWindow(selected)
    }
    view.addEventListener('focus',focused)
    view.addEventListener('resize',()=>hideMenu(doc))
    doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&doc.hasFocus())focused()})
    attachFrame(id,w,view,focus)
    if(showTabs()){
      if(focus)w.style.zIndex=String(++z)
      reconcileTabs()
    }
  },()=>{
    w.classList.add('minimized')
    notify('Messenger','No se pudo abrir la conversación. Volvé a hacer doble clic.')
  },focus)
}
function focusWin(id: string, request=true) {
  if(desktop){
    const w=frames.get(id)
    if(!w)return
    if(id!=='main'&&request){openConversation(id,w);return}
    activeWindow(id)
    return
  }
  const w = frames.get(id)
  if (!w) return
  groupMsnChats(w)
  markRead(id)
  if (front !== id || !w.classList.contains('active')) {
    frames.forEach((v) => v.classList.remove('active'))
    w.classList.remove('minimized')
    w.classList.add('active')
    w.style.zIndex = String(++z)
    front = id
    replayPending(id)
    taskbar()
  }
}
function nextWin() {
  front = ''
  const v = [...frames.values()]
    .filter((w) => !w.classList.contains('minimized'))
    .sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0]
  if (v) focusWin(v.dataset.id!)
  else if (mobile() && frames.has('main') && [...frames.keys()].some((k) => contact(k))) focusWin('main')
  taskbar()
}
function closeWin(id: string) {
  onTopWindows.delete(id)
  const draft=frames.get(id)
  if(draft)saveEditor(id,draft)
  const keepUnread=canReopen(id)&&unread.has(id)
  if(desktop&&showTabs()&&id!=='main'&&frames.get(id)?.isConnected){
    const candidates=tabWindows().filter(([k])=>k!==id)
    const next=candidates.sort(([,a],[,b])=>Number(b.style.zIndex||0)-Number(a.style.zIndex||0))[0]
    if(next)switchDesktopTab(id,next[0],false)
  }
  const room=roomAddress(id)
  const current=frames.get(id)
  if(current){stopWink(current);updateComposer(current,false,rich)}
  exchange.close(id,false)
  if(!keepUnread)unplayed.delete(id)
  if(room){
    dropWallTickets(id)
    switchboard.leave(id)
    histories.delete(id)
    liveDrafts.delete(id)
    typing.delete(id)
  }
  if (id === previewId) histories.delete(id)
  if (id === 'main') {
    clearTimeout(loginTimer)
    loginTimer = 0
  }
  const w = frames.get(id)
  if (!w) return
  if(desktop&&id!=='main'){
    if(w.isConnected)hideMenu(w.ownerDocument)
    if(w.ownerDocument!==document) {
      cancel(w.ownerDocument)
      if(popupHost===w.ownerDocument)popupHost=document
    }
    desktop.dismiss(id)
  }
  w.remove()
  callButtonGuard.forget(id)
  frames.delete(id)
  closeView(id)
  if(!keepUnread){unread.delete(id);flashSince.delete(id)}
  if(markContacts&&signed)listContacts()
  if(desktop&&front===id)front=''
  if (front === id) {
    const another=showTabs()&&w.classList.contains('chat')&&tabWindows().sort(([,a],[,b])=>Number(b.style.zIndex)-Number(a.style.zIndex))[0]
    if(another)focusWin(another[0])
    else nextWin()
  }
  taskbar()
  if (single && !frames.size) {
    window.close()
    if (!window.closed) location.replace(location.pathname)
  }
}
function notify(name: string, text: string, id = 'main', arrival = false) {
  if (!alerts && contact(id)) return
  alertsSeen.unshift({at:Date.now(),name:name.slice(0,100),text:text.slice(0,500)})
  if(alertsSeen.length>30)alertsSeen.length=30
  if(!arrival&&!showMessageBody&&contact(id))text='Te ha enviado un mensaje.'
  if(desktop){
    const person=contact(id)
    desktop.notify({id,name,text,arrival,edition:edition.id,brand:edition.brand,avatar:person&&edition.personal?person.avatar:null,photo:person&&edition.personal?photos.get(person.id)?.src:undefined})
    return
  }
  q('#toast')?.remove()
  clearTimeout(toastTimer)
  const person=contact(id)
  const face=person&&edition.personal?'<span class="notice-face">'+av(person.avatar,person.id)+'</span>':''
  desk.insertAdjacentHTML(
    'beforeend',
    `<aside id="toast"  role="status" aria-live="polite" class="${arrival ? 'contact-online' : ''}"><div class="toast-bar">${icon('2028')} ${edition.brand}${btn('dismiss', '×', 'Cerrar aviso', 'dismiss')}</div>${btn('open', face + '<span><b>' + esc(name) + '</b><br>' + esc(text) + '</span>', '', 'notice', id)}<div class="toast-bottom">${btn('options', 'Opciones', '', 'link')}${orig('logo')}</div></aside>`,
  )
  const toast = q('#toast')
  const expire = () => {
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      toast.classList.add('leaving')
      window.setTimeout(() => toast.remove(), 240)
    }, 5500)
  }
  toast.onmouseenter = () => clearTimeout(toastTimer)
  toast.onmouseleave = expire
  toast.addEventListener('focusin', () => clearTimeout(toastTimer))
  toast.addEventListener('focusout', expire)
  expire()
}
function caption(name:string,id?:string){
  const controls=id&&desktop?.windows?
    btn('min','','Minimizar','min')+btn('max','','Maximizar','max')+btn('close','','Cerrar','close'):
    id==='main'||(desktop&&id)?'':(id?btn('min','','Minimizar','min'):'')+btn(id?'close':'cancel','','Cerrar','close')
  return `<header class="caption">${badge(id||'main')}<strong>${esc(name)}</strong>${controls}</header>`
}
function place(_w:HTMLElement){}
function frame(id: string, background=false) {
  let w = frames.get(id)
  if (w) {
    if(!background)focusWin(id)
    return w
  }
  w = document.createElement('section')
  w.className = 'win ' + (apps.has(id) ? id : id === 'main' ? 'main' : 'chat')
  w.dataset.id = id
  w.setAttribute('aria-label', title(id))
  w.innerHTML = caption(title(id), id) + '<div class="client"></div><div class="grip"></div>'
  frames.set(id, w)
  if(background||desktop&&id!=='main')w.classList.add('minimized')
  if(!desktop||id==='main')desk.append(w)
  if(background)place(w)
  else {
    frames.forEach((v) => place(v))
    if(!desktop||id==="main")focusWin(id)
  }
  return w
}
function menubar(names: string[]) {
  return '<nav>' + names.map((n) => btn('menu', esc(n), '', '', n)).join('') + '</nav>'
}
function mainWindow() {
  const main = frame('main')
  const pane = q('.client', main)
  pane.innerHTML =
    menubar(
      signed
        ? ['Archivo', 'Contactos', 'Acciones', 'Herramientas', 'Ayuda']
        : ['Archivo', 'Herramientas', 'Ayuda'],
    ) +
    `<div class="brand">${orig('logo')}<span>Messenger</span>${signed ? btn('sounds', icon(sound ? 'sound' : 'mute'), 'Configurar sonidos') + btn('sort', icon('small-up-down'), 'Cambiar la organización de los contactos') : ''}</div>`
  if (!signed) {
    clearTimeout(loginTimer)
    loginTimer = 0
    taskbar()
    renderLogin(main,pane)
    return
  }
  pane.insertAdjacentHTML(
    'beforeend',
    `<div class="profile">${btn('avatar', av(profile.avatar), 'Cambiar imagen para mostrar', 'myavatar')}
    <div>${btn('status', '<b>' + esc(profile.name) + '</b> (' + statusName(profile.status) + ') ' + arrow, 'Cambiar estado', 'nick')}
    ${btn('personal', rich(profile.personal) || 'Escribí un mensaje personal', 'Mensaje personal', 'personal')}
    <div class="quick">${btn('inbox', icon('mail') + ' (0)', 'Bandeja de entrada') + btn('profile', icon('passport'), 'Editar perfil') + btn('music', orig('emo-15') + (showMusic ? '<span>' + esc(song) + '</span>' : ''), 'Mostrar lo que estoy escuchando', 'music')}</div></div></div>
    <div class="find"><input type="search" aria-label="Buscar un contacto" placeholder="Buscar un contacto">${btn('add', icon('add-contact'), 'Agregar un contacto')}</div>
    <div class="msn-network" role="status"></div><div class="roster"><aside>${btn('contacts', icon('2028'), 'Contactos', 'chosen') + btn('inbox', icon('mail'), 'Correo') + btn('avatar', icon('butterfly'), 'Imágenes para mostrar') + btn('sounds', icon('sound'), 'Sonidos')}</aside><div class="list"></div></div>
    <div class="ad">${btn('about', pic('extra/banner.gif'), 'Acerca de Messenger Retro')}</div>`,
  )
  msnMainLook(main)
  q('input', pane).oninput = listContacts
  listContacts()
  taskbar()
}
let loginTimer = 0
type AccessResult={expiresAt?:number,phoneHost?:string,error?:string}
async function account(path:string,data?:Record<string,string>):Promise<AccessResult>{
  const res=await fetch(path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  if(!res.headers.get('Content-Type')?.includes('application/json'))throw Error('No se pudo contactar al servidor.')
  const info:AccessResult=await res.json()
  if(!res.ok)throw Error(info.error||'No se pudo iniciar sesión. Volvé a intentar.')
  return info
}
let resetAuth=Promise.resolve()
function forgetPhone(){
  clearTimeout(sessionExpiry)
  phoneActive=false
  resetAuth=account('/v1/logout',{}).then(()=>{},()=>{})
  return resetAuth
}
function expired(){
  if(!phoneActive)return
  logout()
  q('.auth-note').textContent='La sesión por celular venció. Volvé a ingresar.'
}
window.addEventListener('token-expired',expired)
function renderLogin(main:HTMLElement,pane:HTMLElement) {
  pane.insertAdjacentHTML('beforeend',`<form class="login" autocomplete="off">
    <div class="login-art">${icon('msn-people')}</div>
    <h1>Iniciar sesión</h1>
    <label>Conectarme como
      <select name="mode">
        <option value="guest">Visitante</option>
        <option value="shared">Sesión compartida</option>
        <option value="sms">Con mi celular</option>
        <option value="local">Probar sin conexión</option>
      </select>
    </label>
    <label hidden>Contraseña o enlace de invitación<input type="password" name="channel" autocomplete="new-password" maxlength="256" spellcheck="false"></label>
    <label hidden>Celular con código de país<input type="tel" name="phone" autocomplete="tel" placeholder="+54 9 351 …" maxlength="24"></label>
    <label hidden>Código del SMS<input type="text" inputmode="numeric" name="code" autocomplete="one-time-code" maxlength="10"></label>
    <label>Apodo en Messenger<input type="text" name="nickname" maxlength="40" autocomplete="off" value="${esc(profile.name)}"></label>
    <label class="as">Iniciar sesión como <select name="status"><option value="online">En línea</option></select></label>
    <button class="xp primary" type="submit">Iniciar sesión</button>
    <button class="link" type="button" id="retry" hidden>Cambiar número</button>
    <div class="explain auth-note" role="status"></div>
    ${btn('about','Acerca de Messenger Retro','','link')}</form>`)
  msnMainLook(main)
  const form=q<HTMLFormElement>('form',pane)
  const get=(key:string)=>q<HTMLInputElement>('[name='+key+']',form)
  const mode=get('mode'), phone=get('phone'), code=get('code'), channel=get('channel')
  const submit=q<HTMLButtonElement>('[type=submit]',form),retry=q<HTMLButtonElement>('#retry',form)
  const note=q('.auth-note',form)
  let sent=false,waiting=false
  const update=()=>{
    const sms=mode.value==='sms',shared=mode.value==='shared'
    phone.parentElement!.hidden=!sms||!phoneHost
    phone.readOnly=sent
    code.parentElement!.hidden=!sent
    channel.parentElement!.hidden=!shared
    retry.hidden=!sent
    submit.disabled=waiting||sms&&!phoneHost
    submit.textContent=sms&&!sent?'Enviar código':'Iniciar sesión'
    note.textContent=shared?'Usen la misma clave para encontrarse.':sms?
      !phoneHost?'El acceso por SMS requiere un servidor configurado. Por ahora podés entrar como visitante.':
      sent?'Ingresá el código que recibiste por SMS.':'Tu número se verificará a través de '+new URL(phoneHost).host+'.':
      mode.value==='local'?'Practicá con contactos de prueba en este equipo.':'Vas a aparecer en la lista de visitantes del escritorio XP.'
  }
  retry.onclick=mode.onchange=()=>{sent=false;code.value=phone.value=channel.value='';update()}
  update()
  if(window.retro)void account('/settings').then(cfg=>{phoneHost=cfg.phoneHost||'';if(!waiting)update()}).catch(()=>{})
  form.onsubmit=async e=>{
    e.preventDefault()
    if(waiting||signed||loginTimer||submit.disabled)return
    waiting=true
    for(const field of all('input,select,button',form))field.setAttribute('disabled','')
    try{
      await resetAuth
      const kind=mode.value
      let key=''
      if(kind==='shared'){
        if(!channel.value.trim())throw Error('Escribí la contraseña o pegá el enlace.')
        const raw=channel.value
        if(/^https?:\/\//i.test(raw)){
          if(!raw.startsWith(guestHost+'/#canal=')||!/^[a-f0-9]{64}$/.test(raw.slice((guestHost+'/#canal=').length)))throw Error('El enlace de invitación no es válido.')
          key=raw.slice((guestHost+'/#canal=').length)
        }else key=await xpChannel(raw)
      }
      if(kind==='sms'){
        const number=phone.value.replace(/[\s()-]/g,'')
        if(!/^\+[1-9]\d{7,14}$/.test(number))throw Error('Ingresá el número completo con + y el código de país.')
        if(!sent){
          note.textContent='Solicitando código…'
          await account('/v1/code',{phone:number})
          sent=true
          update()
          setTimeout(()=>code.focus(),0)
          return
        }
        if(!/^\d{4,10}$/.test(code.value.trim()))throw Error('Revisá el código que recibiste.')
        const result=await account('/v1/verify',{phone:number,code:code.value.trim()})
        if(!form.isConnected){void forgetPhone();return}
        phoneActive=true
        sessionExpiry=window.setTimeout(expired,Math.max(0,(result.expiresAt||0)-Date.now()))
      }
      if(!form.isConnected)return
      profile.name=cleanNick(get('nickname').value)||randomNickname()
      profile.status=(edition.choosePresence?get('status').value:'online') as Presence
      liveEnabled=kind!=='local'
      channelSecret=key
      privateChannel=!!key
      startMessenger()
    }catch(error){
      note.textContent=error instanceof Error?error.message:'No se pudo iniciar sesión.'
    }finally{
      waiting=false
      if(!loginTimer)for(const field of all('input,select,button',form))field.removeAttribute('disabled')
    }
  }
}
function startMessenger(){
  const pane=q('.login')
  pane.innerHTML=pic('extra/msn-419.gif','signin')+'<h1 role="status">Iniciando sesión…</h1><span class="sign-email">'+esc(profile.name)+'</span>'+btn('stopLogin','Cancelar','','xp')
  loginTimer=window.setTimeout(()=>{
    loginTimer=0
    if(!pane.isConnected)return
    signed=true
    if(liveEnabled){live.setChannel(channelSecret);live.start(publicProfile(),phoneActive)}
    runDemo()
    mainWindow()
    for(const m of pendingLive.splice(0))deliverPending(m)
    if(privateChannel)shareTip()
  },1050)
}

function persistProfile() {
  if(liveEnabled&&signed){live.update(publicProfile());syncPhotos()}
  save('profile', { ...profile, avatar:profile.avatar===14?0:profile.avatar, name: 'Visitante', personal: '', status: 'online', email: visitorMail })
}
let cardTimer=0,leaveCardTimer=0
function clearContactCard(){
  clearTimeout(cardTimer)
  clearTimeout(leaveCardTimer)
  q('.live-preview')?.remove()
}
function installContactCards(list:HTMLElement){
  const leaving=()=>{clearTimeout(cardTimer);leaveCardTimer=window.setTimeout(clearContactCard,170)}
  for(const row of all('.friend',list)){
    const id=row.dataset.val!,c=contact(id)
    if(!c||c.blocked)continue
    row.setAttribute('aria-label',row.title)
    row.removeAttribute('title')
    row.onpointerenter=e=>{
      if(e.pointerType==='touch')return
      clearContactCard()
      cardTimer=window.setTimeout(()=>{
        if(!edition.live||!row.isConnected||!row.matches(':hover')||q('dialog[open],#popup')||!signed)return
        const card=document.createElement('aside')
        card.className='live-preview'
        card.dataset.for=id
        card.setAttribute('aria-label','Tarjeta de '+c.name)
        const person='<section>'+av(c.avatar,c.id)+'<div><b>'+esc(c.name)+'</b><small>'+esc(statusName(c.status))+'</small>'+
          (c.personal&&c.status!=='offline'?'<p>'+rich(c.personal)+'</p>':'')+'</div></section>'
        card.innerHTML=person+btn('open',icon('2003')+'Enviar un mensaje','','',id)+
          (edition.scenes?btn('favorite',icon('star')+(favorites.includes(id)?'Quitar de favoritos':'Agregar a favoritos')):btn('card',icon('contacts')+'Ver tarjeta de contacto'))
        card.onpointerenter=()=>clearTimeout(leaveCardTimer)
        card.onpointerleave=leaving
        card.onclick=()=>queueMicrotask(clearContactCard)
        desk.append(card)
        const r=row.getBoundingClientRect()
        const top=r.bottom+card.offsetHeight<desk.clientHeight?r.bottom:r.top-card.offsetHeight
        card.style.top=Math.max(2,top)+'px'
        card.style.left=Math.max(2,Math.min(desk.clientWidth-card.offsetWidth-3,r.left+12))+'px'
      },450)
    }
    row.onpointerleave=leaving
  }
  list.onscroll=clearContactCard
}
window.addEventListener('blur',clearContactCard)
document.addEventListener('pointerdown',e=>{if(!(e.target as HTMLElement).closest('.live-preview'))clearContactCard()})
document.addEventListener('keydown',clearContactCard)
function listContacts() {
  clearContactCard()
  liveStatus()
  newsList()
  const list = q('.main .roster .list')
  if (!list) return
  renderRoster(list,{edition,contacts:activeList(),favorites,fold,unread,markContacts,
    av:c=>av(c.avatar,c.id),presence,statusName,icon,btn,esc})
  liveListRender(frames.get('main')!,edition.id,activeList(),favorites,av)
  if(edition.live)installContactCards(list)
}

const histories = new Map<string, Message[]>()
const senderLabel=(jid:string)=>jid===previewId?previewContact.name:jid===live.myJid?profile.name:otherUsers.get(jid)?.name||pastUsers.get(jid)?.name||contacts.find(c=>c.id===jid)?.name||'Un contacto'
const liveAvailable=(jid:string)=>signed && liveState==='online' && profile.status!=='invisible' && otherUsers.has(jid) && !blockedLive.has(jid)
const liveTargets=(id:string)=>roomAddress(id)?switchboard.members(id):liveAvailable(id)?[id]:[]
const postEvent=(jid:string,event:object)=>live.send(jid,'event',JSON.stringify(event))
const transient=(id:string)=>isPeer(id)||roomAddress(id)
const photos=sharedPortrait({
  available:liveAvailable,send:postEvent,
  removed:id=>desktop?.dismiss(id),
  warn:text=>notify('Messenger',text),
  redraw(id){
    if(!signed)return
    if(frames.has(id))updateChat(id)
    for(const [group] of switchboard.rooms)if(frames.has(group))updateChat(group)
    listContacts()
  }
})
function syncPhotos(){
  const allowed=sharePortrait&&profile.avatar===14&&!edition.classic&&signed&&profile.status!=='invisible'
  photos.update(allowed?portrait:'',otherUsers.keys())
}
const groupTyping=new Map<string,string>()
const unplayed=new Map<string,number>()
function roomContact(id:string):Contact|undefined {
  if(!switchboard.rooms.has(id))return
  const members=switchboard.members(id)
  return {id,name:members.map(senderLabel).join(', ')||'Conversación en grupo',
    avatar:otherUsers.get(members[0])?.avatar??0,group:'Conversaciones',
    personal:'',status:members.length?'online':'offline'}
}
function newNotice(id:string,from:string,title:string,nudge=false,invitation=false,manual=false) {
  if (!signed) return
  nudge=nudge&&edition.gestures
  const first=!frames.has(id)
  if(first)chat(id,false)
  const w=frames.get(id)
  if(!w)return
  const hidden=!isReading(id)
  if(hidden){
    unread.add(id)
    flashSince.set(id,performance.now())
    taskbar()
    if(markContacts)listContacts()
    if((desktop||first||invitation||manual)&&alerts&&(manual||profile.status!=='busy'))notify(senderLabel(from),title,id)
  }
  if(manual || (profile.status!=='busy'&&(hidden||nudge||invitation))){
    audio(nudge?'nudge':'message')
    if(nudge&&!w.classList.contains('minimized'))jiggle(id)
    if(manual&&nudge&&w.classList.contains('minimized')&&shake&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      // append() repaints the taskbar in the same tick.
      requestAnimationFrame(()=>all('.chat-task.flashing',bar).find(b=>b.dataset.val===id)?.animate(
        [0,-4,4,-3,3,-2,2,0].map(y=>({transform:'translateY('+y+'px)'})),{duration:430}))
    }
  }
}
function liveReceive(id:string,from:string,kind:'text'|'nudge'|'wink'|'typing',text:string) {
  if(!liveAvailable(from)||!contact(id))return
  window.clearTimeout(typingTimers.get(id))
  typingTimers.delete(id)
  typing.delete(id)
  groupTyping.delete(id)
  if(kind==='typing') {
    typing.add(id)
    groupTyping.set(id,senderLabel(from))
    statusLine(id)
    typingTimers.set(id,window.setTimeout(()=>{
      typing.delete(id)
      groupTyping.delete(id)
      typingTimers.delete(id)
      statusLine(id)
    },5300))
    return
  }
  const who=senderLabel(from)
  const nudge=kind==='nudge',wink=kind==='wink'
  const body=nudge?who+' ha enviado un zumbido.':text
  newNotice(id,from,wink?'Te ha enviado un guiño.':body,nudge)
  append(id,{from,by:who,kind,body,at:Date.now(),color:roomAddress(id)?['#154488','#8c2860','#11804b','#793677','#8a4400'][parseInt(from.slice(0,2),16)%5]:'#a00074',...(kind==='text'?incomingFmt.get(from):{})})
  if(wink&&autoWinks&&edition.gestures){
    if(isReading(id))playWink(id,Number(text))
    else unplayed.set(id,Number(text))
  }

}
const switchboard:Switchboard=new Switchboard({
  self:()=>live.myJid,
  available:liveAvailable,name:senderLabel,post:postEvent,
  show(id) {chat(id)},
  update(id,note) {
    if(!signed||!contact(id))return
    if(note)append(id,{from:'me',kind:'system',body:note,at:Date.now()})
    else updateChat(id)
  },
  offered(from,room,people) {
    newNotice(from,from,'Te ha invitado a una conversación en grupo.',false,true)
    const names=people.filter(j=>j!==from).map(senderLabel)
    append(from,{from,kind:'system',room,at:Date.now(),body:senderLabel(from)+' te invita a una conversación en grupo'+(names.length?' con '+names.join(', '):'')+'.'})
  },
  received:liveReceive,
})
const exchange=messengerExchange({
  applyWall:applyPhotoWall,
  available:liveAvailable,targets:liveTargets,signal:postEvent,name:senderLabel,
  window:id=>frames.get(id),show(id,jid,media,incoming,title){
    if(incoming)newNotice(id,jid,'Nueva invitación · '+title,false,true)
    append(id,{from:incoming?jid:'me',kind:'system',body:'['+title+']',media,at:Date.now()})
  },
  warn:s=>notify('Messenger',s),redraw:updateChat,button:btn,escape:esc,dialog,closeDialog:cancel,icon,
})
function routeLiveEvent(from:string,body:string) {
  if(!liveAvailable(from))return
  let data
  try { data=JSON.parse(body) } catch{return}
  if(!data||typeof data!=='object')return
  if(data.type==='portrait'){photos.receive(from,data);return}
  if(data.type==='format'){
    const decoded=decodeMsnFont(data.code)
    if(decoded)incomingFmt.set(from,decoded)
    return
  }
  if(data.type==='wink' && typeof data.id==='string' && /^(?:[0-9]|1[0-5])$/.test(data.id))
    liveReceive(from,from,'wink',data.id)
  else if(data.type==='background')wallEvent(from,data)
  else if(data.type==='group')switchboard.handle(from,data)
  else if(data.type==='rtc')exchange.receive(from,data)
}
function deliverPending(m:SessionMessage) {
  if(m.kind==='event')routeLiveEvent(m.from,m.body)
  else receive(m.from,m.body,m.kind==='nudge')
}
function endConversationSession(){
  photos.clear()
  portrait=''
  sharePortrait=false
  if(profile.avatar===14)profile.avatar=0
  lastPicked.emotes=[]
  lastPicked.winks=[]
  incomingFmt.clear()
  outgoingFmt.clear()
  buzzSent.clear()
  alertsSeen.length=0
  for(const key of msnTints.keys())if(transient(key))msnTints.delete(key)
  wallGeneration++
  wallQuestion=false
  chatWalls.clear()
  wallTickets.clear()
  exchange.clear()
  switchboard.clear()
  pendingLive.length=0
  for(const timer of typingTimers.values())clearTimeout(timer)
  typingTimers.clear()
  groupTyping.clear()
  unplayed.clear()
  liveDrafts.clear()
  recentChats.clear()
  histories.clear()
  pastUsers.clear()
}
function inviteFriends(id:string){
  if(!transient(id)||liveState!=='online'||profile.status==='invisible'){
    dialog(id,'Invitar a un contacto','<p>Para conversar en grupo, entrá con otras personas a la misma sesión de Messenger y abrí un chat con una de ellas.</p>')
    return
  }
  const room=switchboard.rooms.get(id)
  const candidates=[...otherUsers.values()].filter(p=>liveAvailable(p.id) && p.id!==id && !room?.members.includes(p.id)&& !room?.pending.has(p.id))
  if(!candidates.length) {
    dialog(id,'Invitar a un contacto','<p>No hay más personas disponibles en tu sesión. Cuando se conecte alguien más, podrás invitarlo desde aquí.</p>')
    return
  }
  const d=dialog(id,'Invitar a un contacto',
    '<p>Seleccioná las personas que querés invitar a esta conversación.</p><div class="msn-invite">'+
    candidates.map(c=>`<label><input type="checkbox" name="people" value="${c.id}">${presence(c.status)}<span>${esc(c.name)}</span></label>`).join('')+
    '</div><p class="invite-note">'+(room?'Los nuevos participantes solo verán los mensajes que se envíen después de que se unan.':'Se abrirá una conversación nueva. Tu historial con '+esc(senderLabel(id))+' seguirá siendo privado.')+'</p>'+ok('Invitar'),
    f=>{
      const people=f.getAll('people').map(String).filter(liveAvailable)
      if(!signed||!people.length)return
      if(room)people.forEach(j=>switchboard.invite(id,j))
      else if(liveAvailable(id)) {
        if(!switchboard.create([id,...people]))notify('Messenger','Cerrá una conversación grupal antes de abrir otra.')
      }
    })
  const submit=q<HTMLButtonElement>('[type=submit]',d)
  submit.disabled=true
  const remaining=10-(room?room.members.length+room.pending.size:2)
  d.onchange=()=>{
    const n=all('input:checked',d).length
    submit.disabled=n<1||n>remaining
    for(const x of d.querySelectorAll<HTMLInputElement>('input:not(:checked)'))x.disabled=n>=remaining
  }
}
function showPeople(id:string,callType?:'camera'|'voice') {
  const people=switchboard.members(id)
  const d=dialog(id,callType?'Elegí a quién llamar':'Participantes',
    '<p>'+(callType?'Las llamadas son individuales. Elegí un contacto.':'Participantes de la conversación')+'</p><div class="msn-invite">'+
    (people.map(j=>btn('member',av(otherUsers.get(j)?.avatar||0,j)+'<span data-i18n-ignore>'+esc(senderLabel(j))+'</span>',senderLabel(j),'room-person',j)).join('')||'<p>Esperando a que se unan tus contactos…</p>')+'</div>')
  for(const b of all('[data-act=member]',d))b.onclick=e=>{
    e.stopPropagation()
    const jid=b.dataset.val!
    cancel(d.ownerDocument)
    if(!liveAvailable(jid))return
    chat(jid)
    if(callType)askCall(jid,callType==='camera')
  }
}
function askCall(id:string,video:boolean){
  if(roomAddress(id)){showPeople(id,video?'camera':'voice');return}
  if(!liveAvailable(id)){
    dialog(id,video?'Videollamada':'Llamada de voz','<p>Para llamar necesitás otro usuario conectado a la misma sesión. Los contactos de prueba no atienden llamadas.</p>')
    return
  }
  dialog(id,video?'Videollamada':'Llamada de voz',`<p>¿Querés llamar a <b>${esc(senderLabel(id))}</b>?</p>
    <p>Al aceptar la invitación, ambos usarán ${video?'la cámara y el micrófono':'el micrófono'}. La conexión es directa y puede revelar tu IP al contacto.</p>`+ok('Llamar'),()=>exchange.call(id,video))
}
function replayPending(id:string) {
  const wink=unplayed.get(id)
  if(wink!==undefined && !frames.get(id)?.ownerDocument.hidden&&autoWinks&&edition.gestures) {unplayed.delete(id);playWink(id,wink)}
}
function readFront(){
  if(desktop&&document.hasFocus()&&frames.has('main'))activeWindow('main')
  else if(isReading(front)){markRead(front);replayPending(front)}
}
document.addEventListener('visibilitychange',readFront)
window.addEventListener('focus',readFront)

function canSaveDemo(id:string){
  return keepDemoText && !privateChannel && !phoneActive && id!==previewId && !transient(id)
}
function historyFor(id: string) {
  if (!histories.has(id)) {
    const seed: Message[] =
      id === 'mariana@example.test'
        ? [
            {
              from: id,
              at: Date.now() - 97000,
              kind: 'text',
              body: 'Holaaa! ¿Estás? :)',
              color: '#a00074',
            },
            {
              from: 'me',
              at: Date.now() - 74000,
              kind: 'text',
              body: 'Siii, recién me conecto :D',
              color: '#000080',
            },
            {
              from: id,
              at: Date.now() - 40000,
              kind: 'text',
              body: '¿Me pasás el tema que estás escuchando? (8)',
              color: '#a00074',
            },
          ]
        : []
    const saved=canSaveDemo(id)?load<Message[]>('chat:'+id,seed):seed
    const stored=id===previewId||transient(id)?[]:(Array.isArray(saved)?saved:seed)
      .filter(m=>m&&typeof m.body==='string'&&!m.media&&!m.picture&&!m.room&&!m.wallOffer)
    histories.set(
      id,
      stored.map((m) => ({
        ...m,
        from:
          m.from === profile.name || m.from === profile.email
            ? 'me'
            : m.from === contact(id)?.name
              ? id
              : m.from,
        body: m.kind === 'wink' && !winks[Number(m.body)] ? '0' : m.body,
      })),
    )
  }
  return histories.get(id)!
}
const scrollPositions=new WeakMap<HTMLElement,number>()
function rememberScroll(log:HTMLElement){
  if(log.clientHeight>0)scrollPositions.set(log,log.scrollHeight-log.clientHeight-log.scrollTop<=20?-1:log.scrollTop)
}
function restoreScroll(log:HTMLElement){
  const top=scrollPositions.get(log)??-1
  if(log.clientHeight>0)log.scrollTop=top<0?log.scrollHeight:top
}
function updateChat(id: string, restoring=false) {
  const w = frames.get(id),
    c = contact(id)
  if (!w || !c) return
  w.setAttribute('aria-label', title(id))
  q('header strong', w).textContent = title(id)
  if(w.ownerDocument!==document)w.ownerDocument.title=title(id)
  const group=roomAddress(id),others=group?switchboard.members(id):[]
  w.classList.toggle('multi',group)
  w.dataset.myStatus=profile.status
  w.dataset.peerStatus=c.status
  if(edition.scenes)w.style.setProperty('--msn-peer-scene',msnScenes[sceneNumber(c.scene)][1])
  else w.style.removeProperty('--msn-peer-scene')
  if(group) {
    q('.who',w).innerHTML=icon('contacts')+'<span title="'+esc(c.name)+'"><b>Para:</b> <span data-i18n-ignore>'+esc(c.name)+'</span></span>'+btn('participants',arrow,'Ver participantes')
    const side=q('.side.top',w)
    side.innerHTML='<div class="msn-people">'+btn('participants','Participantes ('+(others.length+1)+')','Ver participantes','people-head')+
      others.map(j=>btn('open',av(otherUsers.get(j)?.avatar||0,j)+'<span data-i18n-ignore>'+esc(senderLabel(j))+'</span>','Conversar con '+senderLabel(j),'room-person',j)).join('')+
      btn('invite',icon('add-contact')+' Invitar…','Invitar a un contacto','room-add')+'</div>'
    q<HTMLElement>('.corner [data-act=block]',w).hidden=true
  }else{
  q('.who', w).innerHTML =
    presence(c.status) +
    '<span><b>Para:</b> ' +
    '<span data-i18n-ignore>'+esc(c.name)+'</span>' +
    (isPeer(id) ? ' · Messenger Retro' : ' &lt;' + esc(c.id) + '&gt;') +
    '</span>' +
    ((!edition.classic&&photos.get(id)&&!photos.get(id)?.src)?
      (photos.get(id)?.pending?'<small>Recibiendo foto…</small>':btn('getPortrait','Ver foto','Recibir la foto de '+c.name,'link')):'')+
    btn('personMenu', arrow, 'Opciones del contacto')
  q('.other', w).innerHTML = av(c.avatar,c.id)
  }
  q('.mine', w).innerHTML = av(profile.avatar)
  const area = q<HTMLTextAreaElement>('textarea', w)
  area.style.cssText = style(format)
  updateComposer(w,edition.inline,rich)
  area.disabled = !!c.blocked || (transient(id) && c.status === 'offline')
  if(group)area.placeholder=area.disabled?'Esperando a los demás participantes…':''
  const log = q('.log', w)
  repaintWall(id)
  const playing=Array.from(log.querySelectorAll('audio')).filter(a=>!a.paused)
  if(!restoring)rememberScroll(log)
  log.innerHTML =
    `<div class="security" data-i18n-ui>${icon('info')}<span>${transient(id)?'Cifrado de extremo a extremo. '+(group?'Cada participante recibe una copia cifrada para su sesión.':btn('verification','Verificar cifrado','Verificar cifrado','link')):'Nunca reveles tus contraseñas o números de tarjetas de crédito en una conversación de mensajes instantáneos.'}</span></div>` +
    (c.blocked
      ? '<div class="sys" data-i18n-ui>Bloqueaste a este contacto. ' + btn('block', 'Desbloquear', '', 'link') + '</div>'
      : c.status === 'offline'
        ? group ? '<div class="sys" data-i18n-ui>Todavía no hay otros participantes en esta conversación.</div>' : isPeer(id)
          ? '<div class="sys" data-i18n-ui>El contacto salió de Messenger.</div>'
          : '<div class="sys" data-i18n-ui>El contacto está sin conexión. El mensaje quedará en el historial local.</div>'
        : '') +
    historyFor(id)
      .map((m,position) => {
        const mine = m.from === 'me' || m.from === profile.email,
          name = mine ? profile.name : m.by||c.name
        if(m.wallOffer)return wallInviteRow(m.wallOffer)
        if(m.media)return exchange.render(m.media)
        if(m.room) {
          const invite=switchboard.offers.get(m.room)
          return '<div class="sys room-invitation">'+icon('add-contact')+esc(m.body)+'<br>'+
            (!invite?'Invitación cerrada.':invite.accepted?'Esperando confirmación…':
            btn('roomJoin','Aceptar','Aceptar invitación','link',m.room)+' '+btn('roomDecline','Rechazar','Rechazar invitación','link',m.room))+'</div>'
        }
        if (m.kind === 'system' || m.kind === 'nudge')
          return `<div class="sys">${m.kind === 'nudge' && edition.gestures ? icon('nudge') : ''}${esc(m.body)}</div>`
        if (m.kind === 'wink')
          return '<div class="sys wink-row">'+esc(name)+' envía un guiño.'+
            (edition.gestures&&winks[Number(m.body)]?
              btn('replay',winkPic(Number(m.body))+'<u>Reproducir «'+esc(winks[Number(m.body)][1])+'»</u>','Reproducir este guiño','link wink-replay',m.body):'')+'</div>'
        return `<article data-msg="${position}" title="${clock(m.at)}"><div>${esc(name)} dice:</div><p style="${style(m)}">${rich(m.body)}</p></article>`
      })
      .join('')
  for(const player of playing){
    const match=Array.from(log.querySelectorAll('audio')).find(a=>a.src===player.src)
    if(match){ match.replaceWith(player);void player.play().catch(()=>{}) }
  }
  restoreScroll(log)
  statusLine(id)
  taskbar()
}
function statusLine(id: string) {
  const w = frames.get(id),
    c = contact(id)
  if (!w || !c) return
  if(w.dataset.later==='true'){
    q('.statusline',w).innerHTML=btn('latest','↓ Hay mensajes nuevos. Ir al final de la conversación.','Mostrar los mensajes nuevos','link')
    return
  }
  const last = historyFor(id)
    .filter((m) => m.from === id || (roomAddress(id) && m.from!=='me'))
    .at(-1)
  q('.statusline', w).innerHTML = edition.typing && typing.has(id)
    ? icon('pencil') + ' ' + esc(groupTyping.get(id)||c.name) + ' está escribiendo un mensaje…'
    : last
      ? 'Último mensaje recibido a las ' + clock(last.at) + '.'
      : esc(c.name) + ' · ' + statusName(c.status)
}
function chat(id: string, activate = true) {
  const c = contact(id)
  if (!signed || !c || (otherUsers.size && id!==previewId && !transient(id))) {
    mainWindow()
    return
  }
  const fresh=!frames.has(id)
  const w = frame(id,!activate)
  if (!q('textarea', w)) {
    q('.client', w).innerHTML =
      menubar(['Archivo', 'Editar', 'Acciones', 'Herramientas', 'Ayuda']) +
      `<div class="toolbar">${[
        ['invite', 'Invitar'],
        ['file', 'Enviar archivos'],
        ['camera', 'Vídeo'],
        ['voice', 'Voz'],
        ['activities', 'Actividades'],
        ['game', 'Juegos'],
      ]
        .map(([a, n]) =>
          btn(
            a,
            orig(a) +
              '<span>' +
              n +
              (a === 'camera' || a === 'game' || a === 'activities' ? arrow : '') +
              '</span>',
            n,
          ),
        )
        .join('')}
      <div class="corner"><div>${btn('block', icon('small-block'), 'Bloquear o desbloquear') + btn('tint',icon('small-paint'),'Cambiar color')+btn('chrome','▤','Mostrar marco y barra de menús','restore-chrome')}</div>${orig('logo')}</div></div>
      <div class="conversation">
        <div class="readbox"><div class="who"></div><div class="log" role="log" tabindex="0" aria-label="Historial"></div></div>
        <div class="side top">${btn('card', '', 'Ver contacto', 'other display') + btn('hideAv', icon('expand-right'), 'Ocultar imágenes', 'toggleAv')}</div>
        <div class="compose">
          <div class="format">${[
            ['font', 'letter', 'Fuente'],
            ['emotes', 'happy', 'Emoticonos'],
            ['wall', 'mountain', 'Fondos'],
            ['winks', 'wink', 'Guiños'],
            ['clip', 'voice-clip', 'Clip de voz (mantener F2 para grabar)'],
            ['nudge', 'nudge', 'Enviar un zumbido'],
          ]
            .map(([a, p, n]) =>
              btn(
                a,
                icon(p) +
                  (['emotes', 'wall', 'winks'].includes(a)
                    ? arrow
                    : a === 'clip'
                      ? '<span>Clip de voz</span>'
                      : ''),
                n,
              ),
            )
            .join('')}</div>
          <div class="entry"><textarea aria-label="Escribir un mensaje" maxlength="2000" autocomplete="off" spellcheck="false"></textarea>
          <div class="ink" hidden><canvas width="660" height="136" aria-label="Dibujar"></canvas>${btn('erase', 'Borrar', '', 'link')}</div>
          <div class="sendbox">${btn('send', 'Enviar', 'Enviar (Enter)', 'send') + btn('search', 'Buscar', 'Buscar en la conversación')}</div></div>
          <div class="tabs">${btn('ink', icon('tab-paint'), 'Escritura a mano') + btn('text', icon('tab-letter'), 'Escritura con teclado', 'selected')}</div>
        </div>
        <div class="side bottom">${btn('avatar', '', 'Cambiar mi imagen', 'mine display')}</div>
      </div>
      ${btn('showAv', icon('expand-left'), 'Mostrar imágenes', 'showAv')}<div class="statusline"></div>`
    const area = q<HTMLTextAreaElement>('textarea', w)
    const log=q('.log',w)
    log.addEventListener('scroll',()=>{
      if(!log.clientHeight)return
      rememberScroll(log)
      if(scrollPositions.get(log)===-1){
        if(w.dataset.later==='true'){
          delete w.dataset.later
          statusLine(id)
        }
        if(isReading(id))markRead(id)
      }
    })
    if (id===previewId) {
      w.dataset.simulation='local'
      area.readOnly=true
      area.placeholder='Esta conversación es una prueba local.'
    }
    if (transient(id)) area.maxLength = 1600
    const saved=recentChats.get(id)
    recentChats.delete(id)
    // Import a legacy demo draft once, then keep it only for this session.
    area.value=liveDrafts.get(id)||''
    if(saved)area.setSelectionRange(saved.start,saved.end,saved.direction)
    area.oninput = () => sendDraft(id, area.value)
    area.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault()
        send(id)
      }
    }
    hookupInk(w,format.color,saved?.ink)
    if(saved?.drawing&&edition.handwriting&&saved.ink){
      area.hidden=true
      q('.ink',w).hidden=false
      all('.tabs button',w).forEach(b=>b.classList.toggle('selected',b.dataset.act==='ink'))
    }
    allowWallDrop(w,id)
    msnChatLook(w)
  }
  updateChat(id)
  if(fresh&&desktop&&activate)focusWin(id)
  taskbar()
  if (activate && !mobile() && w.isConnected) q('textarea', w).focus()
}
function append(id: string, m: Message) {
  const w=frames.get(id)
  if(w){
    const log=q('.log',w)
    rememberScroll(log)
    if(m.from==='me'){
      log.scrollTop=log.scrollHeight
      scrollPositions.set(log,-1)
      delete w.dataset.later
    }else if((scrollPositions.get(log)??-1)>=0)w.dataset.later='true'
  }
  const messages = historyFor(id)
  messages.push(m)
  if (messages.length > 120) {
    const dropped=messages.shift()
    if(dropped?.wallOffer)wallTickets.delete(dropped.wallOffer)
  }
  if (canSaveDemo(id)) save('chat:' + id, messages.filter(x=>!x.media&&!x.picture&&!x.room))
  updateChat(id)
}
function jiggle(id: string) {
  const w = frames.get(id)
  if (!w || !shake || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const moving=q('.log[data-motion]',w)
  if(moving){
    for(const animation of moving.getAnimations()){
      animation.updatePlaybackRate(5)
      window.setTimeout(()=>animation.updatePlaybackRate(1),850)
    }
  }
  if(desktop&&isReading(id)&&!w.classList.contains('maximized')){
    controlView(id,'nudge')
    return
  }
  w.animate(
    [0, -10, 12, -8, 9, -7, 6, -5, 4, -2, 0].map((v, i) => ({
      transform: `translate(${v}px,${i % 3 ? v / 2 : -v / 2}px)`,
    })),
    { duration: 460 },
  )
}
function playWink(id: string, i: number) {
  const host=frames.get(id)
  if(!host||!edition.gestures||!winks[i])return
  runWink(host,winks[i][0],winks[i][1],file,()=>sound)
}
function myWinks(id:string,start=0){
  const c=contact(id)
  const d=dialog(id,'Mis guiños',
    '<div class="wink-theater" aria-label="Vista previa"></div>'+
    '<div class="wink-catalog"><label for="wink-choice">Guiños predeterminados</label>'+
    '<select id="wink-choice" size="9">'+winks.map(([,title],i)=>'<option value="'+i+'">'+esc(title)+'</option>').join('')+'</select></div>'+
    '<div class="wink-commands"><button class="xp" type="button" data-preview>Vista previa</button>'+
    (c?'<button class="xp primary" type="button" data-dispatch>Enviar</button>':'')+'</div>')
  d.classList.add('wink-library')
  const stage=q('.wink-theater',d),sel=q<HTMLSelectElement>('#wink-choice',d)
  sel.selectedIndex=start
  function select(){
    stopWink(stage)
    stage.innerHTML=winkPic(sel.selectedIndex)
    preloadWink(winks[sel.selectedIndex][0],file)
  }
  select()
  sel.onchange=select
  const preview=()=>{
    const [key,name]=winks[sel.selectedIndex]
    runWink(stage,key,name,file,()=>sound,true)
  }
  q('[data-preview]',d).onclick=preview
  sel.ondblclick=preview
  if(c)q('[data-dispatch]',d).onclick=()=>{
    const value=sel.value
    cancel(d.ownerDocument)
    action('wink',id,value)
  }
}
function simulateIncoming(origin:string,nudge:boolean){
  if(!signed)return
  let id=previewId
  if(!otherUsers.size && !transient(origin) && origin!==previewId){
    const eligible=(c:Contact)=>!c.blocked && c.status!=='offline' && c.status!=='invisible'
    const selected=q<HTMLElement>('.main .friend.selected')?.dataset.val
    // Prefer the open conversation, including a minimized one. Never impersonate a real contact.
    const available=contacts.filter(eligible)
    const person=available.find(c=>c.id===origin) || available.find(c=>c.id===selected) ||
      available.filter(c=>frames.has(c.id)).sort((a,b)=>Number(frames.get(b.id)!.style.zIndex)-Number(frames.get(a.id)!.style.zIndex))[0] ||
      available.find(c=>c.status==='online') || available[0]
    if(person)id=person.id
  }
  receive(id,'Hola! ¿Estás ahí? :)',nudge,true)
}
function receive(id: string, body: string, nudge = false, manual = false) {
  const c = contact(id)
  if (!signed || !c || c.blocked) return
  typing.delete(id)
  newNotice(id,id,nudge?'Te ha enviado un zumbido.':body,nudge,false,manual)
  append(id, {
    from: id,
    kind: nudge ? 'nudge' : 'text',
    body: nudge ? c.name + ' te ha enviado un zumbido.' : body,
    at: Date.now(),
    color: '#a00074',
    ...(!nudge?incomingFmt.get(id):{}),
  })

}
// Separar eventos de presencia del transporte permite alimentar el mismo aviso desde un servidor.
const temporaryOnline = new Set<string>()
demo.subscribe((e) => {
  if (otherUsers.size) return
  if (e.type === 'presence') {
    const person = contact(e.from)
    if (!signed || !network.connected() || !person || person.blocked || person.status === e.status) return
    const wasOffline = person.status === 'offline' || person.status === 'invisible'
    person.status = e.status
    if (wasOffline && e.status === 'online') {
      temporaryOnline.add(person.id)
      if (profile.status !== 'busy') {
        if(alerts)notify(person.name, 'acaba de iniciar sesión.', person.id, true)
        audio('online')
      }
    }
    listContacts()
    if (frames.has(person.id)) updateChat(person.id)
  } else if (e.type === 'typing') {
    typing.add(e.from)
    statusLine(e.from)
  } else receive(e.from, e.body || '', e.type === 'nudge')
})
function send(id: string, kind: Message['kind'] = 'text', body = '', picture = '') {
  const c = contact(id),
    w = frames.get(id)
  if (!c || !w || !signed || id===previewId) return
  if (transient(id) && !liveTargets(id).length) {
    notify('Messenger', profile.status==='invisible'?'Cambiá tu estado a Disponible para enviar mensajes.':
      roomAddress(id)?'Esperá a que un contacto acepte la invitación.':'El contacto está sin conexión.')
    return
  }
  if (c.blocked) {
    notify('Messenger', 'Desbloqueá al contacto para continuar.')
    return
  }
  const area = q<HTMLTextAreaElement>('textarea', w)
  if (kind === 'text' && !body && !picture) {
    if (area.hidden) {
      const board=q<HTMLCanvasElement>('.ink canvas',w)
      finishInk(w)
      if (!board.dataset.dirty) return
      if(board.dataset.pending)return
      board.dataset.pending='true'
      board.style.pointerEvents='none'
      board.toBlob(async blob=>{
        try {
          if(blob && frames.get(id)===w && await exchange.dispatch(id,new File([blob],'Dibujo.png',{type:'image/png'}),true,!transient(id)))erase(w)
        } finally {delete board.dataset.pending;board.style.pointerEvents=''}
      },'image/png')
      return
    } else {
      body = area.value.trim()
      if (!body) {
        area.focus()
        return
      }
      area.value = ''
      area.oninput?.call(area, new Event('input'))
      area.focus()
    }
  }
  if (kind === 'nudge') {
    const now=Date.now()
    if(!msnCanBuzz(buzzSent.get(id),now)){
      append(id,{from:'me',kind:'system',at:now,body:'No puedes enviar zumbidos con tanta frecuencia. Inténtalo de nuevo más tarde.'})
      return
    }
    buzzSent.set(id,now)
    body = 'Has enviado un zumbido.'
    audio('nudge')
    jiggle(id)
  }
  if (kind === 'wink') playWink(id, Number(body))
  const appearance=edition.formatting?format:{font:'Arial',color:'#000000',size:10}
  append(id, { from: 'me', at: Date.now(), body, kind, picture, ...appearance })
  if (transient(id) && kind!=='system') {
    if(kind==='text')for(const peer of liveTargets(id)){
      const code=encodeMsnFont(appearance)
      if(outgoingFmt.get(peer)!==code){
        outgoingFmt.set(peer,code)
        void postEvent(peer,{type:'format',code}).then(ok=>{if(!ok)outgoingFmt.delete(peer)})
      }
    }
    const delivery=roomAddress(id)?switchboard.send(id,kind,kind==='nudge'?'':body):
      kind==='wink'?postEvent(id,{type:'wink',id:body}):live.send(id,kind,body)
    void delivery.then((ok) => {
      if (!ok && signed && frames.get(id)===w)
        append(id, {
          from: 'me',
          kind: 'system',
          at: Date.now(),
          body: 'No se pudo confirmar el envío. Verificá la conexión antes de volver a intentar.',
        })
    })
    return
  }
  if (autoReply && kind !== 'system') {
    if (kind === 'nudge') demo.sendNudge(id)
    else demo.sendMessage(id, body || 'Dibujo')
  }
}
type Item = [string, string, string?, string?]
const sep: Item = ['', '']
function menuRows(name: string, id: string): Item[] {
  const c = contact(id)
  const common: Item[] = [
    ...(signed&&edition.gestures?[['myWinks','Mis guiños…','wink'] as Item]:[]),
    ...(signed&&edition.backgrounds?[['wallManager','Crear fondos…','mountain'] as Item]:[]),
    ...(c?[['chrome',frames.get(id)?.classList.contains('msn-frameless')?'Mostrar marco y barra de menús':'Ocultar marco y barra de menús'] as Item]:[]),
    ['options', 'Opciones…'],
    ['sounds', 'Configurar sonidos…', 'sound'],
    ['sound', sound ? 'Silenciar sonidos' : 'Activar sonidos', sound ? 'mute' : 'sound'],
  ]
  const sims: Item[] = developerTools({signed,showPresenceDemo:!otherUsers.size})
  if(id===previewId){
    if(name==='Herramientas')return [...common.filter(([a])=>['options','sound','sounds'].includes(a)),sep,...sims].filter(([a])=>messengerAction(edition.index,a))
    if(name==='Acciones')return sims.filter(([a])=>messengerAction(edition.index,a))
    if(name==='Archivo')return [['close','Cerrar']]
    if(name==='Editar')return [['clear','Borrar historial…']]
  }
  const choices: Record<string, Item[]> = {
    Archivo: [
      ...(privateChannel?[['share-channel','Invitar amigos a la sesión…','add-contact'] as Item,sep]:[]),
      ...(signed
        ? ((c
            ? [
                ['export', 'Guardar conversación…', 'folder'],
                ['clear', 'Borrar historial…'],
              ]
            : [
                ['profile', 'Mi perfil…', 'passport'],
                ['avatar', 'Cambiar imagen…', 'butterfly'],
              ]) as Item[])
        : []),
      ...(signed ? [['files','Archivos de esta sesión…','folder'] as Item] : []),
      ...(signed&&lastChat()?[['reopen','Volver a abrir la última conversación','2003'] as Item]:[]),
      sep,
      ...(signed ? [['logout', 'Cerrar sesión'] as Item] : []),
      ['close', 'Cerrar'],
    ],
    Herramientas: edition.id==='msn75'
      ? tools75({signed,onTop:onTopWindows.has(id)})
      : [...common],
    Ayuda: [
      ['help', 'Cómo usar Messenger', 'info'],
      ['about', 'Acerca de '+edition.brand+'…', '2028'],
      ...(sims.length?[sep,['demoInfo','Pruebas locales (no son contactos reales)…','info'],...sims] as Item[]:[]),
    ],
    Contactos: [
      ['add', 'Agregar un contacto…', 'add-contact'],
      ['choose', 'Abrir conversación…', '2003'],
      ['sort','Organizar contactos…','small-up-down'],
      ['editChoice', 'Administrar contactos…'],
    ],
    Editar: [
      ['font', 'Cambiar la fuente…', 'letter'],
      ['emotes', 'Insertar emoticono…', 'happy'],
      ['search', 'Buscar en la conversación…'],
      ['clear', 'Borrar historial…'],
    ],
    Acciones: c
      ? [
          ['card','Tarjeta del contacto…','passport'],
          ['nudge', 'Enviar un zumbido', 'nudge'],
          ['winks', 'Enviar un guiño…', 'wink'],
          ['file', 'Enviar un archivo…', 'folder'],
          ['invite', 'Invitar a un contacto…', 'add-contact'],
          ['camera', 'Iniciar videollamada…'],
          ['game', 'Jugar al tatetí…'],
        ]
      : [['choose', 'Enviar un mensaje instantáneo…', '2003'], ...sims],
    person: [
      ['open', 'Enviar mensaje instantáneo', '2003'],
      ['card', 'Tarjeta del contacto…', 'passport'],
      ...(isPeer(id)?[['verification','Verificar cifrado…','info'] as Item]:[]),
      ['favorite', favorites.includes(id) ? 'Quitar de favoritos' : 'Agregar a favoritos', 'star'],
      ['edit', 'Editar nombre y grupo…'],
      ['block', c?.blocked ? 'Desbloquear' : 'Bloquear', c?.blocked ? 'small-unblock' : 'small-block'],
      ['remove', 'Eliminar contacto…'],
    ],
    status: [
      ['profile', 'Editar mi perfil…', 'passport'],
      ['personal', 'Cambiar mensaje personal…'],
      ['music', 'Mostrar lo que estoy escuchando…'],
      sep,
      ...(edition.scenes?[['scene','Cambiar escena…','mountain'] as Item]:[]),
      ...msnStates().map((s) => ['presence', statusName(s) + (s === profile.status ? '  ✓' : ''), '', s] as Item),
      ...(edition.recent?[sep,['logout','Cerrar sesión'] as Item]:[]),
    ],
    activities: [
      ['wall', 'Elegir un fondo…', 'mountain'],
      ['ink', 'Hacer un dibujo', 'pencil'],
      ['game', 'Tatetí en pareja'],
      ['winks', 'Galería de guiños…', 'wink'],
    ],
  }
  return (choices[name] || []).filter(([a])=>messengerAction(edition.index,a))
}
let popupHost:Document=document
function hideMenu(doc:Document=popupHost) {
  doc.getElementById('popup')?.remove()
  doc.querySelector('nav button[aria-expanded=true]')?.setAttribute('aria-expanded','false')
}
function organizeRoster(point?:MouseEvent){
  const anchor=q('.main [data-act=sort]')
  if(!anchor||edition.index<3)return
  popupHost=document
  showRosterMenu(anchor,edition,listContacts,point)
}
function ownerDoc(id:string){
  const w=frames.get(id)
  return w?.isConnected?w.ownerDocument:document
}
function popup(id: string, a: HTMLElement, html: string, cl = '', point?: MouseEvent) {
  hideMenu()
  popupHost=a.ownerDocument
  const desk=popupHost.getElementById('desk')!
  const el = popupHost.createElement('div')
  el.id = 'popup'
  el.className = 'popup ' + cl
  el.dataset.for = id
  el.innerHTML = html
  desk.append(el)
  const r = a.getBoundingClientRect(),
    x = point?.clientX ?? r.left,
    y = point?.clientY ?? r.bottom
  el.style.left = Math.max(0, Math.min(desk.clientWidth - el.offsetWidth, x)) + 'px'
  el.style.top =
    Math.max(0, y + el.offsetHeight > desk.clientHeight ? (point ? y : r.top) - el.offsetHeight : y) + 'px'
}
function rowLabels(group:string,id:string) {
  return menuRows(group,id).map(([act,label])=>act?label:null)
}
function registerMenus(id:string,w:HTMLElement){
  const groups:NativeMenus=all('nav button[data-act=menu]',w).map(a=>{
    const name=a.dataset.val!
    return [name,rowLabels(name,id)]
  })
  if(groups.length)updateMenus(id,groups)
}
function menu(name: string,id:string,a:HTMLElement,e?:MouseEvent){
  if(desktop&&a.closest('nav')){
    a.setAttribute('aria-expanded','true')
    void popupMenu(id,name,rowLabels(name,id),a).then(ok=>{
      a.setAttribute('aria-expanded','false')
      if(!ok&&a.isConnected)inlineMenu(name,id,a,e)
    })
    return
  }
  inlineMenu(name,id,a,e)
}
function inlineMenu(name: string, id: string, a: HTMLElement, e?: MouseEvent) {
  popup(
    id,
    a,
    menuRows(name, id)
      .map(([act, n, p, val]) =>
        act
          ? btn(
              act,
              '<i>' + (p ? icon(p) : act === 'presence' ? presence(val as Presence) : '') + '</i>' + esc(n),
              '',
              'item',
              val,
            )
          : '<hr>',
      )
      .join(''),
    name === 'Inicio' ? 'inicio' : '',
    e,
  )
}
const lastPicked={emotes:[] as string[],winks:[] as string[]}
function rememberPick(kind:'emotes'|'winks',key:string){
  if(edition.recent)lastPicked[kind]=[key,...lastPicked[kind].filter(x=>x!==key)].slice(0,6)
}
function picker(act: string, id: string, a: HTMLElement) {
  if(act==='wall'){wallPicker(id,a);return}
  const emojis = act==='emotes'
  const options=emojis?symbols.slice(0,edition.moodIcon?symbols.length:symbols.length-1)
    .map(({name,shortcut},i)=>({key:shortcut,html:btn('insert',orig('emo-'+i),name+' '+shortcut,'',shortcut)}))
    : winks.map(([,n],i)=>({key:String(i),html:btn('wink',winkPic(i),n,'',String(i))}))
  const content=options.map(x=>x.html).join('')
  const recent=edition.recent?lastPicked[emojis?'emotes':'winks'].map(k=>options.find(x=>x.key===k)?.html||'').join(''):''
  popup(id,a,(recent?'<h3>Usados recientemente</h3><div class="picker recent '+act+'">'+recent+'</div>':'')+`<h3>${emojis?'Emoticonos':'Guiños predeterminados'}</h3><div class="picker ${act}">${content}</div>`+
    (emojis?'':btn('myWinks','Mis guiños…','Ver una vista previa antes de enviar','item wink-library-open')),'palette')
  if(!emojis){
    const popup=q('#popup',popupHost)
    for(const b of all('.winks button',popup)){
      const prepare=()=>{
        q('.wink-library-open',popup).dataset.val=b.dataset.val
        preloadWink(winks[Number(b.dataset.val)][0],file)
      }
      b.onpointerenter=prepare
      b.onfocus=prepare
      b.oncontextmenu=e=>{e.preventDefault();action('myWinks',id,b.dataset.val,b)}
    }
  }
}
const ok = (text = 'Aceptar') =>
  `<div class="actions"><button class="xp primary" type="submit">${text}</button>${btn('cancel', 'Cancelar', '', 'xp')}</div>`
const field = (n: string, k: string, value: string, max = 64, type = 'text') =>
  `<label class="field">${n}<input name="${k}" type="${type}" value="${esc(value)}" maxlength="${max}" ${k === 'personal' ? '' : 'required'}></label>`
const check = (n: string, k: string, v: boolean) =>
  `<label><input type="checkbox" name="${k}" ${v ? 'checked' : ''}> ${n}</label>`
function cancel(doc:Document=document) {
  const d = q<HTMLDialogElement>('dialog.win.dialog',doc)
  if (d) {
    const preview=q('.wink-theater',d)
    if(preview)stopWink(preview)
    d.close()
    d.remove()
  }
}
function dialog(id: string, name: string, inside: string, done?: (f: FormData) => void) {
  const doc=ownerDoc(id)
  cancel(doc)
  hideMenu()
  const d = doc.createElement('dialog')
  d.className = 'win active dialog'
  d.dataset.for = id
  d.setAttribute('aria-label', name)
  d.innerHTML =
    caption(name) +
    '<form class="client">' +
    inside +
    (done ? '' : `<div class="actions">${btn('cancel', 'Cerrar', '', 'xp primary')}</div>`) +
    '</form>'
  doc.body.append(d)
  const form = q<HTMLFormElement>('form', d)
  form.onsubmit = (e) => {
    e.preventDefault()
    const data = new FormData(form)
    cancel(doc)
    done?.(data)
  }
  d.oncancel = (e) => {
    e.preventDefault()
    cancel(doc)
  }
  d.addEventListener('close',()=>{if(isReading(id)){markRead(id);replayPending(id)}},{once:true})
  d.showModal()
  q('input,select', form)?.focus()
  return d
}
function refresh() {
  const before = front,
    main = frames.get('main')
  if (main && !signed) {
    taskbar()
    return
  }
  if (main && !main.classList.contains('minimized')) mainWindow()
  else if (main) {
    mainWindow()
    main.classList.add('minimized')
    main.classList.remove('active')
    front = ''
  }
  frames.forEach((_, id) => updateChat(id))
  if (before&&(!desktop||isReading(before)||frames.get(before)?.ownerDocument.hasFocus())) focusWin(before,false)
  taskbar()
}
function rosterChanged() {
  save(
    'contacts',
    contacts.map((c) => (temporaryOnline.has(c.id) ? { ...c, status: 'offline' } : c)),
  )
  demo.setContacts(contacts)
  listContacts()
  frames.forEach((_, id) => {
    if (id !== 'main' && !apps.has(id) && !contact(id)) closeWin(id)
    else updateChat(id)
  })
}
function choose(edit = false, fn?: (id: string) => void, except = '') {
  const options = activeList().filter((c) => c.id !== except)
  if (!options.length) {
    action('add', 'main')
    return
  }
  dialog(
    'main',
    edit ? 'Administrar contactos' : fn ? 'Invitar a la conversación' : 'Enviar un mensaje instantáneo',
    `<label class="field">Elegí un contacto<select size="7" name="person" required>${options.map((c, i) => `<option value="${esc(c.id)}" ${i === 0 ? 'selected' : ''}>${esc(c.name)} · ${statusName(c.status)}</option>`).join('')}</select></label>` +
      ok(),
    (f) => {
      const id = String(f.get('person'))
      if (fn) fn(id)
      else if (edit) action('edit', id)
      else chat(id)
    },
  )
}
function profileDialog(act: string, id: string) {
  if(act==='avatar'){
    showPortrait(id,dialog,av,profile.avatar,portrait,sharePortrait,(selected,data,share)=>{
      if(!signed)return
      profile.avatar=selected
      portrait=data
      sharePortrait=selected===14&&share
      persistProfile()
      refresh()
    })
    return
  }
  const pictureAtOpen=portrait,initialNumber=profile.avatar,initialShare=sharePortrait
  const avatars = Array.from(
    { length: portrait?15:14 },
    (_, i) =>
      `<label><input type="radio" name="avatar" value="${i}" ${profile.avatar === i ? 'checked' : ''}>${av(i)}</label>`,
  ).join('')
  dialog(
    id,
    act === 'avatar' ? 'Mi imagen para mostrar' : 'Mi perfil',
    (act === 'profile' ? field('Nombre para mostrar', 'name', profile.name, 40) : '') +
      (edition.personal&&act !== 'avatar' ? field('Mensaje personal', 'personal', profile.personal, 128) : '') +
      (edition.classic||act === 'personal' ? '' : '<div class="avatars">' + avatars + '</div>') +
      ok(),
    (f) => {
      if (f.has('name')) profile.name = cleanNick(String(f.get('name'))) || profile.name
      if (f.has('personal')) profile.personal = String(f.get('personal')).trim()
      if(f.has('avatar')&&pictureAtOpen===portrait&&initialNumber===profile.avatar&&initialShare===sharePortrait){
        profile.avatar=Number(f.get('avatar'))
        if(profile.avatar!==14)sharePortrait=false
      }
      persistProfile()
      demo.setPresence(profile.status, profile.personal)
      refresh()
    },
  )
}
function fontDialog(id: string) {
  const f = format
  const d = dialog(
    id,
    'Fuente',
    `<div class="fontrow"><label>Fuente<select name="font">${fonts.map((n) => '<option ' + (n === f.font ? 'selected' : '') + '>' + n + '</option>').join('')}</select></label><label>Tamaño<input name="size" type="number" min="8" max="24" value="${f.size}"></label><label>Color<input type="color" value="${esc(f.color)}" name="color"></label></div>
    ${check('Negrita', 'bold', !!f.bold)} ${check('Cursiva', 'italic', !!f.italic)} ${check('Subrayado', 'underline', !!f.underline)}
    <div class="sample">AaBbYyZz</div>` + ok(),
    (f) => {
      format = values(f)
      save('fontV4', format)
      frames.forEach((_, i) => updateChat(i))
    },
  )
  function values(data: FormData) {
    return {
      font: String(data.get('font')),
      color: String(data.get('color')),
      size: Number(data.get('size')),
      bold: data.has('bold'),
      italic: data.has('italic'),
      underline: data.has('underline'),
    }
  }
  const form = q<HTMLFormElement>('form', d)
  const preview = () => (q('.sample', d).style.cssText = style(values(new FormData(form))))
  form.oninput = preview
  preview()
}
function game(id: string) {
  const d = dialog(
    id,
    'Tatetí · Juego local',
    '<p class="progress">Tu turno. Jugás con X.</p><div class="board"></div>' +
      btn('game', 'Volver a jugar', '', 'xp'),
  )
  const cells = Array<string>(9).fill('')
  let finished = false
  const line = (p: string) =>
    ['012', '345', '678', '036', '147', '258', '048', '246'].some((s) =>
      s.split('').every((i) => cells[+i] === p),
    )
  const status = () => {
    finished = line('X') || line('O') || !cells.includes('')
    q('.progress', d).textContent = line('X')
      ? '¡Ganaste!'
      : line('O')
        ? 'Ganó ' + contact(id)?.name
        : finished
          ? 'Empate'
          : 'Tu turno. Jugás con X.'
    q('.board', d).innerHTML = cells
      .map((v, i) => `<button type="button" aria-label="Casilla ${i + 1}">${v}</button>`)
      .join('')
  }
  q('.board', d).onclick = (e) => {
    const i = all('.board button', d).indexOf(e.target as HTMLElement)
    if (i < 0 || finished || cells[i]) return
    cells[i] = 'X'
    status()
    if (!finished) {
      const move = [4, 0, 8, 6, 2, 1, 3, 5, 7].find((k) => !cells[k])!
      cells[move] = 'O'
      status()
    }
  }
  status()
}
function exportText(id: string) {
  const txt = historyFor(id)
    .map(
      (m) =>
        '[' +
        new Date(m.at).toLocaleString('es-AR') +
        '] ' +
        (m.by || (m.from === id ? contact(id)?.name : profile.name)) +
        ': ' +
        (m.kind === 'wink' ? '[Guiño]' : m.body) +
        (m.picture ? ' [Imagen]' : ''),
    )
    .join('\r\n')
  const a = ownerDoc(id).createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff', txt], { type: 'text/plain;charset=utf-8' }))
  a.download = 'Conversacion-' + id.replace(/[^\w.-]/g, '_') + '.txt'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}

/** Catálogo de emoticonos del cliente, sin inventar símbolos ni enviar datos. */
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

function action(act: string, id: string, val = '', a?: HTMLElement) {
  const c = contact(id),
    w = frames.get(id)!,
    area = w && q<HTMLTextAreaElement>('textarea', w)
  const origin = a?.closest('#popup')
    ? (w && q<HTMLElement>('.format [data-act=' + act + ']', w)) || w || desk
    : a || w || desk
  if(act.startsWith('x-')) {exchange.action(act.slice(2),val,a);return}
  if(!apps.has(id)&&!messengerAction(edition.index,act))return
  if(id===previewId && !['alwaysTop','myEmoticons','alertsHistory','msnDirect','audioVideoSetup','webcamSettings','billingInfo','demoInfo','cancel','close','closeTab','msnTab','latest','max','min','restore','menu','options','sound','sounds','simulate','buzz','connected','about','help','login','logout','home','clear','myWinks','chrome','showAv','hideAv'].includes(act)){
    hideMenu()
    notify('Messenger','Esta conversación solo permite simular mensajes y zumbidos recibidos.')
    return
  }
  hideMenu()
  switch (act) {
    case 'share-channel':
      showShareBox(id)
      break
    case 'copy-channel':
      void copyShareLink(id)
      break
    case 'hide-channel':
      q('#channel-tip')?.remove()
      break
    case 'home':
      if (frames.has('main')) focusWin('main')
      else mainWindow()
      break
    case 'open':
      q('#toast')?.remove()
      if (contact(val || id)) chat(val || id)
      else mainWindow()
      break
    case 'dismiss':
      q('#toast')?.remove()
      break
    case 'menu':
      menu(val, id, origin)
      break
    case 'participants':
      showPeople(id)
      break
    case 'roomJoin':
    case 'roomDecline':
      switchboard.answer(val,act==='roomJoin')
      break
    case 'personMenu':
      menu('person', id, origin)
      break
    case 'latest': {
      const w=frames.get(id)
      if(!w)break
      const log=q('.log',w)
      log.scrollTop=log.scrollHeight
      scrollPositions.set(log,-1)
      delete w.dataset.later
      statusLine(id)
      if(isReading(id))markRead(id)
      q('textarea',w)?.focus()
      break
    }
    case 'status':
      menu('status', id, origin)
      break
    case 'presence':
      if(!msnStates().includes(val as Presence))break
      if(val==='invisible'){
        for(const [key] of frames)if(roomAddress(key))closeWin(key)
        switchboard.clear()
        exchange.pause()
        pendingLive.length=0
      }
      automatic=false
      profile.status = val as Presence
      persistProfile()
      demo.setPresence(profile.status, profile.personal)
      refresh()
      break
    case 'stopLogin':
      logout()
      break
    case 'logout':
      logout()
      break
    case 'cancel':
      cancel(a?.ownerDocument||ownerDoc(id))
      break
    case 'reopen':
      restoreLastChat()
      break
    case 'restore':
      if(!frames.has(val)&&canReopen(val))chat(val)
      else focusWin(val)
      break
    case 'max':
      if(desktop)controlView(id,'maximize')
      break
    case 'min':
      stopWink(w)
      if(desktop){controlView(id,'minimize');break}
      if (mobile() && contact(id) && !frames.has('main')) mainWindow()
      w.classList.remove('active')
      w.classList.add('minimized')
      nextWin()
      break
    case 'close':
      if(id==='main') window.retro?.hide()
      else closeWin(id)
      break
    case 'getPortrait': {
      const photo=photos.get(id)
      if(!photo||!c||photo.pending||photo.src||!liveAvailable(id))break
      dialog(id,'Imagen para mostrar','<p>¿Querés ver la foto de <b>'+esc(c.name)+'</b>?</p>'+
        '<p>Recibirás una miniatura por conexión directa. Tu dirección IP podría ser visible para este contacto. La foto se descarta al cerrar la sesión.</p>'+
        ok('Ver foto'),()=>photos.request(id,photo.tag))
      break
    }
    case 'avatar':
    case 'profile':
    case 'personal':
      profileDialog(act, id)
      break
    case 'music':
      dialog(
        id,
        'Lo que estoy escuchando',
        check('Mostrar en mi ventana', 'show', showMusic) +
          field('Artista y canción', 'track', song, 100) +
          check('Compartir lo que escucho con mis contactos durante esta sesión','publish',publishTrack)+
          '<p>Al compartir, el título reemplaza tu mensaje personal. Puede incluir nombres de archivos de tu PC.</p>' +
          ok(),
        (f) => {
          song = String(f.get('track')).trim() || song
          showMusic = f.has('show')
          publishTrack=showMusic&&f.has('publish')
          if(liveEnabled&&signed){live.update(publicProfile());syncPhotos()}
          save('music', song)
          save('showMusic', showMusic)
          refresh()
        },
      )
      break
    case 'favorite':
      if (c) {
        favorites = favorites.includes(c.id) ? favorites.filter((v) => v !== c.id) : [...favorites, c.id]
        save(
          'favorites',
          favorites.filter((id) => !isPeer(id)),
        )
        listContacts()
      }
      break
    case 'masterVolume':
      toggleVolumePanel()
      break
    case 'masterMute':
      toggleMasterMute()
      break
    case 'sound':
      sound = !sound
      refreshWinkSounds()
      save('sound', sound)
      taskbar()
      if (q('.brand [data-act=sounds]'))
        q('.brand [data-act=sounds]').innerHTML = icon(sound ? 'sound' : 'mute')
      if (sound) audio('message')
      break
    case 'alwaysTop':
      void keepWindowOnTop(id,!onTopWindows.has(id)).then(applied=>{
        if(applied){
          if(onTopWindows.has(id))onTopWindows.delete(id)
          else onTopWindows.add(id)
          const window=frames.get(id)
          if(window)registerMenus(id,window)
        }else notify('Messenger','Siempre visible está disponible en la aplicación instalada.')
      })
      break
    case 'myEmoticons':
      showClassicEmoticons(id)
      break
    case 'alertsHistory':
      showAlertHistory(id)
      break
    case 'msnDirect':
      dialog(id,'Configuración de MSN Direct','<p>MSN Direct era un servicio de Microsoft de la época. No está operativo en Messenger Retro.</p><p>Los mensajes actuales utilizan una conexión cifrada al servidor configurado, sin depender de MSN Direct.</p>')
      break
    case 'audioVideoSetup':
      showAudioVideoSetup(id)
      break
    case 'webcamSettings':
      showAudioVideoSetup(id,2)
      break
    case 'billingInfo':
      dialog(id,'Información de facturación','<p>Esta opción pertenecía a servicios comerciales históricos de MSN y se conserva como referencia visual. Messenger Retro no procesa pagos.</p>')
      break
    case 'demoInfo':
      dialog(id,'Pruebas locales','<p>Estos comandos generan mensajes de demostración solo en tu escritorio. No pertenecían al menú Herramientas del cliente original ni envían mensajes a otros usuarios.</p>')
      break
    case 'sounds':
      showSounds(id,dialog,()=>edition.gestures,()=>sound,save)
      break
    case 'options':
      showMsnOptions(id)
      break
    case 'scene':
      chooseMsnScene()
      break
    case 'news':
      newsView=!newsView
      save('newsView',newsView)
      msnMainLook(w)
      if(newsView&&!mobile()&&!w.classList.contains('maximized')){
        w.style.left=Math.max(0,Math.min(w.offsetLeft,desk.clientWidth-w.offsetWidth))+'px'
      }
      newsList()
      taskbar()
      break
    case 'closeTab':
      if(showTabs()&&frames.get(val)?.classList.contains('chat'))closeWin(val)
      break
    case 'msnTab':
      selectMsnTab(id,val)
      break
    case 'contacts':
      q<HTMLInputElement>('.find input').value = ''
      listContacts()
      q('.find input').focus()
      break
    case 'fold':
      fold = fold.includes(val) ? fold.filter((n) => n !== val) : [...fold, val]
      save('folded', fold)
      listContacts()
      break
    case 'sort':
      organizeRoster()
      break
    case 'choose':
    case 'editChoice':
      choose(act === 'editChoice')
      break
    case 'add':
    case 'edit':
      if (isPeer(id) || otherUsers.size) {
        notify('Messenger', 'Messenger muestra automáticamente a las personas conectadas.')
        return
      }
      dialog(
        id,
        c ? 'Editar contacto' : 'Agregar un contacto',
        (c ? '' : field('Dirección de correo electrónico', 'jid', '', 110, 'email')) +
          field('Nombre para mostrar', 'name', c?.name || '') +
          field('Grupo', 'group', c?.group || 'Amigos') +
          ok(),
        (f) => {
          const jid = c?.id || String(f.get('jid')).trim().toLowerCase(),
            name = String(f.get('name')).trim() || jid,
            group = String(f.get('group')).trim() || 'Otros contactos'
          if (c) {
            c.name = name
            c.group = group
          } else if (contact(jid) || jid === profile.email.toLowerCase()) {
            notify('Messenger', 'La cuenta ya está en la lista o es tu propia cuenta.')
            return
          } else
            contacts.push({
              id: jid,
              name,
              group,
              status: 'online',
              avatar: 1 + (contacts.length % 11),
              personal: '',
            })
          rosterChanged()
        },
      )
      break
    case 'block':
      if (c) {
        c.blocked = !c.blocked
        if (isPeer(c.id)) {
          if (c.blocked) {blockedLive.add(c.id);exchange.drop(c.id);photos.drop(c.id);switchboard.drop(c.id)}
          else blockedLive.delete(c.id)
          syncPhotos()
        }
        typing.delete(c.id)
        rosterChanged()
        notify('Messenger', c.name + (c.blocked ? ' está bloqueado.' : ' vuelve a estar disponible.'))
      }
      break
    case 'remove':
      if (isPeer(id)) {
        notify('Messenger', 'Los visitantes salen de la lista cuando dejan XP. También podés bloquearlos.')
        return
      }
      if (c)
        dialog(
          id,
          'Eliminar contacto',
          '<p>¿Querés eliminar a ' +
            esc(c.name) +
            ' de tu lista y borrar su historial local?</p>' +
            ok('Eliminar'),
          () => {
            if (favorites.includes(id)) action('favorite', id)
            contacts.splice(contacts.indexOf(c), 1)
            histories.delete(id)
            recentChats.delete(id)
            liveDrafts.delete(id)
            unread.delete(id)
            typing.delete(id)
            for (const k of ['chat:', 'draft:', 'wall:']) save(k + id, null)
            rosterChanged()
          },
        )
      break
    case 'verification':
      if(c && isPeer(id)) {
        const d=dialog(id,'Verificar cifrado',`<p>Compará este código con <b data-i18n-ignore>${esc(c.name)}</b> por otro medio, por ejemplo en persona. Los números deben coincidir. Si cambian, volvé a verificarlos.</p><p class="msn-code" role="status">Comprobando…</p><p>El código cambia al volver a entrar a XP. El apodo por sí solo no confirma la identidad.</p>`)
        void live.verification(id).then(code=>{q('.msn-code',d).textContent=code||'El contacto no está disponible.'}).catch(()=>{q('.msn-code',d).textContent='No se pudo verificar esta sesión.'})
      }
      break
    case 'card':
      if (c)
        dialog(
          id,
          'Tarjeta de contacto',
          `<div class="card">${av(c.avatar,c.id)}<p><b data-i18n-ignore>${esc(c.name)}</b><br>${esc(c.id)}<br>${statusName(c.status)}<br><span data-i18n-ignore>${esc(c.personal)}</span></p></div>` +
            ok('Editar'),
          () => action('edit', id),
        )
      break
    case 'send':
      send(id)
      break
    case 'chrome':
      if(c&&w){w.classList.toggle('msn-frameless');registerMenus(id,w)}
      break
    case 'tint':
      popup(id,origin,'<h3>Cambiar color</h3><div class="msn-colors">'+msnColors.map(([name,color],i)=>
        btn('setTint','<i style="background-color:'+(color||'white')+'">'+(i?'':'×')+'</i>',name,'',String(i))).join('')+'</div>','palette')
      break
    case 'setTint':{
      const key=tintKey(id),index=Number(val)
      if(!msnColors[index]||!messengerAction(edition.index,'tint'))return
      msnTints.set(key,index)
      if(!transient(key))save('tint:'+key,index)
      for(const [k,win] of frames)if(!apps.has(k))applyMsnTint(win)
      break
    }
    case 'emotes':
    case 'winks':
    case 'wall':
      picker(act, id, origin)
      break
    case 'insert':
      rememberPick('emotes',val)
      action('text', id)
      area.setRangeText(val, area.selectionStart, area.selectionEnd, 'end')
      area.focus()
      sendDraft(id, area.value)
      break
    case 'nudge':
      send(id, 'nudge')
      break
    case 'myWinks':
      if(edition.gestures)myWinks(id,Number(val)||0)
      break
    case 'wink':
      rememberPick('winks',val)
      send(id, 'wink', val)
      break
    case 'replay':
      playWink(id, Number(val))
      break
    case 'skip':
      if(w)stopWink(w)
      break
    case 'setWall':
      chooseWall(id,Number(val))
      break
    case 'wallReset':
      chooseWall(id,null)
      break
    case 'wallManager':
      manageWalls(id)
      break
    case 'wallShare':
      shareWall(id)
      break
    case 'wallAccept':
    case 'wallDecline':
      answerWall(id,val,act==='wallAccept')
      break
    case 'hideAv':
    case 'showAv':
      w.classList.toggle('noAv', act === 'hideAv')
      break
    case 'font':
      fontDialog(id)
      break
    case 'search': {
      if(!w||!c)break
      const selected=area?.value.slice(area.selectionStart,area.selectionEnd)||''
      const d=dialog(id,'Buscar en la conversación',
        field('Buscar', 'query',selected.slice(0,100),100)+'<div class="matches"></div>')
      findMessages(d,q('.log',w),historyFor(id),
        m=>m.from==='me'||m.from===profile.email?profile.name:m.by||c.name,
        clock,()=>cancel(d.ownerDocument))
      break
    }
    case 'clear':
      dialog(id, 'Borrar historial', '¿Borrar esta conversación de tu equipo?' + ok('Borrar'), () => {
        exchange.close(id,true)
        dropWallTickets(id)
        histories.set(id, [])
        if(w)delete w.dataset.later
        markRead(id)
        if (!privateChannel && id!==previewId && !transient(id)) save('chat:' + id, [])
        updateChat(id)
      })
      break
    case 'export':
      exportText(id)
      break
    case 'ink':
    case 'text':
      area.hidden = act === 'ink'
      q('.ink', w).hidden = !area.hidden
      updateComposer(w,edition.inline,rich)
      all('.tabs button', w).forEach((el) => el.classList.toggle('selected', el.dataset.act === act))
      if (!area.hidden) {area.focus();statusLine(id)}
      else if(transient(id))q('.statusline',w).textContent='Al enviar el dibujo, la conexión directa puede revelar tu IP.'
      break
    case 'erase':
      erase(w)
      break
    case 'files':
      exchange.library(id)
      break
    case 'file':
      dialog(id,'Enviar archivos', icon('folder')+
        '<p>Elegí una imagen JPG, PNG o WebP, o un audio MP3, WAV, Ogg, WebM o M4A de hasta 2 minutos. Máximo 8 MB por archivo.</p>'+
        (transient(id)?'<p>El archivo se vuelve a codificar en tu equipo. Cada destinatario debe aceptar la conexión directa, que puede revelar tu IP. El archivo se pierde al cerrar sesión.</p>':'<p>Con un contacto de prueba solo verás una vista previa local.</p>')+
        ok('Elegir archivo…'),()=>exchange.browse(id,!transient(id)))
      break
    case 'invite':
      inviteFriends(id)
      break
    case 'activities':
      menu('activities', id, origin)
      break
    case 'game':
      game(id)
      break
    case 'camera':
    case 'voice':
      // En 7.5 el segundo clic de un doble clic no vuelve a activar el botón.
      if(edition.id==='msn75'&&a?.closest('.toolbar')&&!callButtonGuard.accept(id,act,performance.now()))break
      askCall(id,act==='camera')
      break
    case 'clip':
      exchange.record(id,!transient(id))
      break
    case 'inbox':
      dialog(
        id,
        'Bandeja de entrada',
        icon('mail-large') +
          '<p>No tenés mensajes nuevos.</p><p>El correo está simulado en esta versión.</p>',
      )
      break
    case 'connected': {
      if (!demo.simulateArrival())
        notify('Messenger', 'Todos tus contactos disponibles ya están conectados.')
      break
    }
    case 'simulate':
    case 'buzz':
      simulateIncoming(id, act === 'buzz')
      break
    case 'help':
      dialog(
        id,
        'Ayuda de Messenger',
        '<p>Hacé '+(!mobile()?'doble clic':'clic')+' en un contacto para conversar. Usá el botón derecho para editarlo o bloquearlo.</p><p>Enter envía y Mayús + Enter agrega una línea. Usá los botones de la barra para insertar emoticonos, guiños y zumbidos.</p><p>Si estás solo, aparecen contactos de prueba. Con otros visitantes de la misma sesión, usá Invitar para armar un grupo o enviá guiños, dibujos, audios e imágenes. En Archivo → Archivos de esta sesión podés guardar los adjuntos antes de salir. Tu apodo se cambia en Archivo → Mi perfil.</p><p>En Herramientas → Opciones podés cambiar la versión de Messenger. Desde MSN 6.0, usá Fondos para cambiar el fondo de la charla o Herramientas → Crear fondos para elegir uno predeterminado.</p><p>Elegí Archivo → Cerrar sesión para ver el inicio.</p>',
      )
      break
    case 'about':
      dialog(
        id,
        'Acerca de '+edition.brand,
        pic('extra/banner.gif', 'about') +
          '<p><b>Messenger Retro 0.1.8</b> · '+edition.name+'</p><p>XMPP conecta a los visitantes de la app y el escritorio XP. El acceso por celular tiene su propia comunidad. Los apodos no verifican la identidad. El contenido se cifra entre equipos. La presencia, los destinatarios y los horarios pueden revelar actividad. Usá Verificar cifrado para comparar códigos con cada contacto.</p><p>Microsoft, Windows, Windows XP, MSN y Windows Live son marcas de Microsoft Corporation. Proyecto independiente, sin afiliación con Microsoft. El arte y los sonidos de Windows XP y MSN pertenecen a Microsoft; los demás recursos, a sus autores (ver CREDITS.md).</p>'+
          '<p class="author-credit"><small><span>Hecho por Sergio Obolevich</span> · <a href="'+authorUrl+'" target="_blank" rel="noopener noreferrer">sergio.obolevich.dev</a></small></p>',
      )
      break
  }
}
function logout(remote = false) {
  alertsSeen.length=0
  for(const id of onTopWindows){void keepWindowOnTop(id,false)}
  onTopWindows.clear()
  automatic=false
  releaseClip=false
  clearContactCard()
  releaseVoice(true)
  publishTrack=false
  q('#channel-tip')?.remove()
  clearTimeout(loginTimer)
  loginTimer = 0
  endConversationSession()
  unread.clear()
  flashSince.clear()
  signed = false
  live.stop()
  liveEnabled=false
  privateChannel=false
  channelSecret=''
  live.setChannel('')
  otherUsers.clear()
  pastUsers.clear()
  blockedLive.clear()
  pendingLive.length=0
  profile.name=randomNickname()
  profile.personal=''
  profile.status='online'
  if(phoneActive)void forgetPhone()
  demo.disconnect()
  for (const c of contacts) if (temporaryOnline.has(c.id)) c.status = 'offline'
  temporaryOnline.clear()
  clearTimeout(toastTimer)
  typing.clear()
  q('#toast')?.remove()
  cancel()
  hideMenu()
  desktop?.dismiss()
  popupHost=document
  for (const id of frames.keys())
    if (id !== 'main' && !apps.has(id)) {
      if(desktop&&frames.get(id)!.ownerDocument!==document)cancel(frames.get(id)!.ownerDocument)
      stopWink(frames.get(id)!)
      updateComposer(frames.get(id)!,false,rich)
      frames.get(id)!.remove()
      frames.delete(id)
      closeView(id)
    }
  mainWindow()
}
let heldClip: {controller:AbortController, pointer?:number}|undefined
let pendingClip: {timer:number,pointer:number,view:Window}|undefined
let ignoreClipClick=0
function beginVoice(id:string,pointer?:number){
  if(heldClip||!signed||!contact(id)||!messengerAction(edition.index,'clip')||q('dialog[open]',ownerDoc(id)))return
  const controller=new AbortController()
  heldClip={controller,pointer}
  exchange.holdClip(id,!transient(id),controller.signal,releaseClip&&pointer===undefined&&!roomAddress(id))
}
function releaseVoice(cancel=false,pointer?:number){
  if(pendingClip&&(cancel||pointer===pendingClip.pointer)){
    pendingClip.view.clearTimeout(pendingClip.timer)
    pendingClip=undefined
  }
  if(!heldClip||(!cancel&&heldClip.pointer!==pointer))return
  if(heldClip.pointer!==undefined)ignoreClipClick=performance.now()+450
  heldClip.controller.abort(cancel?'cancel':'release')
  heldClip=undefined
}
function bindEvents(window:Window,document:Document) {
document.addEventListener('auxclick',e=>{
  const b=(e.target as HTMLElement).closest<HTMLElement>('.msn-tab')
  if(b&&e.button===1&&showTabs()&&b.dataset.val){e.preventDefault();closeWin(b.dataset.val)}
})
window.addEventListener('keyup',e=>{if(e.key==='F2')releaseVoice()},true)
window.addEventListener('blur',()=>{hideMenu(document);releaseVoice(true)})
window.addEventListener('pointerup',e=>releaseVoice(false,e.pointerId),true)
window.addEventListener('pointercancel',()=>releaseVoice(true),true)
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseVoice(true)})
document.addEventListener('pointerdown', (e) => {
  const el = e.target as HTMLElement
  if (!el.closest('#popup,#start')) hideMenu()
  const w = el.closest<HTMLElement>('.win[data-id]')
  if (!w) return
  focusWin(w.dataset.id!,false)
  if(el.closest('.format [data-act=clip]')&&e.button===0&&!pendingClip&&!heldClip){
    pendingClip={view:window,pointer:e.pointerId,timer:window.setTimeout(()=>{
      pendingClip=undefined
      if(w.isConnected&&front===w.dataset.id)beginVoice(front,e.pointerId)
    },220)}
  }
})
document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement,
    a = el.closest<HTMLElement>('[data-act]')
  if (!a) return
  if(a.dataset.act==='clip'&&e.detail&&performance.now()<ignoreClipClick)return
  if(a.matches('.friend')&&e.detail===1&&!mobile()&&(e as PointerEvent).pointerType!=='touch'){
    all('.friend.selected').forEach(x=>x.classList.remove('selected'))
    a.classList.add('selected')
    return
  }
  const id =
    a.closest<HTMLElement>('[data-for]')?.dataset.for ||
    a.closest<HTMLElement>('[data-id]')?.dataset.id ||
    'main'
  action(a.dataset.act!, id, a.dataset.val, a)
})
document.addEventListener('contextmenu', (e) => {
  const target=e.target as HTMLElement
  if(edition.index>=3&&target.closest('.main .roster .list')&&!target.closest('.friend')){
    e.preventDefault()
    hideMenu()
    organizeRoster(e)
    return
  }
  const el = target.closest<HTMLElement>('.friend')
  if (!el) return
  e.preventDefault()
  menu('person', el.dataset.val!, el, e)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if(heldClip||pendingClip)releaseVoice(true)
    if (q('#popup',document)) hideMenu()
    else if (!q('dialog[open]',document)) q('#toast',document)?.remove()
  }
  if (!enteredXP || q('dialog[open]',document)) return
  const here=q('.win[data-id]',document)?.dataset.id||front
  if(signed&&(e.metaKey||e.ctrlKey)&&e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='t'){
    e.preventDefault()
    if(!e.repeat)restoreLastChat()
    return
  }
  if(desktop?.windows){
    const key=e.key.toLowerCase()
    if(e.ctrlKey&&!e.altKey&&!e.shiftKey){
      if(key==='w'){e.preventDefault();action('close',here);return}
      if(key==='n'&&signed){e.preventDefault();desktop.choose();return}
      if(key===','){e.preventDefault();action('options',here);return}
    }
    if(e.altKey&&!e.ctrlKey&&!e.shiftKey){
      const name=({a:'Archivo',e:'Editar',c:'Contactos',h:'Herramientas',i:'Acciones',y:'Ayuda'} as Record<string,string>)[key]
      const target=name&&q('nav button[data-val="'+name+'"]',document)
      if(target){e.preventDefault();target.click();return}
    }
  }
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&contact(here)&&document.activeElement?.matches('.entry textarea:not([readonly])')){
    const key=e.key.toLowerCase()
    if(edition.formatting&&['b','i','u'].includes(key)){
      e.preventDefault()
      if(!e.repeat){
        const name=key==='b'?'bold':key==='i'?'italic':'underline'
        format={...format,[name]:!format[name]}
        save('fontV4',format)
        for(const [,host] of tabWindows()){
          q('textarea',host).style.cssText=style(format)
          updateComposer(host,edition.inline,rich)
        }
      }
      return
    }
    if(key==='e'&&messengerAction(edition.index,'emotes')){
      e.preventDefault()
      action('emotes',here,'',q('.format [data-act=emotes]',document))
      return
    }
  }
  if(e.key==='F2'&&contact(front)&&messengerAction(edition.index,'clip')&&!q('#popup',document)){
    e.preventDefault()
    if(!e.repeat)beginVoice(front)
    return
  }
  if((e.key==='ArrowUp'||e.key==='ArrowDown')&&!q('#popup',document)&&document.activeElement?.matches('.friend')){
    const rows=all('.main .friend').filter(row=>!!row.getClientRects().length)
    const i=rows.indexOf(document.activeElement as HTMLElement)
    const next=rows[i+(e.key==='ArrowUp'?-1:1)]
    if(next){
      e.preventDefault()
      rows.forEach(row=>row.classList.toggle('selected',row===next))
      next.focus()
    }
    return
  }
  if(showTabs()&&e.ctrlKey&&e.key==='Tab'&&contact(here)){
    const list=tabWindows().map(([key])=>key)
    if(list.length>1){
      e.preventDefault()
      selectMsnTab(here,list[(list.indexOf(here)+(e.shiftKey?-1:1)+list.length)%list.length])
    }
  }
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 'f' && contact(here)) {
    e.preventDefault()
    action('search', here)
  }
  if(showTabs()&&(e.ctrlKey||e.metaKey)&&/^[1-9]$/.test(e.key)&&contact(here)){
    const tabs=tabWindows(),pick=tabs[e.key==='9'?tabs.length-1:Number(e.key)-1]
    if(pick){e.preventDefault();selectMsnTab(here,pick[0])}
  }
  if (e.key === 'F1' && !apps.has(front)) {
    e.preventDefault()
    action('help', here)
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const buttons = all('#popup button',document)
    if (buttons.length) {
      e.preventDefault()
      const i = buttons.indexOf(document.activeElement as HTMLElement)
      buttons[(i + (e.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length].focus()
    }
  }
})
}
bindEvents(window,document)
desktop?.event((type,token)=>{
  const id=idFor(token),w=frames.get(id)
  if(!w||!id)return
  if(type==='maximized'||type==='unmaximized'){
    const max=type==='maximized'
    w.classList.toggle('maximized',max)
    const b=q('.caption>.max',w)
    if(b)b.setAttribute('aria-label',b.title=max?'Restaurar':'Maximizar')
    return
  }
  if(id==='main'){if(type==='focus')activeWindow('main');return}
  if(type==='closing'||type==='closed')closeWin(id)
  else if(type==='minimize'){
    w.classList.add('minimized')
    if(front===id)front=''
    taskbar()
  }else if(type==='focus'||type==='restore'){
    if(w.isConnected)activeWindow(id)
  }
})
desktop?.pick((token,group,index,label)=>{
  const id=idFor(token),w=frames.get(id)
  if(!id||!w?.isConnected||w.ownerDocument.querySelector('dialog[open]'))return
  const anchor=all('nav button[data-act=menu]',w).find(a=>a.dataset.val===group)
  const row=menuRows(group,id)[index]
  if(!anchor||!row?.[0]||row[1]!==label)return
  const source=q<HTMLElement>('.format [data-act="'+row[0]+'"]',w)||anchor
  action(row[0],id,row[3]||'',source)
})
let visibleWidth = desk.clientWidth,
  visibleHeight = desk.clientHeight
window.addEventListener('resize', () => {
  if (desk.clientWidth === visibleWidth && desk.clientHeight === visibleHeight) return
  visibleWidth = desk.clientWidth
  visibleHeight = desk.clientHeight
  hideMenu(document)
  frames.forEach((w) => place(w))
})
window.addEventListener('pagehide',()=>{live.stop();endConversationSession()})
window.retro?.onAction((cmd,value)=>{
  if(cmd==='idle'){applyIdle(value);return}
  if(cmd==='open'&&signed){if(value==='main')focusWin('main');else if(contact(value))chat(value);return}
  if(cmd==='read'&&signed){
    const pending=value||[...unread].find(id=>frames.has(id)||canReopen(id))
    if(pending && unread.has(pending) && (frames.has(pending)||canReopen(pending))) chat(pending)
    return
  }
  if(cmd==='options'||(signed&&['presence','logout','choose'].includes(cmd)))action(cmd,'main',value)
})
installXpVolume()
mainWindow()

