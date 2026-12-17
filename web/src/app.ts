import { getUiLocale, setUiLocale, installUiLanguage } from './i18n.js'
import { mercadoRoute } from './mercado.js'
import { openMsnTray } from './msn-tray.js'
import { runWink, stopWink, preloadWink, refreshWinkSounds } from './wink-player.js'
import { drawSpeaker, listenXpVolume, installXpVolume, toggleVolumePanel, toggleMasterMute, isXpMuted, hideVolumePanel } from './volume.js'
import { liveListOptions, liveListVisible, liveListRender } from './live-layout.js'
import { updateComposer } from './composer.js'
import { ConversationWalls, msnWallNames, isMsnWall } from './walls.js'
import { tools75, createCallButtonGuard } from './historical-75.js'
import { messengerEdition, messengerEditions, messengerAction, msnToolbarLabel, msnStatusName, msnColors, msnFonts, encodeMsnFont, decodeMsnFont, msnCanBuzz, msnAddContactPlacement } from './editions.js'
import { prepareRetroMedia } from './media-safe.js'
import { roomAddress, Switchboard } from './rooms.js'
import { messengerExchange } from './exchange.js'
import { welcome } from './bienvenida.js'
import { createDialup } from './dialup.js'
import { installGameIcons, gameIcon } from './iconos.js'
import { installDesktopMenus } from './contextual.js'
import { mountPaint } from './paint.js'
import { mountSolitaire } from './solitario.js'
import { mountPinball } from './pinball.js'
import { mountMines } from './mines.js'
import { mountNotepad } from './notepad.js'
import { launchers, desktopBrands, webClassics } from './links.js'
import { mountFotolog } from './fotolog.js'
import { flogs, flKey, flParse } from './catalog.js'
import { startHTML, bindStart } from './inicio.js'
import { mountDos } from './dos.js'
import { mountRedAlert, mountTournament } from './redalert.js'
import { XpXmpp } from './xmpp.js'
import { mountAge } from './age.js'
import { mountCity } from './vice.js'
import { mountCsMenu } from './cs-menu.js'
import { mountMediaPlayer } from './wmp.js'
import { mountPlayer } from './player.js'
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
const localFile = (p: string) => (window as any).__assets?.[p] || './assets/' + p
const baseFile = (p: string) => desktopBrands[p] || localFile(p)
// Si no se puede consultar el catálogo remoto, XP conserva un acceso local utilizable.
document.addEventListener(
  'error',
  (e) => {
    const img = e.target
    if (!(img instanceof HTMLImageElement)) return
    const key = Object.keys(desktopBrands).find((p) => desktopBrands[p] === img.src)
    if (!key) return
    img.src = localFile(key === 'apps/ut.svg' || key === 'apps/redalert.svg' ? key : 'ie/ie-paper.png')
  },
  true,
)
const file = (p: string) => gameIcon(p) || baseFile(p)
const pic = (p: string, cl = '', alt = '') =>
  `<img draggable="false" referrerpolicy="no-referrer" class="${cl}" ${p.startsWith('apps/') ? `data-game-icon="${p.split('/')[1].split('.')[0]}"` : ''} alt="${esc(alt)}" src="${file(p)}">`
const icon = (n: string, cl = '') => pic('extra/' + n + '.png', cl)
const orig = (n: string, cl = '') => pic('original/' + n + '.png', cl)
const av = (n: number) =>
  n === 12
    ? icon('avatar-butterfly', 'portrait')
    : n === 13
      ? icon('avatar-mobile', 'portrait')
      : n > 0 && n <= 11
        ? icon('avatar-' + n, 'portrait')
        : orig('avatar-default', 'portrait')
const presence = (s: Presence) =>
  icon(
    ({ phone: 'busy', lunch: 'away', brb: 'away', invisible: 'offline' } as Record<string, string>)[s] || s,
    'presence',
  )
const btn = (act: string, label: string, title = '', cl = '', val = '') =>
  `<button type="button" class="${cl}" data-act="${act}" data-val="${esc(val)}" ${title ? 'title="' + esc(title) + '" aria-label="' + esc(title) + '"' : ''}>${label}</button>`
const arrow = '<i class="down"></i>'
const params = new URLSearchParams(location.search),
  view = params.get('view'),
  requestedSingle = params.has('single')
