import http from 'node:http'
import { isIP } from 'node:net'
import { ApiError, badRequest, slowDown, unavailable, digest } from './common.mjs'
import { identities } from './identity.mjs'
import { createBosh, MAX_BYTES } from './bosh.mjs'

// Un solo proxy inverso local y de confianza debe sobrescribir X-Real-IP.
// Nunca se interpreta X-Forwarded-For aportado por el usuario.
function sourceIp(req,proxy) {
  const raw = proxy ? req.headers['x-real-ip'] : req.socket.remoteAddress
  if(!isIP(raw))throw badRequest()
  if(isIP(raw)===4)return raw
  // Agrupar rotación de IPv6 por subred /64.
  const compressed=new URL('http://['+raw+']/').hostname.slice(1,-1)
  const [start,end]=compressed.split('::')
  const parts=start?start.split(':'):[], tail=end?end.split(':'):[]
  return parts.concat(Array(8-parts.length-tail.length).fill('0'),tail).slice(0,4).join(':')
}
function limiter(now) {
  const buckets=new Map()
  return function limit(key,max){
    const ts=now(), bucket=buckets.get(key)
    if(!bucket || bucket.until<=ts) {
      if(buckets.size>=4096) {
        for(const [id,entry] of buckets) if(entry.until<=ts)buckets.delete(id)
        if(buckets.size>=4096)throw slowDown()
      }
      buckets.set(key,{n:1,until:ts+10_000})
    } else if(++bucket.n>max)throw slowDown()
  }
}
async function body(req,limit) {
  if(Number(req.headers['content-length']||0)>limit)throw new ApiError(413,'Contenido demasiado grande.')
  const chunks=[]
  let size=0
  for await(const data of req.iterator({destroyOnReturn:false})) {
    if((size+=data.length)>limit)throw new ApiError(413,'Contenido demasiado grande.')
    chunks.push(data)
  }
  try{return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))}
  catch{throw badRequest()}
}
function asJson(text,fields){
  try{
    const data=JSON.parse(text)
    if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).length!==fields.length||
       !fields.every(k=>Object.hasOwn(data,k)&&typeof data[k]==='string'))throw badRequest()
    return data
  }catch{throw badRequest()}
}

export function createServer(config) {
  const now=config.now||Date.now
  const bosh=createBosh(now)
  const account=identities({...config,now,onRevoke:bosh.drop})
  const charge=limiter(now)
  const timer=setInterval(()=>{bosh.sweep();account.sweep()},15_000)
  timer.unref()
  const server=http.createServer({maxHeaderSize:8192,headersTimeout:8000,requestTimeout:15000},async(req,res)=>{
    res.setHeader('Cache-Control','private, no-store')
    res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'")
    res.setHeader('X-Content-Type-Options','nosniff')
    const json=(status,data)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
      res.end(JSON.stringify(data))
    }
    try {
      const path=req.url, headers=req.headers
      if(req.method!=='POST')throw new ApiError(405,'Usá POST.')
      if(!['/v1/code','/v1/verify','/v1/logout','/http-bind'].includes(path))
        throw new ApiError(404,'Ruta inexistente.')
      if('origin' in headers || ('sec-fetch-site' in headers && !['same-origin','none'].includes(headers['sec-fetch-site'])))
        throw new ApiError(403,'Solo se acepta el cliente de escritorio.')
      if('content-encoding' in headers)throw badRequest()
      const ip=sourceIp(req,config.proxy)
      const type=headers['content-type']?.split(';')[0].trim().toLowerCase()
      if(path==='/http-bind'||path==='/v1/logout') {
        let session
        try {session=account.auth(headers.authorization)}
        catch(error){charge('unknown/'+digest(ip),30);throw error}
        if(path==='/v1/logout') {
          await body(req,256)
          return json(200,account.logout(headers.authorization))
        }
        if(!['text/xml','application/xml'].includes(type))throw new ApiError(415,'Se requiere XML.')
        charge('xmpp/'+session.hash,150)
        const raw=await body(req,MAX_BYTES)
        // Revalidar incluso si el token expiró o se revocó mientras llegaba el cuerpo.
        const result=bosh.exchange(account.auth(headers.authorization),raw)
        const xml=await result.text()
        res.writeHead(result.status,Object.fromEntries(result.headers))
        res.end(xml)
        return
      }
      const sending = path==='/v1/code'
      charge('auth/'+digest(ip),24)
      if(type!=='application/json')throw new ApiError(415,'Se requiere JSON.')
      const data=asJson(await body(req,512),sending?['phone']:['phone','code'])
      return json(200,sending?await account.code(data.phone,ip):await account.verify(data.phone,data.code,ip))
    } catch(error) {
      const api=error instanceof ApiError ? error : unavailable()
      if(!req.complete)res.setHeader('Connection','close')
      if(!res.headersSent)json(api.status,{error:api.message})
      else res.destroy()
    }
  })
  server.maxConnections=512
  server.setTimeout(18_000)
  server.on('close',()=>{clearInterval(timer);account.close()})
  return server
}
