import { Physics, type RapierRigidBody } from '@react-three/rapier';
import type { RefObject } from 'react';
import { ClueObjects } from './ClueObjects';
import { Mansion } from './Mansion';
import { MansionCollisions } from './MansionCollisions';
import { PlayerController } from './PlayerController';

export function PlayWorld({ bodyRef }: { bodyRef: RefObject<RapierRigidBody | null> }) {
  return (
    <Physics gravity={[0, -9.81, 0]} timeStep="vary" colliders={false}>
      <Mansion />
      <ClueObjects />
      <MansionCollisions />
      <PlayerController bodyRef={bodyRef} />
    </Physics>
  );
}
