import type {Contact,Presence} from './model.js'
import {liveListVisible} from './live-layout.js'

type Edition={index:number;id:string;personal:boolean;scenes:boolean}
type Roster={
  contacts:Contact[];edition:Edition;favorites:string[];fold:string[]
  unread:Set<string>;markContacts:boolean
  av:(contact:Contact)=>string;presence:(p:Presence)=>string;statusName:(p:Presence)=>string
  icon:(key:string)=>string;btn:(action:string,html:string,title:string,css:string,value:string)=>string
  esc:(s:string)=>string
}
type Mode='status'|'groups'|'name'
type Options={mode:Mode;online:boolean;personal:boolean;photos:boolean}
const key='msn-retro-v1:'
const labels={status:'Ordenar por estado',groups:'Ordenar por grupos',name:'Ordenar por nombre'}
function loadOptions(){
  const options:Options={mode:'status',online:false,personal:true,photos:false}
  try{
    const mode=JSON.parse(localStorage.getItem(key+'groupMode')||'null')
    if(typeof mode==='string'&&Object.hasOwn(labels,mode))options.mode=mode as Mode
    const saved=JSON.parse(localStorage.getItem(key+'rosterView')||'null')
    for(const name of ['online','personal','photos'] as const)
      if(typeof saved?.[name]==='boolean')options[name]=saved[name]
  }catch{/* Una preferencia dañada no impide acceder a los contactos. */}
  return options
}
const prefs=loadOptions()
function saveOptions(){
  const {mode,...options}=prefs
  try{
    localStorage.setItem(key+'groupMode',JSON.stringify(mode))
    localStorage.setItem(key+'rosterView',JSON.stringify(options))
  }catch{/* Mantener la selección durante la sesión. */}
}
const collator=new Intl.Collator('es',{numeric:true,sensitivity:'base'})
const searchKey=(s:string)=>s.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u0302\u0308]/g,'').normalize('NFC')
const online=(p:Contact)=>!p.blocked&&p.status!=='offline'&&p.status!=='invisible'
const photosAvailable=(ed:Edition)=>ed.index>=9&&!ed.scenes
function byName(a:Contact,b:Contact){
  return collator.compare(a.name,b.name)||collator.compare(a.id,b.id)
}
function bindRoster(list:HTMLElement){
  list.setAttribute('role','group')
  list.setAttribute('aria-label','Lista de contactos')
  list.addEventListener('contextmenu',e=>{
    const contact=(e.target as Element).closest<HTMLElement>('.friend')
    if(!contact)return
    for(const row of list.querySelectorAll('.friend'))row.classList.toggle('selected',row===contact)
    contact.focus({preventScroll:true})
  })
  list.addEventListener('keydown',e=>{
    const row=(e.target as Element).closest<HTMLElement>('button')
    if(!row||e.altKey||e.metaKey||e.ctrlKey)return
    if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&row.classList.contains('group')){
      if((e.key==='ArrowRight')===row.classList.contains('is-closed'))row.click()
      e.preventDefault()
    }
    if(e.key==='Home'||e.key==='End'){
      const visible=list.querySelectorAll<HTMLElement>('.friend')
      const target=visible[e.key==='Home'?0:visible.length-1]
      if(!target)return
      e.preventDefault()
      visible.forEach(button=>button.classList.toggle('selected',button===target))
      target.focus()
    }
  })
}

