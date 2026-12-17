import { Html, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Player, ReactionEvent, TokenType } from '../../../shared/types';
import { soundEngine } from '../utils/sound';
import { getTokenWorldPos } from './boardLayout';

function TokenMesh({ token, color }: { token: TokenType; color: string }) {
  switch (token) {
    case 'car':
      return (
        <group>
          <RoundedBox position={[0, 0.18, 0]} args={[0.44, 0.18, 0.72]} radius={0.05} smoothness={3} castShadow>
            <meshPhysicalMaterial color={color} roughness={0.18} metalness={0.45} clearcoat={0.9} />
          </RoundedBox>
          <RoundedBox position={[0, 0.32, -0.05]} args={[0.34, 0.16, 0.36]} radius={0.04} smoothness={3} castShadow>
            <meshPhysicalMaterial color="#E2E8F0" roughness={0.15} metalness={0.5} clearcoat={0.8} />
          </RoundedBox>
          {/* Headlights */}
          {[-0.14, 0.14].map((x, idx) => (
            <mesh key={idx} position={[x, 0.19, 0.365]}>
              <sphereGeometry args={[0.04, 8, 8]} />
              <meshStandardMaterial color="#FEF08A" emissive="#FACC15" emissiveIntensity={1.5} />
            </mesh>
          ))}
          {[
            [-0.23, 0.09, 0.21],
            [0.23, 0.09, 0.21],
            [-0.23, 0.09, -0.21],
            [0.23, 0.09, -0.21],
          ].map((pos, i) => (
            <mesh key={i} position={pos as [number, number, number]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.095, 0.095, 0.08, 16]} />
              <meshStandardMaterial color="#0F172A" roughness={0.75} />
            </mesh>
          ))}
        </group>
      );
    case 'duck':
      return (
        <group>
          <mesh position={[0, 0.22, 0]} scale={[1, 0.85, 1.25]} castShadow>
            <sphereGeometry args={[0.25, 20, 20]} />
            <meshPhysicalMaterial color={color} roughness={0.25} clearcoat={0.5} />
          </mesh>
          <mesh position={[0, 0.46, 0.17]} castShadow>
            <sphereGeometry args={[0.16, 20, 20]} />
            <meshPhysicalMaterial color={color} roughness={0.25} clearcoat={0.5} />
          </mesh>
          {/* Eyes */}
          {[-0.08, 0.08].map((x, i) => (
            <mesh key={i} position={[x, 0.5, 0.29]}>
              <sphereGeometry args={[0.028, 8, 8]} />
              <meshStandardMaterial color="#0F172A" roughness={0.2} />
            </mesh>
          ))}
          {/* Beak */}
          <mesh position={[0, 0.43, 0.34]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <coneGeometry args={[0.075, 0.15, 10]} />
            <meshStandardMaterial color="#F97316" roughness={0.35} />
          </mesh>
        </group>
      );
    case 'hat':
      return (
        <group>
          <mesh position={[0, 0.09, 0]} castShadow>
            <cylinderGeometry args={[0.36, 0.36, 0.06, 24]} />
            <meshPhysicalMaterial color="#1E293B" roughness={0.25} metalness={0.3} clearcoat={0.6} />
          </mesh>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.225, 0.225, 0.11, 24]} />
            <meshStandardMaterial color={color} roughness={0.25} metalness={0.45} />
          </mesh>
          <mesh position={[0, 0.4, 0]} castShadow>
            <cylinderGeometry args={[0.23, 0.2, 0.36, 24]} />
            <meshPhysicalMaterial color="#0F172A" roughness={0.28} metalness={0.25} clearcoat={0.5} />
          </mesh>
        </group>
      );
    case 'rocket':
      return (
        <group>
          <mesh position={[0, 0.36, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.19, 0.46, 20]} />
            <meshPhysicalMaterial color="#F8FAFC" roughness={0.2} metalness={0.4} clearcoat={0.8} />
          </mesh>
          <mesh position={[0, 0.71, 0]} castShadow>
            <coneGeometry args={[0.15, 0.26, 20]} />
            <meshPhysicalMaterial color={color} roughness={0.2} metalness={0.35} clearcoat={0.8} />
          </mesh>
          <mesh position={[0, 0.4, 0.15]}>
            <sphereGeometry args={[0.065, 12, 12]} />
            <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={0.6} />
          </mesh>
          <mesh position={[0, 0.09, 0]}>
            <coneGeometry args={[0.11, 0.14, 12]} />
            <meshStandardMaterial color="#FB923C" emissive="#F97316" emissiveIntensity={1.4} />
          </mesh>
          {[0, 1, 2].map((i) => {
            const ang = (i * Math.PI * 2) / 3;
            return (
              <mesh
                key={i}
                position={[Math.cos(ang) * 0.18, 0.16, Math.sin(ang) * 0.18]}
                rotation={[0, -ang, 0]}
                castShadow
              >
                <boxGeometry args={[0.13, 0.24, 0.045]} />
                <meshStandardMaterial color={color} roughness={0.3} metalness={0.3} />
              </mesh>
            );
          })}
        </group>
      );
    case 'dog':
      return (
        <group>
          <RoundedBox position={[0, 0.19, 0]} args={[0.28, 0.22, 0.44]} radius={0.05} smoothness={3} castShadow>
            <meshStandardMaterial color={color} roughness={0.4} />
          </RoundedBox>
          <RoundedBox position={[0, 0.4, 0.16]} args={[0.26, 0.24, 0.24]} radius={0.05} smoothness={3} castShadow>
            <meshStandardMaterial color={color} roughness={0.4} />
          </RoundedBox>
          {[-0.07, 0.07].map((x, i) => (
            <mesh key={i} position={[x, 0.43, 0.285]}>
              <sphereGeometry args={[0.025, 8, 8]} />
              <meshStandardMaterial color="#0F172A" />
            </mesh>
          ))}
          <mesh position={[-0.15, 0.42, 0.14]} castShadow>
            <boxGeometry args={[0.06, 0.17, 0.11]} />
            <meshStandardMaterial color="#1E293B" roughness={0.6} />
          </mesh>
          <mesh position={[0.15, 0.42, 0.14]} castShadow>
            <boxGeometry args={[0.06, 0.17, 0.11]} />
            <meshStandardMaterial color="#1E293B" roughness={0.6} />
          </mesh>
        </group>
      );
    case 'fox':
      return (
        <group>
          <mesh position={[0, 0.24, 0]} castShadow>
            <sphereGeometry args={[0.24, 20, 20]} />
            <meshPhysicalMaterial color="#F97316" roughness={0.3} clearcoat={0.4} />
          </mesh>
          <mesh position={[0, 0.48, 0.08]} castShadow>
            <sphereGeometry args={[0.19, 20, 20]} />
            <meshPhysicalMaterial color="#F97316" roughness={0.3} clearcoat={0.4} />
          </mesh>
          {[-0.12, 0.12].map((x, i) => (
            <mesh key={i} position={[x, 0.65, 0.08]} rotation={[0, 0, x < 0 ? 0.25 : -0.25]} castShadow>
              <coneGeometry args={[0.075, 0.17, 4]} />
              <meshStandardMaterial color="#EA580C" roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, 0.68, 0.06]} castShadow>
            <cylinderGeometry args={[0.12, 0.1, 0.14, 16]} />
            <meshStandardMaterial color="#0F172A" roughness={0.3} />
          </mesh>
        </group>
      );
    case 'cat':
      return (
        <group>
          <mesh position={[0, 0.24, 0]} castShadow>
            <sphereGeometry args={[0.24, 20, 20]} />
            <meshPhysicalMaterial color={color} roughness={0.3} clearcoat={0.4} />
          </mesh>
          <mesh position={[0, 0.48, 0.08]} castShadow>
            <sphereGeometry args={[0.19, 20, 20]} />
            <meshPhysicalMaterial color={color} roughness={0.3} clearcoat={0.4} />
          </mesh>
          {[-0.12, 0.12].map((x, i) => (
            <mesh key={i} position={[x, 0.66, 0.08]} rotation={[0, 0, x < 0 ? 0.25 : -0.25]} castShadow>
              <coneGeometry args={[0.075, 0.16, 4]} />
              <meshStandardMaterial color={color} roughness={0.35} />
            </mesh>
          ))}
          {[-0.07, 0.07].map((x, i) => (
            <mesh key={i} position={[x, 0.5, 0.25]}>
              <sphereGeometry args={[0.028, 8, 8]} />
              <meshStandardMaterial color="#0F172A" />
            </mesh>
          ))}
        </group>
      );
    case 'rabbit':
      return (
        <group>
          <mesh position={[0, 0.22, 0]} castShadow>
            <sphereGeometry args={[0.22, 20, 20]} />
            <meshPhysicalMaterial color="#F8FAFC" roughness={0.3} clearcoat={0.4} />
          </mesh>
          <mesh position={[0, 0.45, 0.05]} castShadow>
            <sphereGeometry args={[0.17, 20, 20]} />
            <meshPhysicalMaterial color="#F8FAFC" roughness={0.3} clearcoat={0.4} />
          </mesh>
          {[-0.08, 0.08].map((x, i) => (
            <mesh key={i} position={[x, 0.72, 0.04]} castShadow>
              <capsuleGeometry args={[0.045, 0.2, 6, 10]} />
              <meshStandardMaterial color={color} roughness={0.35} />
            </mesh>
          ))}
          {[-0.06, 0.06].map((x, i) => (
            <mesh key={i} position={[x, 0.48, 0.21]}>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshStandardMaterial color="#E11D48" />
            </mesh>
          ))}
        </group>
      );
    case 'panda':
      return (
        <group>
          <mesh position={[0, 0.22, 0]} castShadow>
            <sphereGeometry args={[0.24, 20, 20]} />
            <meshPhysicalMaterial color="#F8FAFC" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.48, 0.06]} castShadow>
            <sphereGeometry args={[0.19, 20, 20]} />
            <meshPhysicalMaterial color="#F8FAFC" roughness={0.35} />
          </mesh>
          {[-0.14, 0.14].map((x, i) => (
            <mesh key={i} position={[x, 0.64, 0.04]} castShadow>
              <sphereGeometry args={[0.075, 12, 12]} />
              <meshStandardMaterial color="#0F172A" roughness={0.5} />
            </mesh>
          ))}
          {[-0.07, 0.07].map((x, i) => (
            <mesh key={i} position={[x, 0.5, 0.23]}>
              <sphereGeometry args={[0.045, 10, 10]} />
              <meshStandardMaterial color="#0F172A" />
            </mesh>
          ))}
        </group>
      );
    case 'frog':
      return (
        <group>
          <mesh position={[0, 0.22, 0]} scale={[1.1, 0.85, 1.1]} castShadow>
            <sphereGeometry args={[0.24, 20, 20]} />
            <meshPhysicalMaterial color="#22C55E" roughness={0.25} clearcoat={0.6} />
          </mesh>
          {[-0.11, 0.11].map((x, i) => (
            <group key={i} position={[x, 0.42, 0.1]}>
              <mesh castShadow>
                <sphereGeometry args={[0.08, 12, 12]} />
                <meshStandardMaterial color="#4ADE80" />
              </mesh>
              <mesh position={[0, 0.01, 0.065]}>
                <sphereGeometry args={[0.032, 8, 8]} />
                <meshStandardMaterial color="#0F172A" />
              </mesh>
            </group>
          ))}
        </group>
      );
    case 'dragon':
    case 'unicorn':
      return (
        <group>
          <mesh position={[0, 0.24, 0]} castShadow>
            <sphereGeometry args={[0.23, 20, 20]} />
            <meshPhysicalMaterial color={color} roughness={0.22} clearcoat={0.7} />
          </mesh>
          <mesh position={[0, 0.48, 0.08]} castShadow>
            <sphereGeometry args={[0.18, 20, 20]} />
            <meshPhysicalMaterial color={color} roughness={0.22} clearcoat={0.7} />
          </mesh>
          <mesh position={[0, 0.71, 0.14]} rotation={[0.3, 0, 0]} castShadow>
            <coneGeometry args={[0.06, 0.22, 10]} />
            <meshStandardMaterial color="#FACC15" emissive="#F59E0B" emissiveIntensity={0.4} metalness={0.5} />
          </mesh>
        </group>
      );
    case 'diamond':
    default:
      return (
        <group>
          <mesh position={[0, 0.42, 0]} castShadow>
            <octahedronGeometry args={[0.28]} />
            <meshPhysicalMaterial
              color={color}
              roughness={0.08}
              metalness={0.35}
              clearcoat={1}
              emissive={color}
              emissiveIntensity={0.35}
            />
          </mesh>
        </group>
      );
  }
}

