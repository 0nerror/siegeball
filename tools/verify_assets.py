"""Validate GLB containers, pivots and all artifact checksums, regenerate manifest."""
import hashlib,json,struct
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'public/assets'
required_pivots={'AthleteRoot','Hips','Spine','Head',*[f'{part}_{side}' for part in ['UpperArm','Forearm','Hand','Thigh','Shin','Foot'] for side in ['L','R']]}
teams=['ironjaw','stonewall','silverwind','scrapheap','redhorn','graveyard']
arenas=['iron-pit','great-forge','silverbough','boneyard','scrapheap-bowl','redhorn-coliseum']
expected=[f'characters/{x}-athlete.glb' for x in teams]+[f'arenas/{x}.glb' for x in arenas]+['props/siegestone.glb','props/crowd-fan.glb','props/crate.glb']
assert all((root/f).is_file() for f in expected)
files=[]
for p in sorted(root.rglob('*')):
    if not p.is_file() or p.name=='manifest.json':continue
    b=p.read_bytes();record={'path':p.relative_to(root).as_posix(),'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
    if p.suffix=='.glb':
        assert struct.unpack_from('<4sII',b)==(b'glTF',2,len(b)), p
        length,chunk=struct.unpack_from('<I4s',b,12);assert chunk==b'JSON'
        doc=json.loads(b[20:20+length]);nodes=doc.get('nodes',[])
        record.update(nodes=len(nodes),meshes=len(doc.get('meshes',[])),materials=len(doc.get('materials',[])),animations=len(doc.get('animations',[])))
        if p.parent.name=='characters':
            pivots={n['name'] for n in nodes if 'mesh' not in n}
            assert required_pivots<=pivots,(p,required_pivots-pivots)
            record['pivots']=sorted(pivots)
    elif p.suffix=='.png':
        assert b[:8]==b'\x89PNG\r\n\x1a\n', p
        record['width'],record['height']=struct.unpack_from('>II',b,16)
    files.append(record)
(root/'manifest.json').write_text(json.dumps({'schemaVersion':1,'units':'meters-like','up':'Y','athleteForward':'+Z','pitch':{'width':30,'length':42,'goalZ':21,'openingHalfWidth':3.55,'openingMinY':.8,'openingMaxY':3.22,'siegeArcRadius':9},'files':files},indent=2)+'\n')
print(f'Validated {len(files)} files, {sum(x["bytes"] for x in files):,} bytes')
