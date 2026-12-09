#!/usr/bin/env python3
"""Build original local game materials (Pillow required only to regenerate assets).
The two AI-generated stone/plaster albedos are source inputs. All other materials,
height/normal/roughness maps are original deterministic procedural image work.
No Valve, photograph, logo or downloaded game material is used.
Run: python3 -m pip install Pillow; python3 scripts/create_textures.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageOps
import random, math

ROOT=Path(__file__).resolve().parents[1]/'public/textures'
ROOT.mkdir(parents=True,exist_ok=True)
SIZE=512
rng=random.Random(1947)

def save_maps(name,image):
    image=image.convert('RGB').resize((SIZE,SIZE),Image.Resampling.LANCZOS)
    # Pull opposing edges toward their shared mean, with a short feathered strip.
    px=image.load();edge=18
    for x in range(edge):
        weight=(1-x/edge)*.5
        for y in range(SIZE):
            a,b=px[x,y],px[SIZE-1-x,y]
            px[x,y]=tuple(round(a[k]*(1-weight)+b[k]*weight) for k in range(3))
            px[SIZE-1-x,y]=tuple(round(b[k]*(1-weight)+a[k]*weight) for k in range(3))
    for y in range(edge):
        weight=(1-y/edge)*.5
        for x in range(SIZE):
            a,b=px[x,y],px[x,SIZE-1-y]
            px[x,y]=tuple(round(a[k]*(1-weight)+b[k]*weight) for k in range(3))
            px[x,SIZE-1-y]=tuple(round(b[k]*(1-weight)+a[k]*weight) for k in range(3))
    image.save(ROOT/f'{name}-albedo.jpg',quality=90,optimize=True)
    gray=ImageOps.grayscale(image).filter(ImageFilter.GaussianBlur(.7))
    p=gray.load();normal=Image.new('RGB',(SIZE,SIZE));n=normal.load()
    for y in range(SIZE):
        for x in range(SIZE):
            dx=(p[(x-1)%SIZE,y]-p[(x+1)%SIZE,y])*1.5
            dy=(p[x,(y-1)%SIZE]-p[x,(y+1)%SIZE])*1.5
            length=math.sqrt(dx*dx+dy*dy+255*255)
            n[x,y]=(int(128+127*dx/length),int(128+127*dy/length),int(128+127*255/length))
    normal.save(ROOT/f'{name}-normal.jpg',quality=90,optimize=True)
    ImageOps.colorize(gray,'#999999','#f4f4f4').save(ROOT/f'{name}-roughness.jpg',quality=85,optimize=True)

for name in ['plaster','cobble']:
    save_maps(name,Image.open(ROOT/f'{name}-albedo.jpg'))

wood=Image.new('RGB',(SIZE,SIZE));p=wood.load()
for y in range(SIZE):
    for x in range(SIZE):
        grain=math.sin(x*.12+math.sin(y*.013)*2)*8+math.sin(x*.7+math.sin(y*.025)*5)*5+rng.gauss(0,4)
        seam=28 if x%128<4 else 0
        p[x,y]=(int(128+grain-seam),int(102+grain-seam),int(71+grain-seam))
d=ImageDraw.Draw(wood)
for x in range(4):
    for y in [15,240,492]:
        d.ellipse((x*128+10,y,x*128+15,y+5),fill='#38312a')
save_maps('wood',wood)

metal=Image.new('RGB',(SIZE,SIZE));p=metal.load()
for y in range(SIZE):
    for x in range(SIZE):
        n=rng.randint(-6,6)+math.cos(x*.098)*7
        p[x,y]=(int(101+n),int(118+n),int(122+n))
d=ImageDraw.Draw(metal)
for x in range(0,SIZE,32):
    d.line((x,0,x,SIZE),fill='#526469',width=2);d.line((x+3,0,x+3,SIZE),fill='#8a989b',width=2)
for x in [8,504]:
    for y in [12,128,256,384,500]:d.ellipse((x-2,y-2,x+2,y+2),fill='#33434a')
save_maps('metal',metal)

fabric=Image.new('RGB',(SIZE,SIZE),'#aeb1a0');d=ImageDraw.Draw(fabric)
for i in range(500):
    x,y=rng.randrange(SIZE),rng.randrange(SIZE);w,h=rng.randint(5,70),rng.randint(5,40)
    color=rng.choice(['#7f8977','#a1a991','#c6c9ab','#626e61','#959e8d'])
    for ox in [-SIZE,0,SIZE]:
        for oy in [-SIZE,0,SIZE]:
            d.polygon([(x+ox,y+oy),(x+w*.4+ox,y-4+oy),(x+w+ox,y+h*.5+oy),(x+w*.7+ox,y+h+oy),(x+ox,y+h*.7+oy)],fill=color)
for x in range(0,SIZE,3):d.line((x,0,x,SIZE),fill='#929984',width=1)
for y in range(0,SIZE,4):d.line((0,y,SIZE,y),fill='#a4ac98',width=1)
save_maps('fabric',fabric)

roof=Image.new('RGB',(SIZE,SIZE),'#98684b');d=ImageDraw.Draw(roof)
for row in range(8):
    for col in range(-1,8):
        x=col*80+(row%2)*40;y=row*64
        c=rng.choice(['#ad7959','#bb8864','#9e6c51','#c18e6b','#ae7757'])
        d.rounded_rectangle((x+2,y+1,x+79,y+65),radius=8,fill=c,outline='#704c3d',width=3)
        d.line((x+14,y+6,x+14,y+60),fill='#d2a780',width=3)
save_maps('roof',roof)
print('Created six original 512px materials, each with albedo, normal and roughness maps.')
