"""Original Siegeball 3D assets, Blender 4.x. Run: blender -b -t 4 -P tools/build_assets.py"""
import bpy, math, os, json, random
from mathutils import Vector
from pathlib import Path
from math import pi, sin, cos
BASE=Path(__file__).resolve().parents[1]
AS=BASE/'public/assets'
random.seed(711)
for name in ['characters','arenas','props','ui','previews']: (AS/name).mkdir(parents=True,exist_ok=True)

def clear():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials):
        if not m.users:bpy.data.materials.remove(m)
def mat(name, hx, metallic=0, rough=.7, emission=0):
    m=bpy.data.materials.get(name)
    if m:return m
    h=hx.lstrip('#'); rgb=tuple(int(h[i:i+2],16)/255 for i in [0,2,4])
    rgb=tuple(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in rgb)
    m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Metallic'].default_value=metallic;p.inputs['Roughness'].default_value=rough
    if emission:p.inputs['Emission Color'].default_value=(*rgb,1);p.inputs['Emission Strength'].default_value=emission
    return m
def attach(o,name,material,parent=None):
    o.name=name
    if material:o.data.materials.append(material)
    if parent:
        # coordinates provided in parent space
        o.parent=parent
    return o
def pivot(name,loc=(0,0,0),parent=None):
    o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.empty_display_type='PLAIN_AXES';o.location=loc
    if parent:o.parent=parent
    return o
def ico(name,loc,scale,m,parent=None,sub=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1,location=loc);o=bpy.context.object;o.scale=scale
    return attach(o,name,m,parent)
def uv(name,loc,scale,m,parent=None,seg=16,rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,radius=1,location=loc);o=bpy.context.object;o.scale=scale
    for p in o.data.polygons:p.use_smooth=True
    return attach(o,name,m,parent)
def box(name,loc,scale,m,parent=None,bevel=.025):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.scale=scale
    # bevel in world proportions after applying local scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        mod=o.modifiers.new('Soft cartoon edges','BEVEL');mod.width=bevel;mod.segments=1
        mod=o.modifiers.new('Face weighted','WEIGHTED_NORMAL')
    return attach(o,name,m,parent)
def cone(name,loc,r1,r2,depth,m,parent=None,rot=(0,0,0),verts=10):
    bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r1,radius2=r2,depth=depth,location=loc,rotation=rot)
    return attach(bpy.context.object,name,m,parent)
def cyl(name,loc,r,depth,m,parent=None,rot=(0,0,0),verts=12):
    return cone(name,loc,r,r,depth,m,parent,rot,verts)
def capsule_between(name,a,b,r1,r2,m,parent=None,verts=10):
    a,b=Vector(a),Vector(b);v=b-a
    o=cone(name,(a+b)/2,r1,r2,v.length,m,parent,verts=verts)
    o.rotation_mode='QUATERNION';o.rotation_quaternion=v.to_track_quat('Z','Y')
    return o
def torus(name,loc,major,minor,m,parent=None,rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_segments=24,minor_segments=6,location=loc,rotation=rot,major_radius=major,minor_radius=minor)
    return attach(bpy.context.object,name,m,parent)
def export(f):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(f),export_format='GLB',export_apply=True,export_animations=False,export_yup=True)
def material_set(team):
    return {k:mat(f'{team["id"]}_{k}',v, .16 if k in ['metal','trim'] else 0) for k,v in team['colors'].items()}
