import { cn } from "@/lib/utils";

interface Props {
  title?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function SectionCard({ title, icon, actions, children, className }: Props) {
  return (
    <section className={cn("surface-panel rounded-3xl p-5 transition-all duration-200 sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {title && (
            <h2 className="flex items-center gap-2 text-xl leading-tight">
              {icon && <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/10 text-primary">{icon}</span>}
              {title}
            </h2>
          )}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
