import * as THREE from 'three';
import { MAP, heightAt, lineOfSight } from '../game/map.js';

// Camera placement is presentation only: never changes actors or match events.
export function clearCameraPoint(actor,{distance=5.5,height=2.8,side=.5}={}) {
  const base=actor.angle+Math.PI+side;
  for(const turn of [0,.55,-.55,1.1,-1.1,Math.PI]){
    const angle=base+turn,x=actor.x+Math.sin(angle)*distance,z=actor.z+Math.cos(angle)*distance;
    if(Math.abs(x)<31&&Math.abs(z)<31&&lineOfSight(actor,{x,z}))return new THREE.Vector3(x,heightAt(actor.x,actor.z)+height,z);
  }
  // Narrow corridors: shorten the arm instead of clipping through buildings.
  for(const distance of [2.5,1,.35]){
    const x=actor.x-Math.sin(actor.angle)*distance,z=actor.z-Math.cos(actor.angle)*distance;
    if(lineOfSight(actor,{x,z}))return new THREE.Vector3(x,heightAt(actor.x,actor.z)+2.3,z);
  }
  return new THREE.Vector3(actor.x,heightAt(actor.x,actor.z)+2.2,actor.z);
}
export function directorActor(snapshot,current=0) {
  const {positions,events,time}=snapshot;
  const recent=events.findLast(e=>['shot','kill','plant_start','defuse_start'].includes(e.type)&&time-e.absolute<2.5&&positions[e.actor]?.hp>0);
  if(recent)return recent.actor;
  if(positions[current]?.hp>0)return current;
  return Math.max(0,positions.findIndex(p=>p.hp>0));
}
export function applyBroadcastCamera(viewer,snapshot,dt) {
  const candidate=directorActor(snapshot,viewer.selected);
  if(viewer.time-(viewer.directorCutAt??-100)>4||snapshot.positions[viewer.selected]?.hp<=0){
    if(candidate!==viewer.selected){viewer.selected=candidate;viewer.directorCutAt=viewer.time;viewer.cameraCut=true;}
  }
  const actor=snapshot.positions[viewer.selected],target=clearCameraPoint(actor,{distance:5.6,height:2.65,side:.35});
  const cut=viewer.cameraCut||viewer.settings.reduceMotion;
  if(cut)viewer.camera.position.copy(target);else viewer.camera.position.lerp(target,1-Math.exp(-dt*5));
  viewer.camera.lookAt(actor.x+Math.sin(actor.angle)*2.6,heightAt(actor.x,actor.z)+1.3,actor.z+Math.cos(actor.angle)*2.6);
  viewer.cameraCut=false;
}
