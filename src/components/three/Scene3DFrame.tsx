import { Component, Suspense, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment } from "@react-three/drei";

interface FrameProps {
  children: ReactNode;
  cameraPosition?: [number, number, number];
  fov?: number;
  className?: string;
  fallback?: ReactNode;
  interactive?: boolean;
}

class CanvasErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function canUseWebGL(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext
      && (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

export function Scene3DFrame({
  children,
  cameraPosition = [2.2, 1.8, 2.5],
  fov = 38,
  className = "h-56 w-full",
  fallback = null,
}: FrameProps) {
  if (!canUseWebGL()) {
    return <div className={className}>{fallback}</div>;
  }

  return (
    <div className={className}>
      <CanvasErrorBoundary fallback={fallback}>
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: cameraPosition, fov, near: 0.1, far: 50 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          style={{ background: "transparent" }}
        >
          <ambientLight intensity={0.85} color="#fff7ed" />
          <directionalLight position={[4, 6, 4]} intensity={1.35} color="#fff5e6" />
          <directionalLight position={[-3, 3, -2]} intensity={0.55} color="#ffd6b3" />
          <pointLight position={[0, 2.5, 2]} intensity={0.45} color="#ff853d" />
          <Suspense fallback={null}>
            {children}
            <ContactShadows
              position={[0, -0.02, 0]}
              opacity={0.28}
              scale={6}
              blur={2.2}
              far={3}
              color="#3d2414"
            />
          </Suspense>
          <Environment preset="studio" environmentIntensity={0.25} />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
