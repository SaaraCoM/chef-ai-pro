import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Activar modo claro" : "Activar modo oscuro"}
      className="min-h-[40px] min-w-[40px] rounded-xl px-2.5 text-muted-foreground hover:text-foreground"
    >
      {isDark ? <Sun className="h-4 w-4 text-[#FFB800]" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}
