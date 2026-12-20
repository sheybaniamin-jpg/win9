import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FIRST_CASE_TRACES, type CaseTrace } from '../../../../shared/src/firstCase';
import { useGameStore } from '../state/gameStore';

function TraceProp({ trace, found, focused }: { trace: CaseTrace; found: boolean; focused: boolean }) {
  const root = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const base = useMemo(() => new THREE.Color(found ? '#726b60' : '#d0aa73'), [found]);
  useFrame(({ clock }) => {
    if (root.current && !found) root.current.position.y = 0.06 + Math.sin(clock.elapsedTime * 1.8) * 0.025;
    if (ring.current) {
      const pulse = focused ? 1 + Math.sin(clock.elapsedTime * 4) * 0.06 : 1;
      ring.current.scale.setScalar(pulse);
    }
  });

  const inspect = () => {
    const state = useGameStore.getState();
    if (state.nearbyEvidenceId === trace.id && !state.paused) state.discoverEvidence(trace.id);
  };

  return (
    <group position={[trace.position[0], 0.06, trace.position[1]]} onClick={inspect}>
      <group ref={root} scale={focused ? 1.1 : 1}>
        {trace.id === 'entry-ledger' && (
          <>
            <mesh rotation={[-Math.PI / 2, 0, -0.12]} castShadow>
              <boxGeometry args={[0.64, 0.84, 0.075]} />
              <meshStandardMaterial color={found ? '#4a4441' : '#554038'} roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.048, 0]} rotation={[-Math.PI / 2, 0, -0.12]}>
              <boxGeometry args={[0.52, 0.69, 0.018]} />
              <meshStandardMaterial color="#d5c4a4" roughness={0.95} />
            </mesh>
            {[-0.2, -0.1, 0.02, 0.15].map((y) => (
              <mesh key={y} position={[0, 0.062, y]} rotation={[-Math.PI / 2, 0, -0.12]}>
                <boxGeometry args={[0.34, 0.012, 0.009]} />
                <meshStandardMaterial color="#6e5743" roughness={1} />
              </mesh>
            ))}
          </>
        )}
        {trace.id === 'bell-fragment' && (
          <>
            <mesh position={[0, 0.2, 0]} rotation={[0.3, 0.1, 0.12]} castShadow>
              <cylinderGeometry args={[0.09, 0.35, 0.44, 9, 1, true]} />
              <meshStandardMaterial color={found ? '#5f584c' : '#9f784a'} metalness={0.7} roughness={0.31} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0.08, 0.18, 0.06]} rotation={[0.3, 0.1, 0.12]}>
              <torusGeometry args={[0.31, 0.037, 7, 16]} />
              <meshStandardMaterial color="#d0ae79" metalness={0.8} roughness={0.26} />
            </mesh>
            <mesh position={[-0.12, 0.05, -0.14]} rotation={[0.2, 0.3, 0.6]}>
              <boxGeometry args={[0.2, 0.06, 0.09]} />
              <meshStandardMaterial color="#3d3834" metalness={0.65} roughness={0.42} />
            </mesh>
          </>
        )}
        {trace.id === 'catalogue-leaf' && (
          <>
            <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0.1]} castShadow>
              <boxGeometry args={[0.76, 0.96, 0.035]} />
              <meshStandardMaterial color="#d7c6a4" roughness={0.96} />
            </mesh>
            {[-0.26, -0.12, 0.02, 0.16, 0.3].map((z, index) => (
              <mesh key={z} position={[index === 3 ? 0.05 : 0, 0.056, z]} rotation={[-Math.PI / 2, 0, 0.1]}>
                <boxGeometry args={[index === 3 ? 0.48 : 0.54, 0.014, 0.008]} />
                <meshStandardMaterial color={index === 3 ? '#a26f55' : '#70634d'} roughness={1} />
              </mesh>
            ))}
          </>
        )}
        {trace.id === 'field-meter' && (
          <>
            <mesh position={[0, 0.15, 0]} rotation={[0.12, 0.3, 0]} castShadow>
              <boxGeometry args={[0.62, 0.26, 0.46]} />
              <meshStandardMaterial color="#343a39" metalness={0.48} roughness={0.48} />
            </mesh>
            <mesh position={[0, 0.29, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.16, 18]} />
              <meshStandardMaterial color="#b0a17e" roughness={0.55} />
            </mesh>
            <mesh position={[0.015, 0.305, -0.01]} rotation={[-Math.PI / 2, 0, 0.5]}>
              <boxGeometry args={[0.018, 0.17, 0.012]} />
              <meshStandardMaterial color="#9d5949" metalness={0.55} />
            </mesh>
            <mesh position={[0.22, 0.3, 0.13]}>
              <sphereGeometry args={[0.035, 8, 8]} />
              <meshStandardMaterial color="#b76d50" emissive="#a3452e" emissiveIntensity={found ? 0.2 : 1.4} />
            </mesh>
          </>
        )}
        {trace.id === 'threshold-letter' && (
          <>
            <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, -0.12]} castShadow>
              <boxGeometry args={[0.72, 0.9, 0.045]} />
              <meshStandardMaterial color="#d8c69f" roughness={0.96} />
            </mesh>
            <mesh position={[0, 0.068, 0.16]}>
              <circleGeometry args={[0.115, 7]} />
              <meshStandardMaterial color={found ? '#674740' : '#a64f3d'} roughness={0.64} />
            </mesh>
            <mesh position={[0, 0.078, 0.16]}>
              <torusGeometry args={[0.072, 0.012, 6, 12]} />
              <meshStandardMaterial color="#d2ad75" metalness={0.48} roughness={0.4} />
            </mesh>
          </>
        )}
      </group>
      <mesh ref={ring} position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.46, 32]} />
        <meshBasicMaterial color={base} transparent opacity={focused ? 0.86 : found ? 0.15 : 0.42} depthWrite={false} />
      </mesh>
      {!found && <pointLight position={[0, 0.55, 0]} color={focused ? '#ffd39a' : '#bb8d5f'} intensity={focused ? 1.8 : 0.58} distance={2.3} decay={2} />}
    </group>
  );
}

export function ClueObjects() {
  const found = useGameStore((state) => state.foundEvidenceIds);
  const nearby = useGameStore((state) => state.nearbyEvidenceId);
  return (
    <group>
      {FIRST_CASE_TRACES.map((trace) => (
        <TraceProp
          key={trace.id}
          trace={trace}
          found={found.includes(trace.id)}
          focused={nearby === trace.id}
        />
      ))}
    </group>
  );
}
