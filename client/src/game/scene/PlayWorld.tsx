import { Physics, type RapierRigidBody } from '@react-three/rapier';
import type { RefObject } from 'react';
import { Mansion } from './Mansion';
import { MansionCollisions } from './MansionCollisions';
import { PlayerController } from './PlayerController';

export function PlayWorld({ bodyRef }: { bodyRef: RefObject<RapierRigidBody | null> }) {
  return (
    <Physics gravity={[0, -9.81, 0]} timeStep="vary" colliders={false}>
      <Mansion />
      <MansionCollisions />
      <PlayerController bodyRef={bodyRef} />
    </Physics>
  );
}
