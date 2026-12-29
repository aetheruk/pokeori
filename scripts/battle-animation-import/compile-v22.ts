/** Compile individually selected, visual-only V22 files into the lazy clip catalogue. */
import { mkdir, readFile, writeFile, copyFile, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { parseV22 } from '../../src/utilities/battle/animation-compat/essentials-v22'

const [source, graphics, output] = process.argv.slice(2)
if (!source || !graphics || !output) throw new Error('Usage: compile-v22.ts SOURCE GRAPHICS OUTPUT')
const manifest = JSON.parse(await readFile(resolve(output,'manifest.json'),'utf8'))
const names = ['Flamethrower','Quick Attack','Dragon Pulse','Agility','Thunder Shock','Water Gun','Surf']
const frameWidths:Record<string,number> = {'hit':128,'electricity 1':64,'wave 1':126,'wave 2':126}
await mkdir(resolve(output,'v22'),{recursive:true})
for (const name of names) {
  const clips = parseV22(await readFile(resolve(source,name+'.txt'),'utf8'))
  if(!clips.length||clips.some(c=>c.unsupported.length)) throw new Error('Unsupported animation: '+name)
  const assetMeta:Record<string,{file:string;frameWidth?:number}>={}
  for(const clip of clips) for(const t of clip.tracks){
    const graphic=t.properties.Graphic
    if(!graphic||graphic==='USER'||graphic==='TARGET')continue
    const file=createHash('sha256').update(graphic).digest('hex').slice(0,16)+'.png'
    const id='v22-'+file.slice(0,-4)
    await copyFile(resolve(graphics,graphic+'.png'),resolve(output,'v22',file))
    assetMeta[id]={file,frameWidth:frameWidths[graphic]}
    t.properties.Graphic=id
  }
  const id=clips[0].id.toLowerCase()
  const filename=id+'-v22.json'
  await writeFile(resolve(output,'clips',filename),JSON.stringify({format:'v22',player:clips.find(c=>!c.opponent),opponent:clips.find(c=>c.opponent),assets:assetMeta}))
  const previous=manifest.clips[id]
  if(previous && previous!==filename)await unlink(resolve(output,"clips",previous)).catch(()=>{})
  manifest.clips[id]=filename
}
await writeFile(resolve(output,'manifest.json'),JSON.stringify(manifest))
