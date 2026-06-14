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
    <section className={cn("surface-panel rounded-2xl p-5 sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-5 flex flex-col gap-3 border-b border-border/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
          {title && (
            <h2 className="flex items-center gap-3 text-xl leading-tight">
              {icon && <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-primary">{icon}</span>}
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
