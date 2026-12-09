import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildMap } from './map-scene.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { applyBroadcastCamera, clearCameraPoint } from './cameras.js';
import { batchOperator } from './operators.js';
import { WEAPONS } from '../game/constants.js';
import { MAP, heightAt } from '../game/map.js';
import { clamp } from '../game/random.js';
import { sampleMap } from './playback.js';
import { MatchAudio } from './audio.js';
import { drawTacticalMap } from '../ui/tactical-map.js';

const TEAM_COLORS=[0xb59aef,0x8fc7ef];
export class Spectator {
  constructor({canvas,result,settings,onUpdate,onEnd,onMapChange,replay=false}) {
    this.canvas=canvas;this.result=result;this.settings=settings;this.onUpdate=onUpdate;this.onEnd=onEnd;this.onMapChange=onMapChange;
    this.mapIndex=replay?0:(result.playback?.map||0);this.time=replay?0:(result.playback?.time||0);this.speed=result.playback?.speed||1;
    this.playing=true;this.cameraMode='broadcast';this.cameraCut=true;this.selected=0;this.disposed=false;this.models=[];this.tracers=[];this.grenades=[];this.lastHUD=0;this.lastEvent=-1;this.fps=0;this.fpsFrames=0;this.fpsSince=performance.now();this.audio=new MatchAudio(settings);
    this.audio.unlock();
    try {this.setup3D();}catch(error){console.warn('WebGL unavailable; using tactical replay.',error);this.setupFallback();}
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.canvas.parentElement);this.resize();
    this.lastFrame=performance.now();this.tick=this.tick.bind(this);this.raf=requestAnimationFrame(this.tick);
    this.canvas.addEventListener('pointerdown',this.pointerDown=e=>{this.pointerStart=[e.clientX,e.clientY];this.audio.unlock();});
    this.canvas.addEventListener('pointerup',this.pointerUp=e=>this.pick(e));
  }
  get map(){return this.result.maps[this.mapIndex];}
  setup3D() {
    this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,antialias:this.settings.graphics!=='low',powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75)*this.settings.resolution);
    this.renderer.shadowMap.enabled=this.settings.shadows;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xbacbcd);this.scene.fog=new THREE.Fog(0xbacbcd,85,230);
    const pmrem=new THREE.PMREMGenerator(this.renderer),room=new RoomEnvironment();this.environmentTarget=pmrem.fromScene(room,.04);this.scene.environment=this.environmentTarget.texture;this.scene.environmentIntensity=.45;room.dispose();pmrem.dispose();
    this.camera=new THREE.PerspectiveCamera(54,1,.08,450);this.camera.position.set(48,62,60);
    this.controls=new OrbitControls(this.camera,this.canvas);this.controls.target.set(0,0,-2);this.controls.enableDamping=true;this.controls.dampingFactor=.07;this.controls.minDistance=4;this.controls.maxDistance=110;this.controls.maxPolarAngle=Math.PI*.49;this.controls.enabled=false;
    const hemi=new THREE.HemisphereLight(0xd3e7f0,0x8a7351,1.8);this.scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xffe4bd,3.1);sun.position.set(-20,48,20);sun.castShadow=this.settings.shadows;
    const size=this.settings.graphics==='ultra'?2048:this.settings.graphics==='medium'?512:1024;sun.shadow.mapSize.set(size,size);Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:1,far:120});sun.shadow.bias=-.001;sun.shadow.normalBias=.025;this.scene.add(sun);
    const fill=new THREE.DirectionalLight(0xb9d8e6,.45);fill.position.set(30,20,-30);this.scene.add(fill);
    const environment=buildMap(this.scene,this.settings,progress=>{
      this.canvas.dataset.textures=String(progress.loaded);this.canvas.dataset.textureErrors=String(progress.failed);
    });this.mapGroup=environment.group;this.materialAssets=environment.assets;
    this.setupEffects();
    this.loadModels().catch(error=>{if(this.disposed)return;console.error('Original operator model failed to load:',error);this.canvas.dataset.modelError='true';this.makeFallbackModels();});
    this.canvas.dataset.renderer='webgl';this.canvas.dataset.status='loading';
    this.camera.lookAt(this.controls.target);
  }
  setupFallback() {
    this.renderer?.dispose();this.renderer=null;
    const replacement=document.createElement('canvas');replacement.id=this.canvas.id;replacement.className=this.canvas.className;replacement.setAttribute('aria-label','Tactical replay of actual simulated match positions');this.canvas.replaceWith(replacement);this.canvas=replacement;
    this.context=this.canvas.getContext('2d');this.canvas.dataset.renderer='tactical';this.canvas.dataset.status='ready';this.canvas.dataset.players='10';
    const notice=document.querySelector('#renderer-notice');if(notice){notice.hidden=false;notice.textContent='WebGL unavailable · Tactical playback is active';}
  }
  setupEffects() {
    this.dummy=new THREE.Object3D();
    this.flashGeometry=new THREE.ConeGeometry(.13,.45,6);this.flashMaterial=new THREE.MeshBasicMaterial({color:0xffd184,transparent:true,opacity:.9,depthWrite:false});
    for(let i=0;i<24;i++) {
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
      const line=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:0xffdb89,transparent:true,opacity:.9}));line.visible=false;this.scene.add(line);this.tracers.push({line,until:0});
    }
    const smokeMaterial=new THREE.MeshStandardMaterial({color:0xbac0c4,transparent:true,opacity:.13,depthWrite:false,roughness:1});
    this.smoke=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),smokeMaterial,120);this.smoke.count=0;this.scene.add(this.smoke);
    const grenadeGeo=new THREE.SphereGeometry(.17,8,6),grenadeMat=new THREE.MeshStandardMaterial({color:0xd0ab6d,emissive:0x71501c});
    for(let i=0;i<12;i++){const mesh=new THREE.Mesh(grenadeGeo,grenadeMat);mesh.visible=false;this.scene.add(mesh);this.grenades.push(mesh);}
    this.bomb=new THREE.Group();const device=new THREE.Mesh(new THREE.BoxGeometry(.5,.22,.36),new THREE.MeshStandardMaterial({color:0x36392b}));this.bomb.add(device);
    const led=new THREE.Mesh(new THREE.SphereGeometry(.07,6,6),new THREE.MeshBasicMaterial({color:0xff655c}));led.position.set(.12,.15,.1);this.bomb.add(led);
    this.bombRing=new THREE.Mesh(new THREE.RingGeometry(.6,.7,24),new THREE.MeshBasicMaterial({color:0xf29b68,transparent:true,opacity:.7,side:THREE.DoubleSide}));this.bombRing.rotation.x=-Math.PI/2;this.bomb.add(this.bombRing);this.scene.add(this.bomb);
  }
  async loadModels() {
    const gltf=await new GLTFLoader().loadAsync('/models/operator.glb');
    if(this.disposed){gltf.scene.traverse(m=>{m.geometry?.dispose();if(m.material)m.material.dispose();});return;}
    const template=batchOperator(gltf.scene,this.settings.modelDetail);
    const teamMaterials=[new Map(),new Map()];
    for(let i=0;i<10;i++){
      const model=template.clone(true),team=i<5?0:1;
      model.traverse(mesh=>{if(mesh.isMesh){
        const name=mesh.material.name,key=name;
        if(!teamMaterials[team].has(key)){
          const mat=mesh.material.clone(),assets=this.materialAssets;
          if(['Uniform','Armor','Boots','Mask','Straps'].includes(name)){
            mat.map=assets.texture('fabric','albedo');
            if(this.settings.textures!=='low'){mat.normalMap=assets.texture('fabric','normal');mat.normalScale.set(.45,.45);mat.roughnessMap=assets.texture('fabric','roughness');}
            if(name==='Uniform')mat.color.setHex(team===0?0xc8bb92:0x8b9da4);
          }
          if(name==='Weapon'){
            mat.map=assets.texture('metal','albedo');mat.color.setHex(0x727b78);
            if(this.settings.textures!=='low'){mat.normalMap=assets.texture('metal','normal');mat.normalScale.set(.15,.15);}
          }
          if(name==='Accent')mat.color.setHex(TEAM_COLORS[team]);
          teamMaterials[team].set(key,mat);
        }
        mesh.material=teamMaterials[team].get(key);
        if((this.settings.modelDetail==='low'&&/Pouch|Backpack|Rail|Radio|Antenna|Pocket/.test(mesh.name))||(this.settings.modelDetail==='medium'&&mesh.name==='Backpack'))mesh.visible=false;
        mesh.castShadow=this.settings.shadows&&!['Visor','Skin','Accent'].includes(name);mesh.receiveShadow=true;
      }});
      this.addOperator(model,i);
    }
    await Promise.all(this.materialAssets.pending);
    if(this.disposed)return;
    this.needsRender=true;this.canvas.dataset.materials='pbr-local';this.canvas.dataset.operator='textured-uv-glb';
    // Source materials are not used by clones; geometry is shared across all ten.
    gltf.scene.traverse(m=>{if(m.material)m.material.dispose();});
    this.canvas.dataset.status='ready';this.canvas.dataset.players=String(this.models.length);
  }
  makeFallbackModels() {
    if(this.models.length)return;
    for(let i=0;i<10;i++){const model=new THREE.Group(),body=new THREE.Mesh(new THREE.CapsuleGeometry(.3,1,4,6),new THREE.MeshStandardMaterial({color:TEAM_COLORS[i<5?0:1]}));body.position.y=.9;model.add(body);this.addOperator(model,i);}
    this.canvas.dataset.status='ready';this.canvas.dataset.players='10';
  }
  addOperator(model,index) {
    const wrapper=new THREE.Group();wrapper.userData.actorIndex=index;wrapper.add(model);
    const ring=new THREE.Mesh(new THREE.RingGeometry(.5,.64,20),new THREE.MeshBasicMaterial({color:TEAM_COLORS[index<5?0:1],side:THREE.DoubleSide,transparent:true,opacity:.8}));ring.rotation.x=-Math.PI/2;ring.position.y=.06;wrapper.add(ring);
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;const c=canvas.getContext('2d');c.fillStyle='#11151ecc';c.fillRect(0,0,256,64);c.fillStyle=index<5?'#d5c0ff':'#b9e2ff';c.font='600 30px Inter,sans-serif';c.textAlign='center';c.fillText(this.map.roster[index].handle,128,43);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const label=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true}));label.scale.set(1.3,.32,1);label.position.y=2.12;wrapper.add(label);
    const muzzle=new THREE.Mesh(this.flashGeometry,this.flashMaterial);muzzle.position.set(.27,1.24,1.03);muzzle.rotation.x=Math.PI/2;muzzle.visible=false;wrapper.add(muzzle);
    this.scene.add(wrapper);this.models.push({wrapper,model,ring,label,muzzle,flashUntil:0,rifle:model.getObjectByName('Rifle'),barrel:model.getObjectByName('Barrel'),magazine:model.getObjectByName('Magazine'),left:model.getObjectByName('LegL'),right:model.getObjectByName('LegR'),armL:model.getObjectByName('ArmL'),armR:model.getObjectByName('ArmR'),lastX:0,lastZ:0});
  }
  resize() {
    this.needsRender=true; // Resizing clears the buffer, even while playback is paused.
    const rect=this.canvas.parentElement.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height);
    if(this.renderer){this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
    else {this.canvas.width=w;this.canvas.height=h;}
  }
  setSpeed(speed){this.speed=clamp(Number(speed),.25,16);this.audio.unlock();this.flush();}
  setPlaying(value){this.playing=value;this.audio.unlock();this.flush();}
  toggle(){this.setPlaying(!this.playing);}
  seek(time){this.time=clamp(Number(time),0,this.map.duration);this.cameraCut=true;this.directorCutAt=-100;this.lastEvent=this.time;this.flush();}
  selectRound(index){const r=this.map.rounds[clamp(Number(index),0,this.map.rounds.length-1)];this.seek(r.start);}
  selectMap(index){this.mapIndex=clamp(Number(index),0,this.result.maps.length-1);this.time=0;this.lastEvent=-1;this.onMapChange?.(this.mapIndex);this.flush();}
  selectActor(index){this.selected=clamp(Number(index),0,9);if(['tactical','broadcast','cinematic'].includes(this.cameraMode))this.setCamera('follow');this.flush();}
  setCamera(mode) {
    if(!['broadcast','tactical','free','follow','first-person','cinematic'].includes(mode))return;
    this.cameraMode=mode;this.cameraCut=true;this.canvas.dataset.camera=mode;
    if(this.camera){this.camera.fov=mode==='tactical'?43:54;this.camera.updateProjectionMatrix();}
    if(this.controls){this.controls.enabled=mode==='free';this.controls.enablePan=mode==='free';if(mode==='tactical'){this.camera.position.set(37,48,45);this.controls.target.set(0,0,-2);this.camera.lookAt(this.controls.target);}if(mode==='free')this.controls.target.set(0,0,-2);}
    this.flush();
  }
  pick(event) {
    if(!this.renderer||!this.pointerStart||Math.hypot(event.clientX-this.pointerStart[0],event.clientY-this.pointerStart[1])>6)return;
    const rect=this.canvas.getBoundingClientRect(),mouse=new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(mouse,this.camera);
    const hit=ray.intersectObjects(this.models.map(m=>m.wrapper),true)[0];
    if(hit){let object=hit.object;while(object&&object.userData.actorIndex===undefined)object=object.parent;if(object)this.selectActor(object.userData.actorIndex);}
  }
  flush(){this.lastHUD=0;this.needsRender=true;}
  showShot(event,now) {
    const effect=this.tracers.find(t=>t.until<now)||this.tracers[0];
    const y1=heightAt(...event.from)+1.25,y2=heightAt(...event.to)+1.1;
    const positions=effect.line.geometry.attributes.position;positions.setXYZ(0,event.from[0],y1,event.from[1]);positions.setXYZ(1,event.to[0],y2,event.to[1]);positions.needsUpdate=true;effect.until=now+85;effect.line.visible=true;const operator=this.models[event.actor];if(operator&&this.settings.effects!=='low')operator.flashUntil=now+85;
  }
  update3D(snapshot,now,dt) {
    const {positions,bomb,events}=snapshot;
    this.models.forEach((object,i)=>{
      const p=positions[i],moving=Math.hypot(p.x-object.lastX,p.z-object.lastZ)>.002;
      object.lastX=p.x;object.lastZ=p.z;
      object.wrapper.position.set(p.x,heightAt(p.x,p.z)+(p.hp<=0?.18:0),p.z);object.wrapper.rotation.y=p.angle;
      object.model.rotation.z=THREE.MathUtils.damp(object.model.rotation.z,p.hp<=0?-Math.PI/2:0,12,dt);
      object.model.visible=!(this.cameraMode==='first-person'&&(i===this.selected||Math.hypot(p.x-positions[this.selected].x,p.z-positions[this.selected].z)<.85));
      const stride=moving&&p.hp>0?Math.sin(this.time*9+i)*.33:0;
      if(object.left)object.left.rotation.x=stride;if(object.right)object.right.rotation.x=-stride;
      if(object.armL)object.armL.rotation.x=-stride*.07;if(object.armR)object.armR.rotation.x=stride*.07;
      object.ring.visible=p.hp>0&&['tactical','free','cinematic'].includes(this.cameraMode);object.ring.scale.setScalar(i===this.selected?1.25:1);object.ring.material.opacity=i===this.selected?1:.45;
      object.label.visible=p.hp>0&&!(['broadcast','follow','first-person'].includes(this.cameraMode)&&i===this.selected);object.label.material.depthTest=!['tactical','cinematic'].includes(this.cameraMode);if(!['tactical','free','cinematic'].includes(this.cameraMode)&&Math.hypot(p.x-positions[this.selected].x,p.z-positions[this.selected].z)<1.3)object.label.visible=false;
      const category=WEAPONS[snapshot.round.equipment[i].weapon]?.category,pistol=category==='Pistol';
      if(object.rifle){object.rifle.scale.set(1,1,pistol ? .4 : category==='Sniper' ? 1.25 : 1);object.rifle.position.z=(pistol ? .3 : .43)-(object.flashUntil>now ? .06 : 0);}
      if(object.barrel)object.barrel.visible=!pistol;
      if(object.magazine)object.magazine.visible=!pistol&&this.settings.modelDetail!=='low';
      object.muzzle.position.z=pistol ? .55 : 1.03;object.muzzle.visible=p.hp>0&&object.flashUntil>now;
      const interacting=(bomb[0]==='carried'&&bomb[4]===i&&bomb[5]>0)||(bomb[0]==='planted'&&bomb[6]===i&&bomb[7]>0);
      object.model.position.y=interacting?-.25:0;if(interacting&&object.armL)object.armL.rotation.x=-1.25;
    });
    for(const event of events)if(event.absolute>this.lastEvent&&event.absolute<=this.time){
      if(event.type==='shot')this.showShot(event,now);
      this.audio.play(event.type,this.map.rounds[snapshot.roundIndex].equipment[event.actor]?.weapon);
    }
    this.lastEvent=this.time;
    for(const effect of this.tracers)effect.line.visible=effect.until>now;
    let gi=0,si=0;
    for(const event of events.filter(e=>e.type==='grenade'&&this.time-e.absolute<11)){
      const elapsed=this.time-event.absolute,flight=elapsed/(event.flight||1.2);
      if(flight<1&&gi<this.grenades.length){const mesh=this.grenades[gi++];mesh.visible=true;mesh.position.set(THREE.MathUtils.lerp(event.from[0],event.to[0],flight),1+Math.sin(flight*Math.PI)*5,THREE.MathUtils.lerp(event.from[1],event.to[1],flight));}
      if(event.kind==='smoke'&&elapsed>=(event.flight||1.2)&&elapsed<(event.flight||1.2)+9){const count=({low:3,medium:6,high:9,ultra:12}[this.settings.effects]||9);for(let i=0;i<count&&si<120;i++){const angle=i*2.399;this.dummy.position.set(event.to[0]+Math.cos(angle)*1.5,.8+(i%3)*.6,event.to[1]+Math.sin(angle)*1.5);this.dummy.scale.setScalar(1.4+Math.sin(elapsed+i)*.2);this.dummy.updateMatrix();this.smoke.setMatrixAt(si++,this.dummy.matrix);}}
    }
    for(let i=gi;i<this.grenades.length;i++)this.grenades[i].visible=false;
    this.smoke.count=si;this.smoke.instanceMatrix.needsUpdate=true;
    this.bomb.visible=!['exploded','defused'].includes(bomb[0]);this.bomb.position.set(bomb[1],heightAt(bomb[1],bomb[2])+(bomb[0]==='carried'&&!bomb[5]?1:.2),bomb[2]);this.bombRing.visible=bomb[0]==='planted';this.bombRing.scale.setScalar(1+Math.sin(now*.008)*.2);
    const selected=positions[this.selected],height=heightAt(selected.x,selected.z);
    if(this.cameraMode==='broadcast'){
      applyBroadcastCamera(this,snapshot,dt);
    }else if(this.cameraMode==='follow'){
      const target=clearCameraPoint(selected,{distance:4.7,height:2.6,side:.32});
      if(this.cameraCut||this.settings.reduceMotion)this.camera.position.copy(target);else this.camera.position.lerp(target,1-Math.exp(-dt*7));
      this.camera.lookAt(selected.x+Math.sin(selected.angle)*1.8,height+1.2,selected.z+Math.cos(selected.angle)*1.8);this.cameraCut=false;
    }else if(this.cameraMode==='first-person'){
      this.camera.position.set(selected.x,height+1.68,selected.z);this.camera.lookAt(selected.x+Math.sin(selected.angle)*10,height+1.3,selected.z+Math.cos(selected.angle)*10);
    }else if(this.cameraMode==='cinematic'){
      const theta=this.time*.025+.8;this.camera.position.set(Math.sin(theta)*57,42,Math.cos(theta)*57);this.camera.lookAt(0,0,-3);
    }else if(this.cameraMode==='free')this.controls.update();
    this.canvas.dataset.camera=this.cameraMode;
    this.renderer.render(this.scene,this.camera);
  }
  drawFallback(snapshot) {
    const c=this.context,w=this.canvas.width,h=this.canvas.height;
    const scratch=this.fallbackMap??=document.createElement('canvas');if(scratch.width!==w||scratch.height!==h){scratch.width=w;scratch.height=h;drawTacticalMap(scratch);}
    c.drawImage(scratch,0,0);const scale=Math.min(w,h)/66;
    snapshot.positions.forEach((p,i)=>{c.fillStyle=p.hp>0?(i<5?'#bc9af4':'#8fc7ef'):'#625b65';c.beginPath();c.arc(w/2+p.x*scale,h/2+p.z*scale,p.hp>0?5:3,0,Math.PI*2);c.fill();c.fillStyle='#eee';c.font='10px Inter';c.textAlign='center';c.fillText(this.map.roster[i].handle,w/2+p.x*scale,h/2+p.z*scale-9);});
  }
  tick(now) {
    if(this.disposed)return;
    const dt=Math.min(.1,(now-this.lastFrame)/1000);this.lastFrame=now;
    if(this.playing){this.time+=dt*this.speed;if(this.time>=this.map.duration){if(this.mapIndex<this.result.maps.length-1){this.selectMap(this.mapIndex+1);}else{this.time=this.map.duration;this.playing=false;this.onEnd?.();}}}
    const snapshot=sampleMap(this.map,this.time);
    const draw=this.playing||this.needsRender||this.cameraMode==='free';
    if(draw){if(this.renderer)this.update3D(snapshot,now,dt);else this.drawFallback(snapshot);this.fpsFrames++;this.needsRender=false;}
    if(now-this.fpsSince>=1000){this.fps=Math.round(this.fpsFrames*1000/(now-this.fpsSince));this.fpsFrames=0;this.fpsSince=now;}
    if(now-this.lastHUD>180){this.lastHUD=now;this.result.playback={map:this.mapIndex,time:this.time,speed:this.speed};this.onUpdate?.({...snapshot,mapIndex:this.mapIndex,playing:this.playing,speed:this.speed,cameraMode:this.cameraMode,selected:this.selected,fps:this.fps,drawCalls:this.renderer?.info.render.calls||0,renderer:this.renderer?'WebGL':'Tactical'});}
    this.raf=requestAnimationFrame(this.tick);
  }
  dispose() {
    this.disposed=true;cancelAnimationFrame(this.raf);this.resizeObserver?.disconnect();this.canvas.removeEventListener('pointerdown',this.pointerDown);this.canvas.removeEventListener('pointerup',this.pointerUp);this.controls?.dispose();this.audio.dispose();this.environmentTarget?.dispose();
    if(this.scene){const geometries=new Set(),materials=new Set(),textures=new Set();this.scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const material of [o.material].flat().filter(Boolean)){materials.add(material);for(const value of Object.values(material))if(value?.isTexture)textures.add(value);}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
    if(this.renderer){this.renderer.renderLists.dispose();this.renderer.dispose();this.renderer.forceContextLoss();}
  }
}
