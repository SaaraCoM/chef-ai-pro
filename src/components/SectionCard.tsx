import { cn } from "@/lib/utils";

interface Props {
  title?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function SectionCard({ title, icon, children, className }: Props) {
  return (
    <section className={cn("glass rounded-3xl p-6 sm:p-8", className)}>
      {title && (
        <h2 className="mb-4 flex items-center gap-2 text-xl">
          {icon && <span className="text-primary">{icon}</span>}
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}