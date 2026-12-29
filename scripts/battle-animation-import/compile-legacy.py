"""Compile safely decoded v21 Essentials visual data and selected graphics.
Usage: python compile-legacy.py DECODED_JSON GRAPHICS_DIRECTORY MOVES_JSON OUTPUT_DIRECTORY
Source: Gen 9 Move Animation Project, KRLW890 & Nut0066, Eevee Expo resource 1480.
"""
import json,sys,re,pathlib,hashlib,collections,concurrent.futures
from PIL import Image
data,graphics,moves,out=map(pathlib.Path,sys.argv[1:5])
out.mkdir(parents=True,exist_ok=True)
(out/'clips').mkdir(exist_ok=True);(out/'graphics').mkdir(exist_ok=True)
raw=json.loads(data.read_text());moves=json.loads(moves.read_text())
norm=lambda n:re.sub('[^a-z0-9]','',n.lower())
by_name={x['@name'].split(':',1)[1].lower():x for x in raw if x.get('@name','').startswith('Move:') and len(x.get('@array',[]))>1}
by_opp={x['@name'].split(':',1)[1].lower():x for x in raw if x.get('@name','').startswith('OppMove:') and len(x.get('@array',[]))>1}
files={f.stem.casefold():f for f in graphics.glob('*.png')}
asset_map={};missing=set()
def visual(name):
 if not name:return None
 key=pathlib.Path(name).stem.casefold()
 aliases={'pras- darkness bg':'pras- black bg','pras- giga impact opp bg':'pras- giga impact bg','pras- sketch and lick':'pras- sketch + lick','uwu':'pras- petal bg'}
 if key=='pras- white bg':return None # use a colour plane for the absent plain screen
 key=aliases.get(key,key)
 f=files.get(key)
 if not f:missing.add(name);return None
 if key not in asset_map:asset_map[key]={'file':f,'id':hashlib.sha256(f.name.encode()).hexdigest()[:16]}
 return asset_map[key]['id']
def clamp(v,d=0,lo=-10000,hi=10000):
 if not isinstance(v,(int,float)):return d
 return max(lo,min(hi,round(v)))
def cel(c,i):
 if not c or len(c)<27 or c[6]!=1:return None
 # index, x,y, pattern, zoom x/y, angle, mirror, opacity, blend, RGBA, priority, focus, tone
 return [i,clamp(c[0]),clamp(c[1]),clamp(c[7]),clamp(c[2],100,0,1000),clamp(c[11],100,0,1000),clamp(c[3]),int(bool(c[4])),clamp(c[8],255,0,255),clamp(c[5],0,0,2),*[clamp(c[k],0,0,255) for k in range(12,16)],clamp(c[25],1,0,3),clamp(c[26],4,1,4),*[clamp(c[k],0,-255,255) for k in range(16,20)]]
def compile_clip(x):
 sheet=visual(x.get('@graphic'));frames=[]
 for frame in x['@array'][:600]:
  frames.append([c for i,cell in enumerate(frame[:60]) if (c:=cel(cell,i)) is not None and (c[3]<0 or sheet)])
 timings=[]
 for t in x.get('@timing',[]):
  kind=t.get('@timingType')
  if kind not in [1,2,3,4]:continue
  # No audio metadata, scripts or arbitrary filenames are emitted.
  timings.append([kind,clamp(t.get('@frame'),0,0,600),clamp(t.get('@duration'),0,0,600),visual(t.get('@name')) if kind in (1,3) else None,*[t.get('@'+k) if isinstance(t.get('@'+k),(int,float)) else None for k in ['bgX','bgY','opacity','colorRed','colorGreen','colorBlue','colorAlpha']]])
 return {'sheet':sheet,'hue':clamp(x.get('@hue'),0,0,360),'fps':20,'frames':frames,'planes':timings}
