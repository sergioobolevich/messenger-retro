import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../worker/index.js'
import {sqliteD1} from '../scripts/sqlite-d1.mjs'
const origin='https://retro.example.com'
const config={RETRO_ORIGIN:origin,ASSETS:{fetch:async()=>new Response('desktop')}}
test('Worker serves assets and only the configured BOSH origin',async()=>{
 const res=await worker.fetch(new Request(origin+'/index.html'),config)
 assert.equal(await res.text(),'desktop')
 assert.equal(res.headers.get('Referrer-Policy'),'no-referrer')
 assert.equal(res.headers.get('Cache-Control'),'no-cache')
 assert.equal((await worker.fetch(new Request('https://other.example/http-bind',{method:'POST'}),config)).status,403)
 assert.equal((await worker.fetch(new Request(origin+'/http-bind',{method:'POST'}),config)).status,503)
 assert.equal((await worker.fetch(new Request(origin+'/index.html',{method:'POST'}),config)).status,405)
})
test('Scheduled maintenance removes expired messages and sessions with no connected clients',async t=>{
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close())
 for(const name of ['0000_xmpp.sql','0001_channels.sql'])sql.exec(readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'))
 const now=Date.now();const add=sql.prepare("INSERT INTO xmpp_sessions(sid_hash,jid,rid,stage,step,presence,expires) VALUES(?, ?, 1,'auth','',NULL,?)")
 add.run('old','old-jid',now-1000);add.run('new','new-jid',now+180000)
 sql.prepare('INSERT INTO xmpp_messages(sender,mid,recipient,payload,created) VALUES(?,?,?,?,?)').run('old-jid','m','new-jid','opaque',now)
 let pending;await worker.scheduled({}, {DB:sqliteD1(sql)}, {waitUntil:p=>{pending=p}});await pending
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM xmpp_sessions').get().n,1)
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM xmpp_messages').get().n,0)
})