export function renderRoster(list:HTMLElement,config:Roster){
  const {contacts,edition,favorites,fold,unread,markContacts,av,presence,statusName,icon,btn,esc}=config
  const main=list.closest<HTMLElement>('.main')!
  const anchor=main.querySelector<HTMLButtonElement>('[data-act=sort]')
  anchor?.setAttribute('aria-haspopup','menu')
  if(!list.hasAttribute('role'))bindRoster(list)
  const previousFocus=list.contains(document.activeElement)?document.activeElement as HTMLElement:null
  const selected=list.querySelector<HTMLElement>('.friend.selected')?.dataset.val
  const previousTop=list.scrollTop
  const term=searchKey(main.querySelector<HTMLInputElement>('.find input')?.value.trim()||'')
  const filters=edition.index>=3
  const mode=filters?prefs.mode:'status'
  const onlyOnline=filters&&!edition.scenes&&prefs.online
  const details=photosAvailable(edition)&&prefs.photos
  const personal=edition.personal&&prefs.personal
  const showOffline=!onlyOnline&&liveListVisible('','offline',edition.id)
  const buckets=new Map<string,Contact[]>()
  const starred=new Set(edition.scenes?favorites:[])
  if(contacts.some(c=>starred.has(c.id)))buckets.set('Favoritos',[])
  if(mode==='status'){
    buckets.set('En línea',[])
    if(showOffline)buckets.set('Sin conexión',[])
  }else if(mode==='name')buckets.set('Todos los contactos',[])
  for(const person of contacts){
    if(onlyOnline&&!online(person))continue
    if(!liveListVisible(person.id,person.status,edition.id))continue
    const group=starred.has(person.id)?'Favoritos':
      mode==='status'?(online(person)?'En línea':'Sin conexión'):
      mode==='name'?'Todos los contactos':person.group||'Otros contactos'
    if(term&&!searchKey(person.name+' '+person.id+(personal&&online(person)?' '+person.personal:'')).includes(term))continue
    if(!buckets.has(group))buckets.set(group,[])
    buckets.get(group)!.push(person)
  }
  const html:string[]=[]
  const compare=(a:Contact,b:Contact)=>(mode==='groups'?Number(online(b))-Number(online(a)):0)||byName(a,b)
  const groups=Array.from(buckets.entries())
  if(mode==='groups')groups.sort(([a],[b])=>Number(b==='Favoritos')-Number(a==='Favoritos')||collator.compare(a,b))
  for(const [label,rows] of groups){
    if(!rows.length&&(term||label==='Favoritos'||onlyOnline))continue
    const closed=!term&&fold.includes(label)
    const count=(mode==='groups'?rows.filter(online).length+'/':'')+rows.length
    const heading=icon(closed?'plus':'minus')+(label==='Favoritos'&&edition.scenes?icon('star'):'')+esc(label)+' ('+count+')'
    html.push(btn('fold',heading,'','group'+(closed?' is-closed':''),label)
      .replace('<button','<button aria-expanded="'+!closed+'"'))
    if(closed)continue
    for(const p of rows.sort(compare)){
      const available=online(p),state=p.blocked?'Bloqueado':statusName(p.status)
      const pending=unread.has(p.id)
      const status=p.blocked?icon('small-block'):presence(p.status)
      const photo=details&&!p.blocked?'<i class="roster-photo" aria-hidden="true">'+av(p)+status+'</i>':status
      const suffix=p.blocked||(available&&p.status!=='online')?' ('+esc(state)+')':''
      const note=available&&personal&&p.personal?'<em>'+(details?'':' - ')+esc(p.personal)+'</em>':''
      const content=photo+'<span><span data-i18n-ignore>'+esc(p.name)+'</span>'+suffix+note+'</span>'
      const title=p.name+' <'+p.id+'> · '+state+(pending?' · Mensaje sin leer':'')
      const classes='friend state-'+p.status+(available?'':' off')+(markContacts&&pending?' pending':'')+(selected===p.id?' selected':'')
      html.push(btn('open',content,title,classes,p.id))
    }
  }
  list.classList.toggle('roster-details',details)
  list.innerHTML=html.join('')||'<p class="roster-empty" role="status">'+
    (term?'Sin resultados.':onlyOnline?'No hay contactos conectados.':'No hay contactos para mostrar.')+'</p>'
  if(previousFocus){
    const restored=Array.from(list.querySelectorAll<HTMLElement>('button')).find(button=>
      button.dataset.act===previousFocus.dataset.act&&button.dataset.val===previousFocus.dataset.val)
    restored?.focus({preventScroll:true})
  }
  if(list.dataset.filter===term&&list.dataset.mode===mode)list.scrollTop=previousTop
  else list.scrollTop=0
  list.dataset.filter=term
  list.dataset.mode=mode
}

export function showRosterMenu(anchor:HTMLElement,edition:Edition,refresh:()=>void,point?:MouseEvent){
  if(!anchor?.isConnected||edition.index<3)return
  const doc=anchor.ownerDocument
  const desk=doc.getElementById('desk')!
  const main=anchor.closest<HTMLElement>('.main')!
  const layout=main.querySelector<HTMLButtonElement>('.live-layout-button')
  doc.getElementById('popup')?.remove()
  const menu=doc.createElement('div')
  menu.id='popup'
  menu.className='popup roster-sort'
  menu.setAttribute('role','menu')
  menu.setAttribute('aria-label','Organizar contactos')
  const close=()=>{
    menu.remove()
    if(anchor.isConnected)anchor.focus({preventScroll:true})
  }
  function add(value:string,label:string,checked:boolean|undefined,choose:()=>void,radio=false){
    const item=doc.createElement('button')
    item.type='button'
    item.dataset.option=value
    item.className='item'
    item.tabIndex=-1
    item.setAttribute('role',radio?'menuitemradio':checked!==undefined?'menuitemcheckbox':'menuitem')
    if(checked!==undefined)item.setAttribute('aria-checked',String(checked))
    const symbol=doc.createElement('i')
    symbol.setAttribute('aria-hidden','true')
    item.append(symbol,label)
    item.onclick=()=>{close();choose()}
    menu.append(item)
  }
  for(const mode of Object.keys(labels) as Mode[]){
    add(mode,labels[mode],prefs.mode===mode,()=>{
      prefs.mode=mode;saveOptions();refresh()
    },true)
  }
  function toggle(option:'personal'|'photos'|'online',label:string){
    add(option,label,prefs[option],()=>{prefs[option]=!prefs[option];saveOptions();refresh()})
  }
  menu.append(doc.createElement('hr'))
  if(!edition.scenes)toggle('online','Mostrar solo contactos conectados')
  if(edition.personal)toggle('personal','Mostrar mensajes personales')
  if(photosAvailable(edition))toggle('photos','Mostrar detalles de los contactos')
  if(edition.scenes&&layout)add('layout','Diseño de la lista de contactos…',undefined,()=>layout.click())
  desk.append(menu)
  const rect=anchor.getBoundingClientRect()
  const coords=point&&(point.clientX||point.clientY)?point:undefined
  const left=coords?coords.clientX:rect.right-menu.offsetWidth
  const y=coords?coords.clientY:rect.bottom
  menu.style.left=Math.max(0,Math.min(left,desk.clientWidth-menu.offsetWidth))+'px'
  menu.style.top=Math.max(0,y+menu.offsetHeight>desk.clientHeight?y-menu.offsetHeight:y)+'px'
  const items=Array.from(menu.querySelectorAll('button'))
  menu.addEventListener('keydown',event=>{
    const index=items.indexOf(doc.activeElement as HTMLButtonElement)
    const key=event.key
    if(!['ArrowDown','ArrowUp','Home','End','Escape','Tab'].includes(key))return
    event.stopPropagation()
    event.preventDefault()
    if(key==='Escape'||key==='Tab'){close();return}
    const next=key==='Home'?0:key==='End'?items.length-1:(index+(key==='ArrowDown'?1:-1)+items.length)%items.length
    items[next].focus()
  })
  items[0].focus({preventScroll:true})
}
