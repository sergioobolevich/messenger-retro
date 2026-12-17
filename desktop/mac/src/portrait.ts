import {prepareRetroMedia} from './media-safe.js'

type ShowDialog=(id:string,title:string,inside:string,done:(values:FormData)=>void)=>HTMLDialogElement
const custom=14, side=96
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x))

// Only use prepared local thumbnails or thumbnails validated by the receiver.
// A plain URL, an HTML fragment and the original file are never accepted here.
function isThumbnail(data:string){
  return typeof data==='string'&&data.length<=13000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(data)
}
export function portraitImage(data:string){
  return isThumbnail(data)?'<img class="portrait" draggable="false" alt="Foto personal" src="'+data+'">':''
}

// One profile owns all conversation windows. Reuse an open picker rather than
// allowing an older conversation to restore a photo that was explicitly removed.
const pickers=new Set<WeakRef<HTMLDialogElement>>()
export function showPortrait(id:string,dialog:ShowDialog,av:(id:number)=>string,
  current:number,photo:string,shared:boolean,save:(selected:number,data:string,share:boolean)=>void){
  for(const entry of pickers){
    const existing=entry.deref()
    if(!existing?.isConnected||!existing.open){pickers.delete(entry);continue}
    if(!existing.ownerDocument.hidden){
      existing.ownerDocument.defaultView?.focus()
      return
    }
  }
  let draft=isThumbnail(photo)?photo:''
  let selected=Number.isInteger(current)&&current>=0&&(current<custom||current===custom&&draft)?current:0
  let bitmap:ImageBitmap|undefined,loading=false
  const d=dialog(id,'Mi imagen para mostrar',`
    <section class="dp-choose">
      <p>Elegí una imagen o hacé clic en Examinar para usar una foto de tu equipo.</p>
      <div class="dp-columns">
        <div>
          <div class="dp-label" id="dp-images">Mis imágenes</div>
          <div class="dp-list" role="radiogroup" aria-labelledby="dp-images"></div>
        </div>
        <div class="dp-right">
          <div class="dp-label">Vista previa</div>
          <div class="dp-preview"></div>
          <button class="xp dp-open" type="button">Examinar…</button>
          <input type="file" hidden accept=".jpg,.jpeg,.png,.webp" aria-label="Elegir foto del equipo">
          <button class="xp dp-remove" type="button" title="Quitar mi foto personal">Quitar</button>
        </div>
      </div>
      <div class="dp-share">
        <label><input name="sharePortrait" type="checkbox">Mostrar mi foto a los contactos de esta sesión</label>
        <p class="dp-note"></p>
      </div>
    </section>
    <section class="dp-edit" hidden>
      <p>Arrastrá la foto o usá las flechas para encuadrarla.</p>
      <div class="dp-columns">
        <div>
          <div class="dp-label">Ajustar imagen</div>
          <canvas class="dp-pan" width="336" height="336" tabindex="0" aria-label="Mover foto con el mouse o las flechas"></canvas>
        </div>
        <div class="dp-right">
          <div class="dp-label">Vista previa</div>
          <div class="dp-preview"><canvas width="96" height="96"></canvas></div>
          <div class="dp-size">96 × 96 píxeles</div>
          <button type="button" class="xp dp-reset">Restablecer</button>
        </div>
      </div>
      <div class="dp-zoom">
        <label for="dp-range">Zoom</label>
        <input id="dp-range" type="range" min="100" max="400" step="5" value="100">
        <output for="dp-range">100 %</output>
      </div>
    </section>
    <div class="dp-feedback" role="status" hidden></div>
    <div class="actions">
      <button type="submit" class="xp primary">Aceptar</button>
      <button type="button" data-act="cancel" class="xp">Cancelar</button>
      <button type="button" class="xp primary dp-use" hidden>Usar recorte</button>
      <button type="button" class="xp dp-back" hidden>Volver</button>
    </div>`,()=>{
      for(const other of pickers){
        const existing=other.deref()
        if(existing?.isConnected&&existing.open){
          existing.close()
          existing.remove()
        }
      }
      save(selected,draft,selected===custom&&!!draft&&share.checked)
    })
  const ref=new WeakRef(d)
  pickers.add(ref)
  d.classList.add('portrait-picker')
  const get=<T extends HTMLElement=HTMLElement>(selector:string)=>d.querySelector<T>(selector)!
  const list=get('.dp-list'),preview=get('.dp-choose .dp-preview'),note=get('.dp-note')
  const choose=get('.dp-choose'),edit=get('.dp-edit'),feedback=get('.dp-feedback')
  const share=get<HTMLInputElement>('[name=sharePortrait]')
  const browse=get<HTMLButtonElement>('.dp-open'),remove=get<HTMLButtonElement>('.dp-remove')
  const picker=get<HTMLInputElement>('input[type=file]'),accept=get<HTMLButtonElement>('[type=submit]')
  const cancel=get('.actions [data-act=cancel]'),back=get('.dp-back'),use=get<HTMLButtonElement>('.dp-use')
  const pan=get<HTMLCanvasElement>('.dp-pan'),thumb=get<HTMLCanvasElement>('.dp-edit .dp-preview canvas')
  const zoom=get<HTMLInputElement>('#dp-range')
  let x=0,y=0,drag:{id:number,x:number,y:number}|undefined

  function message(text='',error=false){
    feedback.hidden=!text
    feedback.classList.toggle('dp-error',error)
    feedback.textContent=text
  }
  function picture(n:number){return n===custom?portraitImage(draft):av(n)}
  function options(){
    preview.innerHTML=picture(selected)
    remove.disabled=!draft||loading
    share.disabled=selected!==custom||loading
    if(selected!==custom)share.checked=false
    note.textContent=selected===custom
      ?share.checked
        ?'Quienes acepten en la sala podrán ver y guardar la miniatura. La conexión directa puede revelar tu IP.'
        :'Solo vos ves la foto hasta que actives la opción. Se borra al cerrar sesión.'
      :draft?'La foto queda en este equipo hasta que la quites o cierres sesión.':'Podés usar una foto JPG, PNG o WebP de hasta 8 MB.'
  }
  function fill(){
    list.innerHTML=Array.from({length:custom+(draft?1:0)},(_,n)=>{
      const label=n===custom?'Mi foto personal':n?'Imagen '+n:'Imagen predeterminada'
      return `<label title="${label}"><input name="avatar" type="radio" value="${n}" aria-label="${label}" ${n===selected?'checked':''}>${picture(n)}</label>`
    }).join('')
    options()
    get<HTMLInputElement>('.dp-list input:checked').focus()
  }
  list.onchange=()=>{
    selected=Number(get<HTMLInputElement>('.dp-list input:checked').value)
    message()
    options()
  }
  share.onchange=options
  remove.onclick=()=>{
    draft=''
    if(selected===custom)selected=0
    fill()
    message('Hacé clic en Aceptar para quitar la foto.')
  }

  // Keep the crop center in image coordinates so zoom never shifts a selected
  // face unless a boundary of the source would otherwise be visible.
  function cropSize(){
    return bitmap?Math.min(bitmap.width,bitmap.height)*100/zoom.valueAsNumber:0
  }
  function render(){
    if(!bitmap)return
    const size=cropSize()
    x=clamp(x,size/2,bitmap.width-size/2)
    y=clamp(y,size/2,bitmap.height-size/2)
    for(const canvas of [pan,thumb]){
      const ctx=canvas.getContext('2d')!
      ctx.imageSmoothingQuality='high'
      ctx.fillStyle='white'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(bitmap,x-size/2,y-size/2,size,size,0,0,canvas.width,canvas.height)
    }
    get('output').textContent=zoom.value+' %'
  }
  function reset(){
    if(!bitmap)return
    x=bitmap.width/2
    y=bitmap.height/2
    zoom.value='100'
    render()
  }
  zoom.oninput=render
  get('.dp-reset').onclick=reset
  pan.onpointerdown=e=>{
    if(e.button!==0||drag||!bitmap)return
    pan.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}
  }
  pan.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const scale=cropSize()/pan.getBoundingClientRect().width
    x+=(drag.x-e.clientX)*scale
    y+=(drag.y-e.clientY)*scale
    drag.x=e.clientX
    drag.y=e.clientY
    render()
  }
  pan.onlostpointercapture=()=>{drag=undefined}
  pan.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
    e.preventDefault()
    const step=cropSize()*(e.shiftKey?10:2)/side
    if(e.key==='ArrowLeft')x+=step
    if(e.key==='ArrowRight')x-=step
    if(e.key==='ArrowUp')y+=step
    if(e.key==='ArrowDown')y-=step
    render()
  }
  function release(){
    bitmap?.close()
    bitmap=undefined
    drag=undefined
    for(const canvas of [pan,thumb])canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height)
  }
  function mode(cropping:boolean){
    message()
    choose.hidden=accept.hidden=cancel.hidden=cropping
    edit.hidden=back.hidden=use.hidden=!cropping
    if(cropping){
      reset()
      pan.focus()
    }else{
      release()
      fill()
    }
  }
  browse.onclick=()=>picker.click()
  picker.onchange=async()=>{
    const file=picker.files?.[0]
    picker.value=''
    if(!file||loading||bitmap)return
    if(!/\.(?:jpe?g|png|webp)$/i.test(file.name)){
      message('Elegí una imagen JPG, PNG o WebP.',true)
      return
    }
    loading=browse.disabled=accept.disabled=true
    options()
    message('Preparando la imagen…')
    try{
      // Media preparation validates size, extension, MIME, container, dimensions
      // and decodes/re-encodes a single image before it reaches the crop editor.
      const prepared=await prepareRetroMedia(file)
      if(!d.open||!d.isConnected)return
      if(prepared.kind!=='image')throw Error('El archivo no es una imagen.')
      const source=await createImageBitmap(prepared.blob)
      if(!d.open||!d.isConnected){source.close();return}
      bitmap=source
      mode(true)
    }catch(error){
      release()
      if(d.open)message(error instanceof Error?error.message:'No se pudo abrir la imagen.',true)
    }finally{
      loading=browse.disabled=accept.disabled=false
      if(d.open)options()
    }
  }
  back.onclick=()=>mode(false)
  use.onclick=()=>{
    if(!bitmap)return
    for(const quality of [.93,.86,.77,.65,.5]){
      const data=thumb.toDataURL('image/jpeg',quality)
      if(!isThumbnail(data))continue
      selected=custom
      draft=data
      share.checked=false
      mode(false)
      return
    }
    message('No se pudo reducir la imagen. Probá con otra foto.',true)
  }
  d.addEventListener('submit',e=>{
    if(!bitmap&&!loading)return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(bitmap)use.click()
  },true)
  d.addEventListener('cancel',e=>{
    if(!bitmap)return
    e.preventDefault()
    e.stopImmediatePropagation()
    mode(false)
  },true)
  d.addEventListener('close',()=>{
    pickers.delete(ref)
    release()
  },{once:true})
  share.checked=selected===custom&&shared
  fill()
}
