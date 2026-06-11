import { cn } from "@/lib/utils";

type AppLogoProps = {
  className?: string;
  imageClassName?: string;
  variant?: "icon" | "wordmark";
};

export function AppLogo({ className, imageClassName, variant = "icon" }: AppLogoProps) {
  const isWordmark = variant === "wordmark";

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center bg-[#FFF7EF]",
        isWordmark ? "rounded-none shadow-none" : "rounded-2xl shadow-elegant",
        className,
      )}
    >
      <img
        src={isWordmark ? "/logo.svg" : "/icon.svg"}
        alt="NotCooked"
        className={cn("h-full w-full object-contain", !isWordmark && "rounded-[inherit]", imageClassName)}
        draggable={false}
      />
    </span>
  );
}
