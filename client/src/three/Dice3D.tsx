import { Html, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { DiceRollInfo } from '../../../shared/types';

function faceRotation(value: number): [number, number, number] {
  switch (value) {
    case 1:
      return [0, 0, 0];
    case 6:
      return [Math.PI, 0, 0];
    case 2:
      return [-Math.PI / 2, 0, 0];
    case 5:
      return [Math.PI / 2, 0, 0];
    case 3:
      return [0, 0, Math.PI / 2];
    case 4:
      return [0, 0, -Math.PI / 2];
    default:
      return [0, 0, 0];
  }
}

const PIP_COORDS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.18, -0.18],
    [0.18, 0.18],
  ],
  3: [
    [-0.18, -0.18],
    [0, 0],
    [0.18, 0.18],
  ],
  4: [
    [-0.18, -0.18],
    [0.18, -0.18],
    [-0.18, 0.18],
    [0.18, 0.18],
  ],
  5: [
    [-0.18, -0.18],
    [0.18, -0.18],
    [0, 0],
    [-0.18, 0.18],
    [0.18, 0.18],
  ],
  6: [
    [-0.18, -0.2],
    [0.18, -0.2],
    [-0.18, 0],
    [0.18, 0],
    [-0.18, 0.2],
    [0.18, 0.2],
  ],
};

function PipFace({
  value,
  position,
  rotation,
}: {
  value: number;
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  const coords = PIP_COORDS[value] ?? [];
  const pipColor = value === 1 ? '#9E2A2B' : '#231710';
  return (
    <group position={position} rotation={rotation}>
      {coords.map(([px, py], i) => (
        <mesh key={i} position={[px, py, 0]}>
          <circleGeometry args={[value === 1 ? 0.09 : 0.064, 20]} />
          <meshStandardMaterial color={pipColor} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function SingleDie({
  value,
  rollSeq,
  basePos,
  spinSeed,
  isDouble,
}: {
  value: number;
  rollSeq: number;
  basePos: [number, number, number];
  spinSeed: number;
  isDouble: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const animStart = useRef<number | null>(null);
  const lastSeq = useRef<number>(rollSeq);

  useEffect(() => {
    if (rollSeq !== lastSeq.current) {
      lastSeq.current = rollSeq;
      animStart.current = performance.now();
    }
  }, [rollSeq]);

  useFrame(() => {
    if (!groupRef.current) return;
    const [tx, ty, tz] = faceRotation(value);

    if (animStart.current === null) {
      groupRef.current.position.set(basePos[0], basePos[1], basePos[2]);
      groupRef.current.rotation.set(tx, ty, tz);
      return;
    }

    const elapsed = (performance.now() - animStart.current) / 1000;
    const duration = 0.78;
    if (elapsed >= duration) {
      animStart.current = null;
      groupRef.current.position.set(basePos[0], basePos[1], basePos[2]);
      groupRef.current.rotation.set(tx, ty, tz);
      return;
    }

    const t = elapsed / duration;
    const ease = 1 - Math.pow(1 - t, 3);
    const bounce = Math.abs(Math.sin(t * Math.PI * 2.2)) * (1 - t) * 2.3;

    groupRef.current.position.set(
      basePos[0] + Math.sin(t * Math.PI) * spinSeed * 0.38,
      basePos[1] + bounce,
      basePos[2] + Math.cos(t * Math.PI) * spinSeed * 0.25
    );

    const spinX = (1 - ease) * Math.PI * 4 * (spinSeed > 0 ? 1 : -1);
    const spinY = (1 - ease) * Math.PI * 3;
    const spinZ = (1 - ease) * Math.PI * 4;
    groupRef.current.rotation.set(tx + spinX, ty + spinY, tz + spinZ);
  });

  const d = 0.365;

  return (
    <group ref={groupRef} position={basePos}>
      <RoundedBox args={[0.72, 0.72, 0.72]} radius={0.11} smoothness={5} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={isDouble ? '#EFE0B9' : '#F4EBD9'}
          roughness={0.22}
          metalness={0.04}
          clearcoat={0.65}
          clearcoatRoughness={0.18}
        />
      </RoundedBox>
      <PipFace value={1} position={[0, d, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      <PipFace value={6} position={[0, -d, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <PipFace value={2} position={[0, 0, d]} rotation={[0, 0, 0]} />
      <PipFace value={5} position={[0, 0, -d]} rotation={[0, Math.PI, 0]} />
      <PipFace value={3} position={[d, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
      <PipFace value={4} position={[-d, 0, 0]} rotation={[0, -Math.PI / 2, 0]} />
    </group>
  );
}

export function Dice3D({
  lastDice,
  diceCount = 2,
}: {
  lastDice: DiceRollInfo | null;
  diceCount?: 1 | 2;
}) {
  const d1 = lastDice?.d1 ?? 1;
  const d2 = lastDice?.d2 ?? 6;
  const seq = lastDice?.rollSeq ?? 0;
  const isDouble = Boolean(lastDice?.isDouble);
  const singleMode = diceCount === 1;

  return (
    <group>
      {singleMode ? (
        <SingleDie value={d1} rollSeq={seq} basePos={[0.4, 0.6, 0.4]} spinSeed={1} isDouble={false} />
      ) : (
        <>
          <SingleDie value={d1} rollSeq={seq} basePos={[-0.08, 0.6, 0.88]} spinSeed={1} isDouble={isDouble} />
          <SingleDie value={d2} rollSeq={seq} basePos={[0.88, 0.6, -0.08]} spinSeed={-1.2} isDouble={isDouble} />
        </>
      )}
      {lastDice && (
        <Html position={[1.45, 0.48, 1.45]} center distanceFactor={15} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className="px-3 py-1 rounded-full bg-white/95 border-2 border-sky-400 text-slate-900 text-xs font-extrabold shadow-xl whitespace-nowrap">
            {singleMode || d2 === 0 ? (
              <>
                🎲 <span className="text-sky-600">{d1} bước</span>
              </>
            ) : (
              <>
                🎲 {d1} + {d2} = <span className="text-sky-600">{d1 + d2} bước</span>
                {isDouble ? ' (ĐÔI!)' : ''}
              </>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}
