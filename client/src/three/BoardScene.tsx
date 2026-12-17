import { Environment, Html, Lightformer, OrbitControls, RoundedBox } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { BOARD_TILES } from '../../../shared/boardData';
import { PropertyState, RoomState } from '../../../shared/types';
import { useGameStore } from '../store/useGameStore';
import { ALL_TILE_TRANSFORMS, BOARD_HALF } from './boardLayout';
import { BoardEffects } from './BoardEffects';
import { CenterDiorama } from './CenterDiorama';
import { Dice3D } from './Dice3D';
import { PlayerTokens } from './PlayerTokens';
import { getTileTexture } from './tileTextures';

function HouseBuildings({ houses }: { houses: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(0.1);

  useEffect(() => {
    scaleRef.current = 0.1;
  }, [houses]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (scaleRef.current < 1) {
      scaleRef.current = Math.min(1, scaleRef.current + delta * 5.5);
      const s = 1 + Math.sin(scaleRef.current * Math.PI) * 0.22;
      groupRef.current.scale.setScalar(scaleRef.current * s);
    } else {
      groupRef.current.scale.setScalar(1);
    }
  });

  if (houses <= 0) return null;
  if (houses >= 5) {
    // Stylized Vintage Brick Hotel with antique gold finial
    return (
      <group ref={groupRef} position={[0, 0.2, -0.96]}>
        <RoundedBox position={[0, 0.18, 0]} args={[0.78, 0.36, 0.44]} radius={0.03} smoothness={3} castShadow>
          <meshStandardMaterial color="#A82828" roughness={0.48} />
        </RoundedBox>
        <mesh position={[0, 0.44, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[0.45, 0.24, 4]} />
          <meshStandardMaterial color="#6D1D1D" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.6, 0]} castShadow>
          <sphereGeometry args={[0.06, 10, 10]} />
          <meshStandardMaterial color="#D4A64A" metalness={0.75} roughness={0.25} />
        </mesh>
        {[-0.22, 0, 0.22].map((x, idx) => (
          <mesh key={idx} position={[x, 0.22, 0.225]}>
            <planeGeometry args={[0.1, 0.12]} />
            <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={0.75} />
          </mesh>
        ))}
      </group>
    );
  }

  const spacing = 0.35;
  const startX = -((houses - 1) * spacing) / 2;

  return (
    <group ref={groupRef} position={[0, 0.18, -0.96]}>
      {Array.from({ length: houses }).map((_, idx) => (
        <group key={idx} position={[startX + idx * spacing, 0, 0]}>
          <RoundedBox position={[0, 0.09, 0]} args={[0.25, 0.18, 0.25]} radius={0.02} smoothness={2} castShadow>
            <meshStandardMaterial color="#EFE3C6" roughness={0.55} />
          </RoundedBox>
          <mesh position={[0, 0.23, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.21, 0.15, 4]} />
            <meshStandardMaterial color="#2F6F4E" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.1, 0.128]}>
            <planeGeometry args={[0.08, 0.08]} />
            <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={0.55} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function BoardTileMesh({
  tileId,
  propState,
  ownerColor,
  isSelected,
  isCurrentStanding,
  isFestival,
  travelSelectable,
  festivalSelectable,
  onSelect,
}: {
  tileId: number;
  propState?: PropertyState;
  ownerColor?: string;
  isSelected: boolean;
  isCurrentStanding: boolean;
  isFestival: boolean;
  travelSelectable: boolean;
  festivalSelectable: boolean;
  onSelect: (id: number) => void;
}) {
  const tile = BOARD_TILES[tileId];
  const t = ALL_TILE_TRANSFORMS[tileId];
  const texture = useMemo(() => getTileTexture(tile), [tile]);
  const [hovered, setHovered] = useState(false);

  return (
    <group
      position={[t.x, 0, t.z]}
      rotation={[0, t.rotY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(tileId);
      }}
    >
      {/* Tactile rounded-bevel base block */}
      <RoundedBox
        position={[0, 0.09, 0]}
        args={[t.width - 0.05, 0.18, t.depth - 0.05]}
        radius={0.04}
        smoothness={3}
        receiveShadow
        castShadow
      >
        <meshStandardMaterial
          color={
            travelSelectable && hovered
              ? '#38BDF8'
              : festivalSelectable
              ? hovered
                ? '#FACC15'
                : '#FEF08A'
              : isSelected || hovered
              ? '#FDE047'
              : isCurrentStanding
              ? '#BAE6FD'
              : '#E2E8F0'
          }
          roughness={0.45}
        />
      </RoundedBox>

      {/* Printed top face (matte vintage cardstock so overhead lights don't wash out text) */}
      <mesh
        position={[0, 0.182, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[t.width - 0.08, t.depth - 0.08]} />
        <meshStandardMaterial
          map={texture}
          color={propState?.mortgaged ? '#9E9382' : '#FFFFFF'}
          roughness={0.94}
          metalness={0}
          envMapIntensity={0.08}
        />
      </mesh>

      {isFestival && (
        <Html position={[0, 0.95, 0]} center distanceFactor={16} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className="px-2 py-0.5 rounded-full bg-amber-500 text-stone-950 font-black text-[10px] shadow-lg border border-white whitespace-nowrap animate-pulse">
            🎉 x2
          </div>
        </Html>
      )}

      {hovered && (
        <Html position={[0, 0.75, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className="px-2.5 py-1 rounded-xl bg-stone-950/95 border border-amber-400/70 text-amber-100 text-xs font-extrabold shadow-xl whitespace-nowrap">
            {travelSelectable
              ? `✈️ Bay tới: ${tile.name}`
              : festivalSelectable
              ? `🏆 Chọn x2 thuê: ${tile.name}`
              : tile.name}
            {!travelSelectable && !festivalSelectable && tile.price ? (
              <span className="ml-1.5 text-amber-300">{tile.price}M</span>
            ) : (
              ''
            )}
          </div>
        </Html>
      )}

      {/* Glowing owner strip + corner gem on outer edge */}
      {ownerColor && (
        <group position={[0, 0.195, t.depth / 2 - 0.08]}>
          <RoundedBox args={[t.width - 0.22, 0.06, 0.14]} radius={0.02} smoothness={2} castShadow>
            <meshStandardMaterial
              color={ownerColor}
              emissive={ownerColor}
              emissiveIntensity={0.35}
              roughness={0.25}
            />
          </RoundedBox>
        </group>
      )}

      {/* Selection ring */}
      {isSelected && (
        <mesh position={[0, 0.19, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[
              Math.min(t.width, t.depth) * 0.42,
              Math.min(t.width, t.depth) * 0.49,
              28,
            ]}
          />
          <meshBasicMaterial color="#F59E0B" />
        </mesh>
      )}

      {/* Houses / Hotel */}
      {propState && propState.houses > 0 && <HouseBuildings houses={propState.houses} />}
    </group>
  );
}

const BASE_CAM_DIR = new THREE.Vector3(31.5, 42.5, 31.5).normalize();
const FIXED_CAMERA_TARGET = new THREE.Vector3(0.25, -0.25, 0.25);

function getAdaptiveCameraPos(width: number, height: number): THREE.Vector3 {
  const aspect = Math.max(0.65, width / Math.max(1, height));
  const halfTan = Math.tan(THREE.MathUtils.degToRad(26 / 2));
  const dHoriz = 18.4 / (aspect * halfTan);
  const dVert = 14.6 / halfTan;
  const dist = Math.max(dHoriz, dVert);
  return BASE_CAM_DIR.clone().multiplyScalar(dist).add(FIXED_CAMERA_TARGET);
}

function CameraController({
  fixedCamera,
  resetTrigger,
}: {
  fixedCamera: boolean;
  resetTrigger: number;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const size = useThree((s) => s.size);
  const fixedPos = useMemo(
    () => getAdaptiveCameraPos(size.width, size.height),
    [size.width, size.height]
  );

  useEffect(() => {
    if (controlsRef.current && (fixedCamera || resetTrigger > 0)) {
      controlsRef.current.object.position.copy(fixedPos);
      controlsRef.current.target.copy(FIXED_CAMERA_TARGET);
      controlsRef.current.update();
    }
  }, [fixedCamera, resetTrigger, fixedPos]);

  useFrame(() => {
    if (!controlsRef.current) return;
    if (fixedCamera) {
      controlsRef.current.object.position.lerp(fixedPos, 0.25);
      controlsRef.current.target.lerp(FIXED_CAMERA_TARGET, 0.25);
    }
    controlsRef.current.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={!fixedCamera}
      enableDamping
      dampingFactor={0.08}
      minDistance={10}
      maxDistance={36}
      maxPolarAngle={Math.PI / 2.25}
      minPolarAngle={0.22}
    />
  );
}

export function BoardScene({ room }: { room: RoomState }) {
  const selectedTileId = useGameStore((s) => s.selectedTileId);
  const setSelectedTileId = useGameStore((s) => s.setSelectedTileId);
  const travelToTile = useGameStore((s) => s.travelToTile);
  const chooseFestivalTile = useGameStore((s) => s.chooseFestivalTile);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const fixedCamera = useGameStore((s) => s.fixedCamera);
  const cameraResetTrigger = useGameStore((s) => s.cameraResetTrigger);
  const reactionsByPlayer = useGameStore((s) => s.reactionsByPlayer);

  const playerColorMap = useMemo(() => {
    const map = new Map<string, string>();
    room.players.forEach((p) => map.set(p.id, p.color));
    return map;
  }, [room.players]);

  const currentPlayer = room.players[room.currentTurnIndex];
  const isMyTravelTurn =
    room.phase === 'awaiting_travel' && currentPlayer?.id === myPlayerId;
  const isMyFestivalTurn =
    room.phase === 'awaiting_festival' && currentPlayer?.id === myPlayerId;
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    const deadline = room.turnDeadline ?? null;
    if (!deadline) {
      setSecondsLeft(null);
      return;
    }
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [room.turnDeadline]);

  return (
    <Canvas
      shadows
      dpr={[1.5, 2]}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: [36, 48, 36], fov: 26 }}
      onPointerMissed={() => setSelectedTileId(null)}
      className="w-full h-full"
    >
      {/* Bright cheerful daytime studio HDRI */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={1.8} color="#FFFFFF" position={[0, 16, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[20, 20, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#E0F2FE" position={[-16, 8, -16]} rotation={[0, Math.PI / 4, 0]} scale={[14, 10, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#FEF9C3" position={[16, 10, 16]} rotation={[0, -Math.PI / 4, 0]} scale={[14, 10, 1]} />
      </Environment>

      <ambientLight intensity={0.92} color="#FFFFFF" />
      <directionalLight
        position={[18, 28, 12]}
        intensity={1.35}
        color="#FFFBEB"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={75}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-bias={-0.0004}
      />
      <pointLight position={[-12, 14, -12]} intensity={0.5} color="#BAE6FD" />

      {/* Clean light-stone board base frame (ZingPlay style) */}
      <RoundedBox
        position={[0, -0.24, 0]}
        args={[BOARD_HALF * 2 + 0.9, 0.44, BOARD_HALF * 2 + 0.9]}
        radius={0.18}
        smoothness={4}
        receiveShadow
        castShadow
      >
        <meshStandardMaterial color="#64748B" roughness={0.5} />
      </RoundedBox>
      <RoundedBox
        position={[0, -0.02, 0]}
        args={[BOARD_HALF * 2 + 0.36, 0.14, BOARD_HALF * 2 + 0.36]}
        radius={0.08}
        smoothness={3}
        receiveShadow
      >
        <meshStandardMaterial color="#F1F5F9" roughness={0.4} />
      </RoundedBox>

      {/* Centerpiece Diorama */}
      <CenterDiorama freeParkingPot={room.freeParkingPot} turnSecondsLeft={secondsLeft} />

      {/* 40 Board Tiles */}
      {BOARD_TILES.map((tile) => {
        const prop = room.properties[tile.id];
        const ownerColor = prop?.ownerId ? playerColorMap.get(prop.ownerId) : undefined;
        const canTravelHere = isMyTravelTurn && tile.id !== 20;
        const canFestivalHere =
          isMyFestivalTurn &&
          prop?.ownerId === myPlayerId &&
          !prop?.mortgaged;
        return (
          <BoardTileMesh
            key={tile.id}
            tileId={tile.id}
            propState={prop}
            ownerColor={ownerColor}
            isSelected={selectedTileId === tile.id}
            isCurrentStanding={currentPlayer?.position === tile.id}
            isFestival={room.festivalTileId === tile.id}
            travelSelectable={canTravelHere}
            festivalSelectable={canFestivalHere}
            onSelect={(id) => {
              if (canTravelHere) {
                travelToTile(id);
              } else if (canFestivalHere) {
                chooseFestivalTile(id);
              } else {
                setSelectedTileId(id);
              }
            }}
          />
        );
      })}

      {/* Dice, Effects & Player Tokens */}
      <Dice3D lastDice={room.lastDice} diceCount={room.diceCount} />
      <BoardEffects />
      <PlayerTokens
        players={room.players}
        currentTurnPlayerId={currentPlayer?.id}
        reactionsByPlayer={reactionsByPlayer}
      />

      <CameraController
        fixedCamera={fixedCamera}
        resetTrigger={cameraResetTrigger}
      />
    </Canvas>
  );
}
