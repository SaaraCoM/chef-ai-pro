import { motion, useReducedMotion } from "framer-motion";
import { Outlet, useLocation } from "react-router-dom";
import { AppFooter } from "./AppFooter";
import { Navbar } from "./Navbar";
import { MobileBottomNav } from "./MobileBottomNav";
import { InteractiveTutorial } from "@/features/onboarding/InteractiveTutorial";

export function AppShell() {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="workbench flex min-h-screen text-foreground">
      {/* Sidebar on desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-border/80 bg-card/92 backdrop-blur-xl lg:flex">
        <Navbar isSidebar />
      </aside>

      {/* Main content wrapper */}
      <div className="relative flex min-w-0 flex-1 flex-col lg:pl-[248px]">
        {/* Top Navbar for mobile */}
        <div className="sticky top-0 z-40 border-b border-border/80 bg-card/92 backdrop-blur-xl lg:hidden">
           <Navbar />
        </div>

        <motion.main
          key={location.pathname}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(10px)" }}
          animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, transform: "translateY(0)" }}
          transition={{ duration: shouldReduceMotion ? 0.12 : 0.18, ease: [0.23, 1, 0.32, 1] }}
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:px-10"
        >
          <Outlet />
        </motion.main>
        <AppFooter className="pb-20 lg:pb-0" />
      </div>

      <div className="lg:hidden">
        <MobileBottomNav />
      </div>
      <InteractiveTutorial />
    </div>
  );
}
