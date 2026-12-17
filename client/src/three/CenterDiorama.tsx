import { Html, RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import { getVintageGrassTexture } from './tileTextures';

interface CenterDioramaProps {
  freeParkingPot: number;
  turnSecondsLeft: number | null;
}

function createDeckTopTexture(title: string, icon: string, bg: string, border: string): THREE.CanvasTexture {
  const w = 384;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = border;
  ctx.lineWidth = 12;
  ctx.strokeRect(12, 12, w - 24, h - 24);

  ctx.font = '68px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, w / 2, 92);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 40px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(title, w / 2, 182);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function CardStack({
  position,
  rotationY,
  color,
  title,
  icon,
  accent,
}: {
  position: [number, number, number];
  rotationY: number;
  color: string;
  title: string;
  icon: string;
  accent: string;
}) {
  const topTex = useMemo(
    () => createDeckTopTexture(title, icon, color, accent),
    [title, icon, color, accent]
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <RoundedBox args={[2.35, 0.34, 1.58]} radius={0.07} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.45} />
      </RoundedBox>
      <mesh position={[0, 0.175, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.18, 1.42]} />
        <meshStandardMaterial map={topTex} roughness={0.65} />
      </mesh>
    </group>
  );
}

/** 3D Palm Tree landmark at Left corner (Nhà Tù / Đảo Hoang) */
function IslandPalmLandmark() {
  return (
    <group position={[-9.5, 0.2, 9.5]} rotation={[0, Math.PI / 4, 0]}>
      <mesh position={[0, 0.65, 0]} rotation={[0.14, 0, -0.1]} castShadow>
        <cylinderGeometry args={[0.09, 0.16, 1.3, 10]} />
        <meshStandardMaterial color="#8B5A2B" roughness={0.85} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const ang = (i * Math.PI * 2) / 5;
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.45 - 0.1, 1.25, Math.sin(ang) * 0.45 + 0.12]}
            rotation={[0.35, -ang, 0]}
            castShadow
          >
            <boxGeometry args={[0.75, 0.06, 0.24]} />
            <meshStandardMaterial color="#16A34A" roughness={0.6} />
          </mesh>
        );
      })}
    </group>
  );
}

/** 3D Prison / Exile Beacon Landmark at Right corner (Ra Đảo Hoang) */
function ExileLandmark() {
  return (
    <group position={[9.5, 0.2, -9.5]} rotation={[0, Math.PI / 4, 0]}>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[0.72, 0.84, 0.72]} />
        <meshStandardMaterial color="#EF4444" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.94, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.58, 0.36, 4]} />
        <meshStandardMaterial color="#991B1B" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.46, 0.37]}>
        <planeGeometry args={[0.36, 0.42]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
    </group>
  );
}

/** 3D Airplane & Control Tower at Top corner (Chuyến Bay - ô 20) */
function AirportLandmark() {
  return (
    <group position={[-9.2, 0.2, -9.2]} rotation={[0, Math.PI / 4, 0]}>
      {/* Control tower */}
      <mesh position={[0.45, 0.48, -0.3]} castShadow>
        <cylinderGeometry args={[0.24, 0.3, 0.95, 12]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.4} />
      </mesh>
      <mesh position={[0.45, 0.98, -0.3]} castShadow>
        <cylinderGeometry args={[0.38, 0.28, 0.24, 12]} />
        <meshStandardMaterial color="#38BDF8" roughness={0.2} metalness={0.3} />
      </mesh>
      {/* Mini airplane */}
      <group position={[-0.28, 0.36, 0.2]} rotation={[0.15, -0.4, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.14, 0.72, 6, 12]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.05]} castShadow>
          <boxGeometry args={[1.1, 0.05, 0.26]} />
          <meshStandardMaterial color="#3B82F6" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.16, -0.36]} castShadow>
          <boxGeometry args={[0.05, 0.28, 0.2]} />
          <meshStandardMaterial color="#EF4444" roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}