# 18 types × power/speed/tech. Status, healing, and custom variants receive further overrides below.
trio={
'normal':['bodyslam','quickattack','swift'],'fire':['fireblast','flamecharge','willowisp'],'water':['hydropump','aquajet','waterpulse'],'electric':['thunder','spark','thundershock'],'grass':['woodhammer','razorleaf','magicalleaf'],'ice':['blizzard','iceshard','icywind'],'fighting':['closecombat','machpunch','aurasphere'],'poison':['gunkshot','poisonjab','sludgebomb'],'ground':['earthquake','mudshot','mudslap'],'flying':['bravebird','wingattack','gust'],'psychic':['psychic','psycho cut','psybeam'],'bug':['megahorn','furycutter','strugglebug'],'rock':['stoneedge','rockthrow','ancientpower'],'ghost':['shadowball','shadowsneak','hex'],'dragon':['dragonrush','dragonclaw','dragonpulse'],'dark':['crunch','bite','darkpulse'],'steel':['ironhead','bulletpunch','flashcannon'],'fairy':['moonblast','fairywind','dazzlinggleam']}
trio={k:[norm(v) for v in vs] for k,vs in trio.items()}
# Explicit thematic choices for originals and canonical moves absent from this source.
overrides={
'slow-strike':'pound','mighty-charge':'takedown','accidental-tap':'tackle','cunning-trap':'spiderweb','play-dumb':'confide','leek-spin':'swordsdance','tera-blast':'terablast','veevee-volley':'lastresort',
'blazing-torque':'flamewheel','sizzly-slide':'flamecharge','bubble-guard':'protect','sea-breeze':'aquaring','bouncy-bubble':'bubblebeam','splishy-splash':'surf','storm-cloud':'raindance','zippy-zap':'spark','buzzy-buzz':'thunderbolt','pika-papow':'discharge','protective-pollen':'aromatherapy','ivy-cudgel':'woodhammer','sappy-seed':'leechseed','freezy-frost':'icebeam','combat-torque':'closecombat','swift-poison':'poisonsting','noxious-torque':'poisonjab','mirror-wing':'mirrorcoat','floaty-fall':'fly','glitzy-glow':'psybeam','shed':'refresh','rock-shield':'wideguard','wave-breaker':'rockslide','baddy-bad':'darkpulse','wicked-torque':'crunch','hard-press':'heavy slam','magical-torque':'playrough','sparkly-swirl':'aromatherapy',
'quickstep-jab':'quickattack','whirring-pounce':'tackle','skittering-combo':'furyswipes','fleet-foot-feint':'feint','ribbon-rush':'doubleedge','windup-whirl':'agility',
'cinder-skate':'flamecharge','flare-dart':'ember','sparkcoal-flurry':'flamethrower','blazebreaker-dash':'flareblitz','hearthrush':'heatcrash','flashforge-kick':'blazekick','banked-embers':'sunnyday',
'ripple-skip':'aquajet','undertow-flick':'watergun','sprayline-barrage':'bubblebeam','current-cutter':'razorshell','breakwater-sprint':'wavecrash','tideline-recovery':'aquaring',
'voltskip':'spark','arc-snap':'thundershock','coilflash-rattle':'shockwave','switchback-spark':'voltswitch','thunderclap-lunge':'wildcharge','livewire-rhythm':'charge',
'leafskip':'razorleaf','briar-flick':'vinewhip','tendril-tap-dance':'bulletseed','sunfleck-swerve':'magicalleaf','thorntrail-dash':'seedbomb','pollen-pulse':'megadrain',
'snowheel':'iceshard','frostline-cut':'icepunch','hailpin-swarm':'iciclespear','glacier-skate':'icebeam','whiteout-ricochet':'avalanche','snowmelt-siphon':'icebeam','stillwinter-focus':'mist',
'heel-turn-strike':'machpunch','crossstep-blow':'karatechop','rapid-reprisal':'revenge','sash-breaker':'brickbreak','ringstep-combination':'armthrust','corner-cut-palm':'forcepalm','breath-before-impact':'focusenergy',
'venom-skip':'poisonsting','needle-drift':'poisonjab','toxin-tick-tock':'toxic','caustic-cutback':'acid','spiteful-sidestep':'venoshock','alkaloid-ambush':'sludgewave','venomous-vigil':'acidarmor',
'dust-devil-dart':'mudshot','scree-skipper':'mudslap','sandspur-scramble':'sandattack','faultline-feint':'bulldoze','grit-runner':'highhorsepower','shifting-scree':'stompingtantrum','quiet-before-quake':'sandstorm',
'updraft-flick':'gust','tailwind-tap':'wingattack','featherline-flurry':'aircutter','crosswind-cutover':'aerialace','cloudbreak-dive':'bravebird','featherweight-focus':'tailwind','galehook':'airslash',
'mindskip':'psybeam','thought-thread':'confusion','afterimage-orbit':'extrasensory','lucid-lunge':'zenheadbutt','synapse-skipper':'dreameater','still-mind-surge':'calmmind',
'wingcase-wink':'strugglebug','silkline-sting':'stringshot','chitin-chatter':'pinmissile','nectar-nudge':'leechlife','molt-and-move':'bugbite','needlewing-surge':'xscissor','pupal-poise':'harden',
'pebble-skip':'rockthrow','shard-swerve':'rockblast','gravel-gallop':'rockblast','strata-switch':'rocktomb','basalt-breakdance':'rockslide','quartz-quickdraw':'powergem','stone-skip-stance':'rockpolish',
'phantom-prance':'shadowsneak','wisp-whip':'astonish','afterglow-flurry':'nightshade','haunt-and-hasten':'shadowclaw','shade-step-siphon':'dreameater','graveyard-gallop':'phantomforce','lantern-lull':'confuseray',
'scale-skip':'dragonbreath','ripplewing-rapier':'dragonclaw','coilcrest-flurry':'twister','skyline-serpent':'dragonrush','dragonfly-cutback':'dragontail','tailwind-talon':'breaking swipe','hatchling-haste':'dragondance',
'shadow-skip':'assurance','blindside-bite':'bite','nightfall-flicker':'snarl','moonless-cutover':'nightslash','blackout-barrage':'darkpulse','last-light-lunge':'foulplay','quiet-ambition':'nastyplot',
'tin-toe-tackle':'metalclaw','hinge-hustle':'bulletpunch','needle-nut-rush':'mirrorshot','alloy-arcade':'ironhead','magnet-ricochet':'magnetbomb','gearshift-glint':'geargrind','polished-patience':'shiftgear',
'glimmer-skip':'fairywind','petal-prism-poke':'disarmingvoice','wishwhirl':'dazzlinggleam','moonbeam-misdirect':'moonblast','sugarplum-switch':'playrough','softglow-salve':'wish',
}
def fallback(m):
 typ=m.get('type','normal')
 if typ not in trio:typ='normal'
 if m.get('target')=='self' or not m.get('damage'):
  if m.get('heal'):return 'recover'
  return 'agility' if m.get('stance')=='speed' else 'protect'
 return trio[typ][['power','speed','tech'].index(m['stance']) if m['stance'] in ['power','speed','tech'] else 2]
