import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Refrigerator } from "lucide-react";
import * as THREE from "three";
import { Scene3DFrame } from "./Scene3DFrame";

function FridgeModel({ isOpen, itemCount }: { isOpen: boolean; itemCount: number }) {
  const { scene } = useGLTF("/models/fridge.glb");
  const cloned = useMemo(() => scene.clone(true), [scene]);
  const rootRef = useRef<THREE.Group>(null);
  const doorPivotRef = useRef<THREE.Group>(null);

  const { doorParts, groceries } = useMemo(() => {
    const names = ["fridge_door", "door_handle", "fridge_magnet"];
    const foundDoor: THREE.Object3D[] = [];
    for (const name of names) {
      const obj = cloned.getObjectByName(name);
      if (obj) foundDoor.push(obj);
    }

    const foundItems = ["item_milk", "item_tomato", "item_cheese", "item_orange"]
      .map((name) => cloned.getObjectByName(name))
      .filter((x): x is THREE.Object3D => Boolean(x));

    return { doorParts: foundDoor, groceries: foundItems };
  }, [cloned]);

  // Reparent door parts under hinge pivot at x = -0.56, z = +0.44 (Three Y-up space)
  useMemo(() => {
    // Keep original scene intact, animate door directly via offset pivot inside useFrame
  }, []);

  const openAngleRef = useRef(0);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const target = isOpen ? -1.15 : 0;
    openAngleRef.current += (target - openAngleRef.current) * 0.08;
    const angle = openAngleRef.current;

    // Rotate door pieces around left hinge (-0.56, 0, 0.45) in Three.js Y-up
    const hingeX = -0.56;
    const hingeZ = 0.45;
    for (const part of doorParts) {
      if (!part.userData.basePos) {
        part.userData.basePos = part.position.clone();
      }
      const base = part.userData.basePos as THREE.Vector3;
      const dx = base.x - hingeX;
      const dz = base.z - hingeZ;
      part.position.x = hingeX + dx * Math.cos(angle) - dz * Math.sin(angle);
      part.position.z = hingeZ + dx * Math.sin(angle) + dz * Math.cos(angle);
      part.rotation.y = -angle;
    }

    // Pop in & bounce grocery models according to itemCount
    groceries.forEach((item, idx) => {
      const active = itemCount > idx || (itemCount > 0 && idx === 0);
      const targetScale = active ? 1 : 0.01;
      const next = THREE.MathUtils.lerp(item.scale.x, targetScale, 0.12);
      item.scale.setScalar(next);
      if (active) {
        item.position.y = Math.sin(t * 2.5 + idx) * 0.015;
      }
    });

    if (rootRef.current) {
      rootRef.current.rotation.y = -0.25 + Math.sin(t * 0.6) * 0.06;
    }
  });

  return (
    <group ref={rootRef} position={[0, -0.92, 0]} scale={0.95}>
      <group ref={doorPivotRef} />
      <primitive object={cloned} />
    </group>
  );
}

export function Fridge3D({
  itemCount,
  loading,
}: {
  itemCount: number;
  loading: boolean;
}) {
  const isOpen = itemCount > 0 || loading;

  return (
    <div className="relative overflow-hidden rounded-3xl border-2 border-border bg-gradient-to-b from-secondary/50 to-card p-2">
      <Scene3DFrame
        cameraPosition={[1.6, 1.0, 2.9]}
        fov={36}
        className="h-64 w-full sm:h-72"
        fallback={
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-primary">
            <Refrigerator className="h-14 w-14" />
            <span className="text-xs font-semibold text-muted-foreground">{itemCount} ingredientes</span>
          </div>
        }
      >
        <FridgeModel isOpen={isOpen} itemCount={itemCount} />
        <OrbitControls enableZoom={false} enablePan={false} maxPolarAngle={Math.PI / 2} minPolarAngle={Math.PI / 4} />
      </Scene3DFrame>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-background/90 px-3 py-1 text-xs font-bold text-foreground shadow-sm backdrop-blur-sm">
        {isOpen ? `Nevera abierta · ${itemCount} ingredientes` : "Añade ingredientes para abrir la nevera"}
      </div>
    </div>
  );
}

useGLTF.preload("/models/fridge.glb");
