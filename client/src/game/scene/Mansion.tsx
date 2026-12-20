import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { EntranceDoors } from './EntranceDoors';

const WALL_HEIGHT = 3.7;
const WALL_THICKNESS = 0.36;

type Vec3 = [number, number, number];

function Wall({
  position,
  size,
  tone = '#302a2a',
  trim = true,
  orientation = 'x',
}: {
  position: Vec3;
  size: Vec3;
  tone?: string;
  trim?: boolean;
  orientation?: 'x' | 'z';
}) {
  const [width, height, depth] = orientation === 'z' ? [size[2], size[1], size[0]] : size;
  return (
    <group position={position} rotation={[0, orientation === 'z' ? Math.PI / 2 : 0, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color={tone} roughness={0.88} />
      </mesh>
      {trim && (
        <>
          <mesh position={[0, -height * 0.32, depth * 0.52]} castShadow>
            <boxGeometry args={[width * 0.97, height * 0.3, 0.045]} />
            <meshStandardMaterial color="#493838" roughness={0.78} />
          </mesh>
          <mesh position={[0, -height * 0.17, depth * 0.55]}>
            <boxGeometry args={[width * 0.98, 0.075, 0.08]} />
            <meshStandardMaterial color="#80644b" roughness={0.65} metalness={0.08} />
          </mesh>
          <mesh position={[0, height * 0.47, depth * 0.56]}>
            <boxGeometry args={[width * 1.02, 0.13, 0.1]} />
            <meshStandardMaterial color="#70573f" roughness={0.7} metalness={0.08} />
          </mesh>
        </>
      )}
    </group>
  );
}

function FloorArea({
  center,
  width,
  depth,
  seed,
  plank = '#40312c',
}: {
  center: [number, number];
  width: number;
  depth: number;
  seed: number;
  plank?: string;
}) {
  const instanced = useRef<THREE.InstancedMesh>(null);
  const plankWidth = 1.18;
  const plankDepth = 1.06;
  const columns = Math.ceil(width / plankWidth);
  const rows = Math.ceil(depth / plankDepth);
  const total = columns * rows;
  const geometry = useMemo(() => new THREE.BoxGeometry(plankWidth - 0.025, 0.08, plankDepth - 0.035), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.77, vertexColors: true }), []);

  useEffect(() => {
    const mesh = instanced.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const base = new THREE.Color(plank);
    let index = 0;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const x = center[0] - width / 2 + (column + 0.5) * width / columns;
        const z = center[1] - depth / 2 + (row + 0.5) * depth / rows;
        dummy.position.set(x, -0.025, z);
        dummy.rotation.y = ((row + seed) % 2) * 0.0008;
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
        const variation = ((row * 19 + column * 31 + seed * 7) % 11) / 100 - 0.05;
        color.copy(base).offsetHSL(0, 0, variation);
        mesh.setColorAt(index, color);
        index += 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [center, columns, depth, plank, rows, seed, total, width]);

  return <instancedMesh ref={instanced} args={[geometry, material, total]} castShadow receiveShadow />;
}

function Archway({ position, rotation = 0 }: { position: Vec3; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[-0.92, 1.8, 0]} castShadow>
        <boxGeometry args={[0.2, 3.6, 0.48]} />
        <meshStandardMaterial color="#816143" roughness={0.64} />
      </mesh>
      <mesh position={[0.92, 1.8, 0]} castShadow>
        <boxGeometry args={[0.2, 3.6, 0.48]} />
        <meshStandardMaterial color="#816143" roughness={0.64} />
      </mesh>
      <mesh position={[0, 3.57, 0]} castShadow>
        <boxGeometry args={[2.04, 0.22, 0.56]} />
        <meshStandardMaterial color="#8e6b47" roughness={0.58} />
      </mesh>
      <mesh position={[0, 3.45, 0]}>
        <boxGeometry args={[1.76, 0.06, 0.58]} />
        <meshStandardMaterial color="#d1a86c" emissive="#6f4826" emissiveIntensity={0.16} metalness={0.52} />
      </mesh>
    </group>
  );
}

