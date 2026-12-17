import {test} from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync,sign,createHash} from 'node:crypto'
import {verifiedCandidate,verifyArtifact,compareVersions} from './release-manifest.mjs'
const keys=generateKeyPairSync('ed25519')
const payload=Buffer.from('demo installer bytes')
const artifact={platform:'android',version:'0.1.4',url:'https://downloads.example/retro.apk',sha256:createHash('sha256').update(payload).digest('hex'),bytes:payload.length}
function request(art=artifact){const bytes=Buffer.from(JSON.stringify({schema:1,artifacts:[art]}));return {bytes,signature:sign(null,bytes,keys.privateKey),publicKey:keys.publicKey,platform:'android',installedVersion:'0.1.3',downloadOrigin:'https://downloads.example'}}
test('A valid signed newer candidate is recognized; exact binary bytes required',()=>{const a=verifiedCandidate(request());assert.equal(a.version,'0.1.4');assert.equal(verifyArtifact(a,payload),true);assert.equal(verifyArtifact(a,Buffer.from('tampered')),false);assert.equal(compareVersions('0.10.0','0.2.0'),1)})
test('Modified, unsigned, duplicate, downgraded or foreign-origin manifests are rejected or ignored',()=>{let r=request();r.bytes=Buffer.concat([r.bytes,Buffer.from(' ')]);assert.throws(()=>verifiedCandidate(r),/signature/);assert.throws(()=>verifiedCandidate({...request(),signature:Buffer.alloc(64)}),/signature/);assert.equal(verifiedCandidate(request({...artifact,version:'0.1.2'})),null);assert.throws(()=>verifiedCandidate(request({...artifact,url:'https://other.example/a'})),/artifact/);assert.throws(()=>verifiedCandidate(request({...artifact,url:'http://downloads.example/a'})),/artifact/)})
