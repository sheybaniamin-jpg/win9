import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { RapierRigidBody } from '@react-three/rapier';
import { lazy, Suspense, useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../state/gameStore';
import { Investigator } from './Investigator';
import { Mansion } from './Mansion';

const PlayWorld = lazy(() => import('./PlayWorld').then((module) => ({ default: module.PlayWorld })));

function CameraDirector({ bodyRef }: { bodyRef: RefObject<RapierRigidBody | null> }) {
  const { camera } = useThree();
  const screen = useGameStore((state) => state.screen);
  const cinematicStartedAt = useGameStore((state) => state.cinematicStartedAt);
  const reducedMotion = useGameStore((state) => state.reducedMotion);
  const zoom = useGameStore((state) => state.zoom);
  const setZoom = useGameStore((state) => state.setZoom);
  const smoothTarget = useRef(new THREE.Vector3(0, 0.5, 0));
  const smoothPosition = useRef(new THREE.Vector3(4, 19, 27));

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (useGameStore.getState().screen !== 'game') return;
      setZoom(useGameStore.getState().zoom + Math.sign(event.deltaY) * 0.75);
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [setZoom]);

  useFrame(({ clock }, delta) => {
    const amount = 1 - Math.exp(-delta * 3.8);
    if (screen === 'menu') {
      const time = reducedMotion ? 0 : clock.elapsedTime;
      const target = new THREE.Vector3(Math.sin(time * 0.12) * 0.55, 0.7, -0.3);
      const position = new THREE.Vector3(3.5 + Math.sin(time * 0.09) * 0.7, 18.5, 27.5 + Math.cos(time * 0.08) * 0.5);
      smoothTarget.current.lerp(target, amount);
      smoothPosition.current.lerp(position, amount);
    } else if (screen === 'cinematic') {
      const seconds = Math.max(0, (Date.now() - cinematicStartedAt) / 1000);
      const exteriorPosition = new THREE.Vector3(1.4, 14.5, 30);
      const exteriorTarget = new THREE.Vector3(0, 1.8, 9.4);
      const doorwayPosition = new THREE.Vector3(0.2, 8.4, 21.5);
      const doorwayTarget = new THREE.Vector3(0, 1.9, 11.7);
      const interiorPosition = new THREE.Vector3(0, 10.8, 8.8);
      const interiorTarget = new THREE.Vector3(0, 1.4, 1.8);
      const position = new THREE.Vector3();
      const target = new THREE.Vector3();
      if (seconds < 4.5) {
        const progress = THREE.MathUtils.smoothstep(seconds, 0, 4.5);
        position.lerpVectors(exteriorPosition, doorwayPosition, progress);
        target.lerpVectors(exteriorTarget, doorwayTarget, progress);
      } else {
        const progress = THREE.MathUtils.smoothstep(seconds, 4.5, 10.5);
        position.lerpVectors(doorwayPosition, interiorPosition, progress);
        target.lerpVectors(doorwayTarget, interiorTarget, progress);
      }
      smoothTarget.current.lerp(target, amount);
      smoothPosition.current.lerp(position, amount);
    } else {
      const player = bodyRef.current?.translation();
      const x = player?.x ?? 0;
      const z = player?.z ?? 9.2;
      const target = new THREE.Vector3(x, 0.55, z);
      const position = new THREE.Vector3(x + 1.2, zoom * 0.94, z + zoom * 0.92);
      smoothTarget.current.lerp(target, amount);
      smoothPosition.current.lerp(position, amount);
    }
    camera.position.copy(smoothPosition.current);
    camera.lookAt(smoothTarget.current);
  });
  return null;
}

function ShowcaseCharacter() {
  const showcase = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!showcase.current) return;
    showcase.current.rotation.y = Math.PI - 0.26 + Math.sin(clock.elapsedTime * 0.2) * 0.08;
  });
  return (
    <group ref={showcase} position={[0, 0.08, 3.25]}>
      <Investigator moving={false} />
    </group>
  );
}

export function GameViewport() {
  const bodyRef = useRef<RapierRigidBody>(null);
  const screen = useGameStore((state) => state.screen);

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: [4, 18.5, 27.5], fov: 43, near: 0.1, far: 90 }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.12;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        scene.background = new THREE.Color('#151518');
      }}
    >
      <fog attach="fog" args={['#151518', 31, 55]} />
      {screen === 'game' ? (
        <Suspense fallback={<color attach="background" args={['#151518']} />}>
          <PlayWorld bodyRef={bodyRef} />
        </Suspense>
      ) : (
        <>
          <Mansion />
          <ShowcaseCharacter />
        </>
      )}
      <CameraDirector bodyRef={bodyRef} />
    </Canvas>
  );
}