function Window({ position, rotation = 0, height = 2.7 }: { position: Vec3; rotation?: number; height?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, height / 2, 0]}>
        <boxGeometry args={[1.35, height, 0.08]} />
        <meshStandardMaterial color="#18202a" emissive="#58728a" emissiveIntensity={0.62} roughness={0.24} />
      </mesh>
      <mesh position={[0, height / 2, 0.08]}>
        <boxGeometry args={[1.55, height + 0.2, 0.12]} />
        <meshStandardMaterial color="#674c3c" roughness={0.62} />
      </mesh>
      <mesh position={[0, height / 2, 0.16]}>
        <boxGeometry args={[0.055, height, 0.045]} />
        <meshStandardMaterial color="#9c805b" metalness={0.45} roughness={0.45} />
      </mesh>
      <mesh position={[0, height / 2, 0.16]}>
        <boxGeometry args={[1.45, 0.055, 0.045]} />
        <meshStandardMaterial color="#9c805b" metalness={0.45} roughness={0.45} />
      </mesh>
      <mesh position={[0, height / 2, 0.23]}>
        <boxGeometry args={[1.78, 0.18, 0.48]} />
        <meshStandardMaterial color="#684237" roughness={0.86} />
      </mesh>
      <mesh position={[-0.93, height / 2, 0.35]} rotation={[0, 0, -0.06]} castShadow>
        <boxGeometry args={[0.26, height + 0.4, 0.3]} />
        <meshStandardMaterial color="#402831" roughness={0.92} />
      </mesh>
      <mesh position={[0.93, height / 2, 0.35]} rotation={[0, 0, 0.06]} castShadow>
        <boxGeometry args={[0.26, height + 0.4, 0.3]} />
        <meshStandardMaterial color="#402831" roughness={0.92} />
      </mesh>
      <pointLight position={[0, height / 2, 0.9]} color="#7797bb" intensity={1.4} distance={8} decay={2} />
    </group>
  );
}

function Sconce({ position, rotation = 0 }: { position: Vec3; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0, 0.12]}>
        <boxGeometry args={[0.22, 0.32, 0.13]} />
        <meshStandardMaterial color="#8a6745" metalness={0.48} roughness={0.52} />
      </mesh>
      <mesh position={[0, 0.38, 0.17]}>
        <cylinderGeometry args={[0.035, 0.035, 0.38, 8]} />
        <meshStandardMaterial color="#a58152" metalness={0.45} />
      </mesh>
      <mesh position={[0, 0.61, 0.17]}>
        <sphereGeometry args={[0.075, 10, 10]} />
        <meshStandardMaterial color="#ffd39a" emissive="#ff9b55" emissiveIntensity={2.3} />
      </mesh>
      <pointLight position={[0, 0.61, 0.45]} color="#ffad68" intensity={4.4} distance={7} decay={2} />
    </group>
  );
}

function Chandelier() {
  const candlePoints = [
    [0, 2.9, 0], [1.38, 2.9, 0], [-1.38, 2.9, 0], [0, 2.9, 1.38], [0, 2.9, -1.38],
    [0.94, 2.9, 0.94], [-0.94, 2.9, 0.94], [0.94, 2.9, -0.94], [-0.94, 2.9, -0.94],
  ] as const;
  return (
    <group position={[0, 0, -0.3]}>
      <mesh position={[0, 3.62, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 1.5, 8]} />
        <meshStandardMaterial color="#aa8856" metalness={0.7} roughness={0.32} />
      </mesh>
      <mesh position={[0, 2.88, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.22, 0.055, 8, 36]} />
        <meshStandardMaterial color="#a7844d" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[0, 2.88, 0]}>
        <sphereGeometry args={[0.2, 14, 10]} />
        <meshStandardMaterial color="#bd9861" metalness={0.74} roughness={0.3} />
      </mesh>
      {candlePoints.map((point, index) => (
        <group position={point} key={index}>
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.075, 0.095, 0.34, 9]} />
            <meshStandardMaterial color="#e4d1ae" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.37, 0]}>
            <coneGeometry args={[0.055, 0.16, 8]} />
            <meshStandardMaterial color="#ffd28c" emissive="#ff9b4d" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 2.65, 0]} intensity={24} distance={15} color="#ffd09a" decay={2} />
    </group>
  );
}