TEAMS=[
 dict(id='ironjaw',name='Ironjaw Raiders',species='Orc',colors=dict(skin='76973d',dark='35451d',jersey='a83430',trim='f5b04e',metal='515969',cloth='332a30'),build=[1.12,1.04,1.03],symbol='jaw'),
 dict(id='stonewall',name='Stonewall Guard',species='Dwarf',colors=dict(skin='e5a77b',dark='a75a32',jersey='203968',trim='fbc354',metal='9b8e76',cloth='273047'),build=[1.22,.83,.81],symbol='anvil'),
 dict(id='silverwind',name='Silverwind Falcons',species='Elf',colors=dict(skin='ebc297',dark='b88c4d',jersey='277b67',trim='f2e5c3',metal='97c2bd',cloth='253d43'),build=[.84,1.12,1.02],symbol='wing'),
 dict(id='scrapheap',name='Scrapheap Lunatics',species='Goblin',colors=dict(skin='a1c943',dark='4e6923',jersey='783ca2',trim='fdc14b',metal='ad7649',cloth='38313d'),build=[.78,.77,.79],symbol='gear'),
 dict(id='redhorn',name='Redhorn Stampede',species='Minotaur',colors=dict(skin='87503d',dark='4d302c',jersey='bd3f36',trim='ecd8a0',metal='a06a3d',cloth='4b2930'),build=[1.32,1.2,1.15],symbol='horn'),
 dict(id='graveyard',name='Graveyard Royals',species='Undead',colors=dict(skin='e5ddba',dark='807966',jersey='563f89',trim='62ded0',metal='536477',cloth='2e293f'),build=[.93,1.08,.94],symbol='crown')
]
def badge(symbol,parent,loc,m,side=.18):
    # Face toward Blender -Y.
    x,y,z=loc
    if symbol=='jaw':
        for s in [-1,1]:cone('Crest_fang',(x+s*.065,y,z),side*.31,0,side*.95,m,parent,rot=(pi,0,0),verts=4)
    elif symbol=='anvil':
        box('Crest_anvil_top',(x,y,z+.055),(side*.95,.035,.07),m,parent,.01)
        box('Crest_anvil_base',(x,y,z-.055),(side*.78,.035,.07),m,parent,.01)
        box('Crest_anvil_waist',(x,y,z),(side*.34,.035,.12),m,parent,.01)
    elif symbol=='wing':
        for j in range(3): 
            p=box('Crest_feather',(x+(j-1)*.06,y,z+j*.035),(side*.23,.035,side*.85),m,parent,.01);p.rotation_euler[1]=-.5
    elif symbol=='gear':
        torus('Crest_gear',(x,y,z),side*.37,.025,m,parent,rot=(pi/2,0,0))
        for a in range(8):
            t=a*pi/4;p=box('Crest_gear_tooth',(x+cos(t)*side*.46,y,z+sin(t)*side*.46),(.05,.035,.07),m,parent,.005);p.rotation_euler[1]=-t
    elif symbol=='horn':
        for s in [-1,1]: capsule_between('Crest_horn',(x+s*.025,y,z-.055),(x+s*.10,y,z+.09),.038,.003,m,parent,verts=6)
    else:
        box('Crest_crown_band',(x,y,z-.055),(side,.035,.06),m,parent,.005)
        for j in [-1,0,1]:cone('Crest_crown_point',(x+j*.067,y,z+.025),.037,0,.13,m,parent,verts=4)
