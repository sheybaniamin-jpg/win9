import { CuboidCollider, RigidBody } from '@react-three/rapier';

type Vec3 = [number, number, number];

function StaticBox({ position, halfExtents }: { position: Vec3; halfExtents: Vec3 }) {
  return (
    <RigidBody type="fixed" colliders={false} position={position}>
      <CuboidCollider args={halfExtents} />
    </RigidBody>
  );
}

/** Invisible Rapier colliders are separated from the render-only mansion so the title screen can load without physics. */
export function MansionCollisions() {
  const wallHeight = 3.7;
  const halfWallHeight = wallHeight / 2;
  return (
    <>
      <StaticBox position={[0, -0.25, 0]} halfExtents={[15.5, 0.25, 12.5]} />

      {/* Exterior perimeter */}
      <StaticBox position={[-15, halfWallHeight, 0]} halfExtents={[0.18, halfWallHeight, 12.2]} />
      <StaticBox position={[15, halfWallHeight, 0]} halfExtents={[0.18, halfWallHeight, 12.2]} />
      <StaticBox position={[0, halfWallHeight, -12]} halfExtents={[15, halfWallHeight, 0.18]} />
      <StaticBox position={[0, halfWallHeight, 12]} halfExtents={[15, halfWallHeight, 0.18]} />

      {/* Inner walls. The clear gaps align with the four timber archways. */}
      <StaticBox position={[-8, halfWallHeight, -4.25]} halfExtents={[0.18, halfWallHeight, 2.75]} />
      <StaticBox position={[-8, halfWallHeight, 4.25]} halfExtents={[0.18, halfWallHeight, 2.75]} />
      <StaticBox position={[8, halfWallHeight, -4.25]} halfExtents={[0.18, halfWallHeight, 2.75]} />
      <StaticBox position={[8, halfWallHeight, 4.25]} halfExtents={[0.18, halfWallHeight, 2.75]} />
      <StaticBox position={[-4.55, halfWallHeight, -7]} halfExtents={[3.45, halfWallHeight, 0.18]} />
      <StaticBox position={[4.55, halfWallHeight, -7]} halfExtents={[3.45, halfWallHeight, 0.18]} />
      <StaticBox position={[-4.55, halfWallHeight, 7]} halfExtents={[3.45, halfWallHeight, 0.18]} />
      <StaticBox position={[4.55, halfWallHeight, 7]} halfExtents={[3.45, halfWallHeight, 0.18]} />
      <StaticBox position={[-8, halfWallHeight, -9.5]} halfExtents={[0.18, halfWallHeight, 2.5]} />
      <StaticBox position={[8, halfWallHeight, -9.5]} halfExtents={[0.18, halfWallHeight, 2.5]} />
      <StaticBox position={[-7, halfWallHeight, 9.5]} halfExtents={[0.18, halfWallHeight, 2.5]} />
      <StaticBox position={[7, halfWallHeight, 9.5]} halfExtents={[0.18, halfWallHeight, 2.5]} />

      {/* Major furniture blocks keep the investigator from walking through landmarks. */}
      <StaticBox position={[0, 0.49, 2.5]} halfExtents={[1.25, 0.5, 0.73]} />
      <StaticBox position={[10.5, 0.43, 1.4]} halfExtents={[1.05, 0.43, 0.58]} />
      <StaticBox position={[-11, 0.45, 3.1]} halfExtents={[1.08, 0.45, 0.58]} />
      <StaticBox position={[-3.7, 0.58, -2.5]} halfExtents={[0.7, 0.58, 0.58]} />
      <StaticBox position={[3.8, 0.58, -2.2]} halfExtents={[0.7, 0.58, 0.58]} />
      <StaticBox position={[0, 1.1, 6.15]} halfExtents={[2.2, 1.1, 0.44]} />
      <StaticBox position={[-12.15, 1.2, -5.2]} halfExtents={[2.25, 1.25, 0.31]} />
      <StaticBox position={[-14.05, 1.2, 0.25]} halfExtents={[0.31, 1.25, 2.35]} />
      <StaticBox position={[-11.8, 1.2, 5.45]} halfExtents={[2.45, 1.25, 0.31]} />
      <StaticBox position={[11.85, 1.2, -5.25]} halfExtents={[2.4, 1.25, 0.31]} />
      <StaticBox position={[14.05, 1.2, 0.1]} halfExtents={[0.31, 1.25, 2.35]} />
      <StaticBox position={[11.85, 1.2, 5.3]} halfExtents={[2.3, 1.25, 0.31]} />
      <StaticBox position={[-5.7, 1.2, -10.55]} halfExtents={[1.75, 1.25, 0.31]} />
      <StaticBox position={[5.7, 1.2, -10.55]} halfExtents={[1.75, 1.25, 0.31]} />
      <StaticBox position={[-5.2, 0.95, 9.18]} halfExtents={[0.48, 0.95, 0.38]} />
    </>
  );
}
