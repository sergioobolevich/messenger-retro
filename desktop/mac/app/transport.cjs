'use strict'
const GUEST = require('./deployment.cjs')
const routes = new Set(['/settings','/v1/code','/v1/verify','/v1/logout','/http-bind','/phone-bind'])
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
const fail=(error='No se pudo contactar a Messenger.',status=503)=>json({error},status)
function origin(value) {
  if(!value)return ''
  const u = new URL(value)
  if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search||u.pathname!=='/'||u.origin===GUEST||u.hostname.endsWith('.'))
    throw Error('Se requiere el origen HTTPS del servidor de acceso por celular.')
  return u.origin
}
async function read(response,limit) {
  if(!response.body)return ''
  const reader=response.body.getReader()
  const chunks=[]
  let n=0
  try{
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      n+=value.byteLength
      if(n>limit){await reader.cancel();throw Error('Too large')}
      chunks.push(value)
    }
  }finally{reader.releaseLock()}
  return Buffer.concat(chunks).toString('utf8')
}
function transport(host='',request=globalThis.fetch){
  const phoneHost=origin(host)
  let access=null, serial=0
  function hasSession(){
    if(access&&Date.now()>=access.expiresAt){serial++;access=null}
    return !!access
  }
  const post=(host,path,body,headers)=>request(host+path,{
    method:'POST',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(13000),body,headers
  })
  async function logout(){
    const old=access
    serial++
    access=null
    if(old) {
      try{
        const res=await post(phoneHost,'/v1/logout','{}',{'Content-Type':'application/json',Authorization:'Bearer '+old.token})
        await res.body?.cancel()
      }catch{}
    }
    return json({ok:true})
  }
  async function handle(path,req){
    try{
      if(!routes.has(path))return fail('Ruta desconocida.',404)
      if(path==='/settings'&&req.method==='GET')return json({phoneHost})
      if(req.method!=='POST')return fail('Método incorrecto.',405)
      if(path==='/v1/logout')return logout()
      const bind=path==='/http-bind'||path==='/phone-bind'
      hasSession()
      const id=bind?serial:++serial
      const raw=await read(req,bind?131072:512)
      if(id!==serial)return fail('Solicitud cancelada.',409)
      if(bind){
        const phone=path==='/phone-bind'
        if(phone&&(!access||Date.now()>=access.expiresAt))return fail('Sesión vencida.',401)
        if(!phone&&access)return fail('Sesión de celular activa.',409)
        const headers={'Content-Type':'text/xml; charset=utf-8'}
        if(phone) headers.Authorization='Bearer '+access.token
        else {
          // La conexión del cliente XP siempre empieza y termina en el mismo origen público.
          // El worker puede recibir la URL interna del proxy de publicación.
          headers.Origin=GUEST
          headers['Sec-Fetch-Site']='same-origin'
        }
        const upstream=await post(phone?phoneHost:GUEST,'/http-bind',raw,headers)
        if(id!==serial){await upstream.body?.cancel();return fail('Sesión cerrada.',409)}
        if(!upstream.ok||!['application/xml','text/xml'].includes((upstream.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase())){
          await upstream.body?.cancel()
          return fail('No se pudo conectar a la sala.',phone&&upstream.status===401?401:502)
        }
        const xml=await read(upstream,1024*1024)
        if(id!==serial)return fail("Sesión cerrada.",409)
        return new Response(xml,{headers:{'Content-Type':'text/xml; charset=utf-8','Cache-Control':'no-store'}})
      }
      if(!phoneHost||path==='/settings')return fail('No hay servidor de acceso por celular.',503)
      if(access)return fail('Cerrá la sesión para continuar.',409)
      const {phone,code}=JSON.parse(raw)
      const verifying=path==='/v1/verify'
      if(typeof phone!=='string'||!/^\+[1-9]\d{7,14}$/.test(phone)||
          verifying&&(typeof code!=='string'||!/^\d{4,10}$/.test(code)))return fail('Revisá tus datos.',400)
      const res=await post(phoneHost,path,JSON.stringify(verifying?{phone,code}:{phone}),{'Content-Type':'application/json'})
      const payload=JSON.parse(await read(res,8192))
      if(id!==serial)return fail('Solicitud cancelada.',409)
      if(!res.ok)return fail(typeof payload.error==='string'?payload.error.slice(0,160):'Revisá el código e intentá nuevamente.',res.status)
      if(!verifying)return payload.ok?json({ok:true}):fail()
      if(typeof payload.token!=='string'||!/^[a-f0-9]{64}$/.test(payload.token)||!Number.isSafeInteger(payload.expiresAt)||payload.expiresAt<=Date.now())return fail()
      access={token:payload.token,expiresAt:payload.expiresAt}
      return json({ok:true,expiresAt:access.expiresAt})
    }catch{return fail()}
  }
  return {handle,logout,hasSession}
}
module.exports={GUEST,transport,routes}
