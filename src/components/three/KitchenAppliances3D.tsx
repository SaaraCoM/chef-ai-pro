import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Check, Sparkles } from "lucide-react";
import * as THREE from "three";
import { Scene3DFrame } from "./Scene3DFrame";
import { cn } from "@/lib/utils";

export const KITCHEN_3D_APPLIANCES = [
  { mesh: "appliance_airfryer", tool: "Air fryer", label: "Air fryer" },
  { mesh: "appliance_pan", tool: "Sartén", label: "Sartén" },
  { mesh: "appliance_vitro", tool: "Vitrocerámica", label: "Vitro / Fogones" },
  { mesh: "appliance_pot", tool: "Olla", label: "Olla" },
  { mesh: "appliance_oven", tool: "Horno", label: "Horno" },
  { mesh: "appliance_microwave", tool: "Microondas", label: "Microondas" },
  { mesh: "appliance_blender", tool: "Batidora", label: "Batidora" },
  { mesh: "appliance_thermomix", tool: "Procesador de alimentos", label: "Robot cocina" },
] as const;

const MESH_TO_TOOL = new Map<string, string>(
  KITCHEN_3D_APPLIANCES.map((entry) => [entry.mesh, entry.tool]),
);

function findApplianceMeshName(obj: THREE.Object3D | null): string | null {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (MESH_TO_TOOL.has(curr.name)) return curr.name;
    curr = curr.parent;
  }
  return null;
}

function KitchenCounterModel({
  selectedTools,
  hoveredMesh,
  onToggleTool,
  onHoverMesh,
}: {
  selectedTools: string[];
  hoveredMesh: string | null;
  onToggleTool: (tool: string) => void;
  onHoverMesh: (mesh: string | null) => void;
}) {
  const { scene } = useGLTF("/models/kitchen-counter.glb");
  const cloned = useMemo(() => scene.clone(true), [scene]);
  const rootRef = useRef<THREE.Group>(null);

  const applianceMaterials = useMemo(() => {
    const map = new Map<string, { mat: THREE.MeshStandardMaterial; baseColor: THREE.Color; obj: THREE.Object3D; baseY: number }>();
    for (const item of KITCHEN_3D_APPLIANCES) {
      const obj = cloned.getObjectByName(item.mesh);
      if (!obj) continue;
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh && mesh.material) {
          const orig = mesh.material as THREE.MeshStandardMaterial;
          const mat = orig.clone();
          mesh.material = mat;
          map.set(item.mesh, {
            mat,
            baseColor: mat.color.clone(),
            obj,
            baseY: obj.position.y,
          });
        }
      });
    }
    return map;
  }, [cloned]);

  const activeGlow = useMemo(() => new THREE.Color("#ff6b1a"), []);
  const inactiveTint = useMemo(() => new THREE.Color("#8b8580"), []);
  const black = useMemo(() => new THREE.Color("#000000"), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (const [meshName, entry] of applianceMaterials.entries()) {
      const tool = MESH_TO_TOOL.get(meshName)!;
      const isSelected = selectedTools.includes(tool);
      const isHovered = hoveredMesh === meshName;

      entry.mat.color.lerp(isSelected ? entry.baseColor : inactiveTint, 0.14);
      entry.mat.emissive.lerp(isSelected ? activeGlow : black, 0.14);
      entry.mat.emissiveIntensity = THREE.MathUtils.lerp(
        entry.mat.emissiveIntensity,
        isSelected ? (isHovered ? 0.58 : 0.32) : (isHovered ? 0.18 : 0),
        0.14,
      );

      const lift = isSelected
        ? (isHovered ? 0.08 : 0.04 + Math.sin(t * 2.6 + meshName.length) * 0.015)
        : (isHovered ? 0.035 : 0);
      entry.obj.position.y = THREE.MathUtils.lerp(entry.obj.position.y, entry.baseY + lift, 0.16);
    }
  });

  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
    };
  }, []);

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    const name = findApplianceMeshName(event.object);
    if (!name) return;
    event.stopPropagation();
    const tool = MESH_TO_TOOL.get(name);
    if (tool) onToggleTool(tool);
  };

  const handlePointerMove = (event: ThreeEvent<PointerEvent>) => {
    const name = findApplianceMeshName(event.object);
    if (name) {
      event.stopPropagation();
      onHoverMesh(name);
      document.body.style.cursor = "pointer";
    } else {
      onHoverMesh(null);
      document.body.style.cursor = "auto";
    }
  };

  return (
    <group
      ref={rootRef}
      position={[0, -0.78, 0]}
      scale={0.85}
      onClick={handleClick}
      onPointerMove={handlePointerMove}
      onPointerOut={() => {
        onHoverMesh(null);
        document.body.style.cursor = "auto";
      }}
    >
      <primitive object={cloned} />
    </group>
  );
}

export function KitchenAppliances3D({
  selectedTools,
  onToggleTool,
}: {
  selectedTools: string[];
  onToggleTool: (tool: string) => void;
}) {
  const [hoveredMesh, setHoveredMesh] = useState<string | null>(null);
  const hoveredLabel = useMemo(
    () => KITCHEN_3D_APPLIANCES.find((a) => a.mesh === hoveredMesh)?.label ?? null,
    [hoveredMesh],
  );

  return (
    <div className="space-y-4 rounded-3xl border-2 border-border bg-gradient-to-b from-secondary/45 to-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-base font-bold text-foreground">
            Tu cocina 3D interactiva
          </p>
          <p className="text-xs text-muted-foreground">
            Pulsa directamente sobre los electrodomésticos que tienes en casa para encenderlos
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          {hoveredLabel ?? `${selectedTools.length} seleccionados`}
        </span>
      </div>

      <Scene3DFrame
        cameraPosition={[0.4, 2.05, 3.6]}
        fov={38}
        className="h-60 w-full sm:h-72"
        fallback={
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Selecciona tus electrodomésticos debajo
          </div>
        }
      >
        <KitchenCounterModel
          selectedTools={selectedTools}
          hoveredMesh={hoveredMesh}
          onToggleTool={onToggleTool}
          onHoverMesh={setHoveredMesh}
        />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          maxPolarAngle={Math.PI / 2.1}
          minPolarAngle={Math.PI / 5}
          minAzimuthAngle={-Math.PI / 3}
          maxAzimuthAngle={Math.PI / 3}
        />
      </Scene3DFrame>

      {/* Playful 2-way synced appliance buttons */}
      <div className="flex flex-wrap gap-2">
        {KITCHEN_3D_APPLIANCES.map(({ mesh, tool, label }) => {
          const active = selectedTools.includes(tool);
          return (
            <button
              key={mesh}
              type="button"
              onMouseEnter={() => setHoveredMesh(mesh)}
              onMouseLeave={() => setHoveredMesh(null)}
              onClick={() => onToggleTool(tool)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2 text-sm font-bold transition-all active:translate-y-0.5",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-[0_3px_0_hsl(var(--primary-deep))]"
                  : "border-border bg-card text-foreground hover:border-primary/50",
              )}
            >
              {active && <Check className="h-3.5 w-3.5" />}
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

useGLTF.preload("/models/kitchen-counter.glb");
