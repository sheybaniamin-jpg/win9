import { CapsuleCollider, type RapierRigidBody, RigidBody } from '@react-three/rapier';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { FIRST_CASE_TRACES } from '../../../../shared/src/firstCase';
import { useGameStore } from '../state/gameStore';
import { Investigator } from './Investigator';

export function roomForPosition(x: number, z: number): string {
  if (z < -7.4 && Math.abs(x) < 8) return 'North Gallery';
  if (z > 7.4 && Math.abs(x) < 7) return 'Entrance Vestibule';
  if (x < -8.4) return 'The Library';
  if (x > 8.4) return 'East Foyer';
  return 'Grand Hall';
}

export function PlayerController({ bodyRef }: { bodyRef: RefObject<RapierRigidBody | null> }) {
  const actor = useRef<THREE.Group>(null);
  const input = useRef<Record<string, boolean>>({});
  const direction = useRef(new THREE.Vector3());
  const lastPositionSync = useRef(0);
  const [moving, setMoving] = useState(false);
  const paused = useGameStore((state) => state.paused);
  const setPaused = useGameStore((state) => state.setPaused);
  const setMapOpen = useGameStore((state) => state.setMapOpen);
  const setRoom = useGameStore((state) => state.setRoom);

  useEffect(() => {
    const onDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(event.target.tagName)) return;
      input.current[event.code] = true;
      if (event.code === 'Escape') {
        event.preventDefault();
        setPaused(!useGameStore.getState().paused);
      }
      if (event.code === 'KeyM' && !event.repeat && !useGameStore.getState().paused) {
        setMapOpen(!useGameStore.getState().mapOpen);
      }
      if (event.code === 'KeyB' && !event.repeat && !useGameStore.getState().paused) {
        const state = useGameStore.getState();
        state.setEvidenceBoardOpen(!state.evidenceBoardOpen);
      }
      if (event.code === 'KeyE' && !event.repeat) {
        const state = useGameStore.getState();
        if (!state.paused && !state.evidenceBoardOpen && !state.activeEvidenceId && state.nearbyEvidenceId) {
          state.discoverEvidence(state.nearbyEvidenceId);
        }
      }
    };
    const onUp = (event: KeyboardEvent) => { input.current[event.code] = false; };
    const clear = () => { input.current = {}; };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', clear);
    };
  }, [setMapOpen, setPaused]);

  useFrame(({ clock }, delta) => {
    const body = bodyRef.current;
    if (!body) return;
    const keys = input.current;
    const x = Number(keys.KeyD || keys.ArrowRight) - Number(keys.KeyA || keys.ArrowLeft);
    const z = Number(keys.KeyS || keys.ArrowDown) - Number(keys.KeyW || keys.ArrowUp);
    direction.current.set(x, 0, z);
    if (direction.current.lengthSq() > 1) direction.current.normalize();

    const gameState = useGameStore.getState();
    const active = direction.current.lengthSq() > 0.01 && !gameState.paused && !gameState.evidenceBoardOpen && !gameState.activeEvidenceId && gameState.caseOutcome === 'investigating';
    const speed = keys.ShiftLeft || keys.ShiftRight ? 5.05 : 3.55;
    const velocity = body.linvel();
    body.setLinvel({
      x: active ? direction.current.x * speed : 0,
      y: velocity.y,
      z: active ? direction.current.z * speed : 0,
    }, true);

    if (actor.current && active) {
      const targetYaw = Math.atan2(-direction.current.x, -direction.current.z);
      const difference = THREE.MathUtils.euclideanModulo(targetYaw - actor.current.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      actor.current.rotation.y += difference * Math.min(1, delta * 11);
    }

    if (moving !== active) setMoving(active);
    if (clock.elapsedTime - lastPositionSync.current > 0.12) {
      const position = body.translation();
      const nextRoom = roomForPosition(position.x, position.z);
      lastPositionSync.current = clock.elapsedTime;
      setRoom(nextRoom, [position.x, position.z]);
      let closestId: string | null = null;
      let closestDistance = 1.85;
      for (const trace of FIRST_CASE_TRACES) {
        const distance = Math.hypot(position.x - trace.position[0], position.z - trace.position[1]);
        if (distance < closestDistance) {
          closestId = trace.id;
          closestDistance = distance;
        }
      }
      useGameStore.getState().setNearbyEvidence(closestId);
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      position={[0, 0.08, 9.2]}
      colliders={false}
      lockRotations
      linearDamping={3.2}
      angularDamping={1}
      canSleep={false}
      name="local-investigator"
    >
      <CapsuleCollider args={[0.43, 0.25]} position={[0, 0.68, 0]} friction={0.2} />
      <group ref={actor}>
        <Investigator moving={moving && !paused} />
      </group>
    </RigidBody>
  );
}
