import { motion } from "framer-motion";
import { Outlet, useLocation } from "react-router-dom";
import { Navbar } from "./Navbar";
import { MobileBottomNav } from "./MobileBottomNav";

export function AppShell() {
  const location = useLocation();

  return (
    <div className="min-h-screen overflow-x-hidden gradient-hero">
      <Navbar />
      <motion.main
        key={location.pathname}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        className="mx-auto max-w-6xl px-4 py-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-10 md:pb-10"
      >
        <Outlet />
      </motion.main>
      <MobileBottomNav />
    </div>
  );
}
