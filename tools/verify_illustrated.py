"""Inspect original PNG atlases and produce runtime metadata; source pixels are never changed.
Run: python tools/verify_illustrated.py (requires Pillow).
"""
from pathlib import Path
from PIL import Image
from statistics import median
import hashlib,json
root=Path(__file__).resolve().parents[1]/'public/assets/illustrated'
races={
 'ironjaw':{'name':'Ironjaw Raiders','height':2.95},
 'stonewall':{'name':'Stonewall Guard','height':2.25},
 'silverwind':{'name':'Silverwind Falcons','height':2.78},
 'scrapheap':{'name':'Scrapheap Lunatics','height':1.9},
 'redhorn':{'name':'Redhorn Stampede','height':3.3},
 'graveyard':{'name':'Graveyard Royals','height':2.75}
}
idle=['S','SE','E','NE','N','NW','W','SW']
action=['run_E_A','run_E_B','run_W_A','run_W_B','run_S_A','run_S_B','run_N_A','run_N_B','throw_windup_E','throw_release_E','tackle_E','stagger_E']
def inspect(p,cols,rows,labels):
 im=Image.open(p);assert im.mode=='RGBA',(p,im.mode)
 w,h=im.size
 alpha=im.getchannel('A')
 hist=alpha.histogram()
 assert hist[0]>0.25*w*h,(p,'background not adequately transparent')
 result={}
 for i,name in enumerate(labels):
  c,r=i%cols,i//cols
  x0,x1=round(c*w/cols),round((c+1)*w/cols)
  y0,y1=round(r*h/rows),round((r+1)*h/rows)
  # read-only temporary alpha mask used only to measure art; no edited PNG written
  a=alpha.crop((x0,y0,x1,y1))
  bbox=a.point(lambda v:255 if v>=200 else 0).getbbox()
  assert bbox is not None,(p,name)
  bx0,by0,bx1,by1=bbox
  assert bx1-bx0>30 and by1-by0>30,(p,name,bbox)
  frame={'cell':[x0,y0,x1-x0,y1-y0],
         'opaqueBounds':[bx0,by0,bx1-bx0,by1-by0],
         'anchor':[round((x1-x0)/2,2),by1],
         'sourceIndex':i}
  result[name]=frame
 return {'file':p.relative_to(root).as_posix(),'imageSize':[w,h],'grid':[cols,rows],
         'alphaCutoffRecommended':.5,'frames':result}
data={'version':2,'coordinateSystem':'integer pixels from top-left; cell=[x,y,width,height]; anchor=[x,y] relative to cell; opaqueBounds=[x,y,width,height] relative to cell',
 'directions':'camera-relative, S faces viewer, E faces screen right, N faces away, W faces screen left; clockwise ordering of idle grid',
 'teams':{},'terrain':{'file':'environment/terrain-atlas.png','imageSize':[1536,1024],'tiles':{'iron-pit':[0,0,512,512],'great-forge':[512,0,512,512],'silverbough':[1024,0,512,512],'boneyard':[0,512,512,512],'scrapheap-bowl':[512,512,512,512],'redhorn-coliseum':[1024,512,512,512]}},
 'menuArt':{'keyArt':'ui/key-art.png','teamLineup':'ui/team-lineup.png'},
 'limitations':['Atlases are sparse hand-illustrated key poses, not continuous skeletal animation or full 8-direction animated runs.','Run loop uses two key poses per four cardinal directions; map diagonals to nearest cardinal with hysteresis.','Throw/tackle/stagger are right-facing poses; mirror for left-facing when necessary.','Individual character scale and pivot can be tuned after game playtesting, and texture atlas tiles are not proven seamless.']}
for race,props in races.items():
 i=inspect(root/'characters'/f'{race}-idle.png',4,2,idle)
 a=inspect(root/'characters'/f'{race}-action.png',4,3,action)
 idleH=median(x['opaqueBounds'][3] for x in i['frames'].values())
 runH=median(a['frames'][x]['opaqueBounds'][3] for x in action[:8])
 data['teams'][race]={**props,'idle':i,'action':a,'idlePixelsPerUnit':round(idleH/props['height'],4),'actionPixelsPerUnit':round(runH/props['height'],4),'runSequences':{'E':['run_E_A','run_E_B'],'W':['run_W_A','run_W_B'],'S':['run_S_A','run_S_B'],'N':['run_N_A','run_N_B']}}
# The generated minotaur's second attempted W pose actually points right:
# preserve the art and provide a safe left-facing mirrored E_B alternative.
data['teams']['redhorn']['runSequences']['W']=['run_W_A',{'frame':'run_E_B','mirrorX':True}]
data['teams']['redhorn']['action']['frames']['run_W_B']['note']='Faces right; not a valid west-facing run. Use mirrored run_E_B fallback.'
for p in [root/'environment/terrain-atlas.png',root/'ui/key-art.png',root/'ui/team-lineup.png']:
 assert p.is_file()
 assert Image.open(p).size[0]>1000
assert Image.open(root/'environment/terrain-atlas.png').size==(1536,1024)
data['files']=[{'path':p.relative_to(root).as_posix(),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'size':list(Image.open(p).size)} for p in sorted(root.rglob('*.png'))]
(root/'atlas.json').write_text(json.dumps(data,indent=2)+'\n')
print(f"Validated {len(data['files'])} PNG files, {len(races)*len(idle)} idle slots and {len(races)*len(action)} action slots.")
