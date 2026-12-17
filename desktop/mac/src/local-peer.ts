// Las pestañas del mismo origen pueden encontrarse sin enviar archivos al servidor.
// La contraseña binaria de un solo uso se entrega dentro de la aceptación cifrada.
// El nombre del BroadcastChannel es público. Los paquetes requieren clave y secuencia.
export type TabPacket = 'ping'|'pong'|'start'|'file'|'ok'|'media'
export type TabLink = {
  send:(kind:TabPacket,data?:ArrayBuffer)=>Promise<void>
  close:()=>void
}
export async function tabLink(id:string,incoming:boolean,token:string,
  receive:(kind:TabPacket,data:ArrayBuffer)=>Promise<void>,failed:()=>void):Promise<TabLink> {
  const bytes=new TextEncoder()
  const salt=bytes.encode('xp-tabs-v1/'+id)
  const material=await crypto.subtle.importKey('raw',bytes.encode(token),'HKDF',false,['deriveKey'])
  const direction=(from:boolean)=>crypto.subtle.deriveKey({
    name:'HKDF',hash:'SHA-256',salt,info:bytes.encode(from?'receiver':'sender'),
  },material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const [tx,rx]=await Promise.all([direction(incoming),direction(!incoming)])
  const pipe=new BroadcastChannel('xp-media-'+id)
  const kinds:TabPacket[]=['ping','pong','start','file','ok','media']
  let closed=false,seq=0,last=0,pending=0
  function cipher(n:number,kind:TabPacket) {
    const iv=new Uint8Array(12)
    new DataView(iv.buffer).setBigUint64(4,BigInt(n))
    return {name:'AES-GCM',iv,additionalData:bytes.encode(kind)}
  }
  let sending=Promise.resolve(),reading=Promise.resolve()
  pipe.onmessage=({data})=>{
    if(closed || !data || pending>=48)return
    const {kind,n,body}=data
    if(!kinds.includes(kind)||!Number.isSafeInteger(n)||n<=last||!(body instanceof ArrayBuffer)||
      body.byteLength<16||body.byteLength>(kind==='file'?8388608:65536)+16)return
    pending++
    reading=reading.then(async()=>{
      if(closed || n<=last)return
      const plain=await crypto.subtle.decrypt(cipher(n,kind),rx,body).catch(()=>null)
      if(!plain || closed)return
      last=n
      await receive(kind,plain)
    }).catch(failed).finally(()=>{pending--})
  }
  return {
    send(kind,data=new ArrayBuffer(0)) {
      sending=sending.then(async()=>{
        if(closed)return
        const n=++seq
        const body=await crypto.subtle.encrypt(cipher(n,kind),tx,data)
        if(!closed)pipe.postMessage({kind,n,body})
      }).catch(failed)
      return sending
    },
    close(){closed=true;pipe.close()}
  }
}
