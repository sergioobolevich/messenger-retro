(() => {
  'use strict'
  const theme=globalThis.MessengerAppearance
  const byId=id=>document.getElementById(id)
  const controls=['enabled','skin','fontSize','frames','classicText','sound','melody','volume']
  const options=(name,values)=>Object.entries(values).forEach(([id,label])=>byId(name).add(new Option(label,id)))
  options('skin',theme.skins)
  options('melody',theme.sounds)
  for(let size=12;size<=20;size++)byId('fontSize').add(new Option(size,size))
  if(window!==window.top)byId('preview').hidden=true
  let current=theme.defaults, version=0, tone
  for(const id of ['white','340','341','342','343','344','726','bubbles','glints','aurora']){
    const btn=document.createElement('button')
    btn.title=theme.walls[id]
    btn.setAttribute('aria-label',btn.title)
    btn.dataset.wall=id
    btn.style.backgroundImage=theme.background(id)
    if(['bubbles','glints'].includes(id))btn.style.backgroundSize='100% 100%,100% 100%,cover'
    btn.addEventListener('click',()=>save({wallpaper:id}))
    byId('walls').append(btn)
  }
  function render(p){
    current=p
    theme.paint(document.documentElement,p)
    for(const id of controls){
      const control=byId(id)
      if(control.type==='checkbox')control.checked=p[id]
      else if(control.value!==String(p[id]))control.value=p[id]
    }
    byId('miniTitle').textContent=p.enabled?theme.skins[p.skin]:'Tema desactivado'
    for(const btn of byId('walls').children)btn.setAttribute('aria-pressed',String(btn.dataset.wall===p.wallpaper))
    byId('wallName').textContent=theme.walls[p.wallpaper]
    byId('level').textContent=p.volume+'%'
    if(tone)tone.volume=p.volume/100
  }
  async function save(change) {
    const p=theme.normalize({...current,...change})
    const n=++version
    render(p)
    try{
      await theme.write(p)
      if(n===version)byId('status').textContent=p.enabled?'Guardado en este navegador.':'Tema y avisos desactivados.'
    }catch{byId('status').textContent='No se pudo guardar en Chrome.'}
  }
  for(const id of controls){
    const control=byId(id)
    control.addEventListener(id==='volume'?'input':'change',()=>{
      const value=control.type==='checkbox'?control.checked:['volume','fontSize'].includes(id)?Number(control.value):control.value
      save({[id]:value})
    })
  }
  byId('reset').addEventListener('click',()=>{tone?.pause();save(theme.defaults)})
  byId('testTone').addEventListener('click',()=>{
    tone?.pause()
    if(!current.volume){byId('status').textContent='Subí el volumen para probar.';return}
    tone=theme.tone(current)
    tone.play().then(()=>{byId('status').textContent='Prueba local de sonido.'}).catch(()=>{byId('status').textContent='No se pudo reproducir el aviso.'})
  })
  render(current)
  theme.watch(p=>{version++;render(p)})
  theme.read().then(p=>{if(!version)render(p)}).catch(()=>{byId('status').textContent='Abrí la extensión en Chrome.'})
})()