manifest={'source':'Gen 9 Move Animation Project (2024-08-09)','moves':{},'stances':{},'clips':{}}
wanted=set()
def choose(ref,default='tackle'):
 ref=norm(ref)
 return ref if ref in by_name else norm(default) if norm(default) in by_name else 'tackle'
for m in moves:
 id=m['id'];direct=next((n for n in [norm(id),norm(m['name'])] if n in by_name),None)
 selected=direct or choose(overrides.get(id,fallback(m)),fallback(m))
 manifest['moves'][id]={'clip':selected,'match':'direct' if direct else 'adapted'}
 wanted.add(selected)
for typ,vs in trio.items():
 for stance,ref in zip(['power','speed','tech'],vs):
  selected=choose(ref);manifest['stances'][typ+':'+stance]=selected;wanted.add(selected)
for id in sorted(wanted):
 x=by_name[id];compiled={'format':'legacy','player':compile_clip(x)}
 if id in by_opp:compiled['opponent']=compile_clip(by_opp[id])
 filename=id+'.json';(out/'clips'/filename).write_text(json.dumps(compiled,separators=(',',':')))
 manifest['clips'][id]=filename
def convert(entry):
 key,v=entry
 if (out/'graphics'/(v['id']+'.webp')).exists():return v['id']
 im=Image.open(v['file']);im.load()
 if im.width*im.height>35_000_000:raise ValueError('Image too large')
 im.convert('RGBA').save(out/'graphics'/(v['id']+'.webp'),lossless=True,method=3)
 return v['id']
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:list(ex.map(convert,asset_map.items()))
(out/'manifest.json').write_text(json.dumps(manifest,separators=(',',':')))
print('Move mappings',collections.Counter(x['match'] for x in manifest['moves'].values()),'stances',len(manifest['stances']),'unique clips',len(wanted),'graphics',len(asset_map),'missing graphic names',len(missing),sorted(missing),flush=True)