/** Stacked Cash & Gold Bars flanking the front board edges (ZingPlay look) */
function CashVaultStacks() {
  return (
    <group>
      {/* Front-Left stacks (along +Z edge) */}
      {[1.8, 3.6, 5.4].map((xPos, idx) => (
        <group key={`l-${idx}`} position={[xPos, -0.05, 10.55]}>
          {[0, 0.18, 0.36, 0.54].map((yOff, layer) => (
            <RoundedBox
              key={layer}
              position={[0, yOff, 0]}
              args={[1.45, 0.16, 0.85]}
              radius={0.03}
              smoothness={2}
              castShadow
            >
              <meshStandardMaterial color={layer % 2 === 0 ? '#65A30D' : '#84CC16'} roughness={0.5} />
            </RoundedBox>
          ))}
        </group>
      ))}
      <RoundedBox position={[7.0, 0.05, 10.55]} args={[0.9, 0.22, 0.6]} radius={0.03} castShadow>
        <meshStandardMaterial color="#FACC15" metalness={0.65} roughness={0.25} />
      </RoundedBox>

      {/* Front-Right stacks (along +X edge) */}
      {[1.8, 3.6, 5.4].map((zPos, idx) => (
        <group key={`r-${idx}`} position={[10.55, -0.05, zPos]}>
          {[0, 0.18, 0.36, 0.54].map((yOff, layer) => (
            <RoundedBox
              key={layer}
              position={[0, yOff, 0]}
              args={[0.85, 0.16, 1.45]}
              radius={0.03}
              smoothness={2}
              castShadow
            >
              <meshStandardMaterial color={layer % 2 === 0 ? '#65A30D' : '#84CC16'} roughness={0.5} />
            </RoundedBox>
          ))}
        </group>
      ))}
      <RoundedBox position={[10.55, 0.05, 7.0]} args={[0.6, 0.22, 0.9]} radius={0.03} castShadow>
        <meshStandardMaterial color="#FACC15" metalness={0.65} roughness={0.25} />
      </RoundedBox>
    </group>
  );
}

export function CenterDiorama({ freeParkingPot, turnSecondsLeft }: CenterDioramaProps) {
  const grassTex = useMemo(() => getVintageGrassTexture(), []);

  return (
    <group position={[0, 0, 0]}>
      {/* Inner dark slate curb border */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[14.4, 0.16, 14.4]} />
        <meshStandardMaterial color="#475569" roughness={0.75} />
      </mesh>

      {/* Bright sunny lime-green park pitch */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[13.2, 0.16, 13.2]} />
        <meshStandardMaterial map={grassTex} roughness={0.85} metalness={0} />
      </mesh>

      {/* 3D Digital Match Scoreboard at top-center of field */}
      <group position={[-4.8, 0.72, -4.8]} rotation={[0, Math.PI / 4, 0]}>
        <RoundedBox args={[2.9, 1.15, 0.22]} radius={0.08} smoothness={3} castShadow>
          <meshStandardMaterial color="#334155" roughness={0.4} />
        </RoundedBox>
        <mesh position={[-0.95, -0.62, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 0.45, 8]} />
          <meshStandardMaterial color="#64748B" />
        </mesh>
        <mesh position={[0.95, -0.62, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 0.45, 8]} />
          <meshStandardMaterial color="#64748B" />
        </mesh>
        <Html position={[0, 0.02, 0.14]} center distanceFactor={16} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className="px-4 py-1.5 rounded-xl bg-slate-900 border-2 border-slate-500 text-center shadow-inner whitespace-nowrap">
            <div className="text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
              {turnSecondsLeft !== null ? 'Thời gian lượt' : 'Quỹ Trà Đá'}
            </div>
            <div className="text-xl font-black text-white tabular-nums leading-none mt-0.5">
              {turnSecondsLeft !== null
                ? `00:${String(turnSecondsLeft).padStart(2, '0')}`
                : `${freeParkingPot}M`}
            </div>
          </div>
        </Html>
      </group>

      {/* Clean Dice Tray in center facing 45-deg diamond camera */}
      <group position={[0.4, 0.16, 0.4]} rotation={[0, Math.PI / 4, 0]}>
        <RoundedBox args={[3.4, 0.14, 1.9]} radius={0.08} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color="#FFFFFF" roughness={0.4} />
        </RoundedBox>
        <RoundedBox position={[0, 0.055, 0]} args={[3.06, 0.06, 1.56]} radius={0.04} smoothness={2} receiveShadow>
          <meshStandardMaterial color="#0EA5E9" roughness={0.65} />
        </RoundedBox>
      </group>

      {/* Card Stacks facing 45-deg diamond camera */}
      <CardStack
        position={[-3.7, 0.26, 3.7]}
        rotationY={Math.PI / 4}
        color="#EA580C"
        accent="#FDE68A"
        title="CƠ HỘI"
        icon="🎡"
      />
      <CardStack
        position={[3.7, 0.26, -3.7]}
        rotationY={Math.PI / 4}
        color="#2563EB"
        accent="#BAE6FD"
        title="KHÍ VẬN"
        icon="🎁"
      />

      {/* Free Parking / Quỹ Trà Đá badge */}
      <Html position={[-1.4, 0.36, -1.4]} center distanceFactor={16} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div className="px-3 py-1 rounded-full bg-white/95 border-2 border-amber-400 text-slate-900 text-xs font-extrabold shadow-lg whitespace-nowrap">
          🧋 Quỹ Trà Đá: <span className="text-amber-600">{freeParkingPot}M</span>
        </div>
      </Html>

      {/* Corner 3D Landmarks & Cash Vault Stacks */}
      <IslandPalmLandmark />
      <AirportLandmark />
      <ExileLandmark />
      <CashVaultStacks />
    </group>
  );
}
