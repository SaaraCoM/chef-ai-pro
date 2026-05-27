import { Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";
import { MobileBottomNav } from "./MobileBottomNav";

export function AppShell() {
  return (
    <div className="min-h-screen gradient-hero">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 sm:py-10 md:pb-10">
        <Outlet />
      </main>
      <MobileBottomNav />
    </div>
  );
}