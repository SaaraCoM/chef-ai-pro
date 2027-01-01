import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Users } from "lucide-react";
import * as THREE from "three";
import { Scene3DFrame } from "./Scene3DFrame";
import { cn } from "@/lib/utils";

const MAX_SEATS = 10;

function DinerSeat({
  index,
  totalSeats,
  active,
  hovered,
  baseScene,
  onSelect,
  onHover,
}: {
  index: number;
  totalSeats: number;
  active: boolean;
  hovered: boolean;
  baseScene: THREE.Group;
  onSelect: () => void;
  onHover: (v: boolean) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const angle = (index / totalSeats) * Math.PI * 2 - Math.PI / 2;
  const radius = 1.32;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;

  const { clone, material } = useMemo(() => {
    const c = baseScene.clone(true);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#9e9792"),
      roughness: 0.5,
      metalness: 0.05,
      emissive: new THREE.Color("#000000"),
      emissiveIntensity: 0,
    });
    c.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        (child as THREE.Mesh).material = mat;
      }
    });
    return { clone: c, material: mat };
  }, [baseScene]);

  const activeColor = useMemo(() => new THREE.Color("#ff6b1a"), []);
  const inactiveColor = useMemo(() => new THREE.Color("#9e9792"), []);
  const glowColor = useMemo(() => new THREE.Color("#ff853d"), []);
  const blackColor = useMemo(() => new THREE.Color("#000000"), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    material.color.lerp(active ? activeColor : inactiveColor, 0.14);
    material.emissive.lerp(active ? glowColor : blackColor, 0.14);
    material.emissiveIntensity = THREE.MathUtils.lerp(
      material.emissiveIntensity,
      active ? (hovered ? 0.85 : 0.45) : (hovered ? 0.15 : 0),
      0.14,
    );

    if (groupRef.current) {
      const targetY = active ? 0.16 + Math.sin(t * 3 + index * 0.6) * 0.035 : 0.04;
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, 0.14);
      const targetScale = active ? (hovered ? 1.12 : 1.04) : (hovered ? 0.96 : 0.88);
      const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 0.14);
      groupRef.current.scale.setScalar(s);
    }
  });

  return (
    <group
      ref={groupRef}
      position={[x, 0.04, z]}
      rotation={[0, -angle + Math.PI / 2, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(false);
        document.body.style.cursor = "auto";
      }}
    >
      <primitive object={clone} />
      {active && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[0.24, 0.30, 24]} />
          <meshBasicMaterial color="#ffb800" transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  );
}

function TableAssembly({
  servings,
  onChange,
}: {
  servings: number;
  onChange: (n: number) => void;
}) {
  const tableGltf = useGLTF("/models/dining-table.glb");
  const dinerGltf = useGLTF("/models/diner-figure.glb");
  const tableClone = useMemo(() => tableGltf.scene.clone(true), [tableGltf.scene]);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.28) * 0.18;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.45, 0]} scale={0.86}>
      <primitive object={tableClone} />
      {Array.from({ length: MAX_SEATS }).map((_, i) => (
        <DinerSeat
          key={i}
          index={i}
          totalSeats={MAX_SEATS}
          active={i < servings}
          hovered={hoveredIdx === i}
          baseScene={dinerGltf.scene}
          onSelect={() => onChange(i + 1)}
          onHover={(v) => setHoveredIdx(v ? i : null)}
        />
      ))}
    </group>
  );
}

export function DinersTable3D({
  value,
  onChange,
  max = MAX_SEATS,
}: {
  value: number;
  onChange: (next: number) => void;
  max?: number;
}) {
  const clamped = Math.max(1, Math.min(max, value));
  const seats = Math.min(max, MAX_SEATS);

  return (
    <div className="space-y-4 rounded-3xl border-2 border-border bg-gradient-to-b from-secondary/40 to-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Users className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-base font-bold text-foreground">
              Mesa para <span className="text-primary tabular-nums">{clamped}</span> {clamped === 1 ? "persona" : "personas"}
            </p>
            <p className="text-xs text-muted-foreground">
              Gira la rueda o pulsa directamente sobre los muñequitos para iluminarlos
            </p>
          </div>
        </div>
      </div>

      <Scene3DFrame
        cameraPosition={[0, 2.75, 3.1]}
        fov={38}
        className="h-56 w-full sm:h-64"
        fallback={
          <div className="flex h-full w-full items-center justify-center gap-2">
            {Array.from({ length: seats }).map((_, idx) => (
              <span
                key={idx}
                className={cn(
                  "h-5 w-5 rounded-full transition-colors",
                  idx < clamped ? "bg-primary shadow-sm" : "bg-muted",
                )}
              />
            ))}
          </div>
        }
      >
        <TableAssembly servings={clamped} onChange={onChange} />
        <OrbitControls enableZoom={false} enablePan={false} maxPolarAngle={Math.PI / 2.2} minPolarAngle={Math.PI / 5} />
      </Scene3DFrame>

      {/* Tactile circular wheel dial (1..10) */}
      <div className="flex flex-col items-center gap-3">
        <div
          role="radiogroup"
          aria-label="Seleccionar número de comensales"
          className="flex flex-wrap items-center justify-center gap-1.5"
        >
          {Array.from({ length: seats }).map((_, idx) => {
            const num = idx + 1;
            const active = num <= clamped;
            const isSelected = num === clamped;
            return (
              <button
                key={num}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onChange(num)}
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-extrabold tabular-nums transition-all active:translate-y-0.5",
                  isSelected
                    ? "scale-110 border-primary bg-primary text-primary-foreground shadow-[0_4px_0_hsl(var(--primary-deep))]"
                    : active
                      ? "border-primary/50 bg-primary/15 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-primary/40",
                )}
              >
                {num}
              </button>
            );
          })}
        </div>
        <input
          type="range"
          min={1}
          max={seats}
          value={clamped}
          aria-label="Rueda de comensales"
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-2 w-full max-w-xs cursor-pointer appearance-none rounded-full bg-secondary accent-primary"
        />
      </div>
    </div>
  );
}

useGLTF.preload("/models/dining-table.glb");
useGLTF.preload("/models/diner-figure.glb");
