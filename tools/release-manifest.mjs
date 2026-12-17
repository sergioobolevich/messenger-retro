import {verify,createHash} from 'node:crypto'
const MAX=64*1024
const known=new Set(['windows-x64','macos-arm64','android','web'])
export function compareVersions(a,b){
 if(![a,b].every(v=>typeof v==='string'&&/^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/.test(v)))throw Error('Invalid version')
 const x=a.split('.').map(Number),y=b.split('.').map(Number)
 for(let i=0;i<3;i++)if(x[i]!==y[i])return Math.sign(x[i]-y[i]);return 0
}
// Trust comes from an independently pinned Ed25519 key, never from a key in the feed.
export function verifiedCandidate({bytes,signature,publicKey,platform,installedVersion,downloadOrigin}){
 if(!Buffer.isBuffer(bytes)||bytes.length>MAX||!Buffer.isBuffer(signature)||signature.length!==64||publicKey.asymmetricKeyType!=='ed25519'||!verify(null,bytes,publicKey,signature))throw Error('Invalid signature')
 const manifest=JSON.parse(bytes.toString('utf8'))
 if(manifest.schema!==1||!known.has(platform)||!Array.isArray(manifest.artifacts))throw Error('Invalid manifest')
 const matches=manifest.artifacts.filter(a=>a.platform===platform);if(matches.length!==1)throw Error('Missing or duplicate platform')
 const artifact=matches[0];if(compareVersions(artifact.version,installedVersion)<=0)return null
 const url=new URL(artifact.url),allowed=new URL(downloadOrigin)
 if(url.protocol!=='https:'||allowed.protocol!=='https:'||url.origin!==allowed.origin||url.username||url.password||url.hash||!/^[0-9a-f]{64}$/.test(artifact.sha256)||!Number.isSafeInteger(artifact.bytes)||artifact.bytes<=0)throw Error('Invalid artifact')
 return Object.freeze({platform,version:artifact.version,url:url.href,sha256:artifact.sha256,bytes:artifact.bytes})
}
export function verifyArtifact(candidate,bytes){return Buffer.isBuffer(bytes)&&bytes.length===candidate.bytes&&createHash('sha256').update(bytes).digest('hex')===candidate.sha256}
