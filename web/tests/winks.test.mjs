import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
const items=JSON.parse(await readFile(new URL('../wink-sources.json',import.meta.url)))
const base=new URL('../public/assets/',import.meta.url)
test('Quince guiños de MSN y un extra, sin Flash en la distribución',async()=>{
  assert.equal(items.length,16)
  assert.equal(new Set(items.map(i=>i.id)).size,16)
  assert.equal((await readdir(base,{recursive:true})).some(f=>/\.swf$/i.test(f)),false)
  for(const {id,files} of items){
    for(const [path,sha] of Object.entries(files)){
      const data=await readFile(new URL(path,base))
      assert.equal(createHash('sha256').update(data).digest('hex'),sha,id)
      if(path.endsWith('webm')) assert.equal(data.readUInt32BE(0),0x1a45dfa3)
      if(path.endsWith('.mp3')) assert.ok(data.length>512)
    }
  }
})
test('Las animaciones locales solo incluyen datos gráficos y pistas válidas',async()=>{
  for(const {id} of items.slice(0,15)){
    const data=JSON.parse(await readFile(new URL('winks/'+id+'.json',base)))
    assert.deepEqual(Object.keys(data).sort(),['fps','frames','images','rect','shapes','sprites'])
    assert.ok(data.fps>0&&data.frames.length>=data.fps)
    for(const track of [data.frames,...Object.values(data.sprites)]){
      for(const frame of track) for(const [,k,m] of frame){
        assert.ok(data.shapes[k]||data.sprites[k],id+' '+k)
        assert.equal(m.length,6)
        assert.ok(m.every(Number.isFinite))
      }
    }
    for(const [jpeg,content,alpha] of Object.values(data.images)){
      const raw=Buffer.from(content,'base64')
      if(jpeg){
        assert.equal(raw.readUInt16BE(0),0xffd8)
        assert.equal(raw.includes(Buffer.from('ffd9ffd8','hex')),false)
        assert.equal(Buffer.from(alpha,'base64').readUInt32BE(0),0x89504e47)
      }else assert.equal(raw.readUInt32BE(0),0x89504e47)
    }
  }
})
