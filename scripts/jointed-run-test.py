# Experiment, not used by the game: one jointed leg and two existing Redhorn upper bodies make an alternating
# eight-frame run. See docs/JOINTED-ANIMATION.md. Usage: python3 scripts/jointed-run-test.py <output folder>
import json,math,sys,time,numpy as np
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
R=str(Path(__file__).resolve().parent.parent/'public/assets/illustrated/animation-roster/redhorn')+'/'; T=sys.argv[1].rstrip('/')+'/'
a=json.load(open(R+'atlas.json'))['clips']['E']; im=Image.open(R+a['file']).convert('RGBA'); K=2
def cell(i): x,y,w,h=a['frames'][i]['cell']; return im.crop((x,y,x+w,y+h)).resize((w*K,h*K),Image.LANCZOS)
def cut(src,poly,soft=1.2):
    m=Image.new('L',src.size,0); ImageDraw.Draw(m).polygon([(x*K,y*K) for x,y in poly],fill=255); m=m.filter(ImageFilter.GaussianBlur(soft)); o=src.copy(); o.putalpha(Image.fromarray((np.array(src.getchannel('A')).astype(float)*np.array(m)/255).astype('uint8'))); return o
c0,c1=cell(0),cell(1)
upA=cut(c0,[(60,0),(480,0),(480,215),(318,215),(310,219),(300,219),(285,222),(262,234),(245,247),(224,263),(218,256),(206,263),(190,258),(178,250),(170,250),(150,242),(150,215),(60,215)])
upB=cut(c1,[(60,0),(480,0),(480,222),(300,222),(292,236),(284,230),(266,232),(246,242),(226,257),(209,274),(203,262),(195,268),(180,270),(170,262),(168,250),(152,248),(130,240),(130,215),(60,215)])
thigh=cut(c0,[(224,264),(245,247),(262,234),(285,221),(302,218),(322,221),(338,232),(348,248),(358,264),(364,274),(350,279),(336,288),(324,300),(317,312),(306,302),(299,284),(262,284),(240,274)],1.5)
shin=cut(c0,[(311,322),(314,306),(324,288),(340,276),(356,271),(368,276),(376,296),(384,308),(400,309),(396,318),(384,330),(374,345),(346,352),(338,336)],1.2)
foot=cut(c0,[(343,346),(362,343),(376,340),(384,322),(394,308),(410,305),(440,305),(440,330),(400,362),(365,374),(348,366)],1.2)
H,KN,AN=(265,240),(328,278),(365,336)
pad=Image.new('RGBA',thigh.size,(0,0,0,0)); 
for dx,dy in ((-30,-14),(-20,-16),(-10,-10)): pad.alpha_composite(thigh.transform(thigh.size,Image.AFFINE,(1,0,-dx*K,0,1,-dy*K),Image.BICUBIC))
pad.alpha_composite(thigh); thigh=pad
ang=lambda p,q: math.atan2(q[0]-p[0],q[1]-p[1])      # 0 = straight down, + = forward
L1,L2=math.dist(H,KN),math.dist(KN,AN); r1,r2=ang(H,KN),ang(KN,AN); FOOT=math.radians(29)
def place(cv,part,piv,at,rot,shade):
    # rotate so 'forward' angle grows by rot, pivot lands on at
    c,s=math.cos(rot),math.sin(rot); px,py=piv[0]*K,piv[1]*K; ax,ay=at[0]*K,at[1]*K
    # inverse map: source = piv + R^-1 (dest-at)
    m=(c,-s,px-c*ax+s*ay, s,c,py-s*ax-c*ay); q=part.transform(cv.size,Image.AFFINE,m,Image.BICUBIC)
    if shade<1: z=np.array(q).astype(float); z[...,:3]*=shade; q=Image.fromarray(z.astype('uint8'))
    cv.alpha_composite(q)
STEP=[(78,32,20),(18,29,0),(-60,38,-32),(-104,78,-62),(-90,98,-80),(-46,64,-50),(34,60,-15),(92,58,24)]
HIP=[132,125,136,148]
def leg(cv,hip,ph,shade):
    x,h,pitch=STEP[ph%8]; dx,dy=x,(371-h)-hip[1]; d=min(math.hypot(dx,dy),L1+L2-1); base=math.atan2(dx,dy)
    k=math.acos(max(-1,min(1,(L1*L1+d*d-L2*L2)/(2*L1*d)))); t=base+k; kn=(hip[0]+L1*math.sin(t),hip[1]+L1*math.cos(t)); s=math.atan2(hip[0]+dx-kn[0],hip[1]+dy-kn[1]); an=(kn[0]+L2*math.sin(s),kn[1]+L2*math.cos(s))
    place(cv,foot,AN,an,math.radians(pitch)-FOOT,shade); place(cv,thigh,H,hip,t-r1,shade); place(cv,shin,KN,kn,s-r2,shade)
fr=[]; t0=time.time()
for f in range(8):
    cv=Image.new('RGBA',(480*K,384*K),(0,0,0,0)); hip=(250,371-HIP[f%4])
    leg(cv,hip,f+4,.68); leg(cv,hip,f,1)
    near_forward=f in (6,7,0,1); up,h0=(upA,H) if near_forward else (upB,(251,246)); lean=math.radians([0,-1,1,0][f%4])
    place(cv,up,h0,hip,lean,1); fr.append(cv.resize((480,384),Image.LANCZOS))
print('bake ms/frame',(time.time()-t0)*125)
W=230; Hh=184; o=Image.new('RGB',(W*8,Hh*2+36),(120,70,60)); d=ImageDraw.Draw(o)
for i,q in enumerate(fr): s=q.resize((W,Hh),Image.LANCZOS); o.paste(s,(i*W,18),s); d.text((i*W+4,2),f'jointed test f{i}',fill='white')
for i in range(8):
    x,y,w,h=a['frames'][i%4]['cell']; s=im.crop((x,y,x+w,y+h)).resize((W,Hh),Image.LANCZOS); o.paste(s,(i*W,Hh+36),s); d.text((i*W+4,Hh+20),f'in game now f{i%4}',fill='white')
o.save(T+'rig.jpg',quality=90)
b=Image.new('RGB',(480*4,384),(120,70,60))
for j,i in enumerate((1,3,5,7)): b.paste(fr[i],(j*480,0),fr[i])
b.save(T+'rig-big.jpg',quality=88)
sh=Image.new('RGBA',(1920,768)); [sh.paste(q,((i%4)*480,(i//4)*384)) for i,q in enumerate(fr)]; sh.save(T+'rig-sheet.webp',quality=90)
