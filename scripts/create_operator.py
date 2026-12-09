#!/usr/bin/env python3
"""Build ANGEL's original low-poly operator, with named procedural-animation pivots.
No downloaded geometry, textures, or proprietary game assets. Python stdlib only.
"""
import json, struct
from pathlib import Path

positions=[]; normals=[]; indices=[]; views=[]; accessors=[]; binary=bytearray(); meshes=[]; nodes=[]
materials=[
    {'name':'Uniform','pbrMetallicRoughness':{'baseColorFactor':[0.32,0.36,0.46,1],'metallicFactor':0.05,'roughnessFactor':0.9}},
    {'name':'Armor','pbrMetallicRoughness':{'baseColorFactor':[0.16,0.18,0.23,1],'metallicFactor':0.15,'roughnessFactor':0.8}},
    {'name':'Boots','pbrMetallicRoughness':{'baseColorFactor':[0.08,0.09,0.12,1],'metallicFactor':0,'roughnessFactor':1}},
    {'name':'Mask','pbrMetallicRoughness':{'baseColorFactor':[0.54,0.48,0.40,1],'metallicFactor':0,'roughnessFactor':1}},
    {'name':'Visor','pbrMetallicRoughness':{'baseColorFactor':[0.12,0.18,0.22,1],'metallicFactor':0.65,'roughnessFactor':0.2}},
    {'name':'Weapon','pbrMetallicRoughness':{'baseColorFactor':[0.10,0.12,0.15,1],'metallicFactor':0.7,'roughnessFactor':0.5}},
]
def buffer(data,fmt,component,type_,count,minimum=None,maximum=None):
    while len(binary)%4: binary.append(0)
    offset=len(binary); binary.extend(struct.pack('<'+fmt*len(data),*data));vi=len(views)
    views.append({'buffer':0,'byteOffset':offset,'byteLength':len(binary)-offset})
    a={'bufferView':vi,'componentType':component,'count':count,'type':type_}
    if minimum is not None:a['min']=minimum;a['max']=maximum
    accessors.append(a);return len(accessors)-1

def box(name,size,translation,material=0,offset=(0,0,0)):
    x,y,z=[s/2 for s in size];ox,oy,oz=offset
    faces=[((1,0,0),[(x,-y,-z),(x,y,-z),(x,y,z),(x,-y,z)]),((-1,0,0),[(-x,-y,z),(-x,y,z),(-x,y,-z),(-x,-y,-z)]),((0,1,0),[(-x,y,-z),(-x,y,z),(x,y,z),(x,y,-z)]),((0,-1,0),[(-x,-y,z),(-x,-y,-z),(x,-y,-z),(x,-y,z)]),((0,0,1),[(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]),((0,0,-1),[(x,-y,-z),(-x,-y,-z),(-x,y,-z),(x,y,-z)])]
    ps=[];ns=[];inds=[]
    for normal,verts in faces:
        k=len(ps)//3
        for vx,vy,vz in verts:ps.extend([vx+ox,vy+oy,vz+oz]);ns.extend(normal)
        inds.extend([k,k+1,k+2,k,k+2,k+3])
    pa=buffer(ps,'f',5126,'VEC3',24,[-x+ox,-y+oy,-z+oz],[x+ox,y+oy,z+oz]);na=buffer(ns,'f',5126,'VEC3',24);ia=buffer(inds,'H',5123,'SCALAR',36)
    meshes.append({'name':name,'primitives':[{'attributes':{'POSITION':pa,'NORMAL':na},'indices':ia,'material':material}]})
    nodes.append({'name':name,'mesh':len(meshes)-1,'translation':translation});return len(nodes)-1

box('Body',[.48,.57,.27],[0,1.13,0],0)
box('Armor',[.50,.40,.12],[0,1.19,.18],1)
box('Head',[.27,.31,.28],[0,1.65,.01],3)
box('Helmet',[.33,.18,.33],[0,1.80,-.01],1)
box('Visor',[.28,.075,.04],[0,1.70,.165],4)
box('ArmL',[.17,.54,.19],[-.34,1.39,.02],0,offset=(0,-.22,.06))
box('ArmR',[.17,.54,.19],[.34,1.39,.02],0,offset=(0,-.22,.06))
box('LegL',[.19,.68,.23],[-.14,.86,0],0,offset=(0,-.34,0))
box('LegR',[.19,.68,.23],[.14,.86,0],0,offset=(0,-.34,0))
box('BootL',[.22,.19,.34],[-.14,.11,.055],2)
box('BootR',[.22,.19,.34],[.14,.11,.055],2)
box('Rifle',[.075,.14,.58],[.27,1.19,.43],5)
box('Barrel',[.035,.04,.35],[.27,1.22,.85],5)
box('Magazine',[.07,.18,.10],[.27,1.06,.45],5)
box('PouchL',[.13,.18,.10],[-.14,1.08,.27],1)
box('PouchR',[.13,.18,.10],[.04,1.08,.27],1)
box('Backpack',[.33,.38,.15],[0,1.22,-.22],1)
# Parent each boot to its leg pivot, so procedural strides move the whole limb.
boots=[]
for side in ['L','R']:
    leg=next(i for i,n in enumerate(nodes) if n['name']=='Leg'+side)
    boot=next(i for i,n in enumerate(nodes) if n['name']=='Boot'+side)
    nodes[boot]['translation']=[0,-.75,.055]
    nodes[leg]['children']=[boot];boots.append(boot)
root=len(nodes);nodes.append({'name':'Operator','children':[i for i in range(root) if i not in boots]})
while len(binary)%4:binary.append(0)
gltf={'asset':{'version':'2.0','generator':'ANGEL original asset generator'},'scene':0,'scenes':[{'nodes':[root]}],'nodes':nodes,'meshes':meshes,'materials':materials,'buffers':[{'byteLength':len(binary)}],'bufferViews':views,'accessors':accessors}
js=json.dumps(gltf,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
length=12+8+len(js)+8+len(binary)
output=struct.pack('<III',0x46546c67,2,length)+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(binary),0x004e4942)+binary
path=Path(__file__).resolve().parent.parent/'public/models/operator.glb';path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(output)
print(f'Created {path.name}: {len(output):,} bytes, {len(meshes)} original meshes')