interface SingleTokenProps {
  player: Player;
  isCurrentTurn: boolean;
  slotIndex: number;
  slotCount: number;
  reaction?: ReactionEvent;
}

function SinglePlayerToken({
  player,
  isCurrentTurn,
  slotIndex,
  slotCount,
  reaction,
}: SingleTokenProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const currentTileRef = useRef<number>(player.position);
  const stepQueueRef = useRef<number[]>([]);
  const hopProgressRef = useRef<number>(1);
  const fromXZRef = useRef<[number, number]>(getTokenWorldPos(player.position, slotIndex, slotCount));
  const toXZRef = useRef<[number, number]>(getTokenWorldPos(player.position, slotIndex, slotCount));

  useEffect(() => {
    const target = player.position;
    const lastQueued =
      stepQueueRef.current.length > 0
        ? stepQueueRef.current[stepQueueRef.current.length - 1]
        : currentTileRef.current;

    if (target === lastQueued) {
      if (stepQueueRef.current.length === 0 && hopProgressRef.current >= 1) {
        toXZRef.current = getTokenWorldPos(target, slotIndex, slotCount);
      }
      return;
    }

    const forwardSteps = (target - lastQueued + 40) % 40;
    if ((player.inJail && forwardSteps > 12) || forwardSteps > 16) {
      stepQueueRef.current.push(target);
    } else {
      for (let s = 1; s <= forwardSteps; s++) {
        stepQueueRef.current.push((lastQueued + s) % 40);
      }
    }
  }, [player.position, player.inJail, slotIndex, slotCount]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    if (ringRef.current && isCurrentTurn) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 5) * 0.14;
      ringRef.current.scale.set(pulse, pulse, 1);
    }

    if (hopProgressRef.current >= 1 && stepQueueRef.current.length > 0) {
      const nextTile = stepQueueRef.current.shift()!;
      fromXZRef.current = [groupRef.current.position.x, groupRef.current.position.z];
      toXZRef.current = getTokenWorldPos(nextTile, slotIndex, slotCount);
      currentTileRef.current = nextTile;
      hopProgressRef.current = 0;
      soundEngine.playHop(nextTile);
    }

    if (hopProgressRef.current < 1) {
      const speed = stepQueueRef.current.length > 4 ? 7.8 : 5.4;
      hopProgressRef.current = Math.min(1, hopProgressRef.current + delta * speed);
      const t = hopProgressRef.current;
      const [fx, fz] = fromXZRef.current;
      const [tx, tz] = toXZRef.current;
      const x = THREE.MathUtils.lerp(fx, tx, t);
      const z = THREE.MathUtils.lerp(fz, tz, t);
      const y = 0.2 + Math.sin(t * Math.PI) * 0.72;
      groupRef.current.position.set(x, y, z);

      const dx = tx - fx;
      const dz = tz - fz;
      if (Math.hypot(dx, dz) > 0.01) {
        groupRef.current.rotation.y = Math.atan2(dx, dz);
      }
    } else {
      const [tx, tz] = getTokenWorldPos(player.position, slotIndex, slotCount);
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, tx, 0.18);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, tz, 0.18);
      groupRef.current.position.y = 0.2;
    }
  });

  if (player.bankrupt) return null;

  const initPos = getTokenWorldPos(player.position, slotIndex, slotCount);

  return (
    <group ref={groupRef} position={[initPos[0], 0.2, initPos[1]]}>
      {isCurrentTurn && (
        <mesh ref={ringRef} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.38, 0.52, 32]} />
          <meshBasicMaterial color="#FDE047" transparent opacity={0.95} />
        </mesh>
      )}

      {/* Metallic Pedestal */}
      <mesh position={[0, 0.035, 0]} castShadow>
        <cylinderGeometry args={[0.31, 0.36, 0.07, 24]} />
        <meshStandardMaterial color={player.color} roughness={0.22} metalness={0.45} />
      </mesh>

      <TokenMesh token={player.token} color={player.color} />

      {reaction && (
        <Html position={[0, 1.15, 0]} center distanceFactor={16} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className="animate-bounce px-2.5 py-1 rounded-2xl bg-white text-slate-900 shadow-xl border-2 border-amber-400 text-xs font-bold whitespace-nowrap flex items-center gap-1">
            <span className="text-base leading-none">{reaction.emoji}</span>
            {reaction.text && <span>{reaction.text}</span>}
          </div>
        </Html>
      )}
    </group>
  );
}

export function PlayerTokens({
  players,
  currentTurnPlayerId,
  reactionsByPlayer,
}: {
  players: Player[];
  currentTurnPlayerId?: string;
  reactionsByPlayer: Record<string, ReactionEvent>;
}) {
  const activePlayers = players.filter((p) => !p.bankrupt);

  return (
    <group>
      {activePlayers.map((player) => {
        const sameTile = activePlayers.filter((p) => p.position === player.position);
        const slotIndex = sameTile.findIndex((p) => p.id === player.id);
        return (
          <SinglePlayerToken
            key={player.id}
            player={player}
            isCurrentTurn={player.id === currentTurnPlayerId}
            slotIndex={slotIndex}
            slotCount={sameTile.length}
            reaction={reactionsByPlayer[player.id]}
          />
        );
      })}
    </group>
  );
}
