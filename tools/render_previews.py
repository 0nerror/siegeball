import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_assets import *
preview_all()
for team in TEAMS: render_portrait(team)
render_arena()
