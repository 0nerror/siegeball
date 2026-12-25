import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_assets import *
for args in [
    ('iron-pit','987354','4b3940','d76b38','volcano'),
    ('great-forge','7e8268','545660','daa044','forge'),
    ('silverbough','658d56','55483b','b4ce7a','forest'),
    ('boneyard','666477','414052','6fd0ba','graveyard'),
    ('scrapheap-bowl','957b65','534b55','d5a343','scrap'),
    ('redhorn-coliseum','c79965','946141','b25040','horn')
]:arena(*args)
render_arena()
