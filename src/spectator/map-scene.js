import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAP, heightAt } from '../game/map.js';
import { createMaterials, signMaterial } from './materials.js';

// Every playable wall/cover footprint still comes from the authoritative map.
// Decorative facade work stays on those walls; scenery stays outside the arena.
export function buildMap(scene,settings,onProgress) {
  const group=new THREE.Group();group.name='Observatory';scene.add(group);
  const assets=createMaterials(settings,onProgress),{material}=assets;
  const plaster=material('plaster',0xe5dcc5),limestone=material('plaster',0xbeb8a3);
  const teal=material('plaster',0x829795),ochre=material('plaster',0xd3b68e);
  const stone=material('cobble',0xd6d3c3),darkStone=material('cobble',0x929b98);
  const metal=material('metal',0x657778),wood=material('wood',0xa09179),roof=material('roof',0xc2a384);
  const glass=new THREE.MeshStandardMaterial({color:0x344a4d,metalness:.7,roughness:.22});
  const dark=new THREE.MeshStandardMaterial({color:0x323c3b,roughness:1});
  const warmLight=new THREE.MeshStandardMaterial({color:0xffdea1,emissive:0xf8bc65,emissiveIntensity:2.1});
  const geometries=new Map();
  // Dimensions drive UV density instead of stretching a single image over a wall.
  function geometry(w,h,d,tile=3){
    const key=[w,h,d,tile].join();if(geometries.has(key))return geometries.get(key);
    const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv;
    const sizes=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
    for(let f=0;f<6;f++)for(let j=0;j<4;j++){const i=f*4+j;uv.setXY(i,uv.getX(i)*sizes[f][0]/tile,uv.getY(i)*sizes[f][1]/tile);}
    geometries.set(key,g);return g;
  }
  function block(x,y,z,w,h,d,mat,shadow=true,tile=3){
    const m=new THREE.Mesh(geometry(w,h,d,tile),mat);m.position.set(x,y,z);m.castShadow=shadow&&settings.shadows;m.receiveShadow=true;group.add(m);return m;
  }
  function cylinder(x,y,z,r,h,mat,rTop=r){const m=new THREE.Mesh(new THREE.CylinderGeometry(rTop,r,h,12),mat);m.position.set(x,y,z);m.castShadow=settings.shadows;m.receiveShadow=true;group.add(m);return m;}
  function sign(text,x,y,z,w,h,angle=0,options={}){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),signMaterial(text,options));m.position.set(x,y,z);m.rotation.y=angle;group.add(m);return m;}
  function pipe(a,b,r=.035,mat=metal){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),8),mat);m.position.copy(start.add(end).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());group.add(m);return m;}

  block(0,-.43,0,66,.8,66,stone,false,3.4);
  // Drainage strips and a few long limestone kerbs break up the courtyard surface.
  for(const z of [18,-24]){block(0,.005,z,59,.04,.16,metal,false,.6);for(let x=-28;x<29;x+=1.4)block(x,.025,z,.055,.02,.19,dark,false);}
  block(17,.45,-19,16,.9,14,stone,false,3.4);
  const rampGeo=new THREE.BufferGeometry();
  rampGeo.setAttribute('position',new THREE.Float32BufferAttribute([9,0,-7,25,0,-7,25,.9,-12,9,0,-7,25,.9,-12,9,.9,-12],3));
  rampGeo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,4.7,0,4.7,1.5,0,0,4.7,1.5,0,1.5],2));rampGeo.computeVertexNormals();
  const ramp=new THREE.Mesh(rampGeo,stone);ramp.receiveShadow=true;group.add(ramp);

  for(const [i,[x,z,w,d,h]]of MAP.buildings.entries()){
    const base=heightAt(x,z),wall=[plaster,plaster,ochre,teal][i%4];
    block(x,base+h/2,z,w,h,d,wall);
    block(x,base+.23,z,w+.12,.46,d+.12,limestone);
    // Layered limestone cornice, roof tiling and parapets.
    block(x,base+h-.16,z,w+.28,.24,d+.28,limestone);
    block(x,base+h+.03,z,w-.16,.16,d-.16,roof,true,1.5);
    for(const side of [-1,1]){
      block(x+side*(w/2-.04),base+h+.19,z,.22,.32,d+.2,limestone);
      block(x,base+h+.19,z+side*(d/2-.04),w+.2,.32,.22,limestone);
    }
    // Corner masonry is flush to the existing collision footprint.
    for(const dx of [-w/2+.12,w/2-.12])for(const dz of [-d/2-.015,d/2+.015])for(let y=.65;y<h-.4;y+=.65)block(x+dx,base+y,z+dz,.32,.32,.075,limestone,false,.7);
    // Both facade orientations receive actual wood shutters, glass, sills and frames.
    for(const side of [-1,1]){
      const fz=z+side*(d/2+.036),angle=side>0?0:Math.PI;
      const doorX=x+(i%2?-.6:.6);
      block(doorX,base+1.26,fz,1.42,2.52,.09,wood);
      block(doorX-.79,base+1.3,fz,.14,2.7,.16,limestone);
      block(doorX+.79,base+1.3,fz,.14,2.7,.16,limestone);
      block(doorX,base+2.66,fz,1.72,.16,.18,limestone);
      block(doorX,base+.055,fz+side*.17,1.72,.11,.4,darkStone);
      block(doorX+.4,base+1.12,fz+side*.07,.035,.16,.045,metal,false);
      // High windows do not imply navigable openings in the shared solid walls.
      const count=Math.max(1,Math.floor(w/2.2));
      for(let j=0;j<count;j++){
        const wx=x-w*.35+(j+.5)*(w*.7/count),wy=base+Math.min(h-1.15,3.9);
        block(wx,wy,fz,.81,1.15,.08,dark);
        block(wx,wy,fz+side*.035,.68,1.02,.045,glass,false);
        block(wx,wy-.66,fz,.99,.14,.32,limestone);
        block(wx,wy,fz+side*.06,.045,1.03,.03,wood,false);
        block(wx,wy,fz+side*.06,.7,.04,.03,wood,false);
        for(const dx of [-.58,.58])block(wx+dx,wy,fz,.23,1.13,.08,i%3?wood:metal,false,1.1);
      }
      const lampX=doorX-1.1;
      block(lampX,base+2.75,fz,.2,.1,.28,metal,false);
      block(lampX,base+2.56,fz+side*.09,.14,.25,.17,warmLight,false);
      sign(i<4?'RESEARCH / '+String(i+1).padStart(2,'0'):i%2?'SERVICE':'OBSERVATORY',x,base+Math.min(2.9,h-.6),fz+side*.075,2,.49,angle,{background:i%3?'#3e5452':'#80624c',color:'#e9ddc1'});
    }
    // Rainwater pipes, vents, cable conduits, rooftop HVAC and water storage.
    pipe([x+w/2+.045,base+.1,z+d/2-.2],[x+w/2+.045,base+h-.2,z+d/2-.2],.055);
    if(i%2===0){
      block(x-w*.25,base+h+.62,z,1.2,.85,1.45,metal);
      for(let l=0;l<5;l++)block(x-w*.25,base+h+.34+l*.12,z+.74,1.02,.035,.03,dark,false);
      cylinder(x+w*.27,base+h+.65,z-.3,.61,1.05,metal);
    }
    if(i%3===1){
      const bx=x+w/2+.04;
      block(bx,base+2.5,z,.16,.8,1.05,metal);
      for(let k=0;k<6;k++)block(bx+.09,base+2.2+k*.1,z,.035,.028,.9,dark,false);
    }
  }
  for(const [i,[x,z,w,d,h]]of MAP.cover.entries()){
    const y=heightAt(x,z),crate=i%3===1?metal:wood;
    block(x,y+h/2,z,w,h,d,crate,true,1.4);
    for(const dx of [-w*.43,w*.43])block(x+dx,y+h/2,z,w*.055,h+.03,d+.035,metal);
    for(const yy of [.1,h-.1])block(x,y+yy,z,w+.04,.085,d+.04,metal);
    // Physical diagonal brace on the visible face of the original crate.
    const brace=block(x,y+h*.5,z+d/2+.03,Math.hypot(w*.8,h*.8),.09,.045,wood);brace.rotation.z=Math.atan2(h,w);
    sign('OS-'+String(i+1).padStart(2,'0'),x,y+h*.62,z+d/2+.06,.65,.34,0,{background:'#6b6656',color:'#dad2b8'});
  }
  for(const [id,site]of Object.entries(MAP.sites)){
    const y=heightAt(site.x,site.z),paint=new THREE.MeshStandardMaterial({color:0xcda05e,transparent:true,opacity:.68,roughness:1,depthWrite:false});
    // A restrained painted site boundary, rather than a giant glowing game tile.
    for(const dir of [-1,1]){
      block(site.x+dir*4.45,y+.018,site.z,.075,.012,8.9,paint,false);
      block(site.x,y+.018,site.z+dir*4.45,8.9,.012,.075,paint,false);
    }
    const marker=sign(id,site.x,y+.025,site.z,2.4,2.4,0,{background:'#9d8e6a',color:'#e9c780',subtitle:'RESEARCH SECTOR'});marker.rotation.x=-Math.PI/2;
    const sx=id==='A'?27-2.01:-27+2.01,sy=heightAt(sx,site.z)+2.1;
    sign(id+' →',sx,sy,site.z,1.9,1.3,id==='A'?-Math.PI/2:Math.PI/2,{background:'#744f3e',color:'#f0d3a3'});
  }
  // Perimeter walls and ocean-facing station facade; no disconnected toy-map base.
  for(const x of [-32,32]){block(x,1.1,0,.7,2.2,64,limestone);block(x,2.24,0,.88,.16,64,plaster);}
  for(const z of [-32,32]){block(0,1.1,z,64,2.2,.7,limestone);block(0,2.24,z,64,.16,.88,plaster);}
  sign('OBSERVATORY',0,1.3,31.62,7,1.1,Math.PI,{background:'#526660',color:'#f0e2c7',subtitle:'COASTAL RESEARCH STATION · 07'});
  // Background scenery sits outside the simulation, not across playable routes.
  block(-25,5,-39,10,10,10,limestone);cylinder(-25,11,-39,4.7,2.1,plaster);
  const dome=new THREE.Mesh(new THREE.SphereGeometry(4.9,28,16,0,Math.PI*2,0,Math.PI/2),metal);dome.position.set(-25,12,-39);dome.castShadow=settings.shadows;group.add(dome);
  pipe([-25,13,-39],[-21.5,15.5,-40],.44,metal);
  const ocean=new THREE.Mesh(new THREE.PlaneGeometry(700,700),new THREE.MeshStandardMaterial({color:0x628f9a,roughness:.3,metalness:.35}));ocean.rotation.x=-Math.PI/2;ocean.position.set(0,-4,-120);group.add(ocean);
  const terrainGeometry=new THREE.PlaneGeometry(390,95,64,20);terrainGeometry.rotateX(-Math.PI/2);
  const tp=terrainGeometry.attributes.position;
  for(let i=0;i<tp.count;i++){
    const x=tp.getX(i),z=tp.getZ(i),ridge=8+7*Math.sin(x*.017)+4*Math.cos(x*.041)+3*Math.sin(x*.073+z*.02);
    tp.setY(i,Math.max(-3,ridge*(.4+(z+48)/95)+2*Math.sin(z*.06+x*.015)));
  }
  terrainGeometry.computeVertexNormals();
  const terrain=new THREE.Mesh(terrainGeometry,new THREE.MeshStandardMaterial({color:0x67786d,roughness:1}));terrain.position.set(0,-2,-112);group.add(terrain);
  if(settings.modelDetail!=='low'){
    // Antenna mast, hanging utility cables, perimeter planters and original foliage.
    pipe([29,0,-29],[29,12,-29],.09);pipe([27.5,10,-29],[30.5,10,-29],.055);pipe([29,10,-30.5],[29,10,-27.5],.055);
    for(const [a,b]of [[[-12,4.8,16],[12,4.8,16]],[[-13,4,-8],[13,4,-8]]]){
      const points=Array.from({length:17},(_,i)=>new THREE.Vector3(THREE.MathUtils.lerp(a[0],b[0],i/16),a[1]-.65*Math.sin(i/16*Math.PI),a[2]));
      const cable=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,.018,4,false),dark);group.add(cable);
    }
    for(const [x,z]of [[-30,24],[30,24],[-30,-26],[30,-26]]){
      cylinder(x,.3,z,.55,.6,ochre,.7);const trunk=cylinder(x,2.2,z,.12,3.8,wood,.08);
      for(let j=0;j<7;j++){
        const leaf=new THREE.Mesh(new THREE.SphereGeometry(1,8,5),new THREE.MeshStandardMaterial({color:j%2?0x637763:0x849577,roughness:1}));leaf.scale.set(1.5,.3,.42);leaf.rotation.set(0,j*.9,j%2?.25:-.25);leaf.position.set(x+Math.cos(j*.9)*.55,3.9+j%2*.3,z+Math.sin(j*.9)*.55);leaf.castShadow=settings.shadows;group.add(leaf);
      }
    }
  }
  // Bake static architecture by material: hundreds of facade details remain a
  // few draw calls, rather than one draw call per sill, brick or shutter.
  group.updateMatrixWorld(true);
  const batches=new Map(),sourceGeometries=new Set();
  for(const mesh of [...group.children])if(mesh.isMesh){
    const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);sourceGeometries.add(mesh.geometry);
    if(!batches.has(mesh.material))batches.set(mesh.material,[]);batches.get(mesh.material).push(g);group.remove(mesh);
  }
  for(const [mat,geos]of batches){
    const merged=mergeGeometries(geos,false),mesh=new THREE.Mesh(merged,mat);
    mesh.castShadow=settings.shadows&&mat!==warmLight;mesh.receiveShadow=true;mesh.name='Static architecture';group.add(mesh);geos.forEach(g=>g.dispose());
  }
  sourceGeometries.forEach(g=>g.dispose());
  return {group,assets};
}
