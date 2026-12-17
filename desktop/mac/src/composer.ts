// El editor nativo conserva el borrador, el foco, los atajos y el historial de deshacer.
// La capa visual no es interactiva y mantiene el ancho de cada atajo para no mover el cursor.
type ComposerMarkup = (text:string)=>string
type ComposerSlot = { node:HTMLElement, start:number, end:number }

const msnComposerBindings = new WeakMap<HTMLTextAreaElement, {
  render:(markup:ComposerMarkup)=>void
  dispose:()=>void
}>()

function createMsnComposer(area:HTMLTextAreaElement,initialMarkup:ComposerMarkup){
  const viewport=document.createElement('div')
  const content=document.createElement('div')
  viewport.className='msn-composer-preview'
  viewport.setAttribute('aria-hidden','true')
  viewport.hidden=true
  viewport.append(content)
  area.after(viewport)

  let composing=false,markup=initialMarkup
  let previous='',edition=''
  let slots:ComposerSlot[]=[]
  const events=new AbortController()
  const signal=events.signal
  const selection=()=>{
    if(!slots.length)return
    const start=area.selectionStart,end=area.selectionEnd
    for(const slot of slots){
      // Al editar el interior de un atajo hay que poder ver exactamente qué se modifica.
      const raw=area.ownerDocument.activeElement===area&&start<slot.end&&end>slot.start
      slot.node.classList.toggle('msn-token-edit',raw)
    }
  }
  const scroll=()=>{
    if(!viewport.hidden)content.style.transform='translate('+(-area.scrollLeft)+'px,'+(-area.scrollTop)+'px)'
  }
  const layout=()=>{
    if(!slots.length||area.hidden||!area.clientWidth||!area.clientHeight)return
    const style=getComputedStyle(area)
    const fg=area.style.color||'#111'
    for(const property of ['font-family','font-weight','font-size','font-style','font-stretch',
      'line-height','text-indent','text-align','text-transform','direction','tab-size',
      'letter-spacing','word-spacing','text-decoration-line','padding-left','padding-right',
      'padding-top','padding-bottom'])content.style.setProperty(property,style.getPropertyValue(property))
    content.style.color=fg
    area.style.setProperty('--msn-caret',fg)
    viewport.style.left=(area.offsetLeft+area.clientLeft)+'px'
    viewport.style.top=(area.offsetTop+area.clientTop)+'px'
    viewport.style.width=area.clientWidth+'px'
    viewport.style.height=area.clientHeight+'px'
    viewport.hidden=false
    area.classList.add('msn-composer-native')
    // Si una línea corta el código, respetamos el ajuste nativo de las dos mitades.
    const wraps=slots.map(slot=>slot.node.getClientRects().length>1)
    slots.forEach((slot,i)=>slot.node.classList.toggle('msn-token-wrap',wraps[i]))
    selection()
    scroll()
  }
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(layout):null
  const reset=()=>{
    viewport.hidden=true
    area.classList.remove('msn-composer-native')
    area.style.removeProperty('--msn-caret')
    content.replaceChildren()
    slots=[]
    observer?.disconnect()
  }
  const render=(rich:ComposerMarkup)=>{
    const value=area.value
    const skin=document.documentElement.dataset.msn||''
    if(!composing&&previous===value&&markup===rich&&edition===skin){
      if(slots.length)layout()
      return
    }
    previous=composing?'':value
    edition=skin
    markup=rich
    if(composing||!value||!/[():;*+|^]/.test(value)){
      if(slots.length)reset()
      return
    }
    const template=document.createElement('template')
    template.innerHTML=rich(value)
    const entries:ComposerSlot[]=[]
    const pieces=document.createDocumentFragment()
    let offset=0
    // Solo se admiten nodos de texto y las imágenes que ya usa el historial.
    for(const el of Array.from(template.content.childNodes)){
      if(el.nodeType===Node.TEXT_NODE){
        offset+=(el.textContent||'').length
        pieces.append(el)
      }else if(el instanceof HTMLImageElement && el.classList.contains('emo')&&el.alt){
        const span=document.createElement('span')
        const end=offset+el.alt.length
        span.className='msn-token'
        if(offset===0||/\s/.test(value[offset-1]))span.classList.add('msn-token-space')
        span.append(el.alt,el)
        entries.push({node:span,start:offset,end})
        pieces.append(span)
        offset=end
      }else{
        reset()
        return
      }
    }
    if(!entries.length||pieces.textContent!==value){reset();return}
    slots=entries
    content.replaceChildren(pieces)
    observer?.observe(area)
    layout()
  }
  const changed=()=>render(markup)
  area.addEventListener('input',changed,{signal})
  area.addEventListener('scroll',scroll,{signal,passive:true})
  area.addEventListener('compositionstart',()=>{composing=true;changed()},{signal})
  area.addEventListener('compositionend',()=>{composing=false;changed()},{signal})
  for(const name of ['select','selectionchange','keyup','pointerup','focus','blur']){
    area.addEventListener(name,selection,{signal})
  }
  return {render,dispose(){
    events.abort()
    reset()
    viewport.remove()
    msnComposerBindings.delete(area)
  }}
}

export function updateComposer(w:HTMLElement,enabled:boolean,rich:ComposerMarkup){
  const area=w.querySelector<HTMLTextAreaElement>('.entry textarea')
  if(!area)return
  let binding=msnComposerBindings.get(area)
  if(!enabled){
    binding?.dispose()
    return
  }
  if(!binding){
    binding=createMsnComposer(area,rich)
    msnComposerBindings.set(area,binding)
  }
  binding.render(rich)
}
