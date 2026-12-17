// The paper is shared by the pen and the erasers. Nothing leaves this document
// until the regular attachment code validates and sends the canvas as a PNG.
// Reference: PenPower Jr manual, chapter 4, pp. 4-30/31 (MSN Conversation).
type Mode='pen'|'small'|'large'|'stroke'
type Mark={path:Path2D, color:string, width:number, cut:boolean, samples:number}
// Only path data is kept. Do not retain a closed window, canvas, or bitmap.
export type InkDraft={
  mode:Mode,rubber:Mode,size:number,color:string,scale:number,width:number,height:number,
  marks:Mark[],past:Mark[][],future:Mark[][]
}
type Pad={finish:()=>void, reset:()=>void, snapshot:()=>InkDraft|undefined}
const pads=new WeakMap<HTMLElement,Pad>()
const palette=[
  ['Negro','#000000'],['Azul marino','#000080'],['Verde oscuro','#006400'],['Bordó','#800000'],['Violeta','#800080'],['Petróleo','#007070'],['Gris oscuro','#555555'],['Gris','#949494'],
  ['Azul','#0000ff'],['Celeste','#0084ff'],['Verde','#008900'],['Rojo','#ed1414'],['Fucsia','#f00096'],['Turquesa','#009fba'],['Naranja','#ed7100'],['Amarillo','#ffcd00']
]
const widths=[['Fino',1],['Normal',2],['Grueso',4]] as const
const tools=[['small','Goma pequeña'],['large','Goma grande'],['stroke','Borrar trazo'],['clear','Borrar todo']]
const maxHistory=20,maxPaths=512,maxSamples=65536
const rubberSvg='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><g stroke="#354e75" stroke-linejoin="round"><path fill="#ee8b94" d="m1 10 8-8 6 5-7 7H5z"/><path fill="#fff5d4" d="m1 10 4-4 6 5-3 3H5z"/><path fill="#7d97be" d="m15 7-7 7H5l8-8z"/></g></svg>'
const arrowSvg='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8 7 1v4c5 0 8 2 8 9-2-5-5-5-8-5v4z" stroke="#334982" stroke-linejoin="round" fill="#578cd9"/><path d="m3 7 3-3m1 2q4 0 5 2" fill="none" stroke="#c0ddff"/></svg>'
const button=(op:string,title:string,face:string)=>
  `<button type="button" data-ink="${op}" aria-label="${title}" title="${title}">${face}</button>`

