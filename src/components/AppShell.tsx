import { motion, useReducedMotion } from "framer-motion";
import { Outlet, useLocation } from "react-router-dom";
import { Navbar } from "./Navbar";
import { MobileBottomNav } from "./MobileBottomNav";

export function AppShell() {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="flex min-h-screen bg-[#fcfcfb] text-[#333]">
      {/* Sidebar on desktop */}
      <aside className="hidden lg:flex w-[260px] flex-col fixed inset-y-0 left-0 border-r border-gray-100 bg-white z-40 shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
        <Navbar isSidebar />
      </aside>

      {/* Main content wrapper */}
      <div className="flex-1 flex flex-col lg:pl-[260px] min-w-0 relative">
        {/* Top Navbar for mobile */}
        <div className="lg:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100">
           <Navbar />
        </div>

        <motion.main
          key={location.pathname}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(10px)" }}
          animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, transform: "translateY(0)" }}
          transition={{ duration: shouldReduceMotion ? 0.12 : 0.18, ease: [0.23, 1, 0.32, 1] }}
          className="flex-1 w-full mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:px-10"
        >
          <Outlet />
        </motion.main>
      </div>

      <div className="lg:hidden">
        <MobileBottomNav />
      </div>
    </div>
  );
}
