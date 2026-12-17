import { createServer } from './server.mjs'
import { twilioProvider } from './verify.mjs'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

process.umask(0o077)
const env=process.env
const port=Number(env.PORT||8787)
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Puerto inválido.')
const dir=resolve(env.IDENTITY_DIR||'./data')
mkdirSync(dir,{recursive:true,mode:0o700})
const server=createServer({
  secret:env.IDENTITY_KEY,
  database:resolve(dir,'accounts.sqlite'),
  provider:twilioProvider(env),
  dailyBudget:Number(env.SMS_DAILY_LIMIT),
  prefixes:(env.SMS_PREFIXES||'').split(',').map(s=>s.trim()),
  proxy:env.TRUST_LOCAL_PROXY==='yes',
})
server.listen(port,'127.0.0.1',()=>console.log('Mensajero verificado en 127.0.0.1:'+port))
for(const sig of ['SIGTERM','SIGINT'])process.once(sig,()=>server.close())