def character(team):
    clear()
    M=material_set(team);s=M['skin'];d=M['dark'];j=M['jersey'];t=M['trim'];metal=M['metal'];cloth=M['cloth']
    white=mat('Ivory eye and tooth','fff2cb');black=mat('Ink eye pupil','251d2a');pink=mat('Mouth interior','562e3b')
    root=pivot('AthleteRoot'); b=team['build'];root.scale=b
    hips=pivot('Hips',(0,0,.88),root)
    torso=pivot('Spine',(0,0,.13),hips)
    head=pivot('Head',(0,0,.74),torso)
    ico('Pelvis',(0,0,0),(.3,.21,.23),cloth,hips)
    ico('Jersey',(0,0,.33),(.41,.27,.42),j,torso)
    ico('Chestplate',(0,-.18,.39),(.37,.15,.29),metal,torso)
    box('Crest_mount',(0,-.305,.39),(.26,.045,.24),j,torso,.04)
    badge(team['symbol'],torso,(0,-.338,.39),t)
    box('Waist_belt',(0,0,.03),(.62,.47,.135),cloth,torso,.04)
    box('Belt_buckle',(0,-.255,.03),(.18,.055,.13),t,torso,.02)
    cyl('Collar',(0,0,.67),.23,.11,t,torso)
    # Arms and legs with actual pivot nodes, geometry in local coordinates.
    for sign,side in [(-1,'L'),(1,'R')]:
        arm=pivot('UpperArm_'+side,(sign*.42,0,.53),torso)
        ico('Pauldron_'+side,(sign*.055,0,.01),(.27,.27,.22),metal,arm)
        box('Shoulder_stripe_'+side,(sign*.075,-.20,.02),(.25,.075,.095),t,arm,.02)
        ico('Bicep_'+side,(sign*.08,0,-.23),(.15,.145,.24),s,arm)
        elbow=pivot('Forearm_'+side,(sign*.1,0,-.43),arm)
        ico('Forearm_'+side,(0,0,-.10),(.15,.14,.19),s,elbow)
        box('Gauntlet_'+side,(0,0,-.165),(.28,.26,.18),metal,elbow,.055)
        box('Wrist_stripe_'+side,(0,-.13,-.16),(.22,.035,.075),t,elbow,.015)
        hand=pivot('Hand_'+side,(0,0,-.29),elbow)
        ico('Mitten_'+side,(0,-.02,-.03),(.17,.14,.15),s,hand)
        for q in [-1,0,1]:ico('Knuckle',(q*.078,-.125,-.03),(.04,.045,.055),d,hand,1)
        leg=pivot('Thigh_'+side,(sign*.175,0,-.035),hips)
        ico('Padded_thigh',(0,0,-.19),(.19,.19,.26),cloth,leg)
        knee=pivot('Shin_'+side,(0,0,-.40),leg)
        ico('Kneepad',(0,-.105,.02),(.185,.13,.16),metal,knee)
        box('Knee_stripe',(0,-.22,.015),(.20,.035,.065),t,knee,.012)
        ico('Boot_cuff',(0,0,-.16),(.16,.16,.22),metal,knee)
        foot=pivot('Foot_'+side,(0,0,-.33),knee)
        box('Boot',(0,-.095,-.055),(.33,.51,.20),cloth,foot,.065)
        box('Toe_cap',(0,-.25,-.035),(.32,.20,.16),metal,foot,.04)
        box('Sole',(0,-.10,-.13),(.35,.52,.055),d,foot,.012)
    # Heads (front -Y; broad cheeks, eyes, eyebrows and personality).
    is_dwarf=team['id']=='stonewall';is_gob=team['id']=='scrapheap';is_bull=team['id']=='redhorn';is_elf=team['id']=='silverwind';is_undead=team['id']=='graveyard'
    head_scale=(.39,.32,.43) if is_bull else (.33,.275,.38)
    if is_gob:head_scale=(.40,.30,.38)
    ico('Face',(0,0,.24),head_scale,s,head)
    ico('Jaw',(0,-.08,.045),(.31,.25,.18),s,head)
    for sign in [-1,1]:
        ico('Cheek',(sign*.24,-.16,.15),(.12,.125,.13),s,head)
        ear=ico('Ear',(sign*.32,.015,.27),(.14,.10,.12),s,head)
        if is_elf or is_gob:
            capsule_between('Pointed_ear',(sign*.27,0,.25),(sign*(.62 if is_gob else .54),.015,.49),.12,.009,s,head)
        ex=sign*.14;ey=-.267 if not is_bull else -.31
        ico('Eye_socket',(ex,ey+.025,.32),(.13,.06,.115),d,head)
        uv('Eye_white',(ex,ey-.024,.32),(.102,.047,.088),white,head)
        uv('Pupil',(ex+sign*.009,ey-.065,.315),(.041,.024,.053),mat('Ghost eye glow','69f5e8',emission=1.5) if is_undead else black,head)
        uv('Eye_spark',(ex-.015,ey-.084,.339),(.015,.010,.014),white,head)
        brow=box('Brow',(ex,ey-.035,.417),(.20,.09,.075),d,head,.02);brow.rotation_euler[1]=sign*.22
    ico('Nose',(0,-.29,.23),(.125,.115,.105),d if is_bull else s,head)
    ico('Grin',(0,-.29,.085),(.21,.035,.083),pink,head)
    for a in range(5):box('Tooth',((a-2)*.068,-.322,.118),(.057,.027,.043),white,head,.006)
    if team['id']=='ironjaw' or is_gob:
        for sign in [-1,1]:capsule_between('Tusk',(sign*.205,-.255,.02),(sign*.24,-.29,.23),.066,.004,white,head,verts=8)
    if is_dwarf:
        ico('Beard',(0,-.10,-.06),(.36,.22,.37),d,head)
        for sign in [-1,1]:
            ico('Braided_beard',(sign*.22,-.24,-.12),(.095,.09,.26),d,head)
            torus('Braid_ring',(sign*.22,-.24,-.26),.075,.023,t,head)
        ico('Mustache_L',(-.115,-.35,.14),(.18,.063,.055),d,head)
        ico('Mustache_R',(.115,-.35,.14),(.18,.063,.055),d,head)
    if is_bull:
        ico('Muzzle',(0,-.34,.08),(.30,.18,.19),d,head)
        for sign in [-1,1]:
            ico('Nostril',(sign*.12,-.49,.13),(.05,.024,.048),black,head)
            capsule_between('Horn_base',(sign*.27,0,.43),(sign*.48,.01,.58),.13,.085,white,head)
            capsule_between('Horn_tip',(sign*.48,.01,.58),(sign*.63,.015,.83),.085,0,white,head)
        torus('Nose_ring',(0,-.49,.015),.1,.021,t,head,rot=(pi/2,0,0))
    if is_undead:
        for sign in [-1,1]:ico('Cheekbone',(sign*.245,-.19,.19),(.12,.10,.07),white,head)
        ico('Nasal_cavity',(0,-.35,.22),(.07,.035,.065),black,head)
    # headwear: different silhouettes per team
    if team['id'] in ['ironjaw','stonewall','scrapheap']:
        ico('Helmet_shell',(0,.04,.50),(.36,.29,.20),metal,head)
        box('Helmet_forehead',(0,-.245,.49),(.59,.095,.095),t,head,.028)
        if is_gob:
            for sign in [-1,1]:
                cyl('Goggle_frame',(sign*.15,-.23,.49),.125,.085,metal,head,rot=(pi/2,0,0))
                cyl('Goggle_lens',(sign*.15,-.28,.49),.082,.025,t,head,rot=(pi/2,0,0))
            cone('Helmet_spring',(0,0,.74),.065,.065,.23,metal,head)
            ico('Spring_top',(0,0,.87),(.11,.11,.11),t,head)
        elif is_dwarf:
            for sign in [-1,1]:capsule_between('Helmet_flange',(sign*.28,.03,.49),(sign*.45,.02,.67),.09,.02,metal,head)
        else:
            for a in [-1,0,1]:cone('Helmet_spike',(a*.17,.04,.70),.066,0,.25,t,head)
    elif is_elf:
        ico('Hair',(0,.07,.47),(.32,.28,.26),d,head)
        box('Tiara',(0,-.265,.47),(.54,.055,.07),t,head,.015)
        cone('Crest_peak',(0,-.245,.55),.09,0,.15,t,head,verts=4)
        for sign in [-1,1]:capsule_between('Hair_strand',(sign*.24,.05,.43),(sign*.31,.07,.01),.085,.02,d,head)
    elif is_undead:
        torus('Crown_band',(0,.025,.51),.28,.045,t,head)
        for a in range(7):
            th=2*pi*a/7;cone('Crown_point',(.27*cos(th),.025+.27*sin(th),.63),.07,0,.23,t,head,verts=4)
    # set feet flush with ground from bounds of model
    bpy.context.view_layer.update()
    from mathutils import Vector
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    bottom=min((o.matrix_world @ Vector(c)).z for o in meshes for c in o.bound_box)
    root.location.z=-bottom
    bpy.context.view_layer.update()
    export(AS/'characters'/f'{team["id"]}-athlete.glb')
    return root

