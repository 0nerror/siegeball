"""Render original brand assets and team badges from the Siegeball model materials."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_assets import *
from mathutils import Quaternion
def swing(node, angle):
    node.rotation_mode="QUATERNION"
    node.rotation_quaternion = node.rotation_quaternion @ Quaternion((1,0,0), angle)
def badge_art(team):
    clear()
    m=material_set(team)
    root=pivot('BadgeRoot')
    ico('Shield',(0,0,0),(.86,.17,.99),m['metal'],root,2)
    ico('Shield_inset',(0,-.105,0),(.72,.14,.81),m['jersey'],root,2)
    # scale symbol by parenting
    symbol_root=pivot('CrestSymbol',(0,-.24,0),root);symbol_root.scale=(4,4,4)
    badge(team['symbol'],symbol_root,(0,0,0),m['trim'],side=.18)
    scene=set_render((320,320),True);scene.cycles.samples=20
    scene.render.image_settings.color_mode='RGBA'
    camera((0,-8,.6),(0,0,0),2.35)
    scene.render.filepath=str(AS/'ui'/f'{team["id"]}-crest.png');bpy.ops.render.render(write_still=True)
def import_root(path):
    bpy.ops.import_scene.gltf(filepath=str(path))
    return next(o for o in bpy.context.selected_objects if o.parent is None and o.type=='EMPTY')
def title_art():
    clear()
    # use actual original player models in a cinematic tableau
    players=[('ironjaw',(-1.65,0,0),-.55),('redhorn',(1.65,.24,0),.60),('scrapheap',(0,-.8,0),-.12),('stonewall',(-3.12,.85,0),-.36),('graveyard',(3.15,.9,0),.43)]
    for tid,pos,rot in players:
        root=import_root(AS/'characters'/f'{tid}-athlete.glb');root.location.x=pos[0];root.location.y=pos[1];root.rotation_euler.z=rot
        joints={o.name.split('.')[0]:o for o in root.children_recursive if o.type=='EMPTY'}
        if tid=='ironjaw':
            swing(joints['UpperArm_R'],-.72);swing(joints['UpperArm_L'],.20);swing(joints['Forearm_R'],-.32)
            swing(joints['Thigh_R'],.22);swing(joints['Thigh_L'],-.26)
        elif tid=='redhorn':
            swing(joints['UpperArm_L'],-.75);swing(joints['Forearm_L'],-.32)
        elif tid=='scrapheap':
            swing(joints['UpperArm_R'],-1.4);swing(joints['UpperArm_L'],-1.4)
        else:
            swing(joints['UpperArm_L'],-.35)
    orb=import_root(AS/'props/siegestone.glb');orb.location=(.05,-1.15,2.55);orb.scale=(.75,.75,.75)
    base=mat('Hero platform','584252');gold=mat('Hero gold','ffb34b');dark=mat('Hero dark frame','2e2639');mag=mat('Hero flame','cc6aff',emission=1.2)
    box('Arena_stage',(0,0,-.19),(10,5,.35),base,bevel=.12)
    for i in range(8):
        sx=(i-3.5)*1.45
        box('Backing_tower',(sx,2.05,1.3),(1.12,.7,2.6),dark,bevel=.06)
        box('Battlement',(sx,2.05,2.72),(1,.7,.28),gold,bevel=.04)
    for side in [-1,1]:
        for x,z in [(side*4.05,3.2),(side*4.35,2.75)]:
            cyl('Magical_torch',(x,1.4,1.3),.11,2.6,dark)
            ico('Magical_flame',(x,1.4,z),(.19,.19,.37),mag,sub=1)
    # Title intentionally integrated in 3D scene, aligned against camera horizontally
    def text_object(text,loc,size,material,extrude):
        bpy.ops.object.text_add(location=loc,rotation=(pi/2,0,0));o=bpy.context.object;o.data.body=text;o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.size=size;o.data.extrude=extrude;o.data.bevel_depth=.012;o.data.materials.append(material);return o
    text_object('SIEGEBALL',(0,1.35,4.35),1.05,gold,.035)
    text_object('GLORY. GOLD. BROKEN BONES.',(0,1.3,3.68),.26,mat('Title ivory','fff0ca'),.008)
    scene=set_render((1400,840));scene.cycles.samples=32
    camera((0,-14,4.8),(0,0,2.35),10.4)
    scene.render.filepath=str(AS/'ui/title-art.png');bpy.ops.render.render(write_still=True)
if __name__=="__main__":
    for team in TEAMS:badge_art(team)
    title_art()
