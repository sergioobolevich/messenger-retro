// Keep shared modules identical across clients.
import {readFile,writeFile} from 'node:fs/promises'
const root=new URL('../',import.meta.url)
for(const name of ['i18n.ts','editions.ts','firma.ts']){
 const source=await readFile(new URL('shared/'+name,root))
 for(const client of ['web/src/','desktop/mac/src/']) await writeFile(new URL(client+name,root),source)
}
console.log('Módulos compartidos sincronizados')
