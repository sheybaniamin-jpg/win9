#!/usr/bin/env python3
"""Build ANGEL's original UV-mapped articulated tactical operator (stdlib only).
No downloaded geometry or proprietary model. Runtime adds original local PBR
fabric/leather/metal maps. Anonymous equipment model, not a professional likeness.
"""
import json, struct, math
from pathlib import Path

views=[];accessors=[];binary=bytearray();meshes=[];nodes=[]
materials=[]
for name,color,metal,rough in [
    ('Uniform',[.66,.7,.61,1],0,.94),('Armor',[.29,.33,.28,1],.03,.92),
    ('Boots',[.17,.18,.15,1],0,.98),('Mask',[.25,.29,.24,1],0,.94),
    ('Visor',[.18,.29,.31,1],.65,.18),('Weapon',[.28,.31,.3,1],.68,.44),
    ('Skin',[.66,.51,.38,1],0,.95),('Straps',[.4,.43,.34,1],0,.96),
    ('Accent',[.81,.73,.48,1],0,.85),
]:materials.append({'name':name,'pbrMetallicRoughness':{'baseColorFactor':color,'metallicFactor':metal,'roughnessFactor':rough}})

def buffer(data,fmt,component,type_,count,minimum=None,maximum=None):
    while len(binary)%4:binary.append(0)
    offset=len(binary);binary.extend(struct.pack('<'+fmt*len(data),*data));vi=len(views)
    views.append({'buffer':0,'byteOffset':offset,'byteLength':len(binary)-offset})
    a={'bufferView':vi,'componentType':component,'count':count,'type':type_}
    if minimum is not None:a['min']=minimum;a['max']=maximum
    accessors.append(a);return len(accessors)-1

def mesh(name,ps,ns,uv,inds,translation,material,parent=None):
    count=len(ps)//3
    pa=buffer(ps,'f',5126,'VEC3',count,[min(ps[i::3]) for i in range(3)],[max(ps[i::3]) for i in range(3)])
    na=buffer(ns,'f',5126,'VEC3',count);ta=buffer(uv,'f',5126,'VEC2',count);ia=buffer(inds,'H',5123,'SCALAR',len(inds))
    meshes.append({'name':name,'primitives':[{'attributes':{'POSITION':pa,'NORMAL':na,'TEXCOORD_0':ta},'indices':ia,'material':material}]})
    index=len(nodes);nodes.append({'name':name,'mesh':len(meshes)-1,'translation':list(translation)})
    if parent is not None:nodes[parent].setdefault('children',[]).append(index)
    return index

