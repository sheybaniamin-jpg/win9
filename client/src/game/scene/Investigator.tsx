import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

function Boot() {
  return (
    <group>
      <mesh position={[0, 0.13, -0.07]} castShadow>
        <boxGeometry args={[0.28, 0.23, 0.47]} />
        <meshStandardMaterial color="#1c1b20" roughness={0.74} />
      </mesh>
      <mesh position={[0, 0.025, -0.1]} castShadow>
        <boxGeometry args={[0.3, 0.07, 0.52]} />
        <meshStandardMaterial color="#18171a" roughness={0.64} />
      </mesh>
      <mesh position={[0, 0.15, 0.18]}>
        <boxGeometry args={[0.22, 0.15, 0.08]} />
        <meshStandardMaterial color="#a88a61" metalness={0.48} roughness={0.4} />
      </mesh>
    </group>
  );
}

function Leg({ side, moving }: { side: -1 | 1; moving: boolean }) {
  const leg = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (leg.current) leg.current.rotation.x = moving ? Math.sin(clock.elapsedTime * 9 + (side === 1 ? Math.PI : 0)) * 0.34 : Math.sin(clock.elapsedTime * 1.2 + (side === 1 ? 0.7 : 0)) * 0.025;
  });
  return (
    <group ref={leg} position={[side * 0.2, 0.76, 0]}>
      <mesh position={[0, -0.27, 0.015]} castShadow>
        <capsuleGeometry args={[0.14, 0.36, 5, 9]} />
        <meshStandardMaterial color="#35313a" roughness={0.87} />
      </mesh>
      <Boot />
      <mesh position={[side * 0.08, -0.11, 0.11]} rotation={[0, 0, side * -0.17]}>
        <boxGeometry args={[0.055, 0.23, 0.035]} />
        <meshStandardMaterial color="#8b5843" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Arm({ side, moving }: { side: -1 | 1; moving: boolean }) {
  const arm = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (arm.current) arm.current.rotation.x = moving ? Math.sin(clock.elapsedTime * 9 + (side === 1 ? 0 : Math.PI)) * 0.31 : Math.sin(clock.elapsedTime * 1.1 + side) * 0.035;
  });
  return (
    <group ref={arm} position={[side * 0.4, 1.37, 0.015]}>
      <mesh position={[side * 0.035, -0.25, 0]} rotation={[0, 0, side * -0.1]} castShadow>
        <capsuleGeometry args={[0.13, 0.43, 5, 9]} />
        <meshStandardMaterial color="#383039" roughness={0.84} />
      </mesh>
      <mesh position={[side * 0.045, -0.53, -0.035]} castShadow>
        <sphereGeometry args={[0.135, 12, 10]} />
        <meshStandardMaterial color="#bb8b71" roughness={0.88} />
      </mesh>
      <mesh position={[side * 0.045, -0.52, -0.136]}>
        <boxGeometry args={[0.16, 0.05, 0.04]} />
        <meshStandardMaterial color="#c7b28c" roughness={0.9} />
      </mesh>
      <mesh position={[side * 0.16, -0.2, -0.1]} rotation={[0, 0, side * -0.4]}>
        <boxGeometry args={[0.055, 0.17, 0.04]} />
        <meshStandardMaterial color="#a98d68" metalness={0.4} roughness={0.52} />
      </mesh>
    </group>
  );
}

function Face() {
  return (
    <group position={[0, 1.82, -0.018]}>
      <mesh scale={[0.83, 1, 0.82]} castShadow>
        <sphereGeometry args={[0.28, 24, 20]} />
        <meshStandardMaterial color="#d3a88d" roughness={0.88} />
      </mesh>
      {/* Distinctive brow, tired amber eyes, a small nose and a tense mouth keep the face readable from above. */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.105, 0.025, -0.221]}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.061, 12, 10]} />
            <meshStandardMaterial color="#f0e4d6" roughness={0.48} />
          </mesh>
          <mesh position={[0.008, -0.001, -0.045]}>
            <sphereGeometry args={[0.032, 12, 10]} />
            <meshStandardMaterial color="#7a6042" roughness={0.35} />
          </mesh>
          <mesh position={[0.011, -0.001, -0.067]}>
            <sphereGeometry args={[0.014, 9, 8]} />
            <meshStandardMaterial color="#19181c" roughness={0.2} />
          </mesh>
          <mesh position={[-0.016, 0.013, -0.08]}>
            <sphereGeometry args={[0.008, 8, 8]} />
            <meshBasicMaterial color="#fff6e9" />
          </mesh>
          <mesh position={[0, 0.085, -0.015]} rotation={[0, 0, side * -0.12]}>
            <boxGeometry args={[0.15, 0.042, 0.065]} />
            <meshStandardMaterial color="#392a2a" roughness={0.95} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -0.035, -0.255]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.058, 0.14, 6]} />
        <meshStandardMaterial color="#bc8b72" roughness={0.8} />
      </mesh>
      <mesh position={[0, -0.125, -0.236]} scale={[1, 0.58, 0.32]}>
        <sphereGeometry args={[0.052, 10, 8]} />
        <meshStandardMaterial color="#684844" roughness={0.9} />
      </mesh>
      <mesh position={[-0.17, -0.105, -0.16]} scale={[0.06, 0.034, 0.02]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#a97065" roughness={0.95} />
      </mesh>
    </group>
  );
}

