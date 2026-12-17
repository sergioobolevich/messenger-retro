import type {Message} from './model.js'

// Sólo se consulta el historial de la conversación abierta. No se guarda el texto buscado.
const fold=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
function match(text:string,query:string){
  const at=fold(text).indexOf(query)
  if(at<0)return
  let first=0, last=0, count=0
  for(const char of text){
    const width=fold(char).length
    if(count<at)first+=char.length
    if(count<at+query.length||!width)last+=char.length
    else break
    count+=width
  }
  return [first,last]
}
export function findMessages(
  d:HTMLDialogElement, log:HTMLElement, history:Message[], author:(m:Message)=>string,
  clock:(at:number)=>string, close:()=>void
){
  d.classList.add('find-chat')
  const doc=d.ownerDocument
  const form=d.querySelector('form')!
  const input=d.querySelector<HTMLInputElement>('[name=query]')!
  const rows=d.querySelector<HTMLElement>('.matches')!
  rows.setAttribute('aria-label','Resultados de la búsqueda')
  const status=doc.createElement('small')
  status.setAttribute('role','status')
  rows.before(status)
  const go=doc.createElement('button')
  go.className='xp primary'
  go.type='submit'
  go.textContent='Ir al mensaje'
  d.querySelector('.actions')!.prepend(go)
  let selected=0
  let results:HTMLButtonElement[]=[]
  function pick(index:number){
    results[selected]?.removeAttribute('aria-current')
    selected=index
    const row=results[index]
    if(!row)return
    row.setAttribute('aria-current','true')
    row.scrollIntoView({block:'nearest'})
  }
  function refresh(){
    rows.replaceChildren()
    const word=fold(input.value.trim())
    results=[]
    if(word)for(let i=history.length-1;i>=0;i--){
      const msg=history[i]
      if(msg.kind!=='text'||msg.picture||msg.media||msg.room||msg.wallOffer||!msg.body)continue
      const hit=match(msg.body,word)
      if(!hit)continue
      const [start,end]=hit
      const row=doc.createElement('button'), who=doc.createElement('b'), mark=doc.createElement('mark')
      who.textContent=clock(msg.at)+'  '+author(msg)
      row.type='button'
      row.tabIndex=-1
      mark.textContent=msg.body.slice(start,end)
      row.append(who,start>36?'…':'',msg.body.slice(Math.max(0,start-36),start),mark,msg.body.slice(end,end+66),msg.body.length>end+66?'…':'')
      row.onclick=()=>{
        // La conversación puede haber crecido mientras se leían los resultados.
        const position=history.indexOf(msg)
        const item=log.querySelector<HTMLElement>('article[data-msg="'+position+'"]')
        if(!item){refresh();return}
        close()
        log.querySelector('.find-hit')?.classList.remove('find-hit')
        item.classList.add('find-hit')
        const delta=item.getBoundingClientRect().top-log.getBoundingClientRect().top
        log.scrollTop+=delta-Math.max(4,(log.clientHeight-item.offsetHeight)/2)
        log.focus({preventScroll:true})
        doc.defaultView?.setTimeout(()=>item.classList.remove('find-hit'),3000)
      }
      results.push(row)
      rows.append(row)
    }
    status.textContent=!word?'Escribí una palabra o frase.':results.length===0?'Sin resultados.':
      results.length===1?'1 mensaje encontrado':results.length+' mensajes encontrados'
    go.disabled=!results.length
    pick(0)
  }
  input.oninput=refresh
  input.onkeydown=e=>{
    const n=results.length
    if(!n||e.isComposing||!['ArrowDown','ArrowUp'].includes(e.key))return
    e.preventDefault()
    e.stopPropagation()
    pick((selected+(e.key==='ArrowDown'?1:-1)+n)%n)
  }
  form.onsubmit=e=>{e.preventDefault();results[selected]?.click()}
  input.select()
  refresh()
}