def box(name,size,translation,material=0,offset=(0,0,0),parent=None):
    x,y,z=[s/2 for s in size];ox,oy,oz=offset
    faces=[((1,0,0),[(x,-y,-z),(x,y,-z),(x,y,z),(x,-y,z)]),((-1,0,0),[(-x,-y,z),(-x,y,z),(-x,y,-z),(-x,-y,-z)]),((0,1,0),[(-x,y,-z),(-x,y,z),(x,y,z),(x,y,-z)]),((0,-1,0),[(-x,-y,z),(-x,-y,-z),(x,-y,-z),(x,-y,z)]),((0,0,1),[(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]),((0,0,-1),[(x,-y,-z),(-x,-y,-z),(-x,y,-z),(x,y,-z)])]
    ps=[];ns=[];uv=[];inds=[]
    for normal,verts in faces:
        k=len(ps)//3
        for (vx,vy,vz),(u,v) in zip(verts,[(0,0),(1,0),(1,1),(0,1)]):ps.extend([vx+ox,vy+oy,vz+oz]);ns.extend(normal);uv.extend([u,v])
        inds.extend([k,k+1,k+2,k,k+2,k+3])
    return mesh(name,ps,ns,uv,inds,translation,material,parent)

def ellipsoid(name,size,translation,material=0,offset=(0,0,0),parent=None,segments=12,rings=8):
    ps=[];ns=[];uv=[];inds=[];rx,ry,rz=[s/2 for s in size];ox,oy,oz=offset
    for j in range(rings+1):
        v=j/rings;phi=v*math.pi
        for i in range(segments+1):
            u=i/segments;theta=u*2*math.pi
            nx,ny,nz=math.sin(phi)*math.cos(theta),math.cos(phi),math.sin(phi)*math.sin(theta)
            ps.extend([nx*rx+ox,ny*ry+oy,nz*rz+oz])
            normal=[nx/rx,ny/ry,nz/rz];length=math.sqrt(sum(n*n for n in normal));ns.extend([n/length for n in normal]);uv.extend([u,v])
    for j in range(rings):
        for i in range(segments):
            a=j*(segments+1)+i;b=a+segments+1
            inds.extend([a,a+1,b,b,a+1,b+1])
    return mesh(name,ps,ns,uv,inds,translation,material,parent)

ellipsoid('Body',[.48,.62,.29],[0,1.15,0],0)
ellipsoid('Hips',[.43,.24,.28],[0,.87,0],0)
box('Armor',[.43,.43,.12],[0,1.2,.17],1)
box('Backplate',[.41,.42,.10],[0,1.2,-.18],1)
for x in [-.18,.18]:box('ShoulderStrap',[.072,.14,.33],[x,1.45,0],7)
box('Belt',[.46,.075,.32],[0,.91,0],2)
box('Buckle',[.085,.064,.022],[.02,.91,.18],5)
ellipsoid('Neck',[.15,.16,.15],[0,1.49,0],3)
ellipsoid('Head',[.26,.33,.27],[0,1.68,.015],3,segments=16,rings=10)
ellipsoid('Helmet',[.34,.22,.35],[0,1.8,-.012],1,segments=18,rings=10)
box('HelmetMount',[.065,.07,.035],[0,1.83,.17],5)
ellipsoid('Mask',[.267,.18,.12],[0,1.615,.113],3)
box('GogglesFrame',[.274,.091,.047],[0,1.72,.154],2)
for x in [-.067,.067]:box('GogglesLens',[.11,.06,.018],[x,1.723,.184],4)
for x in [-.17,.17]:ellipsoid('Headset',[.06,.12,.10],[x,1.69,0],2)
box('Radio',[.055,.13,.07],[-.21,1.33,.20],5)
box('Antenna',[.012,.17,.012],[-.21,1.46,.20],5)
for side,sgn in [('L',-1),('R',1)]:
    arm=ellipsoid('Arm'+side,[.17,.39,.19],[sgn*.3,1.43,.015],0,offset=(0,-.15,.025))
    ellipsoid('Elbow'+side,[.18,.14,.18],[0,-.31,.04],1,parent=arm)
    ellipsoid('Forearm'+side,[.155,.18,.33],[0,-.3,.18],0,parent=arm)
    ellipsoid('Glove'+side,[.13,.12,.18],[0,-.29,.37],2,parent=arm)
    leg=ellipsoid('Leg'+side,[.20,.72,.25],[sgn*.13,.88,0],0,offset=(0,-.34,0),segments=12)
    ellipsoid('KneePad'+side,[.18,.20,.06],[0,-.42,.13],1,parent=leg)
    boot=ellipsoid('Boot'+side,[.23,.24,.37],[0,-.77,.055],2,parent=leg)
    box('Sole'+side,[.22,.043,.35],[0,-.87,.055],2,parent=leg)
    box('ThighPocket'+side,[.055,.18,.17],[sgn*.108,-.20,-.02],7,parent=leg)
# Original generic rifle, assembled with a receiver, grip, guard, barrel and stock.
box('Rifle',[.075,.13,.48],[.25,1.2,.45],5)
box('Stock',[.075,.16,.18],[.25,1.18,.15],2)
box('Handguard',[.08,.105,.24],[.25,1.225,.70],5)
box('Barrel',[.027,.033,.23],[.25,1.24,.92],5)
box('Magazine',[.065,.16,.10],[.25,1.07,.42],5)
box('Grip',[.065,.12,.055],[.25,1.08,.27],2)
box('Optic',[.065,.07,.095],[.25,1.305,.45],5)
box('SightGlass',[.045,.035,.009],[.25,1.31,.504],4)
for z in [.60,.65,.70,.75]:box('Rail',[.095,.024,.018],[.25,1.285,z],2)
for i,x in enumerate([-.135,-.01,.115]):box('Pouch'+str(i),[.105,.17,.08],[x,1.12,.27],7)
box('Backpack',[.32,.34,.14],[0,1.23,-.27],7)
box('TeamPatch',[.13,.075,.018],[.08,1.36,.24],8)
# All unnamed children belong to their articulation parent; top-level meshes root.
children={child for n in nodes for child in n.get('children',[])}
root=len(nodes);nodes.append({'name':'Operator','children':[i for i in range(root) if i not in children]})
while len(binary)%4:binary.append(0)
gltf={'asset':{'version':'2.0','generator':'ANGEL original UV-mapped operator generator'},'scene':0,'scenes':[{'nodes':[root]}],'nodes':nodes,'meshes':meshes,'materials':materials,'buffers':[{'byteLength':len(binary)}],'bufferViews':views,'accessors':accessors}
js=json.dumps(gltf,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
length=12+8+len(js)+8+len(binary)
output=struct.pack('<III',0x46546c67,2,length)+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(binary),0x004e4942)+binary
path=Path(__file__).resolve().parents[1]/'public/models/operator.glb';path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(output)
print(f'Created {path.name}: {len(output):,} bytes, {len(meshes)} original UV-mapped meshes')