function Bookshelf({ position, rotation = 0, width = 2.7 }: { position: Vec3; rotation?: number; width?: number }) {
  const bookPalette = ['#763e37', '#c19a62', '#344644', '#554054', '#8d6e46', '#39465a', '#ab7854'];
  const books = Array.from({ length: Math.floor(width * 7) }, (_, index) => ({
    x: -width / 2 + 0.18 + (index % 8) * (width - 0.35) / 8,
    y: 0.46 + Math.floor(index / 8) * 0.65,
    height: 0.38 + ((index * 13) % 5) * 0.035,
    color: bookPalette[(index * 5 + 1) % bookPalette.length],
  }));
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 2.55, 0.38]} />
        <meshStandardMaterial color="#3b2924" roughness={0.78} />
      </mesh>
      {[0.08, 0.78, 1.47, 2.16].map((y) => (
        <mesh key={y} position={[0, y, 0.24]} castShadow>
          <boxGeometry args={[width + 0.1, 0.08, 0.58]} />
          <meshStandardMaterial color="#846442" roughness={0.64} />
        </mesh>
      ))}
      {books.map((book, index) => (
        <mesh key={index} position={[book.x, book.y, 0.12]} castShadow>
          <boxGeometry args={[0.19, book.height, 0.28]} />
          <meshStandardMaterial color={book.color} roughness={0.9} />
        </mesh>
      ))}
      {[-width / 2 + 0.1, width / 2 - 0.1].map((x) => (
        <mesh key={x} position={[x, 1.18, 0.24]}>
          <boxGeometry args={[0.13, 2.45, 0.58]} />
          <meshStandardMaterial color="#926e45" roughness={0.58} />
        </mesh>
      ))}
    </group>
  );
}

function Portrait({ position, rotation = 0 }: { position: Vec3; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 2.15, 0]} castShadow>
        <boxGeometry args={[1.55, 2.05, 0.16]} />
        <meshStandardMaterial color="#98764c" roughness={0.55} metalness={0.3} />
      </mesh>
      <mesh position={[0, 2.15, 0.1]}>
        <boxGeometry args={[1.32, 1.82, 0.08]} />
        <meshStandardMaterial color="#191c20" roughness={0.95} />
      </mesh>
      <mesh position={[0, 2.25, 0.16]}>
        <sphereGeometry args={[0.42, 16, 14]} />
        <meshStandardMaterial color="#b39176" roughness={0.95} />
      </mesh>
      <mesh position={[0, 2.63, 0.14]}>
        <sphereGeometry args={[0.51, 16, 12]} />
        <meshStandardMaterial color="#262126" roughness={0.98} />
      </mesh>
      <mesh position={[-0.14, 2.28, 0.55]}>
        <sphereGeometry args={[0.035, 8, 8]} />
        <meshStandardMaterial color="#d8b98a" emissive="#d8b98a" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0, 1.66, 0.15]}>
        <coneGeometry args={[0.54, 0.84, 7]} />
        <meshStandardMaterial color="#3c3036" roughness={1} />
      </mesh>
    </group>
  );
}

function Fireplace() {
  return (
    <group position={[0, 0, 6.15]}>
      <mesh position={[0, 1.12, 0]} castShadow>
        <boxGeometry args={[4.4, 2.28, 0.85]} />
        <meshStandardMaterial color="#554137" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.75, -0.45]}>
        <boxGeometry args={[1.55, 1.35, 0.11]} />
        <meshStandardMaterial color="#151416" roughness={1} />
      </mesh>
      <mesh position={[0, 1.51, -0.27]}>
        <boxGeometry args={[2.1, 0.22, 1.1]} />
        <meshStandardMaterial color="#9b7750" roughness={0.66} />
      </mesh>
      <mesh position={[0, 0.3, -0.2]}>
        <boxGeometry args={[2.22, 0.24, 1.2]} />
        <meshStandardMaterial color="#826444" roughness={0.66} />
      </mesh>
      <pointLight position={[0, 1.05, -0.58]} color="#e2824b" intensity={1.3} distance={4} decay={2} />
    </group>
  );
}