function Hair() {
  return (
    <group position={[0, 1.82, 0.012]}>
      <mesh position={[0, 0.18, 0.025]} scale={[0.88, 0.66, 0.86]} castShadow>
        <sphereGeometry args={[0.3, 20, 16]} />
        <meshStandardMaterial color="#211d23" roughness={0.96} />
      </mesh>
      <mesh position={[-0.19, 0.08, -0.07]} rotation={[0, 0, 0.28]} castShadow>
        <sphereGeometry args={[0.16, 16, 12]} />
        <meshStandardMaterial color="#282128" roughness={0.96} />
      </mesh>
      <mesh position={[0.19, 0.09, -0.04]} rotation={[0, 0, -0.18]} castShadow>
        <sphereGeometry args={[0.15, 16, 12]} />
        <meshStandardMaterial color="#282128" roughness={0.96} />
      </mesh>
      <mesh position={[-0.18, -0.1, 0.14]} rotation={[0.06, 0, 0.12]} castShadow>
        <capsuleGeometry args={[0.095, 0.39, 5, 9]} />
        <meshStandardMaterial color="#211d23" roughness={0.96} />
      </mesh>
      <mesh position={[0.18, -0.11, 0.14]} rotation={[-0.08, 0, -0.15]} castShadow>
        <capsuleGeometry args={[0.09, 0.35, 5, 9]} />
        <meshStandardMaterial color="#211d23" roughness={0.96} />
      </mesh>
      <mesh position={[-0.055, 0.08, -0.232]} rotation={[0, 0, 0.08]}>
        <sphereGeometry args={[0.12, 14, 9]} />
        <meshStandardMaterial color="#211d23" roughness={0.96} />
      </mesh>
      <mesh position={[0.075, 0.065, -0.225]} rotation={[0, 0, -0.12]}>
        <sphereGeometry args={[0.095, 14, 9]} />
        <meshStandardMaterial color="#211d23" roughness={0.96} />
      </mesh>
      <mesh position={[-0.21, -0.02, -0.11]} rotation={[0, 0, -0.3]}>
        <torusGeometry args={[0.07, 0.018, 6, 12]} />
        <meshStandardMaterial color="#bd9364" metalness={0.7} roughness={0.36} />
      </mesh>
    </group>
  );
}

function CloakDetails() {
  return (
    <group>
      <mesh position={[0, 1.07, 0.285]}>
        <boxGeometry args={[0.31, 0.72, 0.045]} />
        <meshStandardMaterial color="#201f25" roughness={0.85} />
      </mesh>
      {[-0.14, 0.14].map((x) => (
        <mesh key={x} position={[x, 1.08, 0.316]}>
          <sphereGeometry args={[0.035, 10, 8]} />
          <meshStandardMaterial color="#b39467" metalness={0.68} roughness={0.37} />
        </mesh>
      ))}
      <mesh position={[0, 1.48, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.22, 0.085, 10, 24]} />
        <meshStandardMaterial color="#8c5143" roughness={0.92} />
      </mesh>
      <mesh position={[0.23, 1.42, 0.235]} rotation={[0, 0, 0.15]}>
        <boxGeometry args={[0.18, 0.46, 0.31]} />
        <meshStandardMaterial color="#564239" roughness={0.91} />
      </mesh>
      <mesh position={[0.23, 1.49, 0.4]} rotation={[0, 0, 0.15]}>
        <boxGeometry args={[0.1, 0.08, 0.02]} />
        <meshStandardMaterial color="#bd9c68" metalness={0.65} roughness={0.36} />
      </mesh>
      <mesh position={[-0.27, 1.57, 0.1]} rotation={[0, 0, 0.6]}>
        <boxGeometry args={[0.1, 0.17, 0.065]} />
        <meshStandardMaterial color="#c5a875" metalness={0.6} roughness={0.44} />
      </mesh>
    </group>
  );
}

export function Investigator({ moving }: { moving: boolean }) {
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    if (body.current) body.current.position.y = moving ? Math.abs(Math.sin(time * 9)) * 0.045 : Math.sin(time * 1.4) * 0.012;
    if (head.current) {
      head.current.rotation.z = Math.sin(time * 0.9) * 0.025;
      head.current.rotation.x = Math.sin(time * 0.6) * 0.018;
    }
  });

  return (
    <group ref={body}>
      <mesh position={[0, 0.99, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.34, 0.47, 0.92, 10, 1]} />
        <meshStandardMaterial color="#322c34" roughness={0.91} />
      </mesh>
      <mesh position={[0, 0.67, 0]} castShadow>
        <cylinderGeometry args={[0.4, 0.49, 0.26, 10]} />
        <meshStandardMaterial color="#29242c" roughness={0.94} />
      </mesh>
      <mesh position={[0, 1.46, 0.015]}>
        <cylinderGeometry args={[0.17, 0.18, 0.23, 9]} />
        <meshStandardMaterial color="#b8876c" roughness={0.88} />
      </mesh>
      <Leg side={-1} moving={moving} />
      <Leg side={1} moving={moving} />
      <Arm side={-1} moving={moving} />
      <Arm side={1} moving={moving} />
      <CloakDetails />
      <group ref={head}>
        <Face />
        <Hair />
        <mesh position={[-0.23, 1.81, 0.02]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshStandardMaterial color="#c18c62" metalness={0.58} roughness={0.4} />
        </mesh>
      </group>
      <mesh position={[0, 0.1, 0.21]}>
        <boxGeometry args={[0.42, 0.045, 0.08]} />
        <meshStandardMaterial color="#b08d5e" metalness={0.52} roughness={0.55} />
      </mesh>
    </group>
  );
}
