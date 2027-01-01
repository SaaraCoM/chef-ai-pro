import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { ChefHat } from "lucide-react";
import type * as THREE from "three";
import { Scene3DFrame } from "./Scene3DFrame";

function LoadingPotModel() {
  const { scene } = useGLTF("/models/loading-pot.glb");
  const cloned = useMemo(() => scene.clone(true), [scene]);
  const rootRef = useRef<THREE.Group>(null);

  const parts = useMemo(() => ({
    lid: cloned.getObjectByName("lid"),
    knob: cloned.getObjectByName("lid_knob"),
    steam1: cloned.getObjectByName("steam_1"),
    steam2: cloned.getObjectByName("steam_2"),
    steam3: cloned.getObjectByName("steam_3"),
    basil: cloned.getObjectByName("basil_leaf"),
  }), [cloned]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (rootRef.current) {
      rootRef.current.rotation.y = Math.sin(t * 0.7) * 0.32;
      rootRef.current.position.y = -0.45 + Math.sin(t * 2.2) * 0.03;
    }

    // Playful simmering lid chatter
    const lidLift = Math.max(0, Math.sin(t * 5.2)) * 0.08;
    const lidTilt = Math.sin(t * 5.2) * 0.07;
    if (parts.lid) {
      parts.lid.position.y = lidLift;
      parts.lid.rotation.z = lidTilt;
    }
    if (parts.knob) {
      parts.knob.position.y = lidLift;
      parts.knob.rotation.z = lidTilt;
    }

    // Rising steam puffs
    const puffs = [parts.steam1, parts.steam2, parts.steam3];
    puffs.forEach((puff, idx) => {
      if (!puff) return;
      const cycle = (t * 0.75 + idx * 0.33) % 1;
      puff.position.y = cycle * 0.45;
      const s = 0.65 + Math.sin(cycle * Math.PI) * 0.55;
      puff.scale.setScalar(s);
    });

    if (parts.basil) {
      parts.basil.position.y = Math.sin(t * 3.1) * 0.05;
      parts.basil.rotation.y = Math.sin(t * 1.8) * 0.25;
    }
  });

  return (
    <group ref={rootRef} position={[0, -0.45, 0]} scale={1.18}>
      <primitive object={cloned} />
    </group>
  );
}

export function LoadingPot3D({ className = "h-44 w-44" }: { className?: string }) {
  return (
    <Scene3DFrame
      cameraPosition={[2.0, 1.55, 2.3]}
      fov={36}
      className={className}
      fallback={
        <div className="flex h-full w-full items-center justify-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant animate-float">
            <ChefHat className="h-8 w-8" />
          </span>
        </div>
      }
    >
      <LoadingPotModel />
    </Scene3DFrame>
  );
}

useGLTF.preload("/models/loading-pot.glb");