function Table({ position, rotation = 0, scale = 1 }: { position: Vec3; rotation?: number; scale?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      <mesh position={[0, 0.83, 0]} castShadow>
        <boxGeometry args={[2.1, 0.16, 1.12]} />
        <meshStandardMaterial color="#6d4f37" roughness={0.58} />
      </mesh>
      {[[-0.82, 0.4, -0.38], [0.82, 0.4, -0.38], [-0.82, 0.4, 0.38], [0.82, 0.4, 0.38]].map(([x, y, z], index) => (
        <mesh key={index} position={[x, y, z]} castShadow>
          <boxGeometry args={[0.13, 0.8, 0.13]} />
          <meshStandardMaterial color="#483329" roughness={0.68} />
        </mesh>
      ))}
      <mesh position={[0, 0.935, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.12, 0.72]} />
        <meshStandardMaterial color="#bca579" roughness={0.96} />
      </mesh>
      <mesh position={[0.24, 0.955, 0.13]} rotation={[-Math.PI / 2, 0, -0.1]}>
        <boxGeometry args={[0.25, 0.22, 0.018]} />
        <meshStandardMaterial color="#70463b" roughness={0.98} />
      </mesh>
      <mesh position={[-0.4, 0.95, -0.18]} rotation={[-Math.PI / 2, 0, 0.07]}>
        <boxGeometry args={[0.28, 0.18, 0.02]} />
        <meshStandardMaterial color="#c9b58e" roughness={0.94} />
      </mesh>
    </group>
  );
}

function Armchair({ position, rotation = 0 }: { position: Vec3; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.48, 0]} castShadow>
        <boxGeometry args={[1.14, 0.56, 0.9]} />
        <meshStandardMaterial color="#533238" roughness={0.91} />
      </mesh>
      <mesh position={[0, 1.05, 0.34]} castShadow>
        <boxGeometry args={[1.17, 0.85, 0.24]} />
        <meshStandardMaterial color="#4b2c33" roughness={0.95} />
      </mesh>
      {[-0.56, 0.56].map((x) => (
        <mesh key={x} position={[x, 0.77, 0.01]} castShadow>
          <boxGeometry args={[0.18, 0.62, 0.83]} />
          <meshStandardMaterial color="#6c463e" roughness={0.86} />
        </mesh>
      ))}
      <mesh position={[0, 0.8, -0.04]}>
        <boxGeometry args={[0.86, 0.07, 0.74]} />
        <meshStandardMaterial color="#907251" roughness={0.9} />
      </mesh>
      {[-0.42, 0.42].map((x) => (
        <mesh key={x} position={[x, 0.16, 0]}>
          <boxGeometry args={[0.11, 0.32, 0.11]} />
          <meshStandardMaterial color="#593b2e" roughness={0.68} />
        </mesh>
      ))}
    </group>
  );
}

