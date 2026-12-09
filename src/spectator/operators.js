import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Preserve named animation/weapon pivots while batching the remaining equipment.
// This reduces the ten operators' draw calls without replacing the GLB asset.
export function batchOperator(source,detail='high') {
  source.updateMatrixWorld(true);
  const animated=new Set(['LegL','LegR','ArmL','ArmR','Rifle','Barrel','Magazine']);
  const root=new THREE.Group(),pivots=new Map(),batches=new Map(),originals=new Set();
  source.traverse(mesh=>{
    if(!mesh.isMesh)return;originals.add(mesh.geometry);
    if(detail==='low'&&/Pouch|Backpack|Rail|Radio|Antenna|Pocket/.test(mesh.name)||detail==='medium'&&mesh.name==='Backpack')return;
    let parent=mesh;
    while(parent&&!animated.has(parent.name))parent=parent.parent;
    const name=parent?.name||'Static';
    if(!pivots.has(name)){
      const pivot=new THREE.Group();pivot.name=name;
      if(parent)parent.matrixWorld.decompose(pivot.position,pivot.quaternion,pivot.scale);
      pivot.updateMatrixWorld(true);root.add(pivot);pivots.set(name,pivot);
    }
    const pivot=pivots.get(name),key=name+'-'+mesh.material.uuid;
    if(!batches.has(key))batches.set(key,{pivot,material:mesh.material,geometries:[]});
    const matrix=new THREE.Matrix4().copy(pivot.matrixWorld).invert().multiply(mesh.matrixWorld);
    const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();geometry.applyMatrix4(matrix);
    batches.get(key).geometries.push(geometry);
  });
  for(const {pivot,material,geometries}of batches.values()){
    const geometry=mergeGeometries(geometries,false),mesh=new THREE.Mesh(geometry,material);mesh.name=material.name+'Batch';pivot.add(mesh);geometries.forEach(g=>g.dispose());
  }
  originals.forEach(g=>g.dispose());
  return root;
}
