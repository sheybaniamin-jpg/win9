import * as THREE from 'three';

// Local, original PBR materials. Texture quality controls upload resolution;
// low settings omit normal/roughness maps rather than silently fetching them.
export function createMaterials(settings,onProgress=()=>{}) {
  const loader=new THREE.TextureLoader(),cache=new Map(),pending=[];
  const quality={low:128,medium:256,high:512,ultra:512}[settings.textures]||512;
  const diagnostics={requested:0,loaded:0,failed:0};
  function texture(name,kind) {
    const key=`${name}-${kind}`;if(cache.has(key))return cache.get(key);
    diagnostics.requested++;
    let resolve;pending.push(new Promise(done=>{resolve=done;}));
    const t=loader.load(`/textures/${key}.jpg`,loaded=>{
      if(quality<loaded.image.width){const canvas=document.createElement('canvas');canvas.width=canvas.height=quality;canvas.getContext('2d').drawImage(loaded.image,0,0,quality,quality);loaded.image=canvas;loaded.needsUpdate=true;}
      diagnostics.loaded++;onProgress(diagnostics);resolve();
    },undefined,()=>{diagnostics.failed++;onProgress(diagnostics);resolve();});
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=settings.graphics==='low'?1:4;
    t.colorSpace=kind==='albedo'?THREE.SRGBColorSpace:THREE.NoColorSpace;
    cache.set(key,t);return t;
  }
  function material(name,color=0xffffff,options={}) {
    const detail=settings.textures!=='low';
    return new THREE.MeshStandardMaterial({
      color,map:texture(name,'albedo'),
      ...(detail?{normalMap:texture(name,'normal'),normalScale:new THREE.Vector2(.65,.65),roughnessMap:texture(name,'roughness')}:{}),
      roughness:.92,metalness:name==='metal'?.38:0,...options,
    });
  }
  return {material,texture,pending,diagnostics};
}

export function signMaterial(text,{background='#243038',color='#ede2c9',subtitle='',width=512,height=256}={}) {
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d');c.fillStyle=background;c.fillRect(0,0,width,height);
  c.strokeStyle=color;c.globalAlpha=.5;c.lineWidth=3;c.strokeRect(12,12,width-24,height-24);c.globalAlpha=1;
  c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
  c.font=`700 ${text.length<5?120:text.length<13?54:36}px sans-serif`;c.fillText(text,width/2,subtitle?height*.42:height*.52,width-38);
  if(subtitle){c.font='500 17px sans-serif';c.fillText(subtitle,width/2,height*.78,width-45);}
  // Original painted sign wear, not an externally sourced decal.
  for(let i=0;i<90;i++){c.fillStyle=i%2?'#00000013':'#ffffff14';c.fillRect((i*127)%width,(i*73)%height,(i%9)+1,1);}
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  return new THREE.MeshStandardMaterial({map:t,roughness:.9,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
}