function Rug({ position, width, depth, color = '#58363b' }: { position: Vec3; width: number; depth: number; color?: string }) {
  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={color} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
        <ringGeometry args={[0.68, 0.71, 4]} />
        <meshStandardMaterial color="#b38e63" roughness={1} />
      </mesh>
      {[-width / 2 + 0.14, width / 2 - 0.14].map((x) => (
        <mesh key={x} position={[x, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.055, depth - 0.22]} />
          <meshStandardMaterial color="#b38e63" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function DustMotes() {
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(160 * 3);
    for (let i = 0; i < 160; i += 1) {
      positions[i * 3] = ((i * 37) % 300) / 10 - 15;
      positions[i * 3 + 1] = ((i * 23) % 34) / 10 + 0.4;
      positions[i * 3 + 2] = ((i * 61) % 240) / 10 - 12;
    }
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return buffer;
  }, []);
  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial color="#d4b58a" size={0.035} sizeAttenuation transparent opacity={0.48} depthWrite={false} />
    </points>
  );
}

export function Mansion() {
  const wallTone = '#352b2a';
  const outerTone = '#292528';
  return (
    <group>
      <mesh position={[0, -0.25, 0]} receiveShadow>
        <boxGeometry args={[31, 0.5, 25]} />
        <meshStandardMaterial color="#211f22" roughness={0.98} />
      </mesh>

      <FloorArea center={[0, 0]} width={15.9} depth={13.9} seed={1} plank="#544035" />
      <FloorArea center={[-11.5, 0]} width={6.9} depth={13.9} seed={3} plank="#40312d" />
      <FloorArea center={[11.5, 0]} width={6.9} depth={13.9} seed={7} plank="#473630" />
      <FloorArea center={[0, -9.5]} width={15.9} depth={4.9} seed={11} plank="#42352f" />
      <FloorArea center={[0, 9.5]} width={13.9} depth={4.9} seed={13} plank="#554238" />

      {/* Outer shell: the ceiling is intentionally omitted so the player and all landmarks remain legible. */}
      <Wall position={[-15, WALL_HEIGHT / 2, 0]} size={[WALL_THICKNESS, WALL_HEIGHT, 24.4]} tone={outerTone} orientation="z" trim={false} />
      <Wall position={[15, WALL_HEIGHT / 2, 0]} size={[WALL_THICKNESS, WALL_HEIGHT, 24.4]} tone={outerTone} orientation="z" trim={false} />
      <Wall position={[0, WALL_HEIGHT / 2, -12]} size={[30, WALL_HEIGHT, WALL_THICKNESS]} tone={outerTone} trim={false} />
      <Wall position={[-8.1, WALL_HEIGHT / 2, 12]} size={[13.8, WALL_HEIGHT, WALL_THICKNESS]} tone={outerTone} trim={false} />
      <Wall position={[8.1, WALL_HEIGHT / 2, 12]} size={[13.8, WALL_HEIGHT, WALL_THICKNESS]} tone={outerTone} trim={false} />
      <EntranceDoors />

      {/* Internal partitions leave deliberate, readable doorways between the five connected spaces. */}
      <Wall position={[-8, WALL_HEIGHT / 2, -4.25]} size={[WALL_THICKNESS, WALL_HEIGHT, 5.5]} tone={wallTone} orientation="z" />
      <Wall position={[-8, WALL_HEIGHT / 2, 4.25]} size={[WALL_THICKNESS, WALL_HEIGHT, 5.5]} tone={wallTone} orientation="z" />
      <Wall position={[8, WALL_HEIGHT / 2, -4.25]} size={[WALL_THICKNESS, WALL_HEIGHT, 5.5]} tone={wallTone} orientation="z" />
      <Wall position={[8, WALL_HEIGHT / 2, 4.25]} size={[WALL_THICKNESS, WALL_HEIGHT, 5.5]} tone={wallTone} orientation="z" />
      <Wall position={[-4.55, WALL_HEIGHT / 2, -7]} size={[6.9, WALL_HEIGHT, WALL_THICKNESS]} tone={wallTone} />
      <Wall position={[4.55, WALL_HEIGHT / 2, -7]} size={[6.9, WALL_HEIGHT, WALL_THICKNESS]} tone={wallTone} />
      <Wall position={[-4.55, WALL_HEIGHT / 2, 7]} size={[6.9, WALL_HEIGHT, WALL_THICKNESS]} tone={wallTone} />
      <Wall position={[4.55, WALL_HEIGHT / 2, 7]} size={[6.9, WALL_HEIGHT, WALL_THICKNESS]} tone={wallTone} />
      <Wall position={[-8, WALL_HEIGHT / 2, -9.5]} size={[WALL_THICKNESS, WALL_HEIGHT, 5]} tone={wallTone} orientation="z" />
      <Wall position={[8, WALL_HEIGHT / 2, -9.5]} size={[WALL_THICKNESS, WALL_HEIGHT, 5]} tone={wallTone} orientation="z" />
      <Wall position={[-7, WALL_HEIGHT / 2, 9.5]} size={[WALL_THICKNESS, WALL_HEIGHT, 5]} tone={wallTone} orientation="z" />
      <Wall position={[7, WALL_HEIGHT / 2, 9.5]} size={[WALL_THICKNESS, WALL_HEIGHT, 5]} tone={wallTone} orientation="z" />

      {/* Carved oak architraves frame the transitions; their openings are wide enough for the player collider. */}
      <Archway position={[-8, 0, 0]} rotation={Math.PI / 2} />
      <Archway position={[8, 0, 0]} rotation={Math.PI / 2} />
      <Archway position={[0, 0, -7]} />
      <Archway position={[0, 0, 7]} />

      {/* In-room furniture and authored landmarks. */}
      <Rug position={[0, 0, 0]} width={5.6} depth={7.2} />
      <Rug position={[-11.2, 0, 0.3]} width={4.2} depth={5.2} color="#3d3b43" />
      <Chandelier />
      <Fireplace />
      <Table position={[0, 0, 2.5]} scale={1.08} />
      <Armchair position={[-3.7, 0, -2.5]} rotation={0.4} />
      <Armchair position={[3.8, 0, -2.2]} rotation={-0.5} />
      <Table position={[10.5, 0, 1.4]} rotation={0.2} scale={0.86} />
      <Table position={[-11, 0, 3.1]} rotation={0.3} scale={0.9} />
      <Bookshelf position={[-12.15, 0, -5.2]} rotation={0} width={4.4} />
      <Bookshelf position={[-14.05, 0, 0.25]} rotation={Math.PI / 2} width={4.6} />
      <Bookshelf position={[-11.8, 0, 5.45]} rotation={Math.PI} width={4.8} />
      <Bookshelf position={[11.85, 0, -5.25]} rotation={Math.PI} width={4.7} />
      <Bookshelf position={[14.05, 0, 0.1]} rotation={-Math.PI / 2} width={4.6} />
      <Bookshelf position={[11.85, 0, 5.3]} rotation={0} width={4.5} />
      <Bookshelf position={[-5.7, 0, -10.55]} rotation={0} width={3.4} />
      <Bookshelf position={[5.7, 0, -10.55]} rotation={Math.PI} width={3.4} />
      <Portrait position={[-4.3, 0, 6.78]} rotation={0} />
      <Portrait position={[4.2, 0, 6.78]} rotation={0} />
      <Portrait position={[-14.78, 0, -3.2]} rotation={Math.PI / 2} />
      <Portrait position={[14.78, 0, 3.2]} rotation={-Math.PI / 2} />

      {/* The windows are narrow, blue slits against the warm interior. */}
      <Window position={[-5.9, 0, -6.72]} rotation={0} height={2.75} />
      <Window position={[5.9, 0, -6.72]} rotation={0} height={2.75} />
      <Window position={[-7.7, 0, -4.9]} rotation={Math.PI / 2} height={2.4} />
      <Window position={[7.7, 0, 4.85]} rotation={-Math.PI / 2} height={2.4} />
      <Window position={[-5.2, 0, 11.72]} rotation={Math.PI} height={2.35} />
      <Window position={[5.2, 0, 11.72]} rotation={Math.PI} height={2.35} />

      <Sconce position={[-6.8, 1.45, -6.68]} />
      <Sconce position={[6.8, 1.45, -6.68]} />
      <Sconce position={[-7.78, 1.45, 4.9]} rotation={Math.PI / 2} />
      <Sconce position={[7.78, 1.45, -4.9]} rotation={-Math.PI / 2} />
      <Sconce position={[-14.76, 1.4, -2.4]} rotation={Math.PI / 2} />
      <Sconce position={[14.76, 1.4, 2.4]} rotation={-Math.PI / 2} />
      <Sconce position={[-4.2, 1.4, -11.76]} rotation={Math.PI} />
      <Sconce position={[4.2, 1.4, -11.76]} rotation={Math.PI} />

      <mesh position={[-5.2, 0.12, 9.25]} castShadow>
        <boxGeometry args={[1.1, 0.24, 0.72]} />
        <meshStandardMaterial color="#6e5140" roughness={0.67} />
      </mesh>
      <mesh position={[-5.2, 0.58, 9.18]} castShadow>
        <boxGeometry args={[0.78, 0.72, 0.48]} />
        <meshStandardMaterial color="#6d543b" roughness={0.72} />
      </mesh>
      <mesh position={[-5.2, 1.22, 9.18]} castShadow>
        <boxGeometry args={[0.57, 0.62, 0.42]} />
        <meshStandardMaterial color="#ad8b6d" roughness={0.9} />
      </mesh>
      <mesh position={[-5.2, 1.61, 9.18]} castShadow>
        <sphereGeometry args={[0.31, 16, 14]} />
        <meshStandardMaterial color="#bd9679" roughness={0.92} />
      </mesh>
      <mesh position={[-5.2, 1.89, 9.18]}>
        <sphereGeometry args={[0.34, 16, 10]} />
        <meshStandardMaterial color="#292326" roughness={0.95} />
      </mesh>

      <DustMotes />
      <ambientLight intensity={0.76} color="#b2a7a3" />
      <hemisphereLight args={['#6c7483', '#34251e', 0.75]} />
      <directionalLight position={[-6, 14, 5]} intensity={1.7} color="#d7c2a5" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={18} shadow-camera-bottom={-18} shadow-bias={-0.00015} />
      <pointLight position={[-11, 2.9, -1]} color="#b38b5d" intensity={2.2} distance={13} decay={2} />
      <pointLight position={[11, 2.8, 1]} color="#b37555" intensity={1.9} distance={13} decay={2} />
      <pointLight position={[0, 2.8, 10]} color="#d29e70" intensity={1.8} distance={10} decay={2} />
    </group>
  );
}
