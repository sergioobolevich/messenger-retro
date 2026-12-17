// Standalone demo. This script is NEVER included in content_scripts.
(() => {
  'use strict'
  const get=id=>document.getElementById(id)
  const people=[
    ['Juli','En línea','Nos vemos en el ciber a las ocho',1],
    ['Nico','Ausente','Escuchando Calamaro',2],
    ['Flor ✿','En línea','¡Subí fotos del finde!',3],
    ['Los del cole','Grupo','¿Quién lleva el mate?',4],
    ['Tomi','Ocupado','Mañana tengo parcial',5],
    ['Agus','En línea','Pasame tu fotolog',6],
    ['El equipo del sábado','Grupo','Reservé la cancha',7],
    ['Sofi','Ausente','Vuelvo en un rato',2]
  ]
  const chats=people.map(([name,state,last],i)=>i?[['in',last,'19:12']]:[
    ['in','¡Holaaa! ¿Estás por ahí?', '19:36','emo-0'],
    ['out','Acá ando, grabando un CD para el viaje.', '19:37'],
    ['in','¿Pusiste Flaca?','19:38'],
    ['out','¡Obvio! Y también Mil horas.','19:39','emo-15'],
    ['in',last,'19:40']
  ])
  let selected=0,unread=0,prefs=MessengerAppearance.defaults
  const drafts=people.map(()=>'')
  const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node}
  const avatar=n=>'assets/avatar-'+n+'.png'
  function contacts(){
    get('pane-side').replaceChildren()
    const query=get('find').value.trim().toLocaleLowerCase()
    people.forEach(([name,state,last,n],i)=>{
      if(!name.toLocaleLowerCase().includes(query))return
      const node=el('button')
      node.type='button'
      node.className='contact'
      node.setAttribute('role','option')
      node.setAttribute('aria-selected',String(i===selected))
      node.setAttribute('aria-label',name)
      const pic=el('img')
      pic.src=avatar(n)
      pic.alt=''
      pic.dataset.mrPhoto=''
      const col=el('span'),title=el('span',name)
      title.dir='auto'
      title.title=name
      col.append(title,el('small',chats[i].at(-1)[1]))
      node.append(pic,col,el('time',chats[i].at(-1)[2]))
      node.addEventListener('click',()=>{
        selected=i
        for(const other of get('pane-side').children)other.setAttribute('aria-selected',String(node===other))
        show()
      })
      get('pane-side').append(node)
    })
    if(!get('pane-side').childElementCount)get('pane-side').append(el('p','Sin resultados'))
  }
  function append([direction,text,time,smile]){
    const message=el('article')
    message.className='message-'+direction
    const label=el('div',(direction==='out'?'Vos decís':people[selected][0]+' dice'))
    label.append(el('time',time))
    const line=el('span',text)
    line.className='selectable-text'
    if(smile){const img=el('img');img.src='assets/'+smile+'.png';img.width=18;img.alt=':)';line.append(' ',img)}
    message.append(label,line)
    get('history').append(message)
  }
  function show(){
    const [name,state,last,n]=people[selected]
    get('who').textContent=name
    get('who').title=name
    get('state').textContent=state
    get('photo').src=avatar(n)
    get('history').replaceChildren()
    chats[selected].forEach(append)
    get('history').scrollTop=get('history').scrollHeight
    get('draft').value=drafts[selected]
    get('send').disabled=!drafts[selected].trim()
  }
  function add(){
    const value=get('draft').value.trim()
    if(!value)return
    chats[selected].push(['out',value,new Date().toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})])
    drafts[selected]=''
    show()
    contacts()
    get('draft').focus()
  }
  get('find').addEventListener('input',contacts)
  get('draft').addEventListener('input',e=>{drafts[selected]=e.target.value;get('send').disabled=!drafts[selected].trim()})
  get('draft').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)add()})
  get('send').addEventListener('click',add)
  get('options').addEventListener('click',()=>{
    const frame=document.querySelector('iframe')
    get('settings').showModal()
    const panel=frame.contentDocument.querySelector('.window')
    if(panel)frame.style.height=panel.offsetHeight+'px'
  })
  get('close').addEventListener('click',()=>get('settings').close())
  get('notify').addEventListener('click',()=>{
    document.title='('+(++unread)+') WhatsApp · Vista previa de Messenger Retro'
    get('notice').lastElementChild.textContent='Prueba de no leídos ('+unread+'). '+(prefs.sound&&prefs.enabled&&prefs.volume?'Avisos activados.':'Activá el tema y el sonido en Personalizar.')
  })
  MessengerAppearance.watch(p=>{prefs=p})
  MessengerAppearance.read().then(p=>{prefs=p}).catch(()=>{})
  contacts()
  show()
})()
