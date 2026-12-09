import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { batchOperator } from '../src/spectator/operators.js';
import { clearCameraPoint, directorActor } from '../src/spectator/cameras.js';
import { lineOfSight } from '../src/game/map.js';
import { Spectator } from '../src/spectator/viewer.js';

test('resizing a paused scene requests a redraw instead of leaving a cleared canvas',()=>{
  let size=null,projected=false;
  const viewer={needsRender:false,playing:false,canvas:{parentElement:{getBoundingClientRect:()=>({width:1280,height:720})}},renderer:{setSize:(...args)=>{size=args;}},camera:{updateProjectionMatrix:()=>{projected=true;}}};
  Spectator.prototype.resize.call(viewer);
  assert.equal(viewer.needsRender,true);assert.equal(viewer.playing,false);assert.deepEqual(size,[1280,720,false]);assert.equal(viewer.camera.aspect,1280/720);assert.equal(projected,true);
});

test('all original PBR materials ship local albedo, normal and roughness assets',async()=>{
  for(const name of ['plaster','cobble','wood','metal','fabric','roof'])for(const kind of ['albedo','normal','roughness']){
    const path=new URL(`../public/textures/${name}-${kind}.jpg`,import.meta.url),bytes=await readFile(path);
    assert.ok(bytes.length>1000);assert.equal(bytes.readUInt16BE(0),0xffd8);assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);
  }
});
test('original GLB has actual UVs on every mesh and retained articulation nodes',async()=>{
  const bytes=await readFile(new URL('../public/models/operator.glb',import.meta.url));
  assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(8),bytes.length);
  const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert.equal(gltf.meshes.length,55);
  for(const mesh of gltf.meshes)for(const p of mesh.primitives){assert.ok(Number.isInteger(p.attributes.TEXCOORD_0));assert.equal(gltf.accessors[p.attributes.TEXCOORD_0].type,'VEC2');}
  for(const name of ['Body','LegL','LegR','ArmL','ArmR','Rifle','Barrel','Magazine'])assert.ok(gltf.nodes.some(n=>n.name===name));
});
test('operator batching preserves named pivots and world-space geometry positions',()=>{
  const source=new THREE.Group(),mat=new THREE.MeshStandardMaterial();mat.name='Uniform';
  const leg=new THREE.Mesh(new THREE.BoxGeometry(.2,.7,.2),mat);leg.name='LegL';leg.position.set(-.13,.88,0);source.add(leg);
  const boot=new THREE.Mesh(new THREE.BoxGeometry(.2,.2,.3),mat);boot.name='BootL';boot.position.set(0,-.77,.055);leg.add(boot);
  const torso=new THREE.Mesh(new THREE.BoxGeometry(.4,.5,.3),mat);torso.position.set(0,1.1,0);source.add(torso);
  const batched=batchOperator(source);batched.updateMatrixWorld(true);
  const pivot=batched.getObjectByName('LegL');assert.ok(pivot);assert.ok(pivot.isGroup);assert.equal(pivot.position.y,.88);assert.equal(pivot.children.length,1);
  const bounds=new THREE.Box3().setFromObject(pivot);assert.ok(Math.abs(bounds.min.y-.01)<.001);assert.ok(Math.abs(bounds.max.y-1.23)<.001);
});
test('close cameras stay on the visible side of solid walls, even in narrow lanes',()=>{
  for(const actor of [{x:19,z:6,angle:Math.PI},{x:0,z:0,angle:0},{x:-18,z:-4,angle:2},{x:0,z:23,angle:0}]){
    const point=clearCameraPoint(actor);assert.ok(lineOfSight(actor,{x:point.x,z:point.z}));assert.ok(Number.isFinite(point.y));assert.ok(point.y>2);
  }
});
test('broadcast director follows recorded recent action and avoids dead selected actors',()=>{
  const positions=[{hp:100},{hp:0},{hp:100}];
  assert.equal(directorActor({positions,time:12,events:[{type:'shot',actor:2,absolute:11}]},0),2);
  assert.equal(directorActor({positions,time:12,events:[]},1),0);
  assert.equal(directorActor({positions,time:12,events:[{type:'kill',actor:1,absolute:11}]},0),0);
});
