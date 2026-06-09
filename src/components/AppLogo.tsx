import { cn } from "@/lib/utils";

type AppLogoProps = {
  className?: string;
  imageClassName?: string;
};

export function AppLogo({ className, imageClassName }: AppLogoProps) {
  return (
    <span className={cn("inline-flex items-center justify-center rounded-2xl bg-white shadow-elegant", className)}>
      <img
        src="/logo.png"
        alt="NotCooked"
        className={cn("h-full w-full rounded-[inherit] object-cover", imageClassName)}
        draggable={false}
      />
    </span>
  );
}