let single = false
const mobile = () => desk.clientWidth < 720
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
const classicCallButtonGuard=createCallButtonGuard()
function msnMainLook(main:HTMLElement){
  main.setAttribute('aria-label',title('main'))
  q('header strong',main).textContent=title('main')
  q('.brand span',main).textContent=msnCaption()
  main.dataset.myStatus=profile.status
  applyMsnTint(main)
  q('.login .as',main)?.classList.toggle('unavailable-era',!edition.choosePresence)
  q('.brand [data-act=sort]',main)?.classList.toggle('unavailable-era',edition.index<3)
  q('.roster [data-act=avatar]',main)?.classList.toggle('unavailable-era',edition.classic)
  const status=q<HTMLSelectElement>('.login select',main)
  if(status){
    const value=status.value
    status.innerHTML=msnStates().map(s=>`<option value="${s}">${statusName(s)}</option>`).join('')
    status.value=msnStates().includes(value as Presence)?value:'away'
  }
  const pane=q('.client',main),brand=q('.brand',main)
  all('.brand [data-act=tint],.classic-actions,.scene-edit,.news-toggle,.msn-news',main).forEach(x=>x.remove())
  main.classList.toggle('news-open',signed&&edition.tabbed&&newsView&&!mobile())
  if(!signed)return
  q('.bottom-add',main)?.remove()
  const addBottom=msnAddContactPlacement(edition.index)==='bottom'
  q('.find [data-act=add]',main)?.classList.toggle('unavailable-era',addBottom)
  if(addBottom)q('.roster',main).insertAdjacentHTML('afterend', '<div class="bottom-add">'+btn('add',icon('add-contact')+' Agregar un contacto','Agregar un contacto')+'</div>')
  if(['msn35','msn36'].includes(edition.id)){
    const mail=q('.profile .quick [data-act=inbox]',main)
    if(mail)mail.innerHTML=icon('mail')+' Hotmail (0)'
  }
  liveListOptions(main,edition.id,listContacts)
  if(edition.tintLive)brand.insertAdjacentHTML('beforeend',btn('tint',icon('small-paint'),'Cambiar el color de Messenger','brand-color'))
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
    btn('open',av(c.avatar)+'<span><b>'+esc(c.name)+'</b><small>'+statusName(c.status)+'</small>'+rich(c.personal)+'</span>',c.name,'news-person',c.id)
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
      return btn('msnTab','<span data-i18n-ignore>'+esc(label)+'</span>',label,'msn-tab'+(k===id?' active':'')+(unread.has(k)?' unread':''),k)
        .replace('<button','<button role="tab" aria-selected="'+(k===id)+'"')
    }).join('')
    const chosen=q('.active',tabs)
    if(chosen)tabs.scrollLeft=chosen.offsetLeft-tabs.offsetLeft
  }
}
// No restaurar ni marcar como leídos al recibir mensajes o al cambiar la apariencia.
function groupMsnChats(to:HTMLElement){
  if(!showTabs()||!to.classList.contains('chat'))return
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
  if(edition.scenes&&!msnStates().includes(profile.status))profile.status='away'
  if(enteredXP&&!single)live.update(publicProfile())
  const main=frames.get('main')
  if(main&&!signed)msnMainLook(main)
  for(const [,w] of tabWindows())msnChatLook(w)
  if(showTabs()){
    const current=tabWindows().map(([,w])=>w).filter(w=>!w.classList.contains('minimized'))
      .sort((a,b)=>Number(b.style.zIndex)-Number(a.style.zIndex))[0]
    if(current)groupMsnChats(current)
  }
  refresh()
}
function showMsnOptions(id:string){
  q('#toast')?.remove()
  const apply=(f:FormData)=>{
    const chosenLanguage = f.get('uiLanguage')
    if (chosenLanguage === 'es' || chosenLanguage === 'en') setUiLocale(chosenLanguage)
    sound=f.has('sound')
    autoWinks=f.has('autoWinks')
    if(!autoWinks)unplayed.clear()
    refreshWinkSounds()
    shake=f.has('shake')
    alerts=f.has('alerts')
    markContacts=f.has('markContacts')
    autoReply=f.has('auto')
    tabPreference=f.has('tabsEnabled')
    for(const [k,v] of Object.entries({sound,autoWinks,shake,alerts,markContacts,autoReply,tabsEnabled:tabPreference}))save(k,v)
    if(!autoReply){
      demo.disconnect()
      typing.clear()
      if(signed&&!otherUsers.size){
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
    <button type="button" role="tab" aria-selected="false">Sonidos y avisos</button><button type="button" role="tab" aria-selected="false">Mensajes</button></div>
    <div class="pref-page" role="tabpanel">
    <label for="msn-edition">Versión de Messenger</label>
    <select name="edition" id="msn-edition">${groups.map(g=>'<optgroup label="'+g+'">'+messengerEditions.filter(v=>v.family===g)
      .map(v=>'<option value="'+v.id+'" '+(v.id===edition.id?'selected':'')+'>'+v.name+'</option>').join('')+'</optgroup>').join('')}</select>
    <fieldset><legend>Vista previa</legend><div class="edition-preview"></div></fieldset>
    <fieldset class="pref-language"><legend>Idioma de la aplicación</legend><label for="msn-ui-language">Idioma</label>
      <select name="uiLanguage" id="msn-ui-language"><option value="es" ${getUiLocale()==='es'?'selected':''}>Español</option>
      <option value="en" ${getUiLocale()==='en'?'selected':''}>English</option></select>
      <p>El idioma no cambia el teclado ni traduce los mensajes.</p></fieldset>
    <div class="pref-tabs-opt">${check('Agrupar conversaciones en pestañas','tabsEnabled',tabPreference)}</div>
    </div><div class="pref-page" role="tabpanel" hidden><fieldset><legend>Sonidos y avisos</legend>${check('Reproducir sonidos','sound',sound)+check('Mostrar avisos de contactos','alerts',alerts)+check('Resaltar en negrita los contactos sin leer','markContacts',markContacts)+check('Sacudir la ventana al recibir zumbidos','shake',shake)}</fieldset><fieldset><legend>Demo local</legend>${check('Respuestas automáticas de los contactos','auto',autoReply)}</fieldset></div>
    <div class="pref-page" role="tabpanel" hidden><fieldset><legend>Guiños</legend>${check('Reproducir automáticamente los guiños que reciba','autoWinks',autoWinks)}
      <p>Siempre verás los que envíes. Podés volver a reproducirlos desde el historial de la conversación.</p></fieldset></div>
    <div class="actions"><button class="xp primary" type="submit">Aceptar</button>${btn('cancel','Cancelar','','xp')}<button class="xp apply" type="button">Aplicar</button></div>`,apply)
  d.classList.add('msn-options')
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
      <div><b>${v.name}</b><small>${v.year}</small><p>${v.detail}</p></div>`
    q('.pref-tabs-opt',d).hidden=!v.tabbed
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
let msnExited=false, autoWinks=load('autoWinks',true)
let signed = false,
  enteredXP = false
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
profile.scene=sceneNumber(profile.scene)
profile.name = randomNickname()
profile.personal = ''
profile.status = 'online'
let openIconPanel: (id?: string) => void = () => {}
const popups = new Set<Window>()
let loginTarget = ''
let sound = load('sound', true),
  groups = load('groupMode', 'status'),
  fold = load<string[]>('folded', [])
let autoReply = load('autoReply', true),
  shake = load('shake', true),
  alerts = load('alerts', true),
  markContacts = load('markContacts', false)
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
const typingTimers = new Map<string, number>()
const isPeer = (id: string) => /^[0-9a-f]{32}@xp\.local\/xp$/.test(id)
// An explicit preview is never associated with a peer JID or group.
// It is not a roster entry and is never sent to XMPP.
const previewId = 'prueba@localhost.invalid'
const previewContact: Contact = {
  id:previewId, name:'Prueba local de Messenger', status:'online',
  personal:'Solo en este equipo', group:'', avatar:1
}
const activeList = () => (otherUsers.size ? [...otherUsers.values()] : contacts)
const contact = (id: string):Contact|undefined =>
  id===previewId ? previewContact : roomAddress(id) ? roomContact(id) : isPeer(id) ? otherUsers.get(id) || pastUsers.get(id) : contacts.find((c) => c.id === id)
const liveEnabled = /^https?:$/.test(location.protocol) && !!document.querySelector('meta[name=xp-live]')
let liveState: 'connecting' | 'online' | 'offline' = 'offline'
// La invitación es una credencial de acceso al canal. No viaja en la consulta HTTP.
// Se retira del historial antes de abrir el escritorio o cargar servicios externos.
let channelSecret=''
function takeInvite() {
  if (!liveEnabled) return ''
  const fragment=location.hash
  if (!fragment.startsWith('#canal=')) return ''
  history.replaceState(null,'',location.pathname)
  return /^#canal=[a-f0-9]{64}$/.test(fragment) ? fragment.slice(7) : ''
}
function shareAddress() {
  return location.origin+location.pathname+'#canal='+channelSecret
}
function showShareBox() {
  if(!channelSecret)return
  q('#channel-tip')?.remove()
  const d=dialog('main','Invitar amigos a la sesión',
    `<div class="msn-share">${icon('add-contact')}<b>Invitá a tus amigos a Messenger</b></div>
    <p>Al abrir este enlace entrarán directamente a tu sesión compartida de Windows XP. Cualquiera que lo reciba puede entrar. Compartilo solo con personas de confianza.</p>
    <input class="share-address" type="text" readonly spellcheck="false" aria-label="Enlace de la sesión compartida" autocomplete="off">
    <div>${btn('copy-channel','Copiar enlace','Copiar enlace','xp primary')} <span role="status" class="copied-label"></span></div>`)
  const input=q<HTMLInputElement>('.share-address',d)
  input.value=shareAddress()
  input.onfocus=input.onclick=()=>input.select()
  input.select()
}
async function copyShareLink() {
  if(!channelSecret)return
  const d=q<HTMLDialogElement>('dialog .share-address')?.closest('dialog')
  const tip=q('#channel-tip')
  try {
    await navigator.clipboard.writeText(shareAddress())
    if(d)q('.copied-label',d).textContent='Enlace copiado.'
    else if(tip)q('.tip-actions',tip).textContent='¡Enlace copiado! Ya podés pegarlo en un mensaje.'
  } catch {
    if(d) {
      q<HTMLInputElement>('.share-address',d).select()
      q('.copied-label',d).textContent='Usá Ctrl+C o ⌘C.'
    }else showShareBox()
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
    ? {...profile,avatar:edition.classic?0:profile.avatar,personal:edition.personal?(publishTrack&&showMusic?'♫ '+song:profile.personal):'',scene:edition.scenes?profile.scene:0}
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
      ? '1 persona en Windows XP'
      : otherUsers.size + ' personas en Windows XP'
    : liveState === 'connecting'
      ? 'Buscando personas en Windows XP…'
      : liveState === 'online'
        ? 'Estás solo · Contactos de prueba'
        : liveEnabled && !single
          ? 'Chat sin conexión · Contactos de prueba'
          : 'Modo local · Contactos de prueba'
  badge.textContent = (liveEnabled && !single ? (privateChannel ? 'Sesión compartida · ' : 'Global · ') : '')+text
  badge.classList.toggle('real', otherUsers.size > 0)
}
function runDemo() {
  if (!signed || otherUsers.size) return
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
      switchboard.drop(id)
      if (frames.has(id) || pendingLive.some((m) => m.from === id) || histories.has(id))
        pastUsers.set(id, { ...old, status: 'offline' })
    }
    if (frames.has(id) && JSON.stringify(old) !== JSON.stringify(otherUsers.get(id))) updateChat(id)
  }
  if (next.length && !before.size) {
    demo.disconnect()
    for (const c of contacts) {
      if (temporaryOnline.has(c.id)) c.status = 'offline'
      typing.delete(c.id)
      if (frames.has(c.id)) closeWin(c.id)
    }
    temporaryOnline.clear()
    if (q('#toast [data-val$="@example.test"]')) q('#toast').remove()
    if (signed) hideMenu()
  } else if (!next.length && before.size) runDemo()
  if (signed) {
    listContacts()
    for(const id of switchboard.rooms.keys())updateChat(id)
    if (arrivals.length && alerts && profile.status !== 'busy') {
      const person = arrivals[0]
      notify(person.name, 'acaba de iniciar sesión.', person.id, true)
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
      if(kind==='event'&&JSON.parse(body).type==='format')return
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
  if (!isPeer(id)) return save('draft:' + id, text)
  liveDrafts.set(id, text)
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
  for(const b of all('#popup .wall button')){
    paintWall(q('.wall-thumb',b),Number(b.dataset.val))
    b.setAttribute('aria-pressed',String(b.classList.contains('selected')))
  }
}
async function importWall(image:File,done:(n:number)=>void,active:()=>boolean){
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
      const error=q('.wall-problem')
      if(error)error.textContent=message
      else dialog('main','Fondos de conversación','<p>'+esc(message)+'</p>')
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
    if(f&&edition.backgrounds)void importWall(f,n=>chooseWall(id,n),()=>w.isConnected)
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
    if(f)void importWall(f,n=>{added.add(n);pick=n;render()},()=>d.open)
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
const shortcutsRx = new RegExp(
  '(' +
    symbols
      .map((s) => s.shortcut)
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
      i % 2 && (edition.moodIcon||str!==symbols.at(-1)!.shortcut)
        ? pic(
            'original/emo-' +
              symbols.findIndex((v) => v.shortcut.toLowerCase() === str.toLowerCase()) +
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
function audio(n: string, force = false) {
  if (!sound && !force) return
  const a = new Audio(file('original/' + n + '.wav'))
  const off=listenXpVolume(value=>{
    a.muted=!value
    try{a.volume=value}catch{}
  })
  a.onended=off
  a.onerror=off
  a.play().catch(() => {
    off()
    if (force) notify('Sonido', 'El navegador bloqueó el audio. Volvé a probar con un clic.')
  })
}
const onTopWindows = new Set<string>()
const alertsSeen: { name:string,text:string,at:number }[] = []
let z = 10,
  front = '',
  focusId = '',
  toastTimer = 0
const frames = new Map<string, HTMLElement>(),
  unread = new Set<string>(),
  flashSince = new Map<string,number>(),
  typing = new Set<string>()
const apps = new Map([
  ['dialup', { title: 'Conexión a Internet', image: 'ie/connect.png', width: 370, height: 385 }],
  ['online-games', { title: 'Juegos de Windows', image: 'ie/earth.png', width: 436, height: 378 }],
  [
    'fotolog',
    { title: 'Fotolog - Microsoft Internet Explorer', image: 'ie/ie-small.png', width: 930, height: 814 },
  ],
  ['wmp', { title: 'Windows Media Player', image: 'ie/media-player.png', width: 800, height: 560 }],
  ['winamp', { title: 'Winamp', image: 'ie/winamp.png', width: 275, height: 348 }],
  ['solitario', { title: 'Solitario', image: 'apps/solitario.svg', width: 742, height: 576 }],
  ['pinball', { title: 'Pinball · Órbita 2000', image: 'apps/pinball.svg', width: 574, height: 692 }],
  ['mines', { title: 'Buscaminas', image: 'apps/mines.svg', width: 292, height: 397 }],
  ['paint', { title: 'Sin título - Paint', image: 'ie/paint.png', width: 796, height: 588 }],
  ['notepad', { title: 'Sin título - Bloc de notas', image: 'ie/notepad.png', width: 626, height: 452 }],
])
for (const [id, item] of Object.entries(launchers))
  apps.set(id, { title: item.title, image: 'apps/' + id + '.svg', width: 432, height: 338 })
apps.set('duke', { title: launchers.duke.title, image: 'apps/duke.svg', width: 646, height: 562 })
apps.set('cs', { title: launchers.cs.title, image: 'apps/cs.svg', width: 906, height: 632 })
apps.set('gta', { title: launchers.gta.title, image: 'apps/gta.svg', width: 966, height: 632 })
apps.set('aoe', { title: launchers.aoe.title, image: 'apps/aoe.svg', width: 1030, height: 720 })
apps.set('redalert', {
  title: launchers.redalert.title,
  image: 'apps/redalert.svg',
  width: 1030,
  height: 720,
})
apps.set('ut', { title: launchers.ut.title, image: 'apps/ut.svg', width: 1030, height: 720 })
const arenaWindows = new Map<string, ReturnType<typeof mountRedAlert>>()
let ageWindow: ReturnType<typeof mountAge> | undefined = undefined
let cityWindow: ReturnType<typeof mountCity> | undefined = undefined
let csMenu: ReturnType<typeof mountCsMenu> | undefined = undefined
let dosWindow: ReturnType<typeof mountDos> | undefined = undefined
const cleanup = new Map<string, () => void>()
let flog: ReturnType<typeof mountFotolog> | undefined
let closePlayer: (() => void) | undefined
const title = (id: string) =>
  apps.get(id)?.title ||
  (id === 'main' ? edition.brand : (contact(id)?.name || 'Contacto') + ' - Conversación')
const badge = (id: string) =>
  apps.has(id) ? pic(apps.get(id)!.image) : icon(id === 'main' ? '2028' : '2003')
const network = createDialup({
  file,
  window: () => frame('dialup'),
  close: () => closeWin('dialup'),
  update: taskbar,
  disconnect: () => {
    hideMenu()
    cancel()
    for (const popup of popups) if (!popup.closed) popup.close()
    popups.clear()
    if (frames.has('fotolog')) closeWin('fotolog')
    if (signed || loginTimer) logout()
    if (q('.login .net-msg')) q('.login .net-msg').textContent = 'Sin conexión a Internet'
  },
})
function trayImage(status:Presence){
  const name=({offline:'tray-offline',invisible:'offline',online:'online',busy:'busy',brb:'tray-away',away:'tray-away',phone:'busy',lunch:'tray-away'})[status]
  return icon(name,'presence')
}
function trayMsnButton(){
  if(msnExited)return ''
  const status=loginTimer?'signing':signed?profile.status:'offline'
  const title=edition.brand+' · '+(loginTimer?'Iniciando sesión…':signed?profile.name+' ('+statusName(profile.status)+')':'Sesión cerrada')
  const img=loginTimer?pic('extra/msn-419.gif'):trayImage(signed?profile.status:'offline')
  return btn('home',img,title,'msn-tray-button').replace('<button','<button aria-haspopup="menu" data-status="'+status+'"')
}
function trayMenu(anchor:HTMLElement){
  openMsnTray(anchor,{
    signed,signing:!!loginTimer,edition:edition.index,brand:edition.brand,status:profile.status,
    statuses:msnStates().map(s=>({id:s,label:statusName(s),image:trayImage(s)})),
    contacts:signed?activeList().filter(c=>!c.blocked&&c.status!=='offline'&&c.status!=='invisible')
      .sort((a,b)=>a.name.localeCompare(b.name,'es')).map(c=>({id:c.id,label:c.name,image:presence(c.status)})):[],
    icon,closeOthers:()=>{hideMenu();hideVolumePanel()},
    run:(act,val)=>{
      if(act==='login'){
        action('home','main')
        q<HTMLFormElement>('.main form.login')?.requestSubmit()
      }else if(act==='exitMsn'){
        if(signed)logout()
        msnExited=true
        if(liveEnabled&&!single)live.stop()
        if(frames.has('main'))closeWin('main')
        q('#toast')?.remove()
        taskbar()
      }else if(act==='presence'&&signed&&msnStates().includes(val as Presence)){
        const hidden=!frames.has('main')
        action('presence','main',val)
        if(hidden&&frames.has('main'))closeWin('main')
      }else action(act==='cancelLogin'?'stopLogin':act,'main',val)
    }
  })
}
function taskbar() {
  if (!enteredXP) return
  updateMsnTabs()
  const notice = q('.login .net-msg')
  if (notice) notice.textContent = network.connected() ? 'Conectado a Internet' : 'Sin conexión a Internet'
  if (single) return
  const tabs=showTabs()?tabWindows():[]
  const activeChat=tabs.find(([,w])=>!w.classList.contains('minimized'))||
    tabs.find(([k])=>unread.has(k))||tabs.sort((a,b)=>Number(b[1].style.zIndex)-Number(a[1].style.zIndex))[0]
  const taskUnread=(id:string)=>unread.has(id)||(id===activeChat?.[0]&&tabs.some(([k])=>unread.has(k)))
  bar.innerHTML =
    btn('start', pic('desktop/windows.png') + 'Inicio', 'Inicio').replace('<button', '<button id="start"') +
    '<div id="tasks">' +
    [...frames.keys()]
      .filter(id=>!activeChat||id===activeChat[0]||!tabs.some(([k])=>k===id))
      .map((id) =>
        btn(
          'restore',
          badge(id) + '<span>' + esc(title(id)) + '</span>',
          title(id),
          'task' + (front === id ? ' active' : '') + (taskUnread(id) ? ' unread' : ''),
          id,
        ),
      )
      .join('') +
    '</div><div id="tray">' +
    network.tray() +
    btn('masterVolume',pic('desktop/volume.png'),'Volumen','xp-speaker') +
    btn('languagePicker',getUiLocale().toUpperCase(),'Cambiar idioma','xp-language-button') +
    trayMsnButton() +
    '<time>' +
    clock() +
    '</time></div>'
  drawSpeaker()
  for(const button of all('.task.unread',bar)){
    const t=flashSince.get(button.dataset.val!)??Math.max(0,...tabs.map(([k])=>flashSince.get(k)??0))
    button.style.animationDelay= Math.min(0,t-performance.now())+'ms'
    button.setAttribute('aria-label',button.title+' · Mensaje sin leer')
  }
}
setInterval(() => {
  if (q('time', bar)) q('time', bar).textContent = clock()
}, 10000)
function markRead(id:string) {
  if(document.hidden||!unread.delete(id))return
  flashSince.delete(id)
  if(q('#toast .notice')?.dataset.val===id)q('#toast')?.remove()
  if(markContacts)listContacts()
  replayPending(id)
  taskbar()
}
function focusWin(id: string) {
  const w = frames.get(id)
  if (!w) return
  groupMsnChats(w)
  markRead(id)
  if (front !== id || !w.classList.contains('active')) {
    frames.forEach((v) => v.classList.remove('active'))
    w.classList.remove('minimized')
    w.classList.add('active')
    w.style.zIndex = String(++z)
    // Ventanas «Siempre visible»: elevarlas después de cualquier otra, dentro del escritorio XP.
    if (!onTopWindows.has(id)) for (const pinned of onTopWindows) {
      const top = frames.get(pinned)
      if (top && !top.classList.contains('minimized')) top.style.zIndex = String(++z)
    }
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
  const room=roomAddress(id)
  const current=frames.get(id)
  if(current)stopWink(current)
  exchange.close(id,false)
  unplayed.delete(id)
  if(room){
    dropWallTickets(id)
    switchboard.leave(id)
    histories.delete(id)
    liveDrafts.delete(id)
    typing.delete(id)
  }
  cleanup.get(id)?.()
  cleanup.delete(id)
  if (id === previewId) histories.delete(id)
  if (id === 'fotolog') {
    flog?.dispose()
    flog = undefined
  }
  if (id === 'winamp') {
    closePlayer?.()
    closePlayer = undefined
  }
  if (id === 'dialup') network.stop()
  if (id === 'main') {
    clearTimeout(loginTimer)
    loginTimer = 0
  }
  const w = frames.get(id)
  if (!w) return
  w.remove()
  frames.delete(id)
  onTopWindows.delete(id)
  unread.delete(id)
  flashSince.delete(id)
  if(markContacts&&signed)listContacts()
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
  // Historial local como el panel de alertas de Messenger 7.5; no sale del navegador.
  alertsSeen.unshift({ name, text, at: Date.now() })
  if (alertsSeen.length > 40) alertsSeen.length = 40
  q('#toast')?.remove()
  clearTimeout(toastTimer)
  const person=contact(id)
  const face=person&&edition.personal?'<span class="notice-face">'+av(person.avatar)+'</span>':''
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
function caption(name: string, id?: string) {
  return `<header class="caption">${badge(id || 'main')}<strong>${esc(name)}</strong>${id && !single ? btn('min', '', 'Minimizar', 'min') + btn('max', '', 'Maximizar o restaurar', 'max') : ''}${btn(id ? 'close' : 'cancel', '', 'Cerrar', 'close')}</header>`
}
function place(w: HTMLElement, reset = false) {
  const W = desk.clientWidth,
    H = desk.clientHeight,
    id = w.dataset.id!,
    main = id === 'main',
    app = apps.get(id),
    left = W >= 910 ? Math.min(174, (q('.shortcuts')?.offsetWidth || 80) + 10) : W >= 790 ? 74 : 0,
    split = frames.has('fotolog') && frames.has('main') && W >= left + 1085,
    space = split ? Math.min(W - 20, left + 930 + 18 + 322) : Math.min(W, 930 + left + 16),
    edge = Math.max(0, Math.floor((W - space) / 2)),
    ieWidth = split ? space - left - 18 - 322 : Math.min(W - left, 930),
    ww = id === 'fotolog' ? ieWidth : (app?.width ?? (main ? 322 : 558)),
    hh = id === 'fotolog' ? Math.min(814, H - (H >= 720 ? 32 : 0)) : (app?.height ?? (main ? 594 : 462))
  const msnWindows = [...frames.keys()].filter((k) => !apps.has(k))
  const duo = frames.has('main') && msnWindows.length >= 2 && W >= 720,
    offset = Math.max(0, msnWindows.indexOf(id) - 1) * 21
  if (w.dataset.moved && !reset) {
    w.style.width = Math.min(parseFloat(w.style.width) || ww, W) + 'px'
    w.style.height = Math.min(parseFloat(w.style.height) || hh, H) + 'px'
  } else {
    w.style.width = Math.min(ww, W) + 'px'
    w.style.height = Math.min(hh, H) + 'px'
    w.style.left =
      Math.round(
        (duo ? (W >= 904 ? (W - 904) / 2 + (main ? 0 : 346) : main ? 4 : W - ww - 4) : (W - ww) / 2) +
          offset,
      ) + 'px'
    if (id === 'fotolog') w.style.left = edge + left + 'px'
    else if (main && split) w.style.left = edge + left + ieWidth + 18 + 'px'
    else if (main && frames.has('fotolog') && W >= 720) w.style.left = W - ww - 8 + 'px'
    else if (id === 'winamp') w.style.left = Math.max(0, W - ww - 30) + 'px'
    else if (id === 'cs' || id === 'aoe' || id === 'redalert' || id === 'ut' || split)
      w.style.left = Math.round((W - ww) / 2 + offset) + 'px'
    w.style.top = Math.round((H - hh) / 2 + offset + (main || app ? 0 : 3)) + 'px'
  }
  keep(w)
}
function keep(w: HTMLElement) {
  const x = parseFloat(w.style.left) || 0,
    y = parseFloat(w.style.top) || 0
  w.style.left = Math.max(0, Math.min(desk.clientWidth - w.offsetWidth, x)) + 'px'
  w.style.top = Math.max(0, Math.min(desk.clientHeight - w.offsetHeight, y)) + 'px'
}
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
  if(background)w.classList.add('minimized')
  desk.append(w)
  if(background)place(w)
  else {
    frames.forEach((v) => place(v))
    focusWin(id)
  }
  return w
}
function popout(id: string) {
  const url = new URL(location.href)
  url.search = ''
  url.hash = ''
  url.searchParams.set('view', id === 'main' ? (signed ? 'main' : 'login') : 'chat')
  url.searchParams.set('single', '1')
  url.searchParams.set('id', id)
  save('signed', signed)
  const popup = window.open(
    url.href,
    'retro_' + id.replace(/\W/g, '_'),
    'popup=yes,resizable=yes,' + (id === 'main' ? 'width=322,height=594' : 'width=558,height=462'),
  )
  if (popup) {
    popups.add(popup)
    popup.focus()
    if (!single && id !== 'main') closeWin(id)
  } else notify('Messenger', 'El navegador bloqueó la ventana emergente.')
}
function menubar(names: string[]) {
  return '<nav>' + names.map((n) => btn('menu', esc(n), '', '', n)).join('') + '</nav>'
}
function mainWindow() {
  if(msnExited){
    msnExited=false
    if(liveEnabled&&!single)live.start(publicProfile())
  }
  const main = frame('main')
  const pane = q('.client', main)
  pane.innerHTML =
    menubar(
      signed
        ? ['Archivo', 'Contactos', 'Acciones', 'Herramientas', 'Ayuda']
        : ['Archivo', 'Herramientas', 'Ayuda'],
    ) +
    `<div class="brand">${orig('logo')}<span>Messenger</span>${signed ? btn('sounds', icon(sound ? 'sound' : 'mute'), 'Probar sonidos') + btn('sort', icon('small-up-down'), 'Cambiar la organización de los contactos') : ''}</div>`
  if (!signed) {
    clearTimeout(loginTimer)
    loginTimer = 0
    taskbar()
    pane.insertAdjacentHTML(
      'beforeend',
      `<form class="login">
    <div class="login-art">${icon('msn-people')}</div>
    <h1>Iniciar sesión</h1>
    <label>Dirección de correo electrónico<input type="email" name="email" readonly autocomplete="off" value="${visitorMail}"></label>
    <label>Contraseña<input type="password" name="password" disabled value="visitante" autocomplete="off" aria-label="Contraseña de Visitante"></label>
    <label class="as">Iniciar sesión como <select name="status">${statuses.map((s) => `<option value="${s}" ${s === profile.status ? 'selected' : ''}>${statusName(s)}</option>`).join('')}</select></label>
    <label>Apodo en Messenger<input type="text" name="nickname" maxlength="40" autocomplete="off" value="${esc(profile.name)}"></label>
    <button class="xp primary" type="submit">Iniciar sesión</button>
    <div class="explain">${liveEnabled ? 'Tu apodo es visible en esta sesión' : 'Visitante · Modo local'}<br><span class="net-msg">${network.connected() ? 'Conectado a Internet' : 'Sin conexión a Internet'}</span></div>
    ${btn('about', 'Acerca de Messenger Retro', '', 'link')}</form>`,
    )
    msnMainLook(main)
    q('form', pane).onsubmit = (e) => {
      e.preventDefault()
      const data = new FormData(e.currentTarget as HTMLFormElement)
      profile.email = visitorMail
      profile.status = edition.choosePresence||data.get('status')==='invisible' ?data.get('status') as Presence:'online'
      profile.name = cleanNick(String(data.get('nickname') || '')) || profile.name
      q<HTMLInputElement>('.login [name=nickname]').value = profile.name
      persistProfile()
      if (!network.connected()) network.show(startMessenger)
      else startMessenger()
    }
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
function startMessenger() {
  if (!network.connected() || signed || loginTimer || !frames.has('main')) return
  focusWin('main')
  const pane = q('.login', frames.get('main')!)
  if (!pane) return
  pane.innerHTML =
    pic('extra/msn-419.gif', 'signin') +
    '<h1 role="status">Iniciando sesión...</h1><span class="sign-email">' +
    esc(visitorMail) +
    '</span>' +
    btn('stopLogin', 'Cancelar', '', 'xp')
  const loginMs = network.fast() ? 1250 : 3500
  network.traffic(loginMs)
  loginTimer = window.setTimeout(() => {
    loginTimer = 0
    if (!network.connected() || !pane.isConnected) return
    const active = front,
      hidden = frames.get('main')!.classList.contains('minimized')
    signed = true
    save('signed', true)
    live.update(publicProfile())
    runDemo()
    mainWindow()
    for (const m of pendingLive.splice(0)) deliverPending(m)
    if (hidden) action('min', 'main')
    if (active && active !== 'main' && frames.has(active)) focusWin(active)
    if (loginTarget && contact(loginTarget)) chat(loginTarget)
    loginTarget = ''
  }, loginMs)
  taskbar()
}
function persistProfile() {
  if (!single) live.update(publicProfile())
  save('profile', { ...profile, name: 'Visitante', personal: '', status: 'online', email: visitorMail })
}
function listContacts() {
  liveStatus()
  newsList()
  const list = q('.main .roster .list')
  if (!list) return
  const term = q<HTMLInputElement>('.find input').value.trim().toLowerCase()
  const online = (c: Contact) => c.status !== 'offline' && !c.blocked
  const available = activeList().filter(c=>liveListVisible(c.id,c.status,edition.id))
  const byStatus=edition.index<3||groups==='status'
  const filtered = available.filter((c) =>
    (c.name + ' ' + c.id + ' ' + c.personal).toLowerCase().includes(term),
  )
  const group = (c: Contact) =>
    edition.scenes&&favorites.includes(c.id)
      ? 'Favoritos'
      : byStatus
        ? online(c)
          ? 'En línea'
          : 'Sin conexión'
        : c.group
  const names = [
    ...new Set([
      ...(edition.scenes&&available.some((c) => favorites.includes(c.id)) ? ['Favoritos'] : []),
      ...(byStatus ? (liveListVisible('','offline',edition.id)?['En línea','Sin conexión']:['En línea']) : available.map(group)),
    ]),
  ]
  list.innerHTML =
    names
      .map((n) => {
        const rows = filtered
          .filter((c) => group(c) === n)
          .sort((a, b) => Number(online(b)) - Number(online(a)) || a.name.localeCompare(b.name, 'es'))
        if (!rows.length && term) return ''
        const closed = !term && fold.includes(n)
        return (
          btn(
            'fold',
            icon(closed ? 'plus' : 'minus') +
              (n === 'Favoritos' ? icon('star') : '') +
              esc(n) +
              ' (' +
              (groups === 'status' ? '' : rows.filter(online).length + '/') +
              rows.length +
              ')',
            '',
            'group'+(closed?' is-closed':''),
            n,
          ) +
          (closed
            ? ''
            : rows
                .map((c) =>
                  btn(
                    'open',
                    (c.blocked ? icon('small-block') : presence(c.status)) +
                      '<span><span data-i18n-ignore>' +
                      esc(c.name) + '</span>' +
                      (c.blocked
                        ? ' (Bloqueado)'
                        : online(c) && c.status !== 'online'
                          ? ' (' + statusName(c.status) + ')'
                          : '') +
                      (edition.personal && online(c) && c.personal ? ' <em> - ' + esc(c.personal) + '</em>' : '') +
                      '</span>',
                    c.name + ' <' + c.id + '> · ' + statusName(c.status),
                    'friend state-'+c.status + (online(c) ? '' : ' off') + (markContacts && unread.has(c.id)?' pending':''),
                    c.id,
                  ),
                )
                .join(''))
        )
      })
      .join('') || '<p>Sin resultados.</p>'
  liveListRender(frames.get('main')!,edition.id,activeList(),favorites,av)
}

const histories = new Map<string, Message[]>()
const senderLabel=(jid:string)=>jid===previewId?previewContact.name:jid===live.myJid?profile.name:otherUsers.get(jid)?.name||pastUsers.get(jid)?.name||contacts.find(c=>c.id===jid)?.name||'Un contacto'
const liveAvailable=(jid:string)=>signed && liveState==='online' && profile.status!=='invisible' && otherUsers.has(jid) && !blockedLive.has(jid)
const liveTargets=(id:string)=>roomAddress(id)?switchboard.members(id):liveAvailable(id)?[id]:[]
const postEvent=(jid:string,event:object)=>live.send(jid,'event',JSON.stringify(event))
const transient=(id:string)=>isPeer(id)||roomAddress(id)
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
  const hidden=front!==id||document.hidden||w.classList.contains('minimized')||!document.hasFocus()||!!q('dialog[open]')
  if(hidden){
    unread.add(id)
    flashSince.set(id,performance.now())
    taskbar()
    if(markContacts)listContacts()
    if((first||invitation||manual)&&alerts&&(manual||profile.status!=='busy'))notify(senderLabel(from),title,id)
  }
  if(manual || (profile.status!=='busy'&&(hidden||nudge||invitation))){
    audio(nudge?'nudge':'message')
    if(nudge&&!w.classList.contains('minimized'))jiggle(id)
    if(manual&&nudge&&w.classList.contains('minimized')&&shake&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      // append() repaints the taskbar in the same tick.
      requestAnimationFrame(()=>all('.task.unread',bar).find(b=>b.dataset.val===id)?.animate(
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
    if(!document.hidden && front===id && !q('dialog[open]') && !frames.get(id)?.classList.contains('minimized'))playWink(id,Number(text))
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
  lastPicked.emotes=[]
  lastPicked.winks=[]
  incomingFmt.clear()
  outgoingFmt.clear()
  buzzSent.clear()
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
  for(const [id,messages] of histories) {
    if(id===previewId||transient(id))histories.delete(id)
    else histories.set(id,messages.filter(m=>!m.media&&!m.picture&&!m.room))
  }
  pastUsers.clear()
}
function inviteFriends(id:string){
  if(!transient(id)||liveState!=='online'||profile.status==='invisible'){
    dialog(id,'Invitar a un contacto','<p>Para conversar en grupo, entrá con otras personas a la misma sesión de XP y abrí un chat con una de ellas.</p>')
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
    (people.map(j=>btn('member',av(otherUsers.get(j)?.avatar||0)+'<span data-i18n-ignore>'+esc(senderLabel(j))+'</span>',senderLabel(j),'room-person',j)).join('')||'<p>Esperando a que se unan tus contactos…</p>')+'</div>')
  for(const b of all('[data-act=member]',d))b.onclick=e=>{
    e.stopPropagation()
    const jid=b.dataset.val!
    cancel()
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
  if(wink!==undefined && !document.hidden&&autoWinks&&edition.gestures) {unplayed.delete(id);playWink(id,wink)}
}
function readFront(){
  if(!document.hidden&&document.hasFocus()&&!q('dialog[open]')) {markRead(front);replayPending(front)}
}
document.addEventListener('visibilitychange',readFront)
window.addEventListener('focus',readFront)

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
    const stored = id===previewId || transient(id) ? [] : load<Message[]>('chat:' + id, seed).filter(m=>!m.media&&!m.picture&&!m.room)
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
function updateChat(id: string) {
  const w = frames.get(id),
    c = contact(id)
  if (!w || !c) return
  w.setAttribute('aria-label', title(id))
  q('header strong', w).textContent = title(id)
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
      others.map(j=>btn('open',av(otherUsers.get(j)?.avatar||0)+'<span data-i18n-ignore>'+esc(senderLabel(j))+'</span>','Conversar con '+senderLabel(j),'room-person',j)).join('')+
      btn('invite',icon('add-contact')+' Invitar…','Invitar a un contacto','room-add')+'</div>'
    q<HTMLElement>('.corner [data-act=block]',w).hidden=true
  }else{
  q('.who', w).innerHTML =
    presence(c.status) +
    '<span><b>Para:</b> ' +
    '<span data-i18n-ignore>'+esc(c.name)+'</span>' +
    (isPeer(id) ? ' · Windows XP' : ' &lt;' + esc(c.id) + '&gt;') +
    '</span>' +
    btn('personMenu', arrow, 'Opciones del contacto')
  q('.other', w).innerHTML = av(c.avatar)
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
  log.innerHTML =
    `<div class="security" data-i18n-ui>${icon('info')}<span>${transient(id)?'Cifrado de extremo a extremo. '+(group?'Cada participante recibe una copia cifrada para su sesión.':btn('verification','Verificar cifrado','Verificar cifrado','link')):'Nunca reveles tus contraseñas o números de tarjetas de crédito en una conversación de mensajes instantáneos.'}</span></div>` +
    (c.blocked
      ? '<div class="sys" data-i18n-ui>Bloqueaste a este contacto. ' + btn('block', 'Desbloquear', '', 'link') + '</div>'
      : c.status === 'offline'
        ? group ? '<div class="sys" data-i18n-ui>Todavía no hay otros participantes en esta conversación.</div>' : isPeer(id)
          ? '<div class="sys" data-i18n-ui>El contacto salió de Windows XP.</div>'
          : '<div class="sys" data-i18n-ui>El contacto está sin conexión. El mensaje quedará en el historial local.</div>'
        : '') +
    historyFor(id)
      .map((m) => {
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
        return `<article title="${clock(m.at)}"><div>${esc(name)} dice:</div><p style="${style(m)}">${rich(m.body)}</p></article>`
      })
      .join('')
  for(const player of playing){
    const match=Array.from(log.querySelectorAll('audio')).find(a=>a.src===player.src)
    if(match){ match.replaceWith(player);void player.play().catch(()=>{}) }
  }
  log.scrollTop = log.scrollHeight
  statusLine(id)
  taskbar()
}
function statusLine(id: string) {
  const w = frames.get(id),
    c = contact(id)
  if (!w || !c) return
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
    if (id===previewId) {
      w.dataset.simulation='local'
      area.readOnly=true
      area.placeholder='Esta conversación es una prueba local.'
    }
    if (transient(id)) area.maxLength = 1600
    area.value = transient(id) ? liveDrafts.get(id) || '' : load('draft:' + id, '')
    area.oninput = () => sendDraft(id, area.value)
    area.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault()
        send(id)
      }
    }
    hookupInk(w)
    allowWallDrop(w,id)
    msnChatLook(w)
  }
  updateChat(id)
  if (activate && !mobile()) q('textarea', w).focus()
}
function append(id: string, m: Message) {
  const messages = historyFor(id)
  messages.push(m)
  if (messages.length > 120) {
    const dropped=messages.shift()
    if(dropped?.wallOffer)wallTickets.delete(dropped.wallOffer)
  }
  if (id!==previewId && !transient(id)) save('chat:' + id, messages.filter(x=>!x.media&&!x.picture&&!x.room))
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
    cancel()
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
      if (profile.status !== 'busy' && alerts) {
        notify(person.name, 'acaba de iniciar sesión.', person.id, true)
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
      const board = q<HTMLCanvasElement>('canvas', w)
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
function erase(w: HTMLElement) {
  const board = q<HTMLCanvasElement>('canvas', w)
  board.getContext('2d')!.clearRect(0, 0, board.width, board.height)
  delete board.dataset.dirty
}
function hookupInk(w: HTMLElement) {
  const board = q<HTMLCanvasElement>('canvas', w),
    pen = board.getContext('2d')!
  function trace(e: PointerEvent) {
    const b = board.getBoundingClientRect()
    pen.lineTo(
      ((e.clientX - b.left) * board.width) / b.width,
      ((e.clientY - b.top) * board.height) / b.height,
    )
    pen.stroke()
    board.dataset.dirty = 'yes'
  }
  board.onpointerdown = (e) => {
    board.setPointerCapture(e.pointerId)
    pen.beginPath()
    const rect=board.getBoundingClientRect()
    pen.moveTo((e.clientX-rect.left)*board.width/rect.width+.01,(e.clientY-rect.top)*board.height/rect.height)
    pen.strokeStyle = format.color
    pen.lineWidth = 4
    pen.lineCap = 'round'
    pen.lineJoin = 'round'
    trace(e)
  }
  board.onpointermove = (e) => {
    if (board.hasPointerCapture(e.pointerId)) trace(e)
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
    ['sounds', 'Probar sonidos…', 'sound'],
    ['sound', sound ? 'Silenciar sonidos' : 'Activar sonidos', sound ? 'mute' : 'sound'],
  ]
  const sims: Item[] = signed ? [
    ['simulate', 'Simular mensaje recibido', '2003'],
    ['buzz', 'Simular zumbido recibido', 'nudge'],
    ...(!otherUsers.size ? [['connected', 'Simular conexión de un contacto', 'online'] as Item] : []),
  ] : []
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
      ...(!single && !otherUsers.size && !transient(id)
        ? [['popout', 'Abrir en ventana independiente', '2028'] as Item]
        : []),
      sep,
      ...(signed ? [['logout', 'Cerrar sesión'] as Item] : []),
      ['close', 'Cerrar'],
    ],
    Herramientas: edition.id === 'msn75'
      ? tools75({ signed, onTop:onTopWindows.has(id) })
      : [...common, ...(signed ? [sep, ...sims] : [])],
    Ayuda: [
      ['help', 'Cómo usar Messenger', 'info'],
      ['about', 'Acerca de '+edition.brand+'…', '2028'],
    ],
    Contactos: [
      ['add', 'Agregar un contacto…', 'add-contact'],
      ['choose', 'Abrir conversación…', '2003'],
      ['sort', groups === 'status' ? 'Organizar por grupos' : 'Organizar por estado', 'small-up-down'],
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
      ...(flogs.some((f) => f.owner + '@example.test' === id)
        ? [['fl-contact', 'Ver Fotolog', 'butterfly'] as Item]
        : []),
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
function hideMenu() {
  q('#popup')?.remove()
  q('#start')?.classList.remove('active')
}
function popup(id: string, a: HTMLElement, html: string, cl = '', point?: MouseEvent) {
  hideMenu()
  const el = document.createElement('div')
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
function menu(name: string, id: string, a: HTMLElement, e?: MouseEvent) {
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
    const popup=q('#popup')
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
function cancel() {
  const d = q<HTMLDialogElement>('dialog.win.dialog')
  if (d) {
    const preview=q('.wink-theater',d)
    if(preview)stopWink(preview)
    d.close()
    d.remove()
  }
}
function dialog(id: string, name: string, inside: string, done?: (f: FormData) => void) {
  cancel()
  hideMenu()
  const d = document.createElement('dialog')
  d.className = 'win active dialog'
  d.dataset.for = id
  d.setAttribute('aria-label', name)
  d.innerHTML =
    caption(name) +
    '<form class="client">' +
    inside +
    (done ? '' : `<div class="actions">${btn('cancel', 'Cerrar', '', 'xp primary')}</div>`) +
    '</form>'
  document.body.append(d)
  const form = q<HTMLFormElement>('form', d)
  form.onsubmit = (e) => {
    e.preventDefault()
    const data = new FormData(form)
    cancel()
    done?.(data)
  }
  d.oncancel = (e) => {
    e.preventDefault()
    cancel()
  }
  d.addEventListener('close',()=>{if(!q('dialog[open]'))readFront()},{once:true})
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
  if (before) focusWin(before)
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
  const avatars = Array.from(
    { length: 14 },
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
      if (f.has('avatar')) profile.avatar = Number(f.get('avatar'))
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
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff', txt], { type: 'text/plain;charset=utf-8' }))
  a.download = 'Conversacion-' + id.replace(/[^\w.-]/g, '_') + '.txt'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}

function action(act: string, id: string, val = '', a?: HTMLElement) {
  if (act === 'languagePicker') {
    const anchor=a || q<HTMLElement>('#tray .xp-language-button')
    popup('main',anchor,
      btn('languageSet', '<span class=\"language-mark\">' + (getUiLocale()==='es'?'✓':'') + '</span> Español', '', 'item', 'es') +
      btn('languageSet', '<span class=\"language-mark\">' + (getUiLocale()==='en'?'✓':'') + '</span> English', '', 'item', 'en'), 'language-popup')
    return
  }
  if (act === 'languageSet') {
    hideMenu()
    if (val === 'es' || val === 'en') { setUiLocale(val); taskbar() }
    return
  }
  const c = contact(id),
    w = frames.get(id)!,
    area = w && q<HTMLTextAreaElement>('textarea', w)
  const origin = a?.closest('#popup')
    ? (w && q<HTMLElement>('.format [data-act=' + act + ']', w)) || w || desk
    : a || w || desk
  if(act.startsWith('x-')) {exchange.action(act.slice(2),val,a);return}
  if(!apps.has(id)&&!messengerAction(edition.index,act))return
  if(id===previewId && !['cancel','close','max','min','restore','menu','options','sound','sounds','simulate','buzz','connected','about','help','login','logout','home','clear','myWinks','chrome','showAv','hideAv'].includes(act)){
    hideMenu()
    notify('Messenger','Esta conversación solo permite simular mensajes y zumbidos recibidos.')
    return
  }
  if (act === 'start' && q('#popup.xpstart')) {
    hideMenu()
    return
  }
  hideMenu()
  if (!network.connected() && (act === 'ie' || act === 'flog' || act.startsWith('fl-'))) {
    network.show(() => action(act, id, val))
    return
  }
  if (Object.hasOwn(launchers, act)) {
    if (act === 'cs') {
      const win = frame('cs')
      if (!csMenu) {
        csMenu = mountCsMenu(
          win,
          () => true,
          () => focusWin('cs'),
        )
        cleanup.set('cs', () => {
          csMenu?.dispose()
          csMenu = undefined
        })
      }
      if (val === 'full') void csMenu.fullScreen()
      csMenu.focus()
    } else if (act === 'redalert' || act === 'ut') {
      const win = frame(act)
      let arena = arenaWindows.get(act)
      if (!arena) {
        const mount = act === 'redalert' ? mountRedAlert : mountTournament
        arena = mount(win, () => focusWin(act))
        arenaWindows.set(act, arena)
        cleanup.set(act, () => {
          arena?.dispose()
          arenaWindows.delete(act)
        })
      }
      if (val === 'full') void arena.fullScreen()
      arena.focus()
    } else if (act === 'aoe') {
      const win = frame('aoe')
      if (!ageWindow) {
        ageWindow = mountAge(win, () => focusWin('aoe'))
        cleanup.set('aoe', () => {
          ageWindow?.dispose()
          ageWindow = undefined
        })
      }
      if (val === 'full') void ageWindow.fullScreen()
      ageWindow.focus()
    } else if (act === 'gta') {
      const win = frame('gta')
      if (!cityWindow) {
        cityWindow = mountCity(win, () => focusWin('gta'))
        cleanup.set('gta', () => {
          cityWindow?.dispose()
          cityWindow = undefined
        })
      }
      if (val === 'full') void cityWindow.fullScreen()
      cityWindow.focus()
    } else if (act === 'duke') {
      const win = frame('duke')
      if (!dosWindow) {
        dosWindow = mountDos(win, () => {
          hideMenu()
          focusWin('duke')
        })
        cleanup.set('duke', () => {
          dosWindow?.dispose()
          dosWindow = undefined
        })
      }
      if (val === 'full') void dosWindow.fullScreen()
      else dosWindow.focusPlayer()
    } else openDestination(act)
    return
  }
  if (['mines', 'paint', 'pinball', 'solitario', 'notepad', 'wmp'].includes(act)) {
    openProgram(act)
    return
  }
  switch (act) {
    case 'share-channel':
      showShareBox()
      break
    case 'copy-channel':
      void copyShareLink()
      break
    case 'hide-channel':
      q('#channel-tip')?.remove()
      break
    case 'network':
      network.show()
      break
    case 'exit-xp': {
      dialog(
        'main',
        'Cerrar sesión de Windows',
        '<p>¿Desea cerrar la sesión de Visitante?</p><p>Se cerrarán todas las ventanas. Guardá tus archivos antes de continuar.</p><div class="actions"><button class="xp primary" type="submit">Cerrar sesión</button>' +
          btn('cancel', 'Cancelar', '', 'xp') +
          '</div>',
        () => {
          network.stop()
          for (const p of popups) if (!p.closed) p.close()
          location.replace(location.href.split('#')[0].split('?')[0])
        },
      )
      break
    }
    case 'game-icons':
      openIconPanel()
      break
    case 'online-games':
      windowsGames()
      break
    case 'ie':
      openFlog(flKey(0))
      break
    case 'home':
      if (frames.has('main')) focusWin('main')
      else mainWindow()
      break
    case 'flog':
      openFlog(flog?.current() === 'portal' ? flKey(0) : undefined)
      break
    case 'fl-contact': {
      const n = flogs.findIndex((f) => f.owner + '@example.test' === id)
      if (n >= 0) openFlog(flKey(n))
      break
    }
    case 'fl-directory':
      openFlog('miembros')
      break
    case 'fl-gallery':
      openFlog('fotos')
      break
    case 'fl-help':
      openFlog('ayuda')
      break
    case 'fl-favorites':
      openFlog()
      flog?.resolve('favorites')
      break
    case 'fl-search':
      openFlog()
      flog?.resolve('search')
      break
    case 'winamp':
      openPlayer()
      break

    case 'desktop':
      for (const w of frames.values()) {
        stopWink(w)
        w.classList.remove('active')
        w.classList.add('minimized')
      }
      front = ''
      taskbar()
      break
    case 'start':
      popup(
        'main',
        origin,
        startHTML('Visitante', signed, (p) => pic(p)),
        'xpstart',
      )
      origin.classList.add('active')
      bindStart(q('#popup'), {
        launch: (act) => action(act, 'main'),
        dialog,
        cancel,
        image: (p) => pic(p),
      })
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
    case 'status':
      menu('status', id, origin)
      break
    case 'presence':
      if(val==='invisible'){
        for(const [key] of frames)if(roomAddress(key))closeWin(key)
        switchboard.clear()
        exchange.pause()
        pendingLive.length=0
      }
      profile.status = val as Presence
      persistProfile()
      demo.setPresence(profile.status, profile.personal)
      refresh()
      break
    case 'stopLogin':
      clearTimeout(loginTimer)
      loginTimer = 0
      mainWindow()
      break
    case 'logout':
      logout()
      break
    case 'cancel':
      cancel()
      break
    case 'popout':
      popout(id)
      break
    case 'restore':
      if (front === val && (!mobile() || apps.has(val))) action('min', val)
      else {
        focusWin(val)
        if (val === 'duke') dosWindow?.focusPlayer()
        if (val === 'cs') csMenu?.focus()
        if (val === 'gta') cityWindow?.focus()
        if (val === 'aoe') ageWindow?.focus()
        arenaWindows.get(val)?.focus()
      }
      break
    case 'min':
      stopWink(w)
      if (mobile() && contact(id) && !frames.has('main')) mainWindow()
      w.classList.remove('active')
      w.classList.add('minimized')
      nextWin()
      break
    case 'max':
      if (!single) {
        w.classList.toggle('maximized')
        if (!w.classList.contains('maximized')) keep(w)
      }
      break
    case 'close':
      closeWin(id)
      break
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
          if(!single)live.update(publicProfile())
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
    case 'alwaysTop':
      if (w) {
        if (onTopWindows.has(id)) onTopWindows.delete(id)
        else onTopWindows.add(id)
        w.style.zIndex = String(++z)
        if (!onTopWindows.has(id)) for (const pinned of onTopWindows) {
          const top = frames.get(pinned)
          if (top && !top.classList.contains('minimized')) top.style.zIndex = String(++z)
        }
      }
      break
    case 'myEmoticons':
      dialog(id, 'Mis emoticonos', '<p>Emoticonos disponibles en MSN Messenger 7.5:</p><div class="msn-my-emotes">' +
        symbols.map(({name,shortcut},i)=>'<span>'+orig('emo-'+i)+' <b>'+esc(shortcut)+'</b> '+esc(name)+'</span>').join('')+'</div>')
      break
    case 'alertsHistory':
      dialog(id,'Historial de alertas',alertsSeen.length
        ? '<div class="msn-alert-history">'+alertsSeen.map(v=>'<p><small>'+esc(new Date(v.at).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'}))+'</small> <b>'+esc(v.name)+'</b>: '+esc(v.text)+'</p>').join('')+'</div>'
        : '<p>Todavía no hay alertas en esta sesión.</p>')
      break
    case 'msnDirect':
      dialog(id,'Configuración de MSN Direct','<p>MSN Direct era un servicio de Microsoft de la época. Ya no existe y no se conecta a ningún servidor en este emulador.</p>')
      break
    case 'audioVideoSetup':
      dialog(id,'Configuración de audio y vídeo','<p>Permití cámara y micrófono desde el navegador cuando iniciás una llamada. Usá los controles de la conversación para comprobar el audio y la imagen. Los dispositivos se liberan al terminar.</p>')
      break
    case 'webcamSettings':
      dialog(id,'Configuración de cámara web','<p>La cámara se configura desde los permisos del navegador y los controles de videollamada. No se inicia automáticamente.</p>')
      break
    case 'billingInfo':
      dialog(id,'Información de facturación','<p>Este proyecto no ofrece los servicios comerciales de MSN de 2005. Las conversaciones actuales no requieren suscripciones de Microsoft.</p>')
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
    case 'sounds':
      dialog(
        id,
        'Sonidos de Messenger',
        '<p>Elegí un evento para escuchar el sonido.</p><div class="soundlist">' +
          [
            ['message', 'Mensaje recibido', '2003'],
            ['nudge', 'Zumbido', 'nudge'],
            ['online', 'Contacto conectado', 'online'],
          ]
            .map(([k, n, p]) => btn('test', icon(p) + n + '<i>▶︎</i>', 'Reproducir ' + n, '', k))
            .join('') +
          '</div>',
      )
      break
    case 'test':
      audio(val, true)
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
      groups = groups === 'status' ? 'groups' : 'status'
      save('groupMode', groups)
      listContacts()
      break
    case 'choose':
    case 'editChoice':
      choose(act === 'editChoice')
      break
    case 'add':
    case 'edit':
      if (isPeer(id) || otherUsers.size) {
        notify('Messenger', 'Windows XP muestra automáticamente a las personas conectadas.')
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
          if (c.blocked) {blockedLive.add(c.id);exchange.drop(c.id);switchboard.drop(c.id)}
          else blockedLive.delete(c.id)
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
          `<div class="card">${av(c.avatar)}<p><b data-i18n-ignore>${esc(c.name)}</b><br>${esc(c.id)}<br>${statusName(c.status)}<br><span data-i18n-ignore>${esc(c.personal)}</span></p></div>` +
            ok('Editar'),
          () => action('edit', id),
        )
      break
    case 'send':
      send(id)
      break
    case 'chrome':
      if(c&&w)w.classList.toggle('msn-frameless')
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
      const d = dialog(
        id,
        'Buscar en la conversación',
        field('Texto que querés encontrar', 'query', area?.value || '', 100) +
          '<div class="matches"></div>',
      )
      const input = q<HTMLInputElement>('input', d)
      function find() {
        const s = input.value.trim().toLowerCase()
        q('.matches', d).innerHTML = s
          ? historyFor(id)
              .filter((m) => m.body.toLowerCase().includes(s))
              .map((m) => '<p><b>' + clock(m.at) + '</b> ' + rich(m.body) + '</p>')
              .join('') || 'Sin resultados.'
          : ''
      }
      input.oninput = find
      q('form', d).onsubmit = (e) => {
        e.preventDefault()
        find()
      }
      find()
      break
    }
    case 'clear':
      dialog(id, 'Borrar historial', '¿Borrar esta conversación del navegador?' + ok('Borrar'), () => {
        exchange.close(id,true)
        dropWallTickets(id)
        histories.set(id, [])
        if (id!==previewId && !transient(id)) save('chat:' + id, [])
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
        (transient(id)?'<p>El archivo se vuelve a codificar en tu navegador. Cada destinatario debe aceptar la conexión directa, que puede revelar tu IP. El archivo se pierde al cerrar sesión.</p>':'<p>Con un contacto de prueba solo verás una vista previa local.</p>')+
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
      if (edition.id === 'msn75' && a?.closest('.toolbar') && !classicCallButtonGuard.accept(id, act, performance.now())) break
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
          '<p><b>Messenger Retro 0.16.4</b> · '+edition.name+'</p><p>En el sitio, XMPP conecta a los visitantes de Windows XP. Al estar solo aparecen contactos de prueba. Los apodos no verifican la identidad. El contenido se cifra entre navegadores. La presencia, los destinatarios y los horarios pueden revelar actividad. Usá Verificar cifrado para comparar códigos con cada contacto.</p><p>Microsoft, Windows, Windows XP, MSN y Windows Live son marcas de Microsoft Corporation. Proyecto independiente, sin afiliación con Microsoft. El arte y los sonidos de Windows XP y MSN pertenecen a Microsoft; los demás recursos, a sus autores (ver CREDITS.md).</p>'+
          '<p class="author-credit"><small><span>Hecho por Sergio Obolevich</span> · <a href="'+authorUrl+'" target="_blank" rel="noopener noreferrer">sergio.obolevich.dev</a></small></p>',
      )
      break
  }
}
function logout(remote = false) {
  onTopWindows.clear()
  alertsSeen.length = 0
  publishTrack=false
  clearTimeout(loginTimer)
  loginTimer = 0
  endConversationSession()
  unread.clear()
  flashSince.clear()
  signed = false
  if (!single) live.update(publicProfile())
  if (!remote) save('signed', false)
  demo.disconnect()
  for (const c of contacts) if (temporaryOnline.has(c.id)) c.status = 'offline'
  temporaryOnline.clear()
  clearTimeout(toastTimer)
  typing.clear()
  q('#toast')?.remove()
  cancel()
  hideMenu()
  for (const id of frames.keys())
    if (id !== 'main' && !apps.has(id)) {
      stopWink(frames.get(id)!)
      frames.get(id)!.remove()
      frames.delete(id)
    }
  mainWindow()
}
let drag: {
  el: HTMLElement
  resize: boolean
  x: number
  y: number
  l: number
  t: number
  w: number
  h: number
} | null = null
let heldClip: {controller:AbortController, pointer?:number}|undefined
let pendingClip: {timer:number,pointer:number}|undefined
let ignoreClipClick=0
function beginVoice(id:string,pointer?:number){
  if(heldClip||!signed||!contact(id)||!messengerAction(edition.index,'clip')||q('dialog[open]'))return
  const controller=new AbortController()
  heldClip={controller,pointer}
  exchange.holdClip(id,!transient(id),controller.signal)
}
function releaseVoice(cancel=false,pointer?:number){
  if(pendingClip&&(cancel||pointer===pendingClip.pointer)){
    clearTimeout(pendingClip.timer)
    pendingClip=undefined
  }
  if(!heldClip||(!cancel&&heldClip.pointer!==pointer))return
  if(heldClip.pointer!==undefined)ignoreClipClick=performance.now()+450
  heldClip.controller.abort(cancel?'cancel':'release')
  heldClip=undefined
}
window.addEventListener('keyup',e=>{if(e.key==='F2')releaseVoice()},true)
window.addEventListener('blur',()=>releaseVoice(true))
window.addEventListener('pointerup',e=>releaseVoice(false,e.pointerId),true)
window.addEventListener('pointercancel',()=>releaseVoice(true),true)
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseVoice(true)})
document.addEventListener('pointerdown', (e) => {
  const el = e.target as HTMLElement
  if (!el.closest('#popup,#start')) hideMenu()
  const w = el.closest<HTMLElement>('.win[data-id]')
  if (!w) return
  focusWin(w.dataset.id!)
  if(el.closest('.format [data-act=clip]')&&e.button===0&&!pendingClip&&!heldClip){
    pendingClip={pointer:e.pointerId,timer:window.setTimeout(()=>{
      pendingClip=undefined
      if(w.isConnected&&front===w.dataset.id)beginVoice(front,e.pointerId)
    },220)}
  }
  if (
    single ||
    mobile() ||
    e.button !== 0 ||
    w.classList.contains('maximized') ||
    el.closest('button,a') ||
    !el.closest('.caption,.grip,.msn-frameless .toolbar')
  )
    return
  drag = {
    el: w,
    resize: !!el.closest('.grip'),
    x: e.clientX,
    y: e.clientY,
    l: w.offsetLeft,
    t: w.offsetTop,
    w: w.offsetWidth,
    h: w.offsetHeight,
  }
  el.setPointerCapture(e.pointerId)
})
document.addEventListener('pointermove', (e) => {
  if (!drag) return
  const { el, resize, x, y, l, t, w, h } = drag,
    dx = e.clientX - x,
    dy = e.clientY - y
  el.dataset.moved = 'yes'
  if (resize) {
    el.style.width =
      Math.min(
        desk.clientWidth - l,
        Math.max(
          el.dataset.id === 'main'
            ? 275
            : el.dataset.id === 'winamp' || el.dataset.id === 'mines'
              ? 278
              : apps.has(el.dataset.id!)
                ? 320
                : 425,
          w + dx,
        ),
      ) + 'px'
    el.style.height = Math.min(desk.clientHeight - t, Math.max(365, h + dy)) + 'px'
  } else {
    el.style.left = l + dx + 'px'
    el.style.top = t + dy + 'px'
    keep(el)
  }
})
document.addEventListener('pointerup', () => (drag = null))
document.addEventListener('pointercancel', () => (drag = null))
document.addEventListener('dblclick', (e) => {
  const el = e.target as HTMLElement
  const entry = el.closest<HTMLElement>('.shortcut[data-act]')
  if (entry) {
    e.preventDefault()
    action(
      entry.dataset.act!,
      'main',
      ['duke', 'cs', 'gta', 'aoe', 'redalert', 'ut'].includes(entry.dataset.act!) && e.isTrusted
        ? 'full'
        : '',
    )
    return
  }
  if (!mobile() && el.closest('.caption') && !el.closest('button,dialog')) action('max', front)
})
document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement,
    a = el.closest<HTMLElement>('[data-act]')
  if (!a?.classList.contains('shortcut'))
    all('.shortcut.selected').forEach((x) => x.classList.remove('selected'))
  if (!a) return
  if(a.dataset.act==='clip'&&e.detail&&performance.now()<ignoreClipClick)return
  if(a.matches('.friend')&&e.detail===1&&!mobile()&&(e as PointerEvent).pointerType!=='touch'){
    all('.friend.selected').forEach(x=>x.classList.remove('selected'))
    a.classList.add('selected')
    return
  }
  if (a.classList.contains('shortcut')) {
    all('.shortcut.selected').forEach((x) => x.classList.remove('selected'))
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
  const msn=(e.target as HTMLElement).closest<HTMLElement>('#tray .msn-tray-button')
  if(msn){e.preventDefault();trayMenu(msn);return}
  const speaker=(e.target as HTMLElement).closest<HTMLElement>('#tray .xp-speaker')
  if(speaker){
    e.preventDefault()
    hideVolumePanel()
    popup('main',speaker,btn('masterVolume','<i>'+pic('desktop/volume.png')+'</i><b>Abrir control de volumen</b>','','item')+
      btn('masterMute','<i>'+(isXpMuted()?'✓':'')+'</i>Silencio','','item'),'volume-menu')
    return
  }
  const el = (e.target as HTMLElement).closest<HTMLElement>('.friend')
  if (!el) return
  e.preventDefault()
  menu('person', el.dataset.val!, el, e)
})
document.addEventListener('keydown', (e) => {
  const anchor=(e.target as HTMLElement).closest?.<HTMLElement>('#tray .msn-tray-button')
  if(anchor&&(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')||e.key==='ArrowUp')){
    e.preventDefault()
    trayMenu(anchor)
    return
  }
  const shortcut = (e.target as HTMLElement).closest?.<HTMLElement>('.shortcut[data-act]')
  if (shortcut && e.key === 'Enter') {
    e.preventDefault()
    action(
      shortcut.dataset.act!,
      'main',
      ['duke', 'cs', 'gta', 'aoe', 'redalert', 'ut'].includes(shortcut.dataset.act!) && e.isTrusted
        ? 'full'
        : '',
    )
    return
  }
  if (e.key === 'Escape' && front === 'dialup' && !q('dialog[open],#popup')) {
    closeWin('dialup')
    return
  }
  if (e.key === 'Escape') {
    if (q('#popup')) hideMenu()
    else if (!q('dialog[open]')) q('#toast')?.remove()
  }
  if (!enteredXP || q('dialog[open]')) return
  if(e.key==='F2'&&contact(front)&&messengerAction(edition.index,'clip')&&!q('#popup')){
    e.preventDefault()
    if(!e.repeat)beginVoice(front)
    return
  }
  if((e.key==='ArrowUp'||e.key==='ArrowDown')&&!q('#popup')&&document.activeElement?.matches('.friend')){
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
  if(showTabs()&&e.ctrlKey&&e.key==='Tab'&&contact(front)){
    const list=tabWindows().map(([key])=>key)
    if(list.length>1){
      e.preventDefault()
      selectMsnTab(front,list[(list.indexOf(front)+(e.shiftKey?-1:1)+list.length)%list.length])
    }
  }
  if (e.ctrlKey && e.key === 'f' && contact(front)) {
    e.preventDefault()
    action('search', front)
  }
  if (e.key === 'F1' && !apps.has(front)) {
    e.preventDefault()
    action('help', front)
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const buttons = all('#popup button')
    if (buttons.length) {
      e.preventDefault()
      const i = buttons.indexOf(document.activeElement as HTMLElement)
      buttons[(i + (e.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length].focus()
    }
  }
})
let visibleWidth = desk.clientWidth,
  visibleHeight = desk.clientHeight
window.addEventListener('resize', () => {
  if (desk.clientWidth === visibleWidth && desk.clientHeight === visibleHeight) return
  visibleWidth = desk.clientWidth
  visibleHeight = desk.clientHeight
  hideMenu()
  frames.forEach((w) => place(w))
})
window.addEventListener('storage', (e) => {
  if (!enteredXP || !e.key?.startsWith(key)) return
  const k = e.key.slice(key.length)
  if (k === 'signed') {
    if (!single) return
    if (!network.connected()) return
    if (!load('signed', false)) logout(true)
    else if (!signed && single) {
      signed = true
      demo.connect(profile.email, '')
      mainWindow()
    }
  } else if (k === 'contacts') {
    contacts = load(k, contacts)
    for (const c of contacts) if (temporaryOnline.has(c.id) && !c.blocked) c.status = 'online'
    demo.setContacts(contacts)
    for (const id of frames.keys()) if (id !== 'main' && !apps.has(id) && !contact(id)) closeWin(id)
    refresh()
  } else if (k==='edition') changeMsnEdition(load('edition','msn75'))
  else if (k === 'profile') {
    if (!single) return
    profile = load(k, profile)
    profile.email = visitorMail
    refresh()
  } else if (k.startsWith('chat:')) {
    const id = k.slice(5)
    histories.delete(id)
    updateChat(id)
  } else if (k === 'sound') {
    sound = load(k, true)
    refreshWinkSounds()
    taskbar()
  } else if(k==='autoWinks'){
    autoWinks=load(k,true)
    if(!autoWinks)unplayed.clear()
  } else if (k === 'favorites') {
    favorites = load<string[]>(k, [])
    listContacts()
  } else if (k === 'music' || k === 'showMusic') {
    song = load('music', song)
    showMusic = load('showMusic', showMusic)
    refresh()
  } else if (k === 'fontV4') {
    format = load(k, format)
    frames.forEach((_, id) => updateChat(id))
  } else if (k === 'alerts') alerts = load(k, true)
  else if (k === 'autoReply') autoReply = load(k, true)
  else if (k === 'shake') shake = load(k, true)
  else if(k==='defaultWall')repaintWalls()
  else if (k.startsWith('wall:')) repaintWall(k.slice(5))
  else if (k.startsWith('draft:')) {
    const win = frames.get(k.slice(6))
    if (win && document.activeElement !== q('textarea', win)){
      q<HTMLTextAreaElement>('textarea', win).value = load(k, '')
      updateComposer(win,edition.inline,rich)
    }
  }
})
function openFlog(path?: string) {
  if (!enteredXP) return
  if (!network.connected()) {
    network.show(() => openFlog(path))
    return
  }
  const w = frame('fotolog')
  if (!flog) {
    flog = mountFotolog(w, {
      fast: network.fast,
      traffic: network.traffic,
      esc,
      file,
      launch: (id) => action(id, 'main'),
      title: (name) => {
        apps.get('fotolog')!.title = name
        q('header strong', w).textContent = name
        w.setAttribute('aria-label', name)
        taskbar()
      },
      chat: (id) => {
        if (id && signed && contact(id)) chat(id)
        else action('home', 'main')
      },
      expand: () => action('max', 'fotolog'),
      close: () => closeWin('fotolog'),
    })
  }
  if (path || !flog.current()) flog.navigate(path || flKey(0))
}
function openPlayer() {
  const w = frame('winamp')
  if (closePlayer) return
  closePlayer = mountPlayer(
    q('.client', w),
    file,
    (s) => action(s, 'winamp'),
    (name) => {
      const label = name.slice(0, 100)
      q('header strong', w).textContent = label ? label + ' - Winamp' : 'Winamp'
      if (!label || !showMusic) return
      song = label
      if(publishTrack&&!single&&signed)live.update(publicProfile())
      if (q('.quick .music span')) q('.quick .music span').textContent = label
    },
    () => {
      hideMenu()
      focusWin('winamp')
    },
  )
}
function openProgram(id: string) {
  const w = frame(id),
    pane = q('.client', w)
  if (cleanup.has(id)) return
  const titleChange = (label: string) => {
    apps.get(id)!.title = label
    w.setAttribute('aria-label', label)
    q('.caption strong', w).textContent = label
    taskbar()
  }
  const init: Record<string, (el: HTMLElement) => () => void> = {
    wmp: (el) =>
      mountMediaPlayer(el, file, (name) => {
        if (!name || !showMusic) return
        song = name.slice(0, 100)
        if(publishTrack&&!single&&signed)live.update(publicProfile())
        if (q('.quick .music span')) q('.quick .music span').textContent = song
      }),
    paint: mountPaint,
    solitario: mountSolitaire,
    pinball: mountPinball,
    mines: mountMines,
    notepad: (el) => mountNotepad(el, titleChange, () => closeWin('notepad')),
  }
  cleanup.set(id, init[id](pane))
  const game=webClassics.find(g=>g.id===id)
  if(game){
    const name=game.name+' en ExeBrowser · Abrir en otra pestaña'
    q('.caption strong',w).insertAdjacentHTML('afterend',
      `<a class="web-classic-btn" href="${game.direct}" target="_blank" rel="noopener noreferrer" title="${name}" aria-label="${name}">${pic('ie/earth.png')} En línea</a>`)
  }
  if (id === 'mines')
    pane.addEventListener('change', (e) => {
      const level = (e.target as HTMLSelectElement).selectedIndex
      if (![0, 1, 2].includes(level)) return
      w.style.width = Math.min(desk.clientWidth, [292, 446, 781][level]) + 'px'
      w.style.height = Math.min(desk.clientHeight, level ? 581 : 397) + 'px'
      w.dataset.moved = 'yes'
      keep(w)
    })
}
function openDestination(id: string) {
  const w = frame(id),
    pane = q('.client', w)
  const item = launchers[id],
    options = item.entries
  w.classList.add('external-game')
  if (pane.children.length) return
  pane.innerHTML = `<div class="server-top">${pic('apps/' + id + '.svg')}<div><b>${esc(item.title)}</b><br>Opciones disponibles</div></div>
 <div class="server-grid"><div class="server-list" role="group" aria-label="Accesos para ${esc(item.title)}"><div><span>Edición</span><span>Plataforma</span></div>
 ${options.map(([name, kind]) => '<button><span>' + pic('ie/earth.png') + ' ' + esc(name) + '</span><span>' + esc(kind) + '</span></button>').join('')}</div>
 <p class="server-info" aria-live="polite"></p><p>Abre un sitio externo en otra pestaña.</p>
 <div class="server-actions"><a target="_blank" rel="noopener noreferrer" class="xp primary">${id === 'commandos' ? 'Ver en tienda' : 'Abrir sitio'}</a>${btn('close', 'Cancelar', '', 'xp')}</div></div>`
  const items = all('.server-list button', pane)
  function chooseServer(n: number) {
    items.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)))
    q('.server-info', pane).textContent = options[n][3]
    q<HTMLAnchorElement>('.server-actions a', pane).href = options[n][2]
  }
  items.forEach((b, i) => (b.onclick = () => chooseServer(i)))
  chooseServer(0)
}
function desktopIcons() {
  const shortcuts = [
    ['home', 'MSN<br>Messenger', 'desktop/messenger.png', 'Abrir MSN Messenger'],
    ['network', 'Conexión a<br>Internet', 'ie/connect.png', 'Conexión a Internet'],
    ['ie', 'Internet<br>Explorer', 'ie/ie.png', 'Abrir Internet Explorer'],
    ['winamp', 'Winamp', 'ie/winamp.png', 'Abrir Winamp'],
    ['wmp', 'Windows<br>Media Player', 'ie/media-player.png', 'Abrir Windows Media Player'],
    ['paint', 'Paint', 'ie/paint.png', 'Abrir Paint'],
    ['notepad', 'Bloc de notas', 'ie/notepad.png', 'Abrir Bloc de notas'],
    ['fl-gallery', 'Mis imágenes', 'ie/pictures.png', 'Ver todas las fotos'],
    ...Object.entries(launchers).map(([k, item]) => [
      k,
      item.short,
      'apps/' + k + '.svg',
      'Abrir ' + item.title,
    ]),
  ]
  desk.insertAdjacentHTML(
    'afterbegin',
    '<div class="shortcuts">' +
      shortcuts
        .map(([act, name, image, aria]) =>
          btn(
            act,
            (image ? pic(image) : '<i class="fl-ico"></i>') + '<span>' + name + '</span>',
            aria,
            'shortcut' + (Object.hasOwn(launchers, act) ? ' game-ext' : ''),
          ),
        )
        .join('') +
      '</div>',
  )
}
function linkRoute() {
  if(location.hash.startsWith('#mercadolibre/'))return mercadoRoute(location.hash)||''
  if (!location.hash.startsWith('#fotolog/')) return ''
  return flParse(location.hash.slice('#fotolog/'.length))
}
window.addEventListener('hashchange', () => {
  // Pegar un enlace sobre la URL actual solo dispara hashchange. Abrirlo
  // en una nueva sesión aísla los contactos, mensajes y adjuntos previos.
  if(liveEnabled && /^#canal=[0-9a-f]{64}$/.test(location.hash)){
    if(!enteredXP){location.reload();return}
    const next=location.hash
    history.replaceState(null,'',location.pathname)
    if(next.slice(7)===channelSecret){mainWindow();return}
    dialog('main','Cambiar de sesión','<p>El enlace es de otra sesión. Al cambiar se cerrará este escritorio y perderás los adjuntos sin guardar.</p>'+ok('Cambiar de sesión'),()=>{
      history.replaceState(null,'',location.pathname+next)
      location.reload()
    })
    return
  }
  const path = linkRoute()
  if (enteredXP && path) openFlog(path)
})
function enterXP(child = false) {
  installXpVolume()
  enteredXP = true
  if (child) {
    document.body.classList.add('single')
    bar.hidden = true
    network.inherit()
    signed = load('signed', false)
  } else {
    if (liveEnabled) live.start(publicProfile())
    desktopIcons()
    openIconPanel = installGameIcons(baseFile)
    installDesktopMenus(desk, (id) => action(id, 'main'), openIconPanel)
  }
  if (signed) demo.connect(profile.email, '')
  const first = contact(params.get('id') || '') || contacts[0]
  if (linkRoute() || view === 'fotolog') openFlog(linkRoute() || flKey(0))
  else if (
    view &&
    ([
      'ie',
      'solitario',
      'mines',
      'paint',
      'pinball',
      'notepad',
      'winamp',
      'wmp',
      'network',
      'online-games',
    ].includes(view) ||
      Object.hasOwn(launchers, view))
  )
    action(view, 'main')
  else if (view !== 'desktop') {
    if (view === 'chat' && first) {
      if (signed) chat(first.id)
      else {
        loginTarget = first.id
        mainWindow()
      }
    } else mainWindow()
  }
  taskbar()
}
let childWindow = false
try {
  childWindow = !!(
    requestedSingle &&
    window.opener &&
    window.opener.document.querySelector('#tray .net-online')
  )
} catch {}
const autoChannel=takeInvite()
if(autoChannel){
  channelSecret=autoChannel
  privateChannel=true
  live.setChannel(autoChannel)
  network.inherit(true)
  enterXP()
  if(!frames.has('main'))mainWindow()
  startMessenger()
}else if (childWindow) {
  single = true
  enterXP(true)
} else {
  welcome(
    file,
    (name,channel) => {
      channelSecret=channel
      privateChannel=!!channel
      live.setChannel(channel)
      profile.name = cleanNick(name) || profile.name
      enterXP()
      if(channel)shareTip()
    },
    profile.name,
    liveEnabled,
  )
  if (params.get('power') === 'off') {
    q('[data-welcome=off]')?.click()
    history.replaceState(null, '', location.pathname)
  }
}
window.addEventListener('pageshow', (e) => {
  if (e.persisted && enteredXP && !msnExited && !single && liveEnabled) {live.start(publicProfile());if(signed)mainWindow()}
})
window.addEventListener('pagehide', () => {
  endConversationSession()
  if(signed)for(const id of frames.keys())if(id!=='main'&&!apps.has(id))closeWin(id)
  cancel()
  live.stop()
  network.stop()
  for (const p of popups) if (!p.closed) p.close()
})
function windowsGames() {
  const w = frame('online-games')
  const pane = q('.client', w)
  if (pane.children.length) return
  const link = (url: string, text: string, label: string) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${label} en ${text}">${text}</a>`
  pane.innerHTML = `<div class="net-title">${pic('ie/earth.png')}<div><b>Juegos en Internet</b><small>Los enlaces abren otra pestaña con su propio sonido.</small></div></div>
  <div class="net-launch">${webClassics.map(({ id, name, links, direct }) => `<article data-classic="${id}">${pic('apps/' + id + '.svg')}<div><b>${name}</b><p>${link(direct,'ExeBrowser',name)+links.map(([label, url]) => link(url, label, name)).join('')}</p></div>${btn(id,'Sin conexión','Abrir la versión local de '+name,'xp')}</article>`).join('')}
  <details><summary>Más opciones</summary>
  <p>${link('https://jackwent.co.uk/minesweeper/', 'Jack Went', 'Buscaminas')} · Buscaminas</p>
  <p>${link('https://jackwent.co.uk/solitaire/', 'Jack Went', 'Solitario')} · Solitario</p>
  <p>Usar los archivos de tu copia de XP</p>
  <p>${[
    ['minesweeper', 'Buscaminas'],
    ['solitaire', 'Solitario'],
    ['3d-pinball-space-cadet', 'Pinball'],
  ]
    .map(([path, name]) => link('https://www.exebrowser.com/run/' + path + '/', name, 'Tu copia'))
    .join(' · ')}</p></details></div>`
}
