// Same code for the Chrome action, local preview and isolated content world.
(() => {
  'use strict'
  const key = 'mrThemeV1'
  const skins = Object.freeze({
    classic: 'MSN Messenger 4.6',
    luna: 'MSN Messenger 7.5',
    glass: 'Windows Live Messenger 8.5',
    scene: 'Windows Live Messenger 2009'
  })
  const walls = Object.freeze({
    white: 'Blanco', 340: 'Carreras', 341: 'Peces', 342: 'Corazones', 343: 'Lavanda', 344: 'Planetas',
    726: 'Espejo', bubbles: 'Burbujas', glints: 'Destellos', aurora: 'Aurora'
  })
  const sounds = Object.freeze({message:'Mensaje',online:'Conexión',nudge:'Zumbido'})
  const defaults = Object.freeze({
    enabled:true, skin:'luna', wallpaper:'white', frames:true, classicText:true,
    fontSize:14, sound:false, melody:'message', volume:35
  })
  const normalize = input => {
    const v = input || {}
    const flag = prop => typeof v[prop] === 'boolean' ? v[prop] : defaults[prop]
    const option = (prop, options) => typeof v[prop] === 'string' && Object.hasOwn(options,v[prop]) ? v[prop] : defaults[prop]
    const integer = (prop,min,max) => Number.isInteger(v[prop]) && v[prop] >= min && v[prop] <= max ? v[prop] : defaults[prop]
    return {
      enabled:flag('enabled'), skin:option('skin',skins), wallpaper:option('wallpaper',walls),
      frames:flag('frames'), classicText:flag('classicText'), fontSize:integer('fontSize',12,20),
      sound:flag('sound'), melody:option('melody',sounds), volume:integer('volume',0,100)
    }
  }
  const runtime = globalThis.chrome?.runtime
  const area = runtime?.id && chrome.storage?.local
  // Only our isolated test fixture has a storage fallback. Never use web.whatsapp.com's storage.
  const demo = !area && ['127.0.0.1','localhost','[::1]'].includes(location.hostname)
  const asset = name => area ? runtime.getURL('assets/'+name) : new URL('assets/'+name,location.href).href
  const read = async () => {
    if (area) return normalize((await area.get(key))[key])
    if (demo) return normalize(JSON.parse(localStorage.getItem(key)||'null'))
    throw new Error('Abrí la extensión desde Chrome.')
  }
  const write = async input => {
    const prefs = normalize(input)
    if (area) return area.set({[key]:prefs})
    if (demo) { localStorage.setItem(key,JSON.stringify(prefs)); return }
    throw new Error('Preferencias no disponibles.')
  }
  function watch(callback) {
    if (area) chrome.storage.onChanged.addListener((changes, scope) => {
      if (scope==='local' && changes[key]) callback(normalize(changes[key].newValue))
    })
    else if (demo) addEventListener('storage',e => {
      if (e.key===key) callback(normalize(JSON.parse(e.newValue || 'null')))
    })
  }
  const backgrounds = {
    bubbles:'radial-gradient(circle at 17px 15px,#fff8 2px,transparent 11px,#fffd 13px,transparent 14px),radial-gradient(circle at 34px 34px,#ffffff80 2px,transparent 22px,#fff9 24px,transparent 25px),linear-gradient(160deg,#f5ffff,#c7f2fc 62%,#83cae5)',
    glints:'radial-gradient(ellipse 2px 11px at 20px 25px,#fff,transparent),radial-gradient(ellipse 11px 2px at 20px 25px,#fff,transparent),linear-gradient(125deg,#fffafc,#ebdaff 68%,#d3b7ef)',
    aurora:'radial-gradient(ellipse at 70% 150%,transparent 50%,#fffe 54%,transparent 57%),radial-gradient(ellipse at 60% 140%,#8bdab9 16%,transparent 45%,#fff9 53%,transparent 59%),linear-gradient(153deg,#e1edf8,#d4fffb,#d0ef8b)'
  }
  const url = filename => 'url("'+asset(filename)+'")'
  function background(id) {
    if (Object.hasOwn(backgrounds,id)) return backgrounds[id]
    if (Object.hasOwn(walls,id) && id!=='white') return url('bg-'+id+'.jpg')
    return 'linear-gradient(white,white)'
  }
  function paint(root,p) {
    const props = {
      '--mr-wall':background(p.wallpaper),
      '--mr-size':p.fontSize+'px',
      '--mr-icon':url('2028.png'),
      '--mr-chat':url('2003.png')
    }
    for(const [name,value] of Object.entries(props)){
      if(p.enabled)root.style.setProperty(name,value)
      else root.style.removeProperty(name)
    }
    const attrs = {'data-mr-ui':p.skin,'data-mr-wall':p.wallpaper,'data-mr-mode':p.classicText?'text':'bubbles','data-mr-frame':p.frames?'on':'off'}
    for(const [name,value] of Object.entries(attrs)){
      if(p.enabled)root.setAttribute(name,value)
      else root.removeAttribute(name)
    }
  }
  function tone(p) {
    const audio=new Audio(asset(p.melody+'.wav'))
    audio.volume=p.volume/100
    return audio
  }
  globalThis.MessengerAppearance = Object.freeze({skins,walls,sounds,defaults,read,write,watch,paint,tone,background,normalize})
})()
