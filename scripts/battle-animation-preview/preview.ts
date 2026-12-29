import { parseV22, sampleV22, type Anchor, type Animation } from '../../src/utilities/battle/animation-compat/essentials-v22'
import { AnimationCanvas, type VisualAsset } from '../../src/utilities/battle/animation-compat/canvas'
const canvas=document.querySelector('canvas')!
const ctx=canvas.getContext('2d')!
const files=['Quick Attack','Flamethrower','Dragon Pulse','Agility','Thunder Shock','Water Gun','Surf']
const assets=new Map<string,VisualAsset>()
const clips=new Map<string,Animation[]>()
const fetchImage=async(name:string,url:string,frameWidth?:number,frameHeight?:number)=>{
  const image=new Image();image.src=url;await image.decode()
  assets.set(name,{image,width:image.naturalWidth,height:image.naturalHeight,frameWidth,frameHeight})
}
const setup=async()=>{
  for(const name of files){
    const text=await fetch('/sources/'+encodeURIComponent(name)+'.txt').then(r=>r.text())
    clips.set(name,parseV22(text))
  }
  const graphics=new Set([...clips.values()].flatMap(cs=>cs.flatMap(c=>c.tracks.map(t=>t.properties.Graphic))).filter(g=>g&&g!=='USER'&&g!=='TARGET'))
  await Promise.all([...graphics].map(g=>fetchImage(g,'/sprites/'+g.split('/').map(encodeURIComponent).join('/')+'.png',
    ({'hit':128,'electricity 1':64,'wave 1':126,'wave 2':126} as Record<string,number>)[g])))
  await Promise.all(['6','25','9','94','149','12','133','65','3','78'].flatMap(id=>['front','back'].map(side=>fetchImage(side+id,'/pokemon/'+side+'/'+id+'.avif'))))
  await fetchImage('bg','/background.avif')
}
type Mon={id:string;name:string;anchor:Anchor;hp:number;player:boolean;size:number}
type Shot={move:string;user:Mon;target:Mon;others?:Mon[];duration:number;impact:number;damage:number}
const player=(id:string,name:string,x=126,y=260,size=138):Mon=>({id,name,anchor:{x,y},hp:100,player:true,size})
const enemy=(id:string,name:string,x=382,y=134,size=122):Mon=>({id,name,anchor:{x,y},hp:100,player:false,size})
const shots:Shot[]=[
  {move:'Flamethrower',user:player('6','Charizard'),target:enemy('3','Venusaur'),duration:1.65,impact:0.44,damage:74},
  {move:'Quick Attack',user:player('133','Eevee'),target:enemy('65','Alakazam'),duration:0.92,impact:0.43,damage:26},
  {move:'Dragon Pulse',user:player('149','Dragonite'),target:enemy('9','Blastoise'),duration:1.68,impact:0.54,damage:51},
  {move:'Agility',user:player('25','Pikachu'),target:enemy('65','Alakazam'),duration:1.1,impact:1,damage:0},
  {move:'Thunder Shock',user:enemy('25','Pikachu'),target:player('9','Blastoise'),duration:1.25,impact:0.32,damage:47},
  {move:'Water Gun',user:player('9','Blastoise',125,256,108),target:enemy('78','Rapidash',393,140,103),
    others:[player('133','Eevee',240,294,96),enemy('94','Gengar',292,99,91)],duration:1.35,impact:0.37,damage:58},
  {move:'Surf',user:player('9','Blastoise'),target:enemy('78','Rapidash'),duration:1.7,impact:0.64,damage:84},
]
const width=512,height=384,stageTop=92
function asset(name:string){return assets.get(name)}
function rounded(x:number,y:number,w:number,h:number,r:number,fill:string){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function label(t:string,x:number,y:number,size:number,color='#293532',align:CanvasTextAlign='left',weight=600){ctx.font=weight+' '+size+'px Arial';ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(t,x,y)}
function hud(mon:Mon,x:number,y:number,hp:number,align:CanvasTextAlign='left',small=false){
  const w=small?168:206
  rounded(x,y,w,small?45:57,10,'rgba(21,32,30,.88)')
  label(mon.name,x+12,y+19,small?14:17,'#fff')
  label('Lv. 50',x+w-10,y+19,small?11:13,'#d4e3df','right',500)
  rounded(x+12,y+27,w-24,small?7:9,5,'#52635e')
  rounded(x+12,y+27,(w-24)*Math.max(0,hp)/100,small?7:9,5,hp<30?'#db6955':hp<55?'#e1bd63':'#63c9a0')
  if(!small)label(Math.round(hp)+' / 100',x+w-12,y+49,11,'#e5edeb','right',500)
}
const renderer = new AnimationCanvas(ctx, asset)
function drawShot(index:number,elapsed:number){
  const shot=shots[index],all=[shot.user,shot.target,...(shot.others??[])]
  const active=elapsed>=0&&elapsed<=shot.duration
  const clip=clips.get(shot.move)!.find(c=>c.opponent===!shot.user.player)??clips.get(shot.move)![0]
  const progress=Math.max(0,Math.min(1,elapsed/shot.duration))
  const f=progress*clip.frames
  const frame=active?sampleV22(clip,f,shot.user.anchor,shot.target.anchor,!shot.user.player):{user:{...shot.user.anchor,tint:'00000000',opacity:1},target:{...shot.target.anchor,tint:'00000000',opacity:1},particles:[]}
  assets.set('USER',assets.get((shot.user.player?'back':'front')+shot.user.id)!)
  assets.set('TARGET',assets.get((shot.target.player?'back':'front')+shot.target.id)!)
  ctx.fillStyle='#f5f5f5';ctx.fillRect(0,0,512,1024)
  label('9:41',35,45,25);label('●●●  100%',480,45,18,'#293532','right')
  ctx.save();ctx.translate(0,stageTop);ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip()
  ctx.fillStyle='#273531';ctx.fillRect(0,0,width,height)
  ctx.globalAlpha=.55;ctx.drawImage(asset('bg')!.image,0,0,width,height);ctx.globalAlpha=1
  const render=new AnimationCanvas(ctx,asset)
  for(const p of frame.particles.filter(p=>p.background))render.particle(p)
  for(const mon of all){
    ctx.fillStyle='rgba(0,0,0,.23)';ctx.beginPath();ctx.ellipse(mon.anchor.x,mon.anchor.y+mon.size*.35,mon.size*.39,10,0,0,Math.PI*2);ctx.fill()
  }
  for(const p of frame.particles.filter(p=>!p.background&&p.z<0))render.particle(p)
  for(const mon of [...all].sort((a,b)=>a.anchor.y-b.anchor.y)){
    const pose=mon===shot.user?frame.user:mon===shot.target?frame.target:{...mon.anchor,tint:'00000000',opacity:1}
    render.actor((mon.player?'back':'front')+mon.id,pose,mon.size)
  }
  for(const p of frame.particles.filter(p=>!p.background&&p.z>=0))render.particle(p)
  const hit=Math.max(0,Math.min(1,(progress-shot.impact)*5))
  const targetHp=elapsed<0?100:100-shot.damage*hit
  const enemies=all.filter(m=>!m.player),players=all.filter(m=>m.player)
  enemies.forEach((mon,i)=>hud(mon,enemies.length===1?286:18+i*299,16,mon===shot.target?targetHp:100,'right',enemies.length>1))
  players.forEach((mon,i)=>hud(mon,players.length===1?20:18+i*299,players.length===1?315:328,mon===shot.target?targetHp:100,'left',players.length>1))
  if(active&&shot.damage>0&&progress>=shot.impact&&progress<shot.impact+.34){
    label('-'+shot.damage,shot.target.anchor.x,shot.target.anchor.y-40-36*hit,26,'#fff','center',700)
  }
  ctx.restore()
  rounded(20,493,472,82,14,'#fff')
  label(shot.user.name+' used '+shot.move+'!',256,528,22,'#293532','center',700)
  label(shot.damage===0?'Speed rose sharply!':elapsed>=shot.duration?'The attack hit!':'',256,554,15,'#287f7a','center')
  // Preview controls, based on Pokeori's restrained mobile visual language.
  rounded(20,606,472,60,12,'#293532'); label('Attack',256,644,24,'#fff','center')
  for(const [i,t] of ['Stance','Items','Switch'].entries()){rounded(20+i*160,684,150,58,12,'#fff');label(t,95+i*160,720,20,'#293532','center')}
  label('Animation compatibility preview',256,812,16,'#6b6f6d','center',500)
  label('Visual-only · silent',256,836,13,'#6b6f6d','center',500)
  return {count:frame.particles.length,unsupported:clip.unsupported,credit:clip.credit,frames:clip.frames}
}
Object.assign(window,{drawShot,shots,ready:setup()})
