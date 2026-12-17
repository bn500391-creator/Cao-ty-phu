import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BoardVisualEffect, useGameStore } from '../store/useGameStore';
import { getTileTransform } from './boardLayout';

function SingleEffect({ effect }: { effect: BoardVisualEffect }) {
  const t = getTileTransform(effect.tileId);
  const ringRef = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const labelGroupRef = useRef<THREE.Group>(null);
  const particleRefs = useRef<(THREE.Mesh | null)[]>([]);

  const isGo = effect.kind === 'go_bonus';
  const isSell = effect.kind === 'sell';
  const isRent = effect.kind === 'rent';
  const duration = isGo ? 2.1 : isRent ? 2.0 : 1.7;

  const particles = useMemo(() => {
    const count = isGo ? 12 : isRent ? 10 : 8;
    return Array.from({ length: count }).map((_, i) => {
      const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.2;
      const radius = (isGo || isRent ? 1.45 : 1.05) + (i % 3) * 0.25;
      const height = (isGo || isRent ? 2.4 : 1.85) + (i % 2) * 0.45;
      return { angle, radius, height };
    });
  }, [isGo, isRent]);

  useFrame(() => {
    const elapsed = (Date.now() - effect.createdAt) / 1000;
    const p = Math.min(1, Math.max(0, elapsed / duration));
    const easeOut = 1 - Math.pow(1 - p, 3);

    if (ringRef.current) {
      const scale = 0.5 + easeOut * (isGo ? 3.2 : 2.3);
      ringRef.current.scale.set(scale, scale, 1);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
    }

    if (ring2Ref.current) {
      const p2 = Math.max(0, (p - 0.12) / 0.88);
      const scale2 = 0.4 + (1 - Math.pow(1 - p2, 3)) * (isGo ? 2.6 : 1.8);
      ring2Ref.current.scale.set(scale2, scale2, 1);
      (ring2Ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - p2) * 0.7;
    }

    if (labelGroupRef.current) {
      labelGroupRef.current.position.y = 0.7 + easeOut * (isGo ? 2.1 : 1.55);
    }

    particleRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const cfg = particles[idx];
      const arc = Math.sin(p * Math.PI);
      const r = easeOut * cfg.radius;
      mesh.position.set(
        Math.cos(cfg.angle) * r,
        0.2 + arc * cfg.height,
        Math.sin(cfg.angle) * r
      );
      mesh.rotation.y += 0.16;
      mesh.rotation.x += isSell || isRent ? 0.12 : 0.08;
      const s = Math.max(0.01, 1 - Math.pow(p, 2.2));
      mesh.scale.setScalar(s);
    });
  });

  const badgeStyle = isGo
    ? 'bg-emerald-600 border-amber-300 text-white'
    : isRent
    ? 'bg-rose-600 border-rose-200 text-white'
    : isSell
    ? 'bg-amber-600 border-amber-200 text-white'
    : 'bg-stone-950 border-amber-400 text-amber-300';

  return (
    <group position={[t.x, 0.22, t.z]}>
      {/* Expanding Shockwave Rings */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.65, 32]} />
        <meshBasicMaterial color={effect.color} transparent opacity={0.9} />
      </mesh>
      <mesh ref={ring2Ref} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.35, 0.5, 32]} />
        <meshBasicMaterial color={isRent ? '#FCA5A5' : '#FDE047'} transparent opacity={0.7} />
      </mesh>

      {/* Flying Coins / Cash Bills */}
      {particles.map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            particleRefs.current[idx] = el;
          }}
          castShadow
        >
          {isRent ? (
            <>
              <boxGeometry args={[0.34, 0.05, 0.2]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? '#EF4444' : '#FACC15'}
                emissive={idx % 2 === 0 ? '#DC2626' : '#D97706'}
                emissiveIntensity={0.55}
                roughness={0.3}
              />
            </>
          ) : isSell ? (
            <>
              <boxGeometry args={[0.32, 0.04, 0.18]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? '#22C55E' : '#FACC15'}
                emissive={idx % 2 === 0 ? '#16A34A' : '#CA8A04'}
                emissiveIntensity={0.45}
                roughness={0.3}
              />
            </>
          ) : (
            <>
              <cylinderGeometry args={[0.16, 0.16, 0.06, 16]} />
              <meshStandardMaterial
                color="#FACC15"
                emissive="#F59E0B"
                emissiveIntensity={0.5}
                metalness={0.7}
                roughness={0.2}
              />
            </>
          )}
        </mesh>
      ))}

      {/* Rising Label */}
      <group ref={labelGroupRef} position={[0, 0.7, 0]}>
        <Html center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className={`px-3 py-1 rounded-2xl border-2 shadow-2xl text-center whitespace-nowrap ${badgeStyle}`}
          >
            <div className="text-xs font-black tracking-wide">
              {isGo ? '🏁 ' : isRent ? '💸 ' : isSell ? '💵 ' : '✨ '}
              {effect.label}
            </div>
            {effect.sublabel && (
              <div className="text-[10px] font-bold opacity-95">{effect.sublabel}</div>
            )}
          </div>
        </Html>
      </group>
    </group>
  );
}

export function BoardEffects() {
  const effects = useGameStore((s) => s.boardEffects);
  return (
    <group>
      {effects.map((eff) => (
        <SingleEffect key={eff.id} effect={eff} />
      ))}
    </group>
  );
}
