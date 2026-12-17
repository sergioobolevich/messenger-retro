// Cloudflare Worker entry point. Static files and BOSH use the same HTTPS origin.
import {xmpp,purgeExpired} from './xmpp.js'
export default {
  async fetch(request,env){
    const url=new URL(request.url)
    if(url.pathname==='/http-bind'){
      // Explicit allowlist also prevents a second, unintended hostname being used
      // as an independent channel namespace over the same database.
      if(url.origin!==env.RETRO_ORIGIN)return new Response('Origin not configured',{status:403,headers:{'Cache-Control':'no-store'}})
      if(!env.DB)return new Response('Database unavailable',{status:503,headers:{'Cache-Control':'no-store'}})
      return xmpp(request,env.DB)
    }
    if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}})
    const asset=await env.ASSETS.fetch(request)
    const headers=new Headers(asset.headers)
    headers.set('X-Content-Type-Options','nosniff')
    headers.set('Referrer-Policy','no-referrer')
    headers.set('Permissions-Policy','camera=(self), microphone=(self), geolocation=()')
    if(url.pathname==='/' || url.pathname.endsWith('.html') || url.pathname.endsWith('.js'))headers.set('Cache-Control','no-cache')
    return new Response(asset.body,{status:asset.status,statusText:asset.statusText,headers})
  },
  async scheduled(_event,env,ctx){ctx.waitUntil(purgeExpired(env.DB))}
}
