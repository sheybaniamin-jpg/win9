// ============================================================
// MATERIALS — PBR material library with procedural canvas
// albedo/roughness/bump textures (no external assets).
// ============================================================
import * as THREE from 'three';
import { RNG } from '../core/utils.js';

const cache = new Map();

function noiseTexture(size, base, variance, seed, banding = 0) {
  const rng = new RNG(seed);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const [br, bg, bb] = base;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      let n = (rng.next() - 0.5) * 2;
      // low-frequency blotches
      n += Math.sin(x * 0.11 + seed) * Math.cos(y * 0.09 + seed) * 0.6;
      if (banding) n += Math.sin(y * banding) * 0.35;
      const v = n * variance;
      img.data[i] = Math.max(0, Math.min(255, br + v));
      img.data[i + 1] = Math.max(0, Math.min(255, bg + v));
      img.data[i + 2] = Math.max(0, Math.min(255, bb + v));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function roughnessTexture(size, lo, hi, seed) {
  const rng = new RNG(seed);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = (lo + rng.next() * (hi - lo)) * 255;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(canvas);
}

export function getMaterial(kind, repeat = 1) {
  const key = `${kind}:${repeat}`;
  if (cache.has(key)) return cache.get(key);
  let mat;
  switch (kind) {
    case 'concrete': {
      const map = noiseTexture(128, [128, 126, 118], 26, 11);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughnessMap: roughnessTexture(64, 0.75, 0.95, 12), roughness: 1, metalness: 0.02 });
      break;
    }
    case 'concrete_dark': {
      const map = noiseTexture(128, [82, 82, 78], 18, 21);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0.05 });
      break;
    }
    case 'metal': {
      const map = noiseTexture(64, [120, 126, 132], 14, 31);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.85 });
      break;
    }
    case 'metal_painted': {
      const map = noiseTexture(64, [58, 72, 48], 12, 41);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.6 });
      break;
    }
    case 'rust': {
      const map = noiseTexture(64, [112, 70, 42], 30, 51, 0.4);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0.35 });
      break;
    }
    case 'wood': {
      const map = noiseTexture(128, [106, 78, 50], 18, 61, 1.6);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.78, metalness: 0 });
      break;
    }
    case 'sandbag': {
      const map = noiseTexture(64, [132, 118, 88], 20, 71);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.96, metalness: 0 });
      break;
    }
    case 'dirt': {
      const map = noiseTexture(128, [86, 72, 52], 22, 81);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.98, metalness: 0 });
      break;
    }
    case 'asphalt': {
      const map = noiseTexture(128, [56, 56, 58], 16, 91);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0.03 });
      break;
    }
    case 'camo': {
      const map = noiseTexture(64, [62, 68, 50], 24, 101);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.85, metalness: 0.05 });
      break;
    }
    case 'cloth': {
      const map = noiseTexture(64, [52, 56, 46], 10, 111);
      map.repeat.set(repeat, repeat);
      mat = new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0 });
      break;
    }
    case 'glass':
      mat = new THREE.MeshStandardMaterial({ color: 0x88a0a8, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.32 });
      break;
    case 'weapon_metal':
      mat = new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: 0.38, metalness: 0.92 });
      break;
    case 'weapon_poly':
      mat = new THREE.MeshStandardMaterial({ color: 0x2a2c26, roughness: 0.62, metalness: 0.18 });
      break;
    case 'skin':
      mat = new THREE.MeshStandardMaterial({ color: 0xb08a68, roughness: 0.72, metalness: 0 });
      break;
    case 'flesh':
      mat = new THREE.MeshStandardMaterial({ color: 0x6a3230, roughness: 0.8, metalness: 0 });
      break;
    case 'light_red':
      mat = new THREE.MeshStandardMaterial({ color: 0xff2211, emissive: 0xff2211, emissiveIntensity: 2.2, roughness: 0.4 });
      break;
    case 'light_orange':
      mat = new THREE.MeshStandardMaterial({ color: 0xff8833, emissive: 0xff7722, emissiveIntensity: 2.4, roughness: 0.4 });
      break;
    case 'light_white':
      mat = new THREE.MeshStandardMaterial({ color: 0xf0f4ff, emissive: 0xdde8ff, emissiveIntensity: 2.6, roughness: 0.4 });
      break;
    default:
      mat = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.8, metalness: 0.1 });
  }
  cache.set(key, mat);
  return mat;
}

// Emissive line/plane helper for light cones & markers
export function emissiveMaterial(color, intensity = 1.5, opacity = 1) {
  return new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: intensity,
    transparent: opacity < 1, opacity, roughness: 0.5, metalness: 0,
  });
}
