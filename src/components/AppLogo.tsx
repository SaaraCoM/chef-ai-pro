import { cn } from "@/lib/utils";

type AppLogoProps = {
  className?: string;
  imageClassName?: string;
};

export function AppLogo({ className, imageClassName }: AppLogoProps) {
  return (
    <span className={cn("inline-flex items-center justify-center rounded-2xl bg-[#FFF7EF] shadow-elegant", className)}>
      <img
        src="/icon.svg"
        alt="NotCooked"
        className={cn("h-full w-full rounded-[inherit] object-contain", imageClassName)}
        draggable={false}
      />
    </span>
  );
}
