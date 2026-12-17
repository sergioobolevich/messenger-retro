'use strict'
const path=require('node:path')
const {readFile}=require('node:fs/promises')
const {routes}=require('./transport.cjs')
const base=path.join(__dirname,'ui')
const CSP="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' data: blob:; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' data: blob:; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'none'; frame-src 'none'"
const mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',ttf:'font/ttf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',svg:'image/svg+xml',webm:'video/webm',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg'}
function protocolHandler(relay){
  return async req=>{
    try{
      const u=new URL(req.url)
      if(u.protocol!=='retro:'||u.host!=='client'||u.username||u.password||u.search)return new Response('',{status:403})
      const route=u.pathname==='/'?'/index.html':u.pathname
      if(routes.has(route))return relay.handle(route,req)
      if(req.method!=='GET')return new Response('',{status:405})
      const file=path.resolve(base,'.'+decodeURIComponent(route))
      const ext=path.extname(file).slice(1).toLowerCase()
      if(!file.startsWith(base+path.sep)||!Object.hasOwn(mime,ext))throw Error()
      const bytes=await readFile(file)
      const headers={'Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Type':mime[ext],'Referrer-Policy':'no-referrer'}
      const range=req.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
      if(range&&/^(audio|video)/.test(mime[ext])){
        const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1
        if(start>end)return new Response('',{status:416})
        return new Response(bytes.subarray(start,end+1),{status:206,headers:{...headers,'Accept-Ranges':'bytes','Content-Range':`bytes ${start}-${end}/${bytes.length}`}})
      }
      return new Response(bytes,{headers})
    }catch{return new Response('No disponible',{status:404})}
  }
}
module.exports={protocolHandler,CSP}
