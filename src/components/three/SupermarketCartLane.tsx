import { useEffect, useMemo, useRef, useState } from "react";
import { motion, type PanInfo } from "framer-motion";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Check, GripHorizontal, ShoppingCart, Store } from "lucide-react";
import type * as THREE from "three";
import { Scene3DFrame } from "./Scene3DFrame";
import { cn } from "@/lib/utils";

export interface SupermarketOption {
  id: string;
  name: string;
  accent: string;
  badgeBg: string;
  tagline: string;
}

export const SUPERMARKETS: SupermarketOption[] = [
  { id: "mercadona", name: "Mercadona", accent: "#008542", badgeBg: "bg-[#008542]/15 text-[#008542] border-[#008542]/40", tagline: "Hacendado y frescos" },
  { id: "aldi", name: "Aldi", accent: "#0055A4", badgeBg: "bg-[#0055A4]/15 text-[#0055A4] border-[#0055A4]/40", tagline: "Básicos al mejor precio" },
  { id: "lidl", name: "Lidl", accent: "#F5B800", badgeBg: "bg-[#F5B800]/20 text-[#9A6E00] dark:text-[#FFD447] border-[#F5B800]/50", tagline: "Ofertas semanales" },
  { id: "carrefour", name: "Carrefour", accent: "#1D5ED7", badgeBg: "bg-[#1D5ED7]/15 text-[#1D5ED7] border-[#1D5ED7]/40", tagline: "Gran variedad" },
  { id: "eroski", name: "Eroski", accent: "#E11D48", badgeBg: "bg-[#E11D48]/15 text-[#E11D48] border-[#E11D48]/40", tagline: "Producto local" },
  { id: "primaprix", name: "Primaprix", accent: "#FF6B1A", badgeBg: "bg-[#FF6B1A]/15 text-[#FF6B1A] border-[#FF6B1A]/40", tagline: "Chollos de marca" },
  { id: "otros", name: "Otros", accent: "#7C3AED", badgeBg: "bg-[#7C3AED]/15 text-[#7C3AED] border-[#7C3AED]/40", tagline: "Mercado / barrio" },
];

const STORAGE_KEY = "notcooked:selected-supermarket:v1";

export function readStoredSupermarket(listId?: string): string {
  if (typeof window === "undefined") return "mercadona";
  try {
    const map = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, string>;
    return (listId && map[listId]) || map.default || "mercadona";
  } catch {
    return "mercadona";
  }
}

export function writeStoredSupermarket(storeId: string, listId?: string): void {
  if (typeof window === "undefined") return;
  try {
    const map = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, string>;
    map.default = storeId;
    if (listId) map[listId] = storeId;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors in private mode
  }
}

function ShoppingCartModel({ dragging }: { dragging: boolean }) {
  const { scene } = useGLTF("/models/shopping-cart.glb");
  const cloned = useMemo(() => scene.clone(true), [scene]);
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (!ref.current) return;
    ref.current.rotation.y = 0.55 + Math.sin(t * (dragging ? 6 : 1.6)) * (dragging ? 0.14 : 0.08);
    ref.current.position.y = -0.42 + (dragging ? Math.abs(Math.sin(t * 10)) * 0.08 : Math.sin(t * 2.2) * 0.02);
  });

  return (
    <group ref={ref} position={[0, -0.42, 0]} scale={1.15}>
      <primitive object={cloned} />
    </group>
  );
}

