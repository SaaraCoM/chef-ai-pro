import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Timer } from "lucide-react";
import type * as THREE from "three";
import { Scene3DFrame } from "./Scene3DFrame";

function TimerModel({
  progress,
  running,
  done,
}: {
  progress: number;
  running: boolean;
  done: boolean;
}) {
  const { scene } = useGLTF("/models/kitchen-timer.glb");
  const cloned = useMemo(() => scene.clone(true), [scene]);
  const rootRef = useRef<THREE.Group>(null);
  const dialGroup = useRef<THREE.Group>(null);

  const dialParts = useMemo(() => ({
    dial: cloned.getObjectByName("timer_dial"),
    pointer: cloned.getObjectByName("timer_pointer"),
    ticks: cloned.getObjectByName("timer_ticks"),
    leaves: cloned.getObjectByName("timer_leaves"),
  }), [cloned]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const targetRot = -(1 - Math.max(0, Math.min(1, progress))) * Math.PI * 2;

    [dialParts.dial, dialParts.pointer, dialParts.ticks, dialParts.leaves].forEach((obj) => {
      if (obj) obj.rotation.y += (targetRot - obj.rotation.y) * 0.14;
    });

    if (rootRef.current) {
      if (done) {
        // Cheerful ring jiggle when finished
        rootRef.current.rotation.z = Math.sin(t * 28) * 0.12;
        rootRef.current.position.y = -0.38 + Math.abs(Math.sin(t * 14)) * 0.08;
      } else if (running) {
        rootRef.current.rotation.z = Math.sin(t * 4) * 0.025;
        rootRef.current.position.y = -0.38;
      } else {
        rootRef.current.rotation.z *= 0.85;
        rootRef.current.position.y = -0.38;
      }
    }
  });

  return (
    <group ref={rootRef} position={[0, -0.38, 0]} scale={1.15}>
      <group ref={dialGroup}>
        <primitive object={cloned} />
      </group>
    </group>
  );
}

export function KitchenTimer3D({
  totalSeconds,
  remainingSeconds,
  running,
}: {
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
}) {
  const progress = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
  const done = totalSeconds > 0 && remainingSeconds === 0;

  return (
    <Scene3DFrame
      cameraPosition={[0.4, 1.35, 2.35]}
      fov={35}
      className="h-44 w-44"
      fallback={
        <div className="flex h-full w-full items-center justify-center rounded-full bg-primary/10 text-primary">
          <Timer className="h-12 w-12" />
        </div>
      }
    >
      <TimerModel progress={progress} running={running} done={done} />
    </Scene3DFrame>
  );
}

useGLTF.preload("/models/kitchen-timer.glb");
