import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../state/gameStore';

function DoorLeaf({ side, doorRef }: { side: -1 | 1; doorRef: React.RefObject<THREE.Group | null> }) {
  return (
    <group ref={doorRef} position={[side * 1.13, 0, 11.79]}>
      <mesh position={[-side * 0.56, 1.78, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.12, 3.55, 0.22]} />
        <meshStandardMaterial color="#3b2928" roughness={0.84} />
      </mesh>
      <mesh position={[-side * 0.56, 1.79, 0.12]}>
        <boxGeometry args={[0.87, 3.18, 0.045]} />
        <meshStandardMaterial color="#614035" roughness={0.78} />
      </mesh>
      <mesh position={[-side * 0.56, 1.79, 0.15]}>
        <boxGeometry args={[0.67, 2.86, 0.035]} />
        <meshStandardMaterial color="#4b3431" roughness={0.83} />
      </mesh>
      {[0.62, 1.76, 2.89].map((y) => (
        <mesh key={y} position={[-side * 0.56, y, 0.185]}>
          <boxGeometry args={[0.58, 0.035, 0.025]} />
          <meshStandardMaterial color="#9b7850" metalness={0.53} roughness={0.42} />
        </mesh>
      ))}
      <mesh position={[-side * 0.98, 1.61, 0.22]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color="#d4b176" metalness={0.76} roughness={0.29} />
      </mesh>
    </group>
  );
}

export function EntranceDoors() {
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const screen = useGameStore((state) => state.screen);
  const startedAt = useGameStore((state) => state.cinematicStartedAt);
  useFrame(() => {
    const seconds = startedAt ? (Date.now() - startedAt) / 1000 : 0;
    const opening = screen === 'game' ? 1 : screen === 'cinematic' ? THREE.MathUtils.smoothstep(seconds, 4.2, 7.4) : 0;
    if (left.current) left.current.rotation.y = opening * 1.27;
    if (right.current) right.current.rotation.y = -opening * 1.27;
  });

  return (
    <group>
      <mesh position={[-1.18, 1.84, 11.8]} castShadow>
        <boxGeometry args={[0.2, 3.68, 0.52]} />
        <meshStandardMaterial color="#8a6745" roughness={0.63} />
      </mesh>
      <mesh position={[1.18, 1.84, 11.8]} castShadow>
        <boxGeometry args={[0.2, 3.68, 0.52]} />
        <meshStandardMaterial color="#8a6745" roughness={0.63} />
      </mesh>
      <mesh position={[0, 3.62, 11.8]} castShadow>
        <boxGeometry args={[2.58, 0.22, 0.57]} />
        <meshStandardMaterial color="#92704a" roughness={0.58} metalness={0.08} />
      </mesh>
      <mesh position={[0, 3.52, 11.77]}>
        <boxGeometry args={[2.2, 0.045, 0.59]} />
        <meshStandardMaterial color="#d0aa70" emissive="#4a2f18" emissiveIntensity={0.16} metalness={0.62} roughness={0.32} />
      </mesh>
      <DoorLeaf side={-1} doorRef={left} />
      <DoorLeaf side={1} doorRef={right} />
    </group>
  );
}
