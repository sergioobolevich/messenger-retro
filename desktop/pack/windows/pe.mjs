// Keep the official Electron binary code. Set the app icon and file metadata before packaging.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {NtExecutable,NtExecutableResource} from 'pe-library'
import {Resource,Data} from 'resedit'
const [source,target,ico,v]=process.argv.slice(2)
const app='Messenger Retro'
const executable=NtExecutable.from(readFileSync(source))
const resource=NtExecutableResource.from(executable)
const icons=Data.IconFile.from(readFileSync(ico)).icons.map(i=>i.data)
assert.equal(icons.length,7)
const groups=Resource.IconGroupEntry.fromEntries(resource.entries)
assert.equal(groups.length,1)
Resource.IconGroupEntry.replaceIconsForResource(resource.entries,groups[0].id,groups[0].lang,icons)
const [version]=Resource.VersionInfo.fromEntries(resource.entries)
const parts=v.split('.').map(Number)
version.setFileVersion(...parts,0,1033)
version.setProductVersion(...parts,0,1033)
const loc={lang:1033,codepage:1200}
version.setStringValues(loc,{
  CompanyName:app,FileDescription:app,InternalName:app+'.exe',OriginalFilename:app+'.exe',
  ProductName:app,FileVersion:v,ProductVersion:v
})
version.outputToResourceEntries(resource.entries)
resource.outputResource(executable)
const result=Buffer.from(executable.generate())
const again=NtExecutableResource.from(NtExecutable.from(result)).entries
assert.equal(Resource.IconGroupEntry.fromEntries(again)[0].icons.length,7)
const info=Resource.VersionInfo.fromEntries(again)[0].getStringValues(loc)
assert.equal(info.ProductName,app)
assert.equal(info.ProductVersion,v)
writeFileSync(target,result)
