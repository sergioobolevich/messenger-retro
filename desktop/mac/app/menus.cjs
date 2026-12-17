'use strict'
const groups=new Set(['Archivo','Editar','Acciones','Contactos','Herramientas','Ayuda'])
function sanitize(rows){
  if(!Array.isArray(rows)||rows.length>40)return []
  const out=[]
  rows.forEach((item,i)=>{
    if(item===null){if(out.length&&out.at(-1).type!=='separator')out.push({type:'separator'})}
    else if(typeof item==='string'&&item.length>0&&item.length<=150&&!/[\x00-\x1f]/.test(item))out.push({label:item,index:i})
  })
  if(out.at(-1)?.type==='separator')out.pop()
  return out
}
function entries(rows,select){
  return sanitize(rows).map(item=>item.type==='separator'?item:{label:item.label,click:()=>select(item.index)})
}
function editRoles(){
  return [{role:'undo',label:'Deshacer'},{role:'redo',label:'Rehacer'},{type:'separator'},
    {role:'cut',label:'Cortar'},{role:'copy',label:'Copiar'},{role:'paste',label:'Pegar'},
    {role:'selectAll',label:'Seleccionar todo'}]
}
function menus({Menu,locate,select,rebuild}){
  const saved=new Map()
  let current='main',last=''
  function changed(){
    const signature=JSON.stringify([current,saved.get(current)])
    if(signature!==last){last=signature;rebuild()}
  }
  function register(token,items){
    if(!locate(token)||!Array.isArray(items)||items.length>6)return
    const valid=[]
    for(const row of items){
      if(!Array.isArray(row)||!groups.has(row[0])||!sanitize(row[1]).length)return
      valid.push([row[0],row[1]])
    }
    saved.set(token,valid)
    if(token===current)changed()
  }
  function bar(){
    const token=current
    const sections=(saved.get(token)||[]).map(([label,rows])=>({
      label,submenu:entries(rows,i=>select(token,label,i,rows[i]))
    }))
    const edit=sections.find(g=>g.label==='Editar')
    if(edit)edit.submenu.unshift(...editRoles(),{type:'separator'})
    else sections.splice(1,0,{label:'Editar',submenu:editRoles()})
    return sections
  }
  function popup(token,label,rows,x,y) {
    const window=locate(token)
    if(!window||!groups.has(label)||!Number.isFinite(x)||!Number.isFinite(y))return false
    const items=entries(rows,i=>select(token,label,i,rows[i]))
    if(!items.length)return false
    if(label==='Editar')items.unshift(...editRoles(),{type:'separator'})
    const [w,h]=window.getContentSize()
    try{
      Menu.buildFromTemplate(items).popup({window,x:Math.min(w-1,Math.max(0,Math.round(x))),y:Math.min(h-1,Math.max(0,Math.round(y)))})
      return true
    }catch{return false}
  }
  return {register,bar,popup,focus(token){current=token;changed()},
    forget(token){saved.delete(token);if(current===token){current='main';changed()}}}
}
// Names are ephemeral labels. Conversation IDs stay in closures and never appear
// in a native menu or its tooltip. Keep access keys from changing arbitrary names.
function unreadRows(list,count,windows){
  if(!Array.isArray(list)||!count)return []
  const rows=[],ids=new Set(),labels=new Set()
  for(const pair of list.slice(0,Math.min(100,count))){
    if(!Array.isArray(pair))continue
    const [id,name]=pair
    if(typeof id!=='string'||!id||id==='main'||id.length>512||ids.has(id))continue
    ids.add(id)
    const base=(typeof name==='string'?Array.from(name.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim()).slice(0,64).join(''):'')||'Conversación'
    let label=base,n=1
    while(labels.has(label))label=base+' ('+(++n)+')'
    labels.add(label)
    rows.push({id,label:windows?label.replaceAll('&','&&'):label})
  }
  return rows
}
function unreadItem(rows,count,select){
  const label='Leer mensajes pendientes'
  if(rows.length<2)return {label,enabled:count>0,click:()=>select(rows[0]?.id||'')}
  return {label,submenu:rows.map(({id,label})=>({label,click:()=>select(id)}))}
}
module.exports={menus,sanitize,entries,unreadRows,unreadItem}
