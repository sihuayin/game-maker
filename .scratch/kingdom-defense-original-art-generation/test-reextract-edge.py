from PIL import Image
from pathlib import Path
import importlib.util
root=Path(__file__).resolve().parents[2];spec=importlib.util.spec_from_file_location('archer_build',root/'prototypes/kingdom-defense/tools/build-archer-reextract-study.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
im=Image.new('RGBA',(192,192));im.putpixel((12,0),(200,100,100,3));im.putpixel((12,1),(10,20,30,255));assert m.clear_faint_top(im);assert im.getpixel((12,0))[3]==0 and im.getpixel((12,1))==(10,20,30,255)
im.putpixel((12,0),(200,100,100,4))
try:m.clear_faint_top(im);raise AssertionError('visible edge accepted')
except ValueError:pass
print('alpha 3 edge cleared, adjacent content preserved, alpha 4 rejected')
