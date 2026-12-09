import * as THREE from 'three';
import { MAP, heightAt } from '../game/map.js';
import { Random } from '../game/random.js';
function texture(settings) {
  const size={low:128,medium:256,high:512,ultra:1024}[settings.textures]||256;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const c=canvas.getContext('2d'),rng=new Random(119);c.fillStyle='#77766e';c.fillRect(0,0,size,size);
  for(let i=0;i<size*6;i++){const v=rng.int(80,160);c.fillStyle=`rgba(${v},${v},${v},.12)`;c.fillRect(rng.int(0,size),rng.int(0,size),rng.int(1,3),rng.int(1,3));}
  c.strokeStyle='#484b491c';c.lineWidth=2;c.strokeRect(0,0,size,size);
  const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(16,16);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function sign(text,bg='#202a35',fg='#c6cbd0') {
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,256,128);ctx.font='bold 66px sans-serif';ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,68);
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide});
}
export function buildMap(scene,settings) {
  const group=new THREE.Group();group.name='Observatory';scene.add(group);
  const concrete=new THREE.MeshStandardMaterial({color:0xa8a394,roughness:.98});
  const concreteDark=new THREE.MeshStandardMaterial({color:0x6e7476,roughness:.9});
  const trim=new THREE.MeshStandardMaterial({color:0x3f4e5a,metalness:.35,roughness:.65});
  const wooden=new THREE.MeshStandardMaterial({color:0x886d50,roughness:.95});
  const orange=new THREE.MeshStandardMaterial({color:0xc78f4e,emissive:0x533511,emissiveIntensity:.15});
  const ground=new THREE.MeshStandardMaterial({map:texture(settings),color:0xb5afa2,roughness:1});
  const box=new THREE.BoxGeometry(1,1,1);
  function block(x,y,z,w,h,d,material,shadow=true){const m=new THREE.Mesh(box,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=shadow;m.receiveShadow=true;group.add(m);return m;}
  block(0,-.4,0,64,.7,65,ground,false);
  const pathMat=new THREE.MeshStandardMaterial({color:0x999b93,roughness:1});
  for(const [a,b]of MAP.edges){const na=MAP.nodes[a],nb=MAP.nodes[b],len=Math.hypot(na.x-nb.x,na.z-nb.z);const m=block((na.x+nb.x)/2,-.025,(na.z+nb.z)/2,5.9,.06,len,pathMat,false);m.rotation.y=Math.atan2(nb.x-na.x,nb.z-na.z);}
  // Raised A platform and a walkable ramp. heightAt is shared with combat logic.
  block(17,.40,-17,16,.8,18,pathMat,false);
  const rampGeo=new THREE.BufferGeometry();rampGeo.setAttribute('position',new THREE.Float32BufferAttribute([9,0,-7,25,0,-7,25,.9,-12,9,0,-7,25,.9,-12,9,.9,-12],3));rampGeo.computeVertexNormals();const ramp=new THREE.Mesh(rampGeo,new THREE.MeshStandardMaterial({color:0x999b93,roughness:1,side:THREE.DoubleSide}));ramp.receiveShadow=true;group.add(ramp);
  for(const [i,[x,z,w,d,h]]of MAP.buildings.entries()){
    const base=heightAt(x,z);block(x,base+h/2,z,w,h,d,i%3?concrete:concreteDark);
    block(x,base+h+.15,z,w+.35,.32,d+.35,trim);
    block(x,base+.15,z,w+.15,.3,d+.15,concreteDark);
    // Original industrial doors, vents, lighting and rooftop plant.
    block(x,base+1.4,z+d/2+.025,1.55,2.7,.09,trim,false);
    const lightMat=new THREE.MeshStandardMaterial({color:0xf5bd75,emissive:0xf6ab56,emissiveIntensity:1.5});
    block(x,base+2.9,z+d/2+.08,1.4,.1,.15,lightMat,false);
    if(i%2===0){block(x-w/3,base+h+.5,z,.9,.7,1.8,concreteDark);block(x+w/3,base+h+.5,z,.7,.65,1.4,trim);}
    if(i%3===1){const material=sign('SECTOR '+(i+1));const label=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.1),material);label.position.set(x,base+h-1.2,z+d/2+.06);group.add(label);}
  }
  for(const [x,z,w,d,h]of MAP.cover){const y=heightAt(x,z);block(x,y+h/2,z,w,h,d,wooden);block(x,y+h/2,z,w+.025,.12,d+.025,trim);block(x,y+h-.12,z,w+.025,.12,d+.025,trim);}
  // Pooled/instanced small architectural elements.
  const positions=MAP.buildings.flatMap(([x,z,w,d,h])=>Array.from({length:3},(_,i)=>[x-w/3+i*w/3,h*.68+heightAt(x,z),z-d/2-.04]));
  const windows=new THREE.InstancedMesh(box,new THREE.MeshStandardMaterial({color:0x304650,metalness:.45,roughness:.3}),positions.length);const dummy=new THREE.Object3D();
  positions.forEach(([x,y,z],i)=>{dummy.position.set(x,y,z);dummy.scale.set(.8,1.05,.08);dummy.updateMatrix();windows.setMatrixAt(i,dummy.matrix);});group.add(windows);
  for(const [id,site]of Object.entries(MAP.sites)){
    const y=heightAt(site.x,site.z);
    const ring=new THREE.Mesh(new THREE.RingGeometry(4.55,4.7,4),new THREE.MeshBasicMaterial({color:0xd7a464,side:THREE.DoubleSide,transparent:true,opacity:.7}));ring.rotation.x=-Math.PI/2;ring.rotation.z=Math.PI/4;ring.position.set(site.x,y+.06,site.z);group.add(ring);
    const label=new THREE.Mesh(new THREE.PlaneGeometry(3.5,1.75),sign(id,'#4e4436','#f4cf92'));label.rotation.x=-Math.PI/2;label.position.set(site.x,y+.07,site.z);group.add(label);
    block(site.x-3,y+.8,site.z-3,1.3,1.6,1.3,orange);
  }
  for(const [text,z,color]of [['T SPAWN',25,'#b598e2'],['CT SPAWN',-27,'#94cbe3'],['OBSERVATORY',31,'#d0c5a9']]){const label=new THREE.Mesh(new THREE.PlaneGeometry(7,3.5),sign(text,'#303840',color));label.position.set(0,.035,z);label.rotation.x=-Math.PI/2;group.add(label);}
  // Observatory silhouette is entirely original geometry, beyond the playable boundary.
  const domeBase=block(-24,4,-29,6,8,6,concreteDark);const dome=new THREE.Mesh(new THREE.SphereGeometry(3.5,20,12,0,Math.PI*2,0,Math.PI/2),trim);dome.position.set(-24,8,-29);group.add(dome);
  for(const x of [-31.5,31.5])block(x,1,0,.7,2,63,concreteDark);
  for(const z of [-31.5,31.5])block(0,1,z,63,2,.7,concreteDark);
  return group;
}