def arena(id,field,stone,trim,theme):
    clear()
    root=pivot('ArenaRoot')
    fieldmat=mat(f'{id}_pitch',field);dark=mat(f'{id}_shadow',stone);accent=mat(f'{id}_accent',trim)
    white=mat('Chalk ivory','e7d9b6');grass2=mat(f'{id}_pitch_alt',field)
    grass2.diffuse_color=tuple(v*.87 for v in grass2.diffuse_color[:3])+(1,)
    grass2.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=grass2.diffuse_color
    lava=mat(f'{id}_emblem_glow',trim,emission=1.1);wood=mat('Dark wood','584033')
    # Convention: 30 wide, 44 long, gates center z +/-21 at y 2.4 in exported glTF
    box('Pitch_base',(0,0,-.35),(32,46,.6),dark,root,.13)
    for y in range(-20,21,4):box('Pitch_stripe',(0,y,-.025),(30,4,.07),fieldmat if (y//4)%2 else grass2,root,0)
    box('Touchline_left',(-14.8,0,.012),(.15,43,.024),white,root,0)
    box('Touchline_right',(14.8,0,.012),(.15,43,.024),white,root,0)
    box('Center_line',(0,0,.012),(29.6,.12,.024),white,root,0)
    torus('Center_circle',(0,0,.025),3.0,.065,white,root)
    for sign in [-1,1]:
        y=sign*21
        box('Endline',(0,y,.012),(29.6,.13,.025),white,root,0)
        # straight shot bonus arc demarcation as semicircular markings
        for a in range(19):
            th=pi*a/18; x=9*cos(th); yy=y-sign*9*sin(th)
            if a>0:
                prev=pi*(a-1)/18
                capsule_between('Siege_arc',(9*cos(prev),y-sign*9*sin(prev),.025),(x,yy,.025),.055,.055,white,root,6)
        # Wall and platforms; flat visuals, collision handled by match logic.
        for x in [-4.2,4.2]:
            box('Gate_tower',(x,y,1.7),(1.25,1.45,3.4),dark,root,.12)
            box('Gate_pillar_trim',(x,y-sign*.78,2.4),(.85,.12,1.35),accent,root,.08)
            for k in [-.37,.37]:
                box('Battlement',(x+k,y,3.60),(.54,1.45,.45),dark,root,.055)
        box('Gate_lintel',(0,y,3.55),(7.25,1.10,.65),dark,root,.10)
        box('Goal_header',(0,y-sign*.57,3.52),(6.9,.13,.22),accent,root,.03)
        box('Goal_threshold',(0,y,.63),(7.1,.75,.32),accent,root,.075)
        # target opening width 7.15; height 0.8 ->3.22; never add mesh collision
        for x in [-3.55,3.55]:box('Goal_glow_upright',(x,y-sign*.65,2.0),(.12,.12,2.5),lava,root,.015)
        for x in [-11,11]:
            box('End_wall',(x,y+sign*.35,.65),(7,1.05,1.3),dark,root,.07)
            box('End_wall_cap',(x,y+sign*.35,1.34),(7,.98,.16),accent,root,.04)
        # Banners and torches, behind playing area
        for x in [-13,13]:
            cyl('Flag_pole',(x,y+sign*1.8,3.0),.09,5.7,wood,root)
            box('Bunting_banner',(x+.75,y+sign*1.8,4.55),(1.7,.12,1.85),accent,root,.05)
            box('Banner_stripe',(x+.75,y+sign*1.89,4.55),(.20,.08,1.65),white,root,.01)
            ico('Flag_finial',(x,y+sign*1.8,6.0),(.18,.18,.26),lava,root,1)
    for side in [-1,1]:
        x=side*15.3
        for y in range(-20,21,4):
            box('Side_wall',(x,y,.55),(.75,3.93,1.1),dark,root,.075)
            box('Side_wall_cap',(x,y,1.15),(.90,3.95,.18),accent,root,.04)
            # each section has stadium tier seating and seats to populate with instancing
            for tier in range(3):
                xx=side*(17+tier*1.5);zz=.45+tier*.65
                box('Tier',(xx,y,zz),(1.48,3.94,.70),dark,root,.05)
                box('Bench',(xx,y,zz+.42),(1.35,3.95,.13),accent,root,.025)
            if y%8==0:
                cyl('Banner_post',(side*21.3,y,3),.12,6,wood,root)
                box('Side_banner',(side*21.3,y+.6,4.4),(.14,1.35,1.8),accent,root,.04)
                # themed spectator architecture, outside pitch
                if theme=='volcano':
                    cone('Basalt_spire',(side*23,y,1.5),.9,.18,3,dark,root,verts=6)
                    ico('Lava_crystal',(side*23,y,3.1),(.43,.43,.65),lava,root,1)
                elif theme=='forest':
                    cyl('Ancient_trunk',(side*23,y,2.4),.58,4.8,wood,root)
                    for dx,dz in [(0,5),(1,4.3),(-.9,4.4)]:ico('Leaf_cluster',(side*23+dx,y,dz),(1.6,1.7,1.35),accent,root,1)
                elif theme=='graveyard':
                    box('Tomb',(side*23,y,1.1),(1.25,.65,2.2),dark,root,.1)
                    ico('Ghost_lamp',(side*23,y,2.8),(.36,.36,.52),lava,root,1)
                elif theme=='forge':
                    # stacked anvils and glowing industrial furnaces
                    box('Furnace',(side*23,y,1.4),(1.9,1.8,2.8),dark,root,.12)
                    box('Furnace_window',(side*23-side*.97,y,1.3),(.12,1.05,.95),lava,root,.05)
                    cyl('Chimney',(side*23,y,3.3),.35,1.4,accent,root)
                elif theme=='scrap':
                    for off in [-.65,.65]:torus('Scrap_wheel',(side*23,y+off,1.4),.62,.13,accent,root,rot=(0,pi/2,0))
                    box('Scrap_crate',(side*23,y,.5),(1.6,2.2,1),dark,root,.1)
                else:
                    for sx in [-1,1]:capsule_between('Colossal_horn',(side*23,y+sx*.32,.8),(side*23-side*.6,y+sx*.95,3.4),.45,.02,accent,root,verts=7)
    export(AS/'arenas'/f'{id}.glb')

def props():
    clear()
    root=pivot('SiegestoneRoot')
    bronze=mat('Orb ancient bronze','ee9c42',.45,.45);purple=mat('Orb energy core','de79ff',emission=2.5);ivory=mat('Orb rune glow','fff3bc',emission=2.0)
    ico('Orb_energy_crystal',(0,0,0),(.33,.33,.33),purple,root,2)
    for rot in [(0,0,0),(pi/2,0,0),(0,pi/2,0)]:torus('Orb_cage',(0,0,0),.35,.06,bronze,root,rot)
    for a in range(6):
        th=a*pi/3;ico('Rune_node',(.36*cos(th),.36*sin(th),0),(.065,.065,.065),ivory,root,1)
    export(AS/'props/siegestone.glb')
    clear()
    root=pivot('CrowdFanRoot')
    skin=mat('Fan skin','a8bc72');cloth=mat('Fan tunic','7b527d');black=mat('Fan eye','201c26')
    ico('Fan_body',(0,0,.35),(.25,.17,.33),cloth,root,1)
    ico('Fan_head',(0,-.03,.73),(.25,.21,.24),skin,root,1)
    for sign in [-1,1]:
        ico('Fan_eye',(sign*.1,-.22,.76),(.035,.025,.04),black,root,1)
        capsule_between('Fan_arm',(sign*.22,0,.48),(sign*.46,0,.86),.095,.08,skin,root,verts=6)
    export(AS/'props/crowd-fan.glb')
    clear()
    root=pivot('CrateRoot')
    wood=mat('Crate planks','a76535');dark=mat('Crate dark','553322');iron=mat('Crate metal','767b8a',.25)
    box('Crate_body',(0,0,.48),(.95,.95,.95),wood,root,.05)
    for x in [-.41,.41]:
        for y in [-.41,.41]:box('Corner_iron',(x,y,.48),(.13,.13,1),iron,root,.018)
    for z in [.15,.5,.85]:
        box('Plank_line_front',(0,-.48,z),(.87,.04,.025),dark,root,.003)
    for s in [-1,1]:
        p=box('Cross_brace',(0,s*.49,.5),(.15,.08,1.05),dark,root,.012);p.rotation_euler[1]=s*.72
    export(AS/'props/crate.glb')

def set_render(res=(1000,600),transparent=False):
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=16;scene.cycles.use_denoising=False;scene.render.resolution_x=res[0];scene.render.resolution_y=res[1];scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.render.film_transparent=transparent
    scene.world.color=(.30,.30,.30)
    scene.view_settings.view_transform='Standard';scene.view_settings.look='Medium High Contrast' if 'Medium High Contrast' in [i.name for i in scene.view_settings.bl_rna.properties['look'].enum_items] else 'None'
    for name,loc,power,size in [('Key',(-5,-9,10),1700,6),('Rim',(5,3,7),1400,4),('Fill',(6,-5,5),900,5)]:
        bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.name=name;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.rotation_euler=(Vector((0,0,1))-l.location).to_track_quat('-Z','Y').to_euler()
    return scene
def camera(loc,target,scale):
    bpy.ops.object.camera_add(location=loc);o=bpy.context.object;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();o.data.type='ORTHO';o.data.ortho_scale=scale;bpy.context.scene.camera=o
def preview_all():
    clear()
    for i,team in enumerate(TEAMS):
        bpy.ops.import_scene.gltf(filepath=str(AS/'characters'/f'{team["id"]}-athlete.glb'))
        root=next(o for o in bpy.context.selected_objects if o.parent is None and o.type=='EMPTY')
        root.location.x=(i-2.5)*1.7;root.rotation_euler.z=(.14 if i%2 else -.14)
    box('Studio_platform',(0,0,-.17),(12,4,.27),mat('Preview stage','353b4d'),bevel=.1)
    set_render((1400,550));camera((0,-13,5.4),(0,0,1.25),12.0)
    bpy.context.scene.render.filepath=str(AS/'previews/athlete-lineup.png');bpy.ops.render.render(write_still=True)
def render_portrait(team):
    clear();bpy.ops.import_scene.gltf(filepath=str(AS/'characters'/f'{team["id"]}-athlete.glb'))
    root=next(o for o in bpy.context.selected_objects if o.parent is None and o.type=='EMPTY')
    root.rotation_euler.z=-.15
    box('Studio_platform',(0,0,-.14),(4,4,.22),mat('Portrait stage','343347'),bevel=.1)
    scene=set_render((400,480));camera((3,-7,3.1),(0,0,1.2),3.6)
    scene.render.filepath=str(AS/'ui'/f'{team["id"]}-portrait.png');bpy.ops.render.render(write_still=True)
def render_arena():
    clear();bpy.ops.import_scene.gltf(filepath=str(AS/'arenas/iron-pit.glb'))
    # scaled light energy for arena
    scene=set_render((1200,800));camera((55,-62,56),(0,0,0),73)
    for o in scene.objects:
        if o.type=='LIGHT':o.data.energy*=18;o.location*=5;o.data.size*=5;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(AS/'previews/iron-pit.png');bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    for team in TEAMS:character(team)
    for args in [
        ('iron-pit','987354','4b3940','d76b38','volcano'),
        ('great-forge','7e8268','545660','daa044','forge'),
        ('silverbough','658d56','55483b','b4ce7a','forest'),
        ('boneyard','666477','414052','6fd0ba','graveyard'),
        ('scrapheap-bowl','957b65','534b55','d5a343','scrap'),
        ('redhorn-coliseum','c79965','946141','b25040','horn')
    ]:arena(*args)
    props()
    preview_all()
    for team in TEAMS:render_portrait(team)
    render_arena()