export function finishInk(w:HTMLElement){pads.get(w)?.finish()}
export function erase(w:HTMLElement){pads.get(w)?.reset()}
export function snapshotInk(w:HTMLElement){return pads.get(w)?.snapshot()}
export function hookupInk(w:HTMLElement,initial='#000080',draft?:InkDraft){
  const paper=w.querySelector<HTMLElement>('.compose .ink')!
  const board=paper.querySelector('canvas')!
  const compose=paper.closest<HTMLElement>('.compose')!
  const ctx=board.getContext('2d',{willReadFrequently:true})
  if(!ctx||pads.has(w))return
  const pen=ctx
  paper.querySelector('[data-act=erase]')?.remove()
  board.tabIndex=0
  board.setAttribute('aria-label','Escritura a mano. Enter envía el dibujo.')
  const bar=board.ownerDocument.createElement('div')
  bar.className='ink-tools'
  bar.role='group'
  bar.setAttribute('aria-label','Herramientas de escritura a mano')
  bar.innerHTML=
    button('pen','Lápiz','<img src="./assets/extra/pencil.png" width="16" alt="">')+
    button('width','Grosor del trazo','<i></i><i class="ink-down"></i>')+
    button('color','Color de la tinta','<i></i><i class="ink-down"></i>')+
    button('rubber','Goma de borrar',rubberSvg)+button('erasers','Tipo de goma','<i class="ink-down"></i>')+
    '<i class="ink-sep"></i>'+button('undo','Deshacer',arrowSvg)+button('redo','Rehacer',arrowSvg)+
    button('clear','Borrar todo','<span>Borrar</span>')+'<i class="ink-sep"></i>'
  compose.querySelector('.format')!.prepend(bar)
  const get=(op:string)=>bar.querySelector<HTMLButtonElement>(`[data-ink="${op}"]`)!
  const fly=board.ownerDocument.createElement('div')
  fly.className='ink-fly'
  fly.popover='auto'
  fly.role='group'
  compose.append(fly)
  const limit=board.ownerDocument.createElement('small')
  limit.className='ink-limit'
  limit.setAttribute('role','status')
  limit.hidden=true
  limit.textContent='Completaste el dibujo. Envialo o borrá algunos trazos.'
  paper.append(limit)

  let mode:Mode='pen',rubber:Mode='small',size:number=2
  let color=/^#[0-9a-f]{6}$/i.test(initial)?initial:'#000080'
  let scale=2
  // Undo frames share immutable paths rather than copying the full canvas.
  let marks:Mark[]=[]
  let past:Mark[][]=[],future:Mark[][]=[]
  let active:{id:number,before:Mark[],mark?:Mark,x:number,y:number}|undefined
  const blocked=()=>paper.hidden||!!board.dataset.pending||!!compose.querySelector('textarea:is(:disabled,[readonly])')
  function sync(){
    bar.style.setProperty('--ink-tone',color)
    bar.style.setProperty('--ink-size',size+'px')
    get('pen').setAttribute('aria-pressed',String(mode==='pen'))
    get('rubber').setAttribute('aria-pressed',String(mode!=='pen'))
    get('rubber').title=tools.find(([k])=>k===rubber)![1]
    get('undo').disabled=!past.length
    get('redo').disabled=!future.length
    get('clear').disabled=!marks.length
    board.dataset.instrument=mode
  }
  function close(){
    if(fly.matches(':popover-open'))fly.hidePopover()
    for(const b of bar.querySelectorAll('button[aria-expanded]'))b.setAttribute('aria-expanded','false')
  }
  function stroke(mark:Mark,path:Path2D){
    pen.globalCompositeOperation=mark.cut?'destination-out':'source-over'
    pen.lineCap='round'
    pen.lineJoin='round'
    pen.lineWidth=mark.width
    pen.strokeStyle=mark.color
    pen.stroke(path)
  }
  function repaint(){
    pen.clearRect(0,0,board.width,board.height)
    for(const m of marks)stroke(m,m.path)
    delete board.dataset.dirty
    if(!marks.length)return
    const alpha=pen.getImageData(0,0,board.width,board.height).data
    for(let i=3;i<alpha.length;i+=4)if(alpha[i]>8){board.dataset.dirty='yes';break}
  }
  function samples(lines:Mark[]){return lines.reduce((n,m)=>n+m.samples,0)}
  function remember(before:Mark[]){
    future=[]
    past.push(before)
    while(past.length>maxHistory)past.shift()
    const all=new Set(marks)
    let cost=samples(marks)
    for(let i=past.length-1;i>=0;i--){
      for(const m of past[i])if(!all.has(m)){all.add(m);cost+=m.samples}
      if(cost>maxSamples*2||all.size>maxPaths*2){past=past.slice(i+1);break}
    }
    limit.hidden=true
    sync()
  }
  function finish(){
    const a=active
    if(!a)return
    active=undefined
    if(board.hasPointerCapture(a.id))board.releasePointerCapture(a.id)
    if(marks===a.before)return
    repaint()
    if(!board.dataset.dirty)marks=[]
    remember(a.before)
  }
  function reset(){
    close()
    finish()
    marks=[];past=[];future=[]
    limit.hidden=true
    repaint()
    sync()
  }
  function edit(op:string){
    if(blocked())return
    finish()
    close()
    limit.hidden=true
    if(op==='clear'&&marks.length){
      remember(marks)
      marks=[]
    }else if(op==='undo'&&past.length){
      future.push(marks)
      marks=past.pop()!
    }else if(op==='redo'&&future.length){
      past.push(marks)
      marks=future.pop()!
    }
    repaint()
    sync()
    board.focus({preventScroll:true})
  }
  function removeLine(x:number,y:number){
    if(!marks.length)return
    const px=pen.getImageData(Math.floor(x),Math.floor(y),1,1).data
    if(!px[3])return
    for(let i=marks.length-1;i>=0;i--){
      const m=marks[i]
      if(m.cut)continue
      pen.lineWidth=m.width+1
      if(!pen.isPointInStroke(m.path,x,y))continue
      marks=marks.filter(v=>v!==m)
      repaint()
      return
    }
  }
  function point(e:PointerEvent){
    const rect=board.getBoundingClientRect()
    const f=Math.min(rect.width/board.width,rect.height/board.height)
    if(f<=0)return
    const x=(e.clientX-rect.left-(rect.width-f*board.width)/2)/f
    const y=(e.clientY-rect.top-(rect.height-f*board.height)/2)/f
    return {x,y}
  }
  function start(e:PointerEvent){
    if(blocked()||active||e.button!==0||!e.isPrimary)return
    close()
    if(!marks.length&&!past.length&&!future.length){
      const {width,height}=board.getBoundingClientRect()
      scale=Math.min(2,2048/Math.max(1,width),512/Math.max(1,height))
      board.width=Math.max(1,Math.round(width*scale))
      board.height=Math.max(1,Math.round(height*scale))
    }
    const p=point(e)
    if(!p||p.x<0||p.y<0||p.x>=board.width||p.y>=board.height)return
    if(mode!=='stroke'&&(marks.length>=maxPaths||samples(marks)>=maxSamples)){limit.hidden=false;return}
    if(mode!=='pen'&&!marks.length)return
    e.preventDefault()
    board.focus({preventScroll:true})
    board.setPointerCapture(e.pointerId)
    const {x,y}=p
    active={id:e.pointerId,x,y,before:marks}
    if(mode==='stroke'){removeLine(x,y);return}
    const width=scale*(mode==='pen'?size:mode==='small'?7:18)
    const path=new Path2D()
    path.moveTo(x,y)
    path.lineTo(x+.01,y)
    const m={width,color,cut:mode!=='pen',samples:1,path}
    active.mark=m
    marks=[...marks,m]
    stroke(m,path)
    board.dataset.dirty='yes'
  }
  function move(e:PointerEvent){
    if(!active||active.id!==e.pointerId||blocked())return
    const p=point(e)
    if(!p)return
    const {x,y}=p
    if(Math.hypot(x-active.x,y-active.y)<.3)return
    // Pointerup repeats the last coordinates. A tap on a crossing should
    // remove just the top stroke, leaving the ink underneath untouched.
    if(!active.mark){active.x=x;active.y=y;removeLine(x,y);return}
    const line=active.mark
    if(samples(marks)>=maxSamples){finish();limit.hidden=false;return}
    line.path.lineTo(x,y)
    line.samples++
    const seg=new Path2D()
    seg.moveTo(active.x,active.y)
    seg.lineTo(x,y)
    active.x=x
    active.y=y
    stroke(line,seg)
  }
  board.onpointerdown=start
  board.onpointermove=move
  board.onpointerup=e=>{if(active?.id===e.pointerId){move(e);finish()}}
  board.onlostpointercapture=board.onpointercancel=e=>{if(active?.id===e.pointerId)finish()}
  board.oncontextmenu=e=>e.preventDefault()

  function show(op:string){
    const b=get(op)
    const open=fly.matches(':popover-open')&&fly.dataset.menu===op
    close()
    if(open)return
    fly.dataset.menu=op
    fly.setAttribute('aria-label',b.title)
    if(op==='color')fly.innerHTML=palette.map(([name,c])=>
      button(c,name,`<i style="background:${c}"></i>`)).join('')
    else if(op==='width')fly.innerHTML=widths.map(([name,width])=>
      button(String(width),name,`<i style="height:${width}px"></i>${name}`)).join('')
    else fly.innerHTML=tools.map(([key,label])=>button(key,label,label)).join('')
    const val=op==='color'?color.toLowerCase():op==='width'?String(size):rubber
    for(const row of fly.querySelectorAll<HTMLButtonElement>('button')){
      row.setAttribute('aria-pressed',String(row.dataset.ink===val))
      row.disabled=row.dataset.ink==='clear'&&!marks.length
    }
    const r=b.getBoundingClientRect()
    fly.showPopover()
    b.setAttribute('aria-expanded','true')
    const viewport=board.ownerDocument.documentElement
    fly.style.left=Math.max(3,Math.min(r.left,viewport.clientWidth-fly.offsetWidth-4))+'px'
    fly.style.top=Math.max(3,r.bottom+fly.offsetHeight+3<viewport.clientHeight?r.bottom:r.top-fly.offsetHeight)+'px'
  }
  for(const key of ['color','width','erasers']){
    const b=get(key)
    b.setAttribute('aria-expanded','false')
    b.popoverTargetElement=fly
  }
  fly.ontoggle=()=>{if(!fly.matches(':popover-open'))close()}
  function select(e:MouseEvent){
    e.preventDefault()
    if(blocked()||active)return
    const op=(e.target as Element).closest<HTMLButtonElement>('[data-ink]')?.dataset.ink
    if(!op)return
    if(['width','color','erasers'].includes(op)){show(op);return}
    if(['clear','undo','redo'].includes(op)){edit(op);return}
    if(op==='pen')mode='pen'
    if(op==='rubber')mode=rubber
    if(op==='small'||op==='large'||op==='stroke')mode=rubber=op
    if(widths.some(([,s])=>s===Number(op))){mode='pen';size=Number(op)}
    if(palette.some(([,c])=>c===op)){mode='pen';color=op}
    close()
    sync()
    board.focus({preventScroll:true})
  }
  bar.onclick=fly.onclick=select
  compose.addEventListener('keydown',e=>{
    if(blocked())return
    const key=e.key.toLowerCase()
    if((e.ctrlKey||e.metaKey)&&(key==='z'||key==='y')){
      e.preventDefault()
      edit(key==='y'||e.shiftKey?'redo':'undo')
    }else if(e.target===board&&key==='enter'&&!e.repeat){
      e.preventDefault()
      finish()
      compose.querySelector<HTMLButtonElement>('.send')?.click()
    }
  })
  const visibility=new MutationObserver(()=>{
    if(paper.hidden){finish();close()}
  })
  visibility.observe(paper,{attributes:true,attributeFilter:['hidden']})
  function snapshot():InkDraft|undefined{
    finish()
    close()
    if(!marks.length&&!past.length&&!future.length)return
    return {mode,rubber,size,color,scale,width:board.width,height:board.height,marks,past:[...past],future:[...future]}
  }
  if(draft){
    board.width=draft.width
    board.height=draft.height
    ;({mode,rubber,size,color,scale,marks,past,future}=draft)
    repaint()
  }
  pads.set(w,{finish,reset,snapshot})
  sync()
}