export function SupermarketCartLane({
  listId,
  value,
  onChange,
}: {
  listId?: string;
  value?: string;
  onChange?: (store: SupermarketOption) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(() => value || readStoredSupermarket(listId));
  const [dragging, setDragging] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [trackWidth, setTrackWidth] = useState(0);

  useEffect(() => {
    if (value) setSelectedId(value);
  }, [value]);

  useEffect(() => {
    const measure = () => {
      if (trackRef.current) setTrackWidth(trackRef.current.clientWidth);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const selectedIndex = Math.max(0, SUPERMARKETS.findIndex((s) => s.id === selectedId));
  const selectedStore = SUPERMARKETS[selectedIndex] ?? SUPERMARKETS[0];

  const selectByIndex = (idx: number) => {
    const safe = Math.max(0, Math.min(SUPERMARKETS.length - 1, idx));
    const store = SUPERMARKETS[safe];
    setSelectedId(store.id);
    writeStoredSupermarket(store.id, listId);
    onChange?.(store);
  };

  const cartWidth = 104;
  const maxOffset = Math.max(0, trackWidth - cartWidth);
  const targetX = SUPERMARKETS.length > 1
    ? (selectedIndex / (SUPERMARKETS.length - 1)) * maxOffset
    : 0;

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setDragging(false);
    if (!trackRef.current || maxOffset <= 0) return;
    const droppedX = Math.max(0, Math.min(maxOffset, targetX + info.offset.x));
    const ratio = droppedX / maxOffset;
    const nearest = Math.round(ratio * (SUPERMARKETS.length - 1));
    selectByIndex(nearest);
  };

  return (
    <div className="space-y-4 rounded-3xl border-2 border-border bg-gradient-to-br from-secondary/50 via-card to-primary/5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-sm">
            <Store className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold text-foreground">
              ¿Dónde vas a hacer la compra?
            </h3>
            <p className="text-xs text-muted-foreground">
              Arrastra el carrito 3D hasta tu supermercado favorito (o tócalo directamente)
            </p>
          </div>
        </div>
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1 text-xs font-extrabold", selectedStore.badgeBg)}>
          <Check className="h-3.5 w-3.5" />
          {selectedStore.name} · {selectedStore.tagline}
        </span>
      </div>

      {/* Draggable 3D Cart Track */}
      <div ref={trackRef} className="relative pt-2 pb-1">
        {/* Track road line */}
        <div className="pointer-events-none absolute left-6 right-6 top-[64px] h-2.5 rounded-full bg-secondary shadow-inner">
          <div
            className="h-full rounded-full gradient-primary transition-all duration-300"
            style={{ width: `${(selectedIndex / (SUPERMARKETS.length - 1)) * 100}%` }}
          />
        </div>

        {/* Draggable 3D cart carriage */}
        <div className="relative h-28 w-full">
          <motion.div
            drag="x"
            dragConstraints={trackRef}
            dragElastic={0.08}
            dragMomentum={false}
            onDragStart={() => setDragging(true)}
            onDragEnd={handleDragEnd}
            animate={{ x: targetX }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            whileDrag={{ scale: 1.08, cursor: "grabbing" }}
            className="absolute left-0 top-0 z-10 flex w-[104px] cursor-grab flex-col items-center select-none touch-none"
            aria-label={`Carrito en ${selectedStore.name}. Arrastra para cambiar de supermercado.`}
          >
            <div className="h-24 w-24">
              <Scene3DFrame
                cameraPosition={[1.65, 1.25, 2.05]}
                fov={34}
                className="h-24 w-24"
                fallback={
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant">
                    <ShoppingCart className="h-9 w-9" />
                  </div>
                }
              >
                <ShoppingCartModel dragging={dragging} />
              </Scene3DFrame>
            </div>
            <span className="-mt-2 inline-flex items-center gap-1 rounded-full border border-primary/40 bg-background px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-primary shadow-sm">
              <GripHorizontal className="h-3 w-3" />
              Arrastra
            </span>
          </motion.div>
        </div>

        {/* Supermarket stations in a line */}
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {SUPERMARKETS.map((store, idx) => {
            const active = store.id === selectedStore.id;
            return (
              <button
                key={store.id}
                type="button"
                onClick={() => selectByIndex(idx)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2.5 py-2.5 text-center transition-all active:translate-y-0.5",
                  active
                    ? "border-primary bg-primary/10 shadow-[0_3px_0_hsl(var(--primary))]"
                    : "border-border bg-card hover:border-primary/40 hover:bg-secondary/50",
                )}
              >
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: store.accent }}
                />
                <span className={cn("text-xs font-extrabold", active ? "text-primary" : "text-foreground")}>
                  {store.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

useGLTF.preload("/models/shopping-cart.glb");
