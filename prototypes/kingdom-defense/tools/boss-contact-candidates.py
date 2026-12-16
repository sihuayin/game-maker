"""Generate provisional visual review markers, not verified anatomical anchors."""
from pathlib import Path
from hashlib import sha256
import json
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1];out=root/'evidence/boss-contact-candidates-2026-12-03';out.mkdir(parents=True,exist_ok=True)
# Visually selected approximate horizontal regions for supporting foot or body.
regions={
 'siegeunique': {'walk':[(42,70),(46,73),(44,72),(44,73)],'attack':[(42,72),(42,73),(42,75),(44,75)],'hit':[(42,73),(42,73),(42,74),(43,74)],'death':[(43,73),(43,74),(48,85),(46,110)]},
 'royalunique': {'walk':[(65,87),(65,87),(64,87),(65,87)],'attack':[(65,88),(65,88),(57,82),(65,88)],'hit':[(65,88),(65,88),(65,88),(65,88)],'death':[(65,88),(65,88),(57,90),(45,125)]}}
report={'status':'provisional visual regions, not verified anatomical contact','anchor':176,'items':[]}
for role,actions in regions.items():
 sheet=Image.new('RGB',(768,768),'#668059');draw=ImageDraw.Draw(sheet)
 for row,(action,ranges) in enumerate(actions.items()):
  for j,(left,right) in enumerate(ranges):
   p=root/'assets/animation'/f'{role}-{action}-{j+1}.png';im=Image.open(p).convert('RGBA');sheet.paste(im,(j*192,row*192),im)
   alpha=im.getchannel('A').crop((left,100,right,192)).point(lambda a:255 if a>=128 else 0);box=alpha.getbbox()
   if not box:raise ValueError(str(p))
   y=100+box[3]-1
   # Select an actual opaque pixel on the lowest observed row in the chosen region.
   candidates=[x for x in range(left,right) if im.getpixel((x,y))[3]>=128]
   x=candidates[len(candidates)//2]
   draw.line((j*192,row*192+176,j*192+191,row*192+176),fill='red');draw.ellipse((j*192+x-3,row*192+y-3,j*192+x+3,row*192+y+3),fill='cyan');draw.text((j*192+2,row*192+2),f'{action} {j+1}',fill='white')
   report['items'].append({'frame':str(p.relative_to(root)),'sha256':sha256(p.read_bytes()).hexdigest(),'region':[left,100,right,192],'candidate':[x,y],'status':'需逐帧视觉确认，非真实接触点证明'})
 sheet.save(out/f'{role}.png')
(out/'candidates.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print('32 个候选标记与来源哈希已生成；尚未视为接触点验收')
