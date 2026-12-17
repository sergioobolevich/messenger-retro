// XMPP carries a random revision, requests and the connection negotiation only.
// The JPEG travels between clients after both people agree. No persistent cache.
import { RetroPeer, type PeerInfo } from './peer.js'
import { tabLink } from './local-peer.js'
import { localCall } from './local-call.js'
import { prepareRetroMedia } from './media-safe.js'

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const jpeg='data:image/jpeg;base64,'
const cap=9732
type Hooks={
  send:(jid:string,packet:object)=>Promise<boolean>
  available:(jid:string)=>boolean
  redraw:(jid:string)=>void
  removed:(jid:string)=>void
  warn:(message:string)=>void
}
type Remote={tag:string,src?:string,pending?:string,timer?:number}
function toBlob(data:string){
  if(data.length>13000||!data.startsWith(jpeg)||!/^\/9j\/[a-zA-Z0-9+/]*={0,2}$/.test(data.slice(jpeg.length)))return
  try{
    const raw=atob(data.slice(jpeg.length))
    if(raw.length>cap)return
    return new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:'image/jpeg'})
  }catch{return}
}
async function validated(blob:Blob){
  if(!blob.size||blob.size>cap||blob.type!=='image/jpeg')throw Error()
  const safe=await prepareRetroMedia(new File([blob],'Retrato.jpg',{type:blob.type}),true,96)
  const bitmap=await createImageBitmap(safe.blob)
  try{
    if(bitmap.width!==96||bitmap.height!==96)throw Error()
    const board=document.createElement('canvas')
    board.width=board.height=96
    const ctx=board.getContext('2d')
    if(!ctx)throw Error()
    ctx.drawImage(bitmap,0,0)
    for(const quality of [.93,.82,.68]){
      const src=board.toDataURL('image/jpeg',quality)
      if(toBlob(src))return src
    }
    throw Error()
  } finally {bitmap.close()}
}
export function sharedPortrait(h:Hooks){
  const offered=new Map<string,Remote>()
  const announced=new Map<string,string>()
  const sending=new Map<string,{id:string,at:number}>()
  let local='',tag=''
  function cancelRemote(jid:string){
    const r=offered.get(jid)
    if(!r)return
    offered.delete(jid)
    // A pending offer has no image to withdraw from an existing desktop alert.
    if(r.src)h.removed(jid)
    clearTimeout(r.timer)
    if(r.pending&&r.pending!=='asking')peer.abort(r.pending)
  }
  function fail(jid:string,r:Remote){
    if(offered.get(jid)!==r||!r.pending)return
    clearTimeout(r.timer)
    const id=r.pending
    delete r.pending
    if(id!=='asking')peer.abort(id)
    h.redraw(jid)
    if(h.available(jid))h.warn('No se pudo recibir la foto. Podés volver a intentarlo.')
  }
  const matches=(info:PeerInfo,r?:Remote)=>r&&info.context===r.tag&&info.incoming&&info.kind==='image'&&
    info.size>0&&info.size<=cap&&info.mime==='image/jpeg'&&h.available(info.jid)
  const peer=new RetroPeer({
    tabLink,localCall,
    signal:(jid,event)=>h.available(jid)?h.send(jid,{type:'portrait',op:'link',event}):Promise.resolve(false),
    invite(info){
      const r=offered.get(info.jid)
      if(!r||r.pending!=='asking'||!matches(info,r)){peer.decline(info.id);return}
      r.pending=info.id
      peer.accept(info.id)
    },
    progress(){},
    stream(_info,s){s.getTracks().forEach(t=>t.stop())},
    async complete(info,file){
      if(!info.incoming)return info.context===tag&&h.available(info.jid)
      const r=offered.get(info.jid)
      if(!r||r.pending!==info.id||!matches(info,r))return false
      try{
        const src=await validated(file)
        if(r!==offered.get(info.jid)||r.pending!==info.id||!h.available(info.jid))return false
        r.src=src
        clearTimeout(r.timer)
        delete r.pending
        h.redraw(info.jid)
        return true
      }catch{return false}
    },
    end(info,reason){
      const r=offered.get(info.jid)
      if(info.incoming&&reason&&r?.pending===info.id)fail(info.jid,r)
      const out=sending.get(info.jid)
      if(!info.incoming&&out?.id===info.id)out.id=''
    }
  })
  function drop(jid:string){
    cancelRemote(jid)
    announced.delete(jid)
    sending.delete(jid)
    peer.drop(jid)
  }
  function update(data:string,people:Iterable<string>){
    if(data!==local){
      for(const s of sending.values())if(s.id)peer.abort(s.id)
      sending.clear()
      local=data
      tag=local?crypto.randomUUID():''
    }
    const active=new Set([...people].filter(h.available))
    for(const jid of new Set([...announced.keys(),...offered.keys(),...sending.keys()]))if(!active.has(jid))drop(jid)
    for(const jid of active){
      if((announced.get(jid)||'')===tag)continue
      const revision=tag
      announced.set(jid,revision)
      void h.send(jid,{type:'portrait',op:'show',tag:revision}).then(ok=>{
        if(!ok&&announced.get(jid)===revision){if(revision)announced.delete(jid);else announced.set(jid,'retry')}
      })
    }
  }
  function receive(jid:string,m:any){
    if(!h.available(jid)||m?.type!=='portrait')return
    if(m.op==='link'){
      const e=m.event,r=offered.get(jid)
      if(!e||e.type!=='rtc'||!uuid.test(e.id))return
      if(e.op==='invite'){
        if(!r||r.pending!=='asking'||e.context!==r.tag||e.kind!=='image'||e.mime!=='image/jpeg'||e.size>cap||e.size<=0)return
      }else if(e.id!==r?.pending&&e.id!==sending.get(jid)?.id)return
      peer.receive(jid,e)
      return
    }
    if(typeof m.tag!=='string'||(m.tag!==''&&!uuid.test(m.tag)))return
    if(m.op==='busy'){
      const r=offered.get(jid)
      if(r&&r.tag===m.tag&&r.pending==='asking')fail(jid,r)
      return
    }
    if(m.op==='show'){
      if((offered.get(jid)?.tag||'')===m.tag)return
      cancelRemote(jid)
      if(m.tag)offered.set(jid,{tag:m.tag})
      h.redraw(jid)
      return
    }
    if(m.op!=='get'||!tag||m.tag!==tag||announced.get(jid)!==tag)return
    const prev=sending.get(jid)
    if(prev&&(prev.id||Date.now()-prev.at<2500))return
    const file=toBlob(local)
    if(!file)return
    try{
      const info=peer.send(jid,'image',file,'Imagen.jpg',tag)
      sending.set(jid,{id:info.id,at:Date.now()})
    }catch{void h.send(jid,{type:'portrait',op:'busy',tag})}
  }
  function request(jid:string,key:string){
    const r=offered.get(jid)
    if(!r||r.tag!==key||r.src||r.pending||!h.available(jid))return
    r.pending='asking'
    r.timer=window.setTimeout(()=>fail(jid,r),90000)
    h.redraw(jid)
    void h.send(jid,{type:'portrait',op:'get',tag:key}).then(ok=>{if(!ok)fail(jid,r)})
  }
  function clear(){
    for(const jid of [...offered.keys()])cancelRemote(jid)
    announced.clear();sending.clear();peer.clear()
    local=tag=''
  }
  return {update,receive,request,drop,clear,get:(jid:string)=>offered.get(jid)}
}
